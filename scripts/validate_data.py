"""Check data/data.json before it goes live. Exits with status 1 and a list of problems if anything looks wrong.

Usage:
    python scripts/validate_data.py                     # check the data on its own
    python scripts/validate_data.py --against old.json  # also compare with the data that is live now
"""
import argparse, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
# Gods and items the default build and the damage model rely on.
MUST_GODS = ["Thor", "Achilles", "Zeus", "Neith"]
MUST_ITEMS = ["Deathbringer", "Titan's Bane", "The Executioner", "Qin's Blade", "Bloodforge", "Heartseeker",
              "Breastplate of Valor", "Spectral Armor", "Elixir of Strength", "Elixir of Intelligence"]


def check(d, old=None):
    bad = []
    gods, items, sheets = d.get("gods", []), d.get("items", []), d.get("sheets", {})
    if len(gods) < 80:
        bad.append(f"only {len(gods)} gods")
    if len(items) < 140:
        bad.append(f"only {len(items)} items")
    names = {g["n"] for g in gods}
    inames = {i["n"] for i in items}
    bad += [f"god missing: {n}" for n in MUST_GODS if n not in names]
    bad += [f"item missing: {n}" for n in MUST_ITEMS if n not in inames]

    def icon_ok(ic):
        if not ic:
            return True
        f, c, r = ic
        return f in sheets and 0 <= c < sheets[f][0] and 0 <= r < sheets[f][1]

    for g in gods:
        for k in ("hp", "pw", "pp", "mp", "asp"):
            v = g.get(k)
            if not isinstance(v, list) or len(v) != 20 or not all(isinstance(x, (int, float)) for x in v):
                bad.append(f"{g['n']}: {k} is not 20 numbers")
        if not 0.5 <= g.get("as", 0) <= 1.5:
            bad.append(f"{g['n']}: base attack speed {g.get('as')}")
        if not (300 <= g["hp"][0] <= 1200 and g["hp"][19] > g["hp"][0]):
            bad.append(f"{g['n']}: health {g['hp'][0]} to {g['hp'][19]}")
        slots = {a["slot"] for a in g["ab"]}
        if not {"1st Ability", "2nd Ability", "3rd Ability"} <= slots:
            bad.append(f"{g['n']}: abilities missing ({sorted(slots)})")
        if not any(p for a in g["ab"] for p in a["p"]):
            bad.append(f"{g['n']}: no ability deals damage")
        for a in g["ab"] + (g["aspect"]["ab"] if g.get("aspect") else []):
            for p in a["p"]:
                if len(p["r"]) != 5 or any(x < 0 or x > 5000 for x in p["r"]) or not 0 <= p["s"] <= 500 or not 0 <= p["i"] <= 500:
                    bad.append(f"{g['n']} {a['n']}: odd numbers {p}")
            if not icon_ok(a.get("ic")):
                bad.append(f"{g['n']} {a['n']}: icon outside the sprite sheet")
        if not g.get("ic") or not icon_ok(g["ic"]):
            bad.append(f"{g['n']}: portrait missing")
    for i in items:
        if not isinstance(i.get("cost"), int) or i["cost"] < 0 or i["cost"] > 10000:
            bad.append(f"{i['n']}: cost {i.get('cost')}")
        if not i.get("ic") or not icon_ok(i["ic"]):
            bad.append(f"{i['n']}: icon missing")

    if old:
        og, oi = {g["n"] for g in old["gods"]}, {i["n"] for i in old["items"]}
        gone_g, gone_i = og - names, oi - inames
        # A patch can remove a few items; losing many at once means the wiki changed shape.
        if len(gone_g) > 2:
            bad.append(f"{len(gone_g)} gods disappeared: {sorted(gone_g)}")
        if len(gone_i) > 12:
            bad.append(f"{len(gone_i)} items disappeared: {sorted(gone_i)[:20]}")
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--against", help="data.json that is live now")
    args = ap.parse_args()
    d = json.loads((ROOT / "data" / "data.json").read_text())
    old = json.loads(pathlib.Path(args.against).read_text()) if args.against else None
    bad = check(d, old)
    if bad:
        print(f"{len(bad)} problem(s) found:")
        for b in bad[:60]:
            print(" -", b)
        sys.exit(1)
    print(f"Data looks good: {len(d['gods'])} gods, {len(d['items'])} items, patch {d.get('meta', {}).get('patch')}")


if __name__ == "__main__":
    main()
