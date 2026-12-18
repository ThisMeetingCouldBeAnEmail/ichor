/* Ichor: build and damage lab for SMITE 2. Plain script, no build step. */
{
const { PAS, BUFFS } = window.ICHOR_EFFECTS;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = n => Math.round(n).toLocaleString();
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d } catch { return d } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };

/* sprite sheets: [file, columns, rows] */
let SHEETS = {}, VER = '';
const sp = (ic, px) => {
  const size = px ? `width:${px}px;height:${px}px;` : '';
  if (!ic) return `<span class="sp" style="${size}"></span>`;
  const [f, c, r] = ic, [C, R] = SHEETS[f];
  return `<span class="sp" style="${size}background-image:url(assets/img/${f}.webp?v=${VER});background-size:${C * 100}% ${R * 100}%;background-position:${c / (C - 1) * 100}% ${r / (R - 1) * 100}%"></span>`;
};
const ROLES = ['All', 'Solo', 'Jungle', 'Mid', 'Carry', 'Support'];
const CATS = [['all', 'All'], ['o', 'Offensive'], ['d', 'Defensive'], ['h', 'Hybrid'], ['s', 'Starter']];
const CATNAME = { o: 'Offensive', d: 'Defensive', h: 'Hybrid', s: 'Starter', c: 'Consumable' };
const STAT = [['str', 'Strength'], ['int', 'Intelligence'], ['bap', 'Basic Attack Power'], ['as', 'Attack Speed', '%'], ['crit', 'Critical Chance', '%'], ['pen', 'Penetration', '%'], ['fpen', 'Penetration'], ['ls', 'Lifesteal', '%'], ['cdr', 'Cooldown Rate'], ['hp', 'Health'], ['mana', 'Mana'], ['pp', 'Physical Protection'], ['mp', 'Magical Protection'], ['echo', 'Echo'], ['path', 'Pathfinding'], ['plat', 'Plating'], ['damp', 'Dampening'], ['ten', 'Tenacity'], ['hpr', 'HP5'], ['mpr', 'MP5']];
const ABSLOTS = ['1st Ability', '2nd Ability', '3rd Ability', 'Ultimate'];
const NONE = '';
const KEY = 'ichor.v1';

let G = [], I = [], S, hist = [];
const god = n => G.find(g => g.n === n) || G[0];
const item = n => I.find(i => i.n === n);

const fresh = () => ({
  me: { god: 'Thor', lvl: 20, ranks: [5, 5, 5, 5], hits: {}, build: ['Deathbringer', "Titan's Bane", 'The Executioner', "Qin's Blade", 'Bloodforge', 'Heartseeker'] },
  tg: { god: 'Achilles', lvl: 20, build: ['Breastplate of Valor', 'Spectral Armor', NONE, NONE, NONE, NONE] },
  pv: {}, bf: {}, aspect: {}, tab: 'god', side: 'me', cat: 'all', q: '', role: 'All', aaCount: 3,
  critBase: 165, penCap: 40, asCap: 2.5, cStr: 0, cInt: 0, cAmp: 0, cPen: 0, sTaken: 0, sShred: 0, sDr: 0
});
const NUMS = ['aaCount', 'critBase', 'penCap', 'asCap', 'cStr', 'cInt', 'cAmp', 'cPen', 'sTaken', 'sShred', 'sDr'];

const aspectOn = g => !!(g.aspect && S.aspect[g.n]);
const abils = g => {
  const by = {};
  g.ab.forEach(a => { if (!by[a.slot]) by[a.slot] = a });
  if (aspectOn(g)) g.aspect.ab.forEach(a => { if (!by[a.slot]?.asp) by[a.slot] = { ...a, asp: 1 } });
  return { P: by.Passive, A: [by['1st Ability'], by['2nd Ability'], by['3rd Ability'], by.Ultimate || by['4th Ability']] };
};
const hk = (g, s, j) => g.n + '|' + (aspectOn(g) && g.aspect.ab.some(a => a.slot === s) ? 'A:' : '') + s + '|' + j;
const hits = (g, s, j, p) => { const k = hk(g, s, j); return k in S.me.hits ? S.me.hits[k] : p.h };
const pvVal = n => { const p = PAS[n], v = S.pv[n]; return v === undefined ? (p.s ? p.def : p.on ? 1 : 0) : v };
const bfVal = b => { const v = S.bf[b.id]; return v === undefined ? (b.s ? b.def : b.on ? 1 : 0) : v };
const step = (key, v, max, label) => `<div class="step"><button data-sd="${esc(key)}" data-d="-1" aria-label="Fewer ${esc(label)}">−</button><input type="number" min="0" ${max ? `max="${max}"` : ''} inputmode="numeric" data-sv="${esc(key)}" value="${v}" aria-label="${esc(label)}"><button data-sd="${esc(key)}" data-d="1" aria-label="More ${esc(label)}">+</button></div>`;

/* ---------- views ---------- */
function drawMatch() {
  const f = (side, cls, who) => { const g = god(S[side].god); return `<button class="fighter ${cls}" data-pick="${side}" aria-label="Change ${who} god, now ${esc(g.n)}">${sp(g.ic, 88)}<b>${esc(g.n)}</b><span>${who} · level ${S[side].lvl}</span></button>` };
  $('match').innerHTML = f('me', '', 'You') + '<span class="vs" aria-hidden="true">vs</span>' + f('tg', 'foe', 'Enemy');
}
function drawTabs() {
  document.querySelectorAll('[role=tab]').forEach(t => { const on = t.dataset.tab === S.tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1 });
  document.querySelectorAll('[role=tabpanel]').forEach(p => p.hidden = p.id !== 'p-' + S.tab);
  $('nItems').textContent = S.me.build.filter(item).length + '/6';
  const on = [...new Set(S.me.build)].filter(n => PAS[n] && pvVal(n)).length + BUFFS.filter(bfVal).length;
  $('nFx').textContent = on ? on + ' on' : '';
}
function drawGod() {
  const g = god(S.me.god);
  $('godHead').innerHTML = `${sp(g.ic, 72)}<div class="grow"><b>${esc(g.n)}</b><span class="note">${esc(g.ti)} · ${esc(g.ro.join(', '))} · ${g.mel ? 'Melee' : 'Ranged'}, ${g.t === 'p' ? 'physical' : 'magical'} basic attacks</span></div><button class="btn" data-pick="me">Change god</button>`;
  $('aspect').innerHTML = g.aspect ? `<label class="asp"><input type="checkbox" id="aspOn" ${aspectOn(g) ? 'checked' : ''}><span><b>${esc(g.aspect.n)}</b>${esc(g.aspect.d)}</span></label>` : '';
  $('lvl').value = S.me.lvl; $('lvlOut').textContent = S.me.lvl;
  const { P, A } = abils(g);
  const part = (a, s, j, p) => `<div class="pt"><div class="n"><span class="${p.t === 'm' ? 'mg' : 'ph'}">${esc(p.l)}</span><small>${p.r.map(fmt).join(' / ')}${p.s ? ` + ${p.s}% Str` : ''}${p.i ? ` + ${p.i}% Int` : ''}</small></div>${step(hk(g, s, j), hits(g, s, j, p), 0, a.n + ' ' + p.l + ' hits')}<em data-pd="${esc(hk(g, s, j))}">0</em></div>`;
  const row = (a, i, s) => !a ? '' : `<div class="ab">${sp(a.ic, 52)}<div class="nm">${esc(a.n)}<small>${s === 'Passive' ? 'Passive' : s}${a.asp ? ' · Aspect' : ''}</small></div>
${i >= 0 ? `<div class="pips" role="group" aria-label="${esc(a.n)} rank">${[1, 2, 3, 4, 5].map(r => `<button data-ab="${i}" data-r="${r}" aria-pressed="${r <= S.me.ranks[i]}" aria-label="Rank ${r}"></button>`).join('')}</div>` : '<span></span>'}
<p class="desc">${esc(a.d)}</p>
<div class="parts">${a.p.length ? a.p.map((p, j) => part(a, s, j, p)).join('') : '<span class="note">No direct damage.</span>'}</div></div>`;
  $('abil').innerHTML = row(P, -1, 'Passive') + A.map((a, i) => row(a, i, ABSLOTS[i])).join('');
  $('aaCount').value = S.aaCount;
}
function slotsHTML(side) {
  return S[side].build.map((n, s) => { const it = item(n);
    return it ? `<button class="slot full" data-side="${side}" data-slot="${s}" aria-label="Sell ${esc(it.n)}" title="${esc(it.n)}">${sp(it.ic)}<span class="x" aria-hidden="true">✕</span></button>`
      : `<button class="slot" data-side="${side}" data-slot="${s}" aria-label="Empty slot ${s + 1}, open the shop">${s + 1}</button>` }).join('');
}
const match = (it, q) => !q || it.n.toLowerCase().includes(q) || STAT.some(([k, l]) => it[k] && l.toLowerCase().includes(q)) || (q === 'crit' && it.crit) || (q === 'pen' && (it.pen || it.fpen)) || it.pa.toLowerCase().includes(q);
function drawShop() {
  $('forMe').setAttribute('aria-pressed', S.side === 'me'); $('forTg').setAttribute('aria-pressed', S.side === 'tg');
  $('slots').innerHTML = slotsHTML(S.side);
  $('undo').disabled = !hist.length;
  $('cats').innerHTML = CATS.map(([k, l]) => `<button class="chip" data-cat="${k}" aria-pressed="${S.cat === k}">${l}</button>`).join('');
  const own = S[S.side].build, q = S.q.trim().toLowerCase();
  const list = I.map((it, i) => [it, i]).filter(([it]) => it.cat !== 'c' && (S.cat === 'all' || it.cat === S.cat) && match(it, q)).sort((a, b) => a[0].cost - b[0].cost || a[0].n.localeCompare(b[0].n));
  $('shop').innerHTML = list.map(([it, i]) => `<button class="it" data-buy="${i}" aria-disabled="${own.includes(it.n)}">${sp(it.ic, 52)}<span>${esc(it.n)}</span><span class="c">${fmt(it.cost)}</span></button>`).join('') || '<p class="note">No items match your search.</p>';
  if (!$('detail').dataset.n) detail(item(own.find(item)) || list[0]?.[0]);
}
function detail(it, note = '') {
  const d = $('detail');
  if (!it) { d.innerHTML = '<p class="note">Point at an item to see what it does.</p>'; return }
  d.dataset.n = it.n;
  const owned = S[S.side].build.includes(it.n);
  d.innerHTML = `<div class="head">${sp(it.ic, 56)}<div class="grow"><h3>${esc(it.n)}</h3><span class="note">${esc(CATNAME[it.cat])} · ${fmt(it.cost)} gold</span></div></div>
<ul>${STAT.filter(([k]) => it[k]).map(([k, l, u]) => `<li>+${it[k]}${u || ''} ${l}</li>`).join('')}${it.adS ? `<li>+${it.adS} Strength or +${it.adI} Intelligence</li>` : ''}</ul>
${it.pa ? `<p class="pass"><b>Passive.</b> ${esc(it.pa)}</p>` : ''}${it.ac ? `<p class="pass"><b>Active.</b> ${esc(it.ac)}</p>` : ''}
${PAS[it.n] ? '<p class="note">Counted in the damage. Adjust it under Effects.</p>' : it.pa || it.ac ? '<p class="note">This effect isn\'t counted in the damage.</p>' : ''}
${note ? `<p class="note" style="color:var(--gold2)">${esc(note)}</p>` : ''}
<button class="btn ${owned ? 'ghost' : 'pri'}" data-act="${owned ? 'sell' : 'buy'}" data-n="${esc(it.n)}">${owned ? 'Sell' : 'Buy'} for ${S.side === 'me' ? 'you' : 'the enemy'}</button>`;
}
function drawFx() {
  const own = [...new Set(S.me.build.filter(item))];
  const ctl = (key, p, v, kind, label) => p.s ? step(kind + ':' + key, v, p.s, label) : `<input type="checkbox" ${v ? 'checked' : ''} data-sv="${esc(kind + ':' + key)}" aria-label="${esc(label)}">`;
  const counted = own.filter(n => PAS[n]), skipped = own.filter(n => !PAS[n] && (item(n).pa || item(n).ac));
  $('passives').innerHTML = (counted.length ? counted.map(n => { const p = PAS[n], v = pvVal(n); return `<div class="pv${v ? '' : ' off'}">${sp(item(n).ic, 40)}<div><b>${esc(n)}</b><span>${esc(p.lbl)}</span></div>${ctl(n, p, v, 'pv', n)}</div>` }).join('') : '<p class="note">No item in your build has a passive Ichor counts yet.</p>')
    + (skipped.length ? `<p class="note" style="margin-top:8px">Not counted: ${skipped.map(esc).join(', ')}.</p>` : '');
  $('buffs').innerHTML = BUFFS.map(b => { const v = bfVal(b), ic = b.item ? item(b.item)?.ic : null; return `<div class="pv${v ? '' : ' off'}">${ic ? sp(ic, 40) : '<span class="ph0" aria-hidden="true">✦</span>'}<div><b>${esc(b.n)}</b><span>${esc(b.lbl)}</span></div>${ctl(b.id, b, v, 'bf', b.n)}</div>` }).join('');
}
function drawFoe() {
  const g = god(S.tg.god);
  $('foeHead').innerHTML = `${sp(g.ic, 72)}<div class="grow"><b>${esc(g.n)}</b><span class="note">${esc(g.ti)} · ${esc(g.ro.join(', '))}</span></div><button class="btn" data-pick="tg">Change enemy</button>`;
  $('tgLvl').value = S.tg.lvl; $('tgLvlOut').textContent = S.tg.lvl;
  $('tgSlots').innerHTML = slotsHTML('tg');
}
function drawPicker() {
  const side = $('picker').dataset.side || 'me', cur = S[side].god, q = $('gq').value.trim().toLowerCase();
  $('pickTitle').textContent = side === 'me' ? 'Choose your god' : 'Choose the enemy';
  $('roles').innerHTML = ROLES.map(r => `<button class="chip" data-role="${r}" aria-pressed="${S.role === r}">${r}</button>`).join('');
  $('roster').innerHTML = G.filter(g => (S.role === 'All' || g.ro.includes(S.role)) && g.n.toLowerCase().includes(q))
    .map(g => `<button class="gd" data-god="${esc(g.n)}" aria-current="${g.n === cur}" title="${esc(g.ti)}">${sp(g.ic, 68)}${esc(g.n)}</button>`).join('') || '<p class="note">No gods match.</p>';
}
function drawAll() {
  drawMatch(); drawTabs(); drawGod(); drawShop(); drawFx(); drawFoe();
  NUMS.forEach(k => $(k).value = S[k]); $('q').value = S.q;
  calc();
}

/* ---------- damage model ---------- */
function enemy() {
  const g = god(S.tg.god), L = S.tg.lvl - 1, t = { hp: 0, pp: 0, mp: 0 };
  S.tg.build.forEach(n => { const it = item(n); if (it) { t.hp += it.hp || 0; t.pp += it.pp || 0; t.mp += it.mp || 0 } });
  return { base: g.hp[L], ihp: t.hp, hp: g.hp[L] + t.hp, p: g.pp[L] + t.pp, m: g.mp[L] + t.mp };
}
function stats(names) {
  const g = god(S.me.god), lvl = S.me.lvl;
  const t = { str: 0, int: 0, bap: 0, as: 0, crit: 0, pen: 0, fpen: 0, ls: 0, cdr: 0, hp: 0, mana: 0, pp: 0, mp: 0, critD: 0, shred: 0, flatShredP: 0, taken: 0, aaPen: 0, aaAmp: 0, ad: 0, shatter: 0, talaria: 0, barbed: 0 };
  const its = names.map(item).filter(Boolean);
  its.forEach(it => { for (const k in t) if (typeof it[k] === 'number') t[k] += it[k] });
  const useInt = t.int > t.str || (t.int === t.str && g.t === 'm');
  its.forEach(it => { if (it.adS) { useInt ? t.int += it.adI : t.str += it.adS } });
  Object.assign(t, { iStr: t.str, iInt: t.int, iMana: t.mana, iBap: t.bap, iPP: t.pp, iMP: t.mp });
  const c = { lvl, useInt, g };
  BUFFS.forEach(b => { const v = bfVal(b); if (v) b.stat(t, c, v) });
  t.str += S.cStr; t.int += S.cInt; t.pen += S.cPen;
  for (const late of [0, 1, 2]) its.forEach(it => { const p = PAS[it.n]; if (p && p.stat && (p.late || 0) === late) { const v = pvVal(it.n); if (v) p.stat(t, v, c) } });
  return t;
}
function sim(names) {
  const g = god(S.me.god), L = S.me.lvl - 1, t = stats(names), e = enemy();
  const ad = g.pw[L] + t.bap + t.ad;
  const as = Math.min(S.asCap, g.as * (1 + (g.asp[L] + t.as) / 100));
  const amp = (1 + t.taken / 100 + S.sTaken / 100 + S.cAmp / 100) * (1 - S.sDr / 100);
  const mit = (ty, extraPen = 0) => {
    if (ty === 't') return { eff: 0, mult: amp };
    const prot = Math.max(0, (ty === 'p' ? e.p : e.m) * (1 - Math.min(100, t.shred + S.sShred) / 100) - (ty === 'p' ? t.flatShredP : 0));
    const pen = Math.min(100, Math.min(S.penCap, t.pen) + extraPen);
    const eff = Math.max(0, prot * (1 - pen / 100) - t.fpen);
    return { eff, mult: 100 / (100 + eff) * amp };
  };
  const aaRaw = (g.ba[0] * t.str + g.ba[1] * t.int) / 100 + ad;
  const aaM = mit(g.t, t.aaPen).mult * (1 + t.aaAmp / 100);
  const crit = Math.min(100, t.crit) / 100, cm = (S.critBase + t.critD) / 100;
  const barbed = 1 + t.barbed * (8 + Math.floor(t.ls / 10)) / 100;
  const rows = [], pd = {}; let combo = 0, nAb = 0, first = true;
  const { P, A } = abils(g);
  A.forEach((a, i) => {
    if (!a || !S.me.ranks[i]) return; const r = S.me.ranks[i]; let used = false;
    const sh = t.shatter && first ? 20 : 0, tal = t.talaria && i < 3 && first ? 1.1 : 1;
    a.p.forEach((p, j) => {
      const h = hits(g, ABSLOTS[i], j, p); if (!h) return; used = true;
      const raw = p.r[r - 1] + t.str * p.s / 100 + t.int * p.i / 100, per = raw * mit(p.t, sh).mult * tal * barbed, tot = per * h;
      pd[hk(g, ABSLOTS[i], j)] = tot; combo += tot; rows.push({ n: a.n + (a.p.length > 1 ? ' · ' + p.l : ''), per, h, tot, ty: p.t, ic: a.ic });
    });
    if (used) { nAb++; first = false }
  });
  P?.p.forEach((p, j) => {
    const h = hits(g, 'Passive', j, p); if (!h) return;
    const raw = p.r[Math.min(4, Math.floor(L / 4))] + t.str * p.s / 100 + t.int * p.i / 100, per = raw * mit(p.t).mult, tot = per * h;
    pd[hk(g, 'Passive', j)] = tot; combo += tot; rows.push({ n: P.n, per, h, tot, ty: p.t, ic: P.ic });
  });
  const nAA = S.aaCount, aaHit = aaRaw * aaM * barbed, aaExp = aaHit * (1 + crit * (cm - 1));
  let procAA = 0; const c = { t, e, g, lvl: S.me.lvl, nAb, nAA, aaRaw, ad, as };
  [...new Set(names)].filter(n => PAS[n] && PAS[n].dmg).forEach(n => {
    const v = pvVal(n); if (!v) return;
    PAS[n].dmg(c, v).forEach(d => {
      const per = d.per * mit(d.ty, d.onAA && d.ty === g.t ? t.aaPen : 0).mult;
      const h = d.onAA ? Math.floor(nAA * d.onAA + 1e-9) : d.perAb ? nAb : d.hits;
      if (d.onAA) procAA += per * d.onAA;
      if (h > 0) { rows.push({ n: d.n, per, h, tot: per * h, ty: d.ty, ic: item(n).ic }); combo += per * h }
    });
  });
  combo += aaExp * nAA;
  if (nAA) rows.push({ n: 'Basic attacks', per: aaExp, h: nAA, tot: aaExp * nAA, ty: g.t, ic: null });
  return { t, as, ad, aaHit, aaCrit: aaHit * cm, dps: (aaExp + procAA) * as, combo, rows, pd, e, eff: { p: mit('p').eff, m: mit('m').eff } };
}
const gold = b => b.reduce((s, n) => s + (item(n)?.cost || 0), 0);
function bars(list, cls) {
  const mx = Math.max(1, ...list.map(x => x.v));
  return list.map(x => `<div class="bar">${x.ic ? sp(x.ic, 26) : `<span class="sp" style="width:26px;height:26px;display:grid;place-items:center;color:var(--gold)">⚔</span>`}<span class="lbl">${esc(x.n)}${x.h > 1 ? ` <small>×${x.h}</small>` : ''}</span><em>${x.sign && x.v >= 0 ? '+' : ''}${fmt(x.v)}</em><i class="${x.ty || ''}" style="width:${Math.max(0, x.v / mx * 100)}%"></i></div>`).join('');
}
function calc() {
  const r = sim(S.me.build), t = r.t, e = r.e;
  const ttk = r.dps > 0 ? (e.hp / r.dps).toFixed(1) + 's' : '–';
  $('kCombo').textContent = $('mCombo').textContent = fmt(r.combo);
  $('kDps').textContent = $('mDps').textContent = fmt(r.dps);
  $('kTtk').textContent = $('mTtk').textContent = ttk;
  $('kPct').textContent = Math.round(r.combo / e.hp * 100) + '%';
  $('kGold').textContent = fmt(gold(S.me.build));
  document.querySelectorAll('[data-pd]').forEach(el => el.textContent = fmt(r.pd[el.dataset.pd] || 0));
  $('brk').innerHTML = bars(r.rows.slice().sort((a, b) => b.tot - a.tot).map(x => ({ n: x.n, v: x.tot, h: x.h, ty: x.ty, ic: x.ic }))) || '<p class="note">Set some ability hits or basic attacks.</p>';
  const c = S.me.build.map((n, s) => item(n) ? { n, v: r.combo - sim(S.me.build.map((b, j) => j === s ? NONE : b)).combo, ic: item(n).ic, sign: 1 } : null).filter(Boolean).sort((a, b) => b.v - a.v);
  $('contrib').innerHTML = c.length ? bars(c) : '<p class="note">Buy some items to see what each one adds.</p>';
  const box = (id, a) => $(id).innerHTML = a.map(([l, v]) => `<div><span>${l}</span><b>${esc(v)}</b></div>`).join('');
  box('stats', [['Strength', fmt(t.str)], ['Intelligence', fmt(t.int)], ['Attack Damage', fmt(r.ad)], ['Attacks per second', r.as.toFixed(2)], ['Crit chance', Math.min(100, t.crit) + '%'], ['Penetration', Math.round(Math.min(S.penCap, t.pen)) + '%' + (t.fpen ? ' + ' + t.fpen : '')], ['Basic hit', fmt(r.aaHit)], ['Basic crit', fmt(r.aaCrit)], ['Cooldown rate', t.cdr], ['Lifesteal', t.ls + '%']]);
  box('tgStats', [['Health', fmt(e.hp)], ['Gold spent', fmt(gold(S.tg.build))], ['Physical prots', fmt(e.p)], ['Magical prots', fmt(e.m)], ['Physical after your pen', fmt(r.eff.p)], ['Magical after your pen', fmt(r.eff.m)]]);
  drawTabs();
  save(KEY, S);
}

/* ---------- actions ---------- */
let toastT;
function toast(msg) { $('toastMsg').textContent = msg; $('toast').hidden = false; $('toastUndo').hidden = !hist.length; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 4000) }
function remember() { hist.push(JSON.stringify({ me: S.me.build, tg: S.tg.build })); if (hist.length > 50) hist.shift() }
function undo() { const h = hist.pop(); if (!h) return; const b = JSON.parse(h); S.me.build = b.me; S.tg.build = b.tg; $('toast').hidden = true; afterBuild() }
function afterBuild() { drawShop(); drawFoe(); drawFx(); calc() }
function buy(it) {
  const bl = S[S.side].build, k = bl.indexOf(NONE);
  if (bl.includes(it.n)) return detail(it, 'Already in this build.');
  if (it.cat === 's' && bl.some(n => item(n)?.cat === 's')) return detail(it, 'A build can only have one starter item.');
  if (k < 0) return detail(it, 'The build is full. Sell an item first.');
  remember(); bl[k] = it.n; afterBuild(); detail(it); toast(`Bought ${it.n}`);
}
function sell(side, s) { const n = S[side].build[s]; if (!item(n)) return; remember(); S[side].build[s] = NONE; afterBuild(); toast(`Sold ${n}`) }
function openPicker(side) { const d = $('picker'); d.dataset.side = side; $('gq').value = ''; drawPicker(); d.showModal(); $('gq').focus() }
function setTab(t) { S.tab = t; drawTabs(); save(KEY, S) }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) setTab(d.tab);
  else if (d.pick) openPicker(d.pick);
  else if (d.god) { const side = $('picker').dataset.side; S[side].god = d.god; $('picker').close(); drawMatch(); side === 'me' ? drawGod() : drawFoe(); calc() }
  else if (d.role) { S.role = d.role; drawPicker() }
  else if (d.ab) { const i = +d.ab, r = +d.r; S.me.ranks[i] = S.me.ranks[i] === r && r === 1 ? 0 : r; drawGod(); calc() }
  else if (d.cat) { S.cat = d.cat; drawShop() }
  else if (d.buy != null) buy(I[+d.buy]);
  else if (d.act === 'buy') buy(item(d.n));
  else if (d.act === 'sell') sell(S.side, S[S.side].build.indexOf(d.n));
  else if (d.slot != null) { if (item(S[d.side].build[+d.slot])) sell(d.side, +d.slot); else { S.side = d.side; setTab('items'); drawShop(); $('q').focus() } }
  else if (d.sd != null) { const inp = b.parentElement.querySelector('input'); inp.value = Math.max(0, Math.min(+inp.max || 999, (+inp.value || 0) + +d.d)); inp.dispatchEvent(new Event('input', { bubbles: true })) }
  else if (d.step) { const inp = $(d.step); inp.value = Math.max(0, (+inp.value || 0) + +d.d); inp.dispatchEvent(new Event('input', { bubbles: true })) }
});
$('tabs').addEventListener('keydown', e => {
  const order = ['god', 'items', 'fx', 'foe'], i = order.indexOf(S.tab);
  const n = e.key === 'ArrowRight' ? (i + 1) % 4 : e.key === 'ArrowLeft' ? (i + 3) % 4 : -1;
  if (n >= 0) { setTab(order[n]); $('t-' + order[n]).focus(); e.preventDefault() }
});
const hover = e => { const b = e.target.closest('[data-buy]'); if (b && $('detail').dataset.n !== I[+b.dataset.buy].n) detail(I[+b.dataset.buy]) };
$('shop').addEventListener('pointerover', hover); $('shop').addEventListener('focusin', hover);
$('forMe').onclick = () => { S.side = 'me'; $('detail').dataset.n = ''; drawShop() };
$('forTg').onclick = () => { S.side = 'tg'; $('detail').dataset.n = ''; drawShop() };
$('shopFoe').onclick = () => { S.side = 'tg'; setTab('items'); $('detail').dataset.n = ''; drawShop() };
$('undo').onclick = undo; $('toastUndo').onclick = undo;
$('clear').onclick = () => { if (!S[S.side].build.some(item)) return; remember(); S[S.side].build = S[S.side].build.map(() => NONE); afterBuild(); toast('Sold every item') };
$('reset').onclick = () => { remember(); const keep = hist; S = fresh(); hist = keep; drawAll(); toast('Started over') };
$('pickClose').onclick = () => $('picker').close();
$('picker').addEventListener('click', e => { if (e.target === $('picker')) $('picker').close() });
$('gq').oninput = drawPicker;
$('aspect').addEventListener('change', e => { const g = god(S.me.god); S.aspect[g.n] = e.target.checked ? 1 : 0; drawGod(); calc() });
$('lvl').oninput = e => { S.me.lvl = +e.target.value; $('lvlOut').textContent = S.me.lvl; drawMatch(); calc() };
$('tgLvl').oninput = e => { S.tg.lvl = +e.target.value; $('tgLvlOut').textContent = S.tg.lvl; drawMatch(); calc() };
$('q').oninput = e => { S.q = e.target.value; drawShop() };
NUMS.forEach(k => $(k).addEventListener('input', e => { S[k] = +e.target.value || 0; calc() }));
document.addEventListener('input', e => {
  const x = e.target, k = x.dataset.sv; if (k == null) return;
  const v = x.type === 'checkbox' ? (x.checked ? 1 : 0) : Math.max(0, Math.min(+x.max || 999, +x.value || 0));
  if (k.startsWith('pv:')) S.pv[k.slice(3)] = v;
  else if (k.startsWith('bf:')) S.bf[k.slice(3)] = v;
  else S.me.hits[k] = v;
  x.closest('.pv')?.classList.toggle('off', !v);
  calc();
});

/* ---------- new game data ----------
   The auto-update workflow redeploys the site after a patch. Open pages check version.json
   every 15 minutes and when the tab comes back into view, and offer a reload. */
function watchForUpdates() {
  let shown = false;
  const check = () => {
    if (shown || !VER || document.hidden) return;
    fetch('data/version.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(v => {
      if (!v || !v.version || v.version === VER) return;
      shown = true;
      $('newData').textContent = v.patch ? `Game data for patch ${v.patch} is ready.` : 'New game data is ready.';
      $('upd').hidden = false;
    }).catch(() => {});
  };
  setInterval(check, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', check);
}
$('updReload').onclick = () => location.reload();
$('updLater').onclick = () => $('upd').hidden = true;

/* ---------- start ---------- */
const start = d => {
  S = Object.assign(fresh(), load(KEY, null) || load('s2v3', {}), d && d.me ? d : {}); /* s2v3: saved by the earlier version */
  S.aspect = S.aspect || {};
  if (!G.some(g => g.n === S.me.god)) S.me.god = 'Thor';
  if (!G.some(g => g.n === S.tg.god)) S.tg.god = 'Achilles';
  ['me', 'tg'].forEach(s => S[s].build = (S[s].build || []).concat(Array(6).fill(NONE)).slice(0, 6).map(n => item(n) ? n : NONE));
  $('load').remove(); document.querySelector('main').hidden = false;
  drawAll();
};
fetch('data/data.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw 0; return r.json() }).then(D => {
  const meta = D.meta || {}; VER = meta.version || '';
  if (meta.updated) $('updated').textContent = ', updated ' + new Date(meta.updated + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  watchForUpdates();
  SHEETS = D.sheets; G = D.gods.sort((a, b) => a.n.localeCompare(b.n)); I = D.items;
  const pv = meta.patch || G.find(g => g.pv)?.pv; if (pv) $('patch').textContent = pv;
  const h = window.claude?.hot; h?.snapshot(() => S);
  h?.ready ? h.ready(start) : start(h?.data);
}).catch(() => { $('load').textContent = 'The god and item data could not load. Reload the page to try again.' });
}
