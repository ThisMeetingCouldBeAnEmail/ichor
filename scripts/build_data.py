"""Rebuild Ichor's game data and icon sprite sheets from the SMITE 2 Wiki.

Usage:
    pip install -r scripts/requirements.txt
    python scripts/build_data.py            # fetch everything, write data/ and assets/img/
    python scripts/build_data.py --no-images  # refresh numbers only, keep the current sprites

Writes:
    data/data.json            gods, abilities and items, with a meta block (version, patch, updated)
    data/version.json         just the meta block, polled by open pages to spot new data
    assets/img/gods.webp      god portraits, 96 px, 16 per row
    assets/img/items.webp     item icons, 64 px, 16 per row
    assets/img/abil.webp      ability icons, 48 px, 24 per row

The wiki sits behind a CDN that refuses some HTTP clients, so requests go through curl.
"""
import argparse, hashlib, json, math, pathlib, re, subprocess, sys, time, urllib.parse
from collections import Counter
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
API = "https://wiki.smite2.com/api.php"
RAW = "https://wiki.smite2.com/index.php?action=raw&title="
UA = "Ichor-build-lab/1.0 (+https://github.com/ThisMeetingCouldBeAnEmail/ichor)"
SHEETS = {"g:": ("gods", 96, 16), "i:": ("items", 64, 16), "a:": ("abil", 48, 24)}


def curl(url, out=None):
    cmd = ["curl", "-sSL", "--fail", "-m", "60", "-A", UA, url]
    if out:
        cmd += ["-o", str(out)]
    for attempt in range(3):
        r = subprocess.run(cmd, capture_output=True)
        if r.returncode == 0:
            return r.stdout
        time.sleep(2 + attempt * 3)
    sys.exit(f"Request failed: {url}\n{r.stderr.decode()}")


def api(**params):
    params["format"] = "json"
    return json.loads(curl(API + "?" + urllib.parse.urlencode(params)))


def category(name):
    out, cont = [], {}
    while True:
        r = api(action="query", list="categorymembers", cmtitle="Category:" + name, cmlimit=500, cmnamespace=0, **cont)
        out += [m["title"] for m in r["query"]["categorymembers"]]
        if "continue" not in r:
            return out
        cont = r["continue"]


def contents(titles):
    res = {}
    for i in range(0, len(titles), 50):
        r = api(action="query", prop="revisions", rvprop="content", rvslots="main", titles="|".join(titles[i:i + 50]), redirects=1)
        for p in r["query"]["pages"].values():
            if "revisions" in p:
                res[p["title"]] = p["revisions"][0]["slots"]["main"]["*"]
        time.sleep(.3)
    return res


def clean(s):
    s = re.sub(r"'''?", "", s)
    s = re.sub(r"<br\s*/?>", " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s).replace("{{!}}", "|")
    return re.sub(r"\s+", " ", s).strip()


def ranks(v):
    nums = [re.match(r"\s*(-?[\d.]+)", x) for x in v.replace("{{!}}", "|").split("|")]
    nums = [float(m.group(1)) for m in nums if m]
    if not nums:
        return None
    if len(nums) == 1:
        nums *= 5
    return (nums + [nums[-1]] * 5)[:5]


def scaling(v):
    s = re.search(r"([\d.]+)%\s*Strength", v or "")
    i = re.search(r"([\d.]+)%\s*Intelligence", v or "")
    return [float(s.group(1)) if s else 0, float(i.group(1)) if i else 0]


NOT_DAMAGE = re.compile(r"Scaling|Mitigation|Taken|Reduction|Reduced|Increase|Heal|Shield|Protection|Multiplier|Bonus Damage Per|Minion|Structure|Jungle", re.I)
SLOTS = ("Passive", "1st Ability", "2nd Ability", "3rd Ability", "Ultimate", "4th Ability")


def parse_kit(n, text, icons, tag):
    out = []
    for blk in re.findall(r"\{\{Ability\s*\n(.*?)\n\}\}", text, re.S):
        slot = re.search(r"\|slot=([^\n]*)", blk).group(1).strip()
        if slot not in SLOTS:
            continue
        name = clean(re.search(r"\|name=([^\n]*)", blk).group(1))
        ic = re.search(r"\|icon=([^\n]*)", blk)
        desc = re.search(r"\|description=(.*?)(?=\n\|)", blk, re.S)
        lines = re.findall(r'^\*<span style="color:(#\w+);">([^<]+)</span>:\s*(.*)$', blk, re.M)
        by_label = {lab.strip(): val for _, lab, val in lines}
        parts = []
        for col, lab, val in lines:
            lab = lab.strip()
            if "Damage" not in lab or NOT_DAMAGE.search(lab):
                continue
            pure_scaling = re.match(r"\s*[\d.]+%\s*(Strength|Intelligence)", val)
            if pure_scaling:
                s = scaling(val)
                if parts and parts[-1]["l"] == lab and parts[-1]["s"] == parts[-1]["i"] == 0:
                    parts[-1]["s"], parts[-1]["i"] = s  # "Damage: 80 | 135 …" then "Damage: 60% Strength"
                    continue
                r = [0.0] * 5  # damage is only a share of a stat
            else:
                r = ranks(val)
                if not r or max(r) <= 0 or min(r) < 0:
                    continue
                sk = next((by_label[c] for c in (lab + " Scaling", lab.replace("Damage", "Damage Scaling")) if c in by_label), None)
                s = scaling(sk if sk is not None else val)
            ty = "m" if col.lower() == "#2ca8fd" else "p" if col.lower() == "#ff5f5f" else ("m" if s[1] > s[0] else "p")
            parts.append({"l": lab, "r": r, "s": s[0], "i": s[1], "t": ty, "h": 0 if slot == "Passive" else 1})
        key = f"a:{n}:{tag}{slot}"
        if ic and ic.group(1).strip():
            icons[key] = ic.group(1).strip()
        out.append({"slot": slot, "n": name, "d": clean(desc.group(1))[:400] if desc else "", "p": parts, "ic": key})
    return out


def parse_gods(base, pages, icons):
    gods, seen = [], set()
    for g in base:
        n = g["name"]
        if n in seen or n not in pages:
            continue
        seen.add(n)
        t, b = pages[n], g["baseStats"]
        img = re.search(r"\|image=([^\n|]+)", t)
        if img:
            icons["g:" + n] = img.group(1).strip()
        cut = t.find("==God Aspect==")
        kit, aspect_txt = (t, "") if cut < 0 else (t[:cut], t[cut:])
        nxt = re.search(r"^==[^=]", aspect_txt[3:], re.M)
        if nxt:
            aspect_txt = aspect_txt[:nxt.start() + 3]
        abilities = parse_kit(n, kit, icons, "")
        aspect = None
        if aspect_txt:
            an = re.search(r"\|name=([^\n]*)", aspect_txt)
            ad = re.search(r"\|description=([^\n]*)", aspect_txt)
            aspect = {"n": clean(an.group(1)) if an else "Aspect", "d": clean(ad.group(1)) if ad else "",
                      "ab": parse_kit(n, aspect_txt, icons, "aspect")}

        ba = re.search(r"slot=Basic Attack.*?Damage Scaling</span>:\s*([^\n]*)", t, re.S)
        tags = g.get("characterTags", [])
        gods.append({
            "n": n, "ti": g.get("title", ""), "pan": g.get("pantheon", ""), "pv": g.get("patchVersion", ""),
            "t": "m" if g.get("primaryDamageType") == "Magical" else "p",
            "mel": 1 if "Character.Type.Melee" in tags else 0,
            "ro": [r.strip() for r in re.findall(r"\|role\d\s*=\s*([^\n|]*)", t) if r.strip()],
            "hp": [round(x, 2) for x in b["MaxHealth"]], "pw": [round(x, 2) for x in b["InhandPower"]],
            "pp": b["PhysicalProtection"], "mp": b["MagicalProtection"],
            "as": b["BaseAttackSpeed"][0], "asp": [round(x, 2) for x in b["AttackSpeedPercent"]],
            "mana": b.get("MaxMana", [0] * 20),
            "ba": scaling(ba.group(1)) if ba else [100, 20], "ab": abilities, "aspect": aspect, "ic": "g:" + n})
    return gods


STATS = {"Str": "str", "Int": "int", "AS": "as", "Crit": "crit", "LS": "ls", "CDR": "cdr", "HP": "hp", "MP": "mana", "PProt": "pp", "MProt": "mp",
         "BAP": "bap", "Echo": "echo", "Path": "path", "Ten": "ten", "Damp": "damp", "Plat": "plat", "HPR": "hpr", "MPR": "mpr"}


def parse_items(pages, cats, icons):
    items = []
    for n, t in sorted(pages.items()):
        if n in cats["God Specific items"] or "Item infobox" not in t:
            continue
        box = t[t.find("Item infobox"):]
        field = lambda k: (re.search(r"\|" + k + r"\s*=\s*([^\n]*)", box) or [None, ""])[1].strip()
        st = {}
        for a, v in re.findall(r"\|stat\d\s*=\s*\{\{(\w+)\|([^}]*)\}\}", box):
            x = float(re.match(r"[\d.]+", v).group(0))
            if a == "Pen":
                st["pen" if "%" in v else "fpen"] = x
            elif a in STATS:
                st[STATS[a]] = x
        pa = re.search(r"\|passive\s*=(.*?)(?=\n\|[a-z]+\s*=|\n\}\})", box, re.S)
        ac = re.search(r"\|active\s*=(.*?)(?=\n\|[a-z]+\s*=|\n\}\})", box, re.S)
        passive, active = clean(pa.group(1)) if pa else "", clean(ac.group(1)) if ac else ""
        ad = re.search(r"Adaptive Stat:\s*\+(\d+) Strength or \+(\d+) Intelligence", passive)
        if ad:
            st["adS"], st["adI"] = int(ad.group(1)), int(ad.group(2))
        cat = "c" if n in cats["Consumable items"] else "s" if n in cats["Starter items"] else "o" if n in cats["Offensive items"] else "d" if n in cats["Defensive items"] else "h"
        if field("image"):
            icons["i:" + n] = field("image")
        items.append({"n": n, "cat": cat, "tier": field("tier"), "cost": int(float(field("totalcost") or field("cost") or 0)),
                      **st, "pa": passive[:500], "ac": active[:400], "ic": "i:" + n})
    return items


def fetch_images(icons):
    from PIL import Image  # only needed when building sprites
    folder = CACHE / "img"
    folder.mkdir(parents=True, exist_ok=True)
    urls = {}
    for pref, (_, px, _) in SHEETS.items():
        files = sorted({v for k, v in icons.items() if k.startswith(pref)})
        for i in range(0, len(files), 50):
            r = api(action="query", prop="imageinfo", iiprop="url", iiurlwidth=px, titles="|".join("File:" + f for f in files[i:i + 50]))
            norm = {x["to"]: x["from"] for x in r["query"].get("normalized", [])}
            for p in r["query"]["pages"].values():
                if "imageinfo" in p:
                    info = p["imageinfo"][0]
                    urls[(pref, norm.get(p["title"], p["title"])[5:])] = info.get("thumburl") or info["url"]

    def get(k):
        out = folder / (k[0][0] + "_" + re.sub(r"\W", "_", k[1]))
        if not out.exists():
            curl(urls[k], out)
        return k, out
    with ThreadPoolExecutor(6) as ex:
        paths = dict(ex.map(get, urls))

    index, dims = {}, {}
    for pref, (name, px, cols) in SHEETS.items():
        tiles = []
        for key, file in icons.items():
            if not key.startswith(pref) or (pref, file) not in paths:
                continue
            try:
                im = Image.open(paths[(pref, file)]).convert("RGBA")
            except OSError:
                continue
            if pref == "g:":  # god cards are tall: keep a square from the top
                w, h = im.size
                s = min(w, h)
                im = im.crop(((w - s) // 2, 0, (w - s) // 2 + s, s))
            tiles.append((key, im.resize((px, px), Image.LANCZOS)))
        rows = math.ceil(len(tiles) / cols)
        sheet = Image.new("RGBA", (cols * px, rows * px))
        for n, (key, im) in enumerate(tiles):
            sheet.paste(im, ((n % cols) * px, (n // cols) * px))
            index[key] = [name, n % cols, n // cols]
        sheet.save(ROOT / "assets" / "img" / f"{name}.webp", "WEBP", quality=82, method=6)
        dims[name] = [cols, rows]
        print(f"  {name}.webp: {len(tiles)} icons, {cols} x {rows}")
    return index, dims


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--no-images", action="store_true", help="keep the current sprite sheets and their positions")
    args = ap.parse_args()

    print("Fetching god stats…")
    base = json.loads(curl(RAW + "Data:Gods.json"))
    base = base.get("json", base) if isinstance(base, dict) else base
    print("Fetching item lists…")
    cats = {c: category(c) for c in ["Tier 3 items", "Starter items", "Consumable items", "Offensive items", "Defensive items", "Hybrid items", "God Specific items"]}
    print("Fetching item and god pages…")
    item_pages = contents(sorted(set(cats["Tier 3 items"] + cats["Starter items"] + cats["Consumable items"])))
    god_pages = contents(sorted({g["name"] for g in base}))

    icons = {}
    gods = parse_gods(base, god_pages, icons)
    items = parse_items(item_pages, cats, icons)

    if args.no_images:
        old = json.loads((ROOT / "data" / "data.json").read_text())
        dims = old["sheets"]
        index = {"g:" + g["n"]: g["ic"] for g in old["gods"]}
        index.update({"i:" + i["n"]: i["ic"] for i in old["items"]})
        index.update({f"a:{g['n']}:{a['slot']}": a["ic"] for g in old["gods"] for a in g["ab"]})
        index.update({f"a:{g['n']}:aspect{a['slot']}": a["ic"] for g in old["gods"] if g.get("aspect") for a in g["aspect"]["ab"]})
    else:
        print("Fetching icons and building sprite sheets…")
        index, dims = fetch_images(icons)

    for g in gods:
        g["ic"] = index.get(g["ic"])
        for a in g["ab"] + (g["aspect"]["ab"] if g["aspect"] else []):
            a["ic"] = index.get(a["ic"])
    for i in items:
        i["ic"] = index.get(i["ic"])

    write(gods, items, dims)


def write(gods, items, dims):
    """Write data.json and version.json. The version changes only when the content or the sprites change."""
    body = {"sheets": dims, "gods": gods, "items": items}
    h = hashlib.sha256(json.dumps(body, sort_keys=True).encode())
    for name in sorted(dims):
        h.update((ROOT / "assets" / "img" / f"{name}.webp").read_bytes())
    version = h.hexdigest()[:12]
    patches = Counter(g["pv"] for g in gods if g["pv"])
    out, vfile = ROOT / "data" / "data.json", ROOT / "data" / "version.json"
    old = json.loads(vfile.read_text()) if vfile.exists() else {}
    changed = old.get("version") != version
    meta = {"version": version, "patch": patches.most_common(1)[0][0] if patches else "",
            "updated": datetime.now(timezone.utc).strftime("%Y-%m-%d") if changed else old.get("updated", "")}
    out.write_text(json.dumps({"meta": meta, **body}, separators=(",", ":")))
    vfile.write_text(json.dumps(meta, indent=1) + "\n")
    print(f"Wrote {out.relative_to(ROOT)}: {len(gods)} gods, {len(items)} items, patch {meta['patch']}, "
          f"version {version} ({'changed' if changed else 'unchanged'})")


if __name__ == "__main__":
    main()
