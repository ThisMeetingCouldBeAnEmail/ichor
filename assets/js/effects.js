/* Ichor: item passives, buffs and elixirs the damage model counts.
 *
 * Each passive has a label and either
 *   on: 1|0   a switch, on or off by default, or
 *   s: max    a stack count, with def as the default count.
 * stat(t, v, c)  changes your stats (t). v is the switch or stack value. c has lvl, useInt and g (your god).
 *   late: 1 runs after other stat changes, late: 2 runs last (percent boosts).
 * dmg(c, v)      returns extra damage sources: [{n, per, ty, onAA | perAb | hits}]
 *   ty: 'p' physical, 'm' magical, 't' true damage
 *   onAA: share of basic attacks it fires on (1 = every attack)
 *   perAb: fires once per ability used, hits: fixed number of times in the combo
 * Values follow the item text on the SMITE 2 Wiki.
 */
window.ICHOR_EFFECTS = (() => {
  const PAS = {
    'Rod of Tahuti': { lbl: '+25% of your item Intelligence', on: 1, stat: t => { t.int += t.iInt * .25 } },
    'Book of Thoth': { lbl: 'Evolved with 50 mana stacks: +Int equal to 7% of item mana', on: 1, stat: (t, v) => { if (v) { t.mana += 500; t.int += t.iMana * .07 } else t.int += t.iMana * .05 } },
    'Transcendence': { lbl: 'Evolved with 50 mana stacks: +600 mana, +10 pen; +Str equal to 3% of item mana', on: 1, stat: (t, v) => { if (v) { t.mana += 600; t.fpen += 10 } t.str += t.iMana * .03 } },
    'Deathbringer': { lbl: '+35% critical strike damage', on: 1, stat: t => { t.critD += 35 } },
    "Titan's Bane": { lbl: 'Shattering: your first ability gets +20% pen, past the cap', on: 1, stat: t => { t.shatter = 1 } },
    'Obsidian Shard': { lbl: 'Shattering: your first ability gets +20% pen, past the cap', on: 1, stat: t => { t.shatter = 1 } },
    'Dominance': { lbl: 'Basic attacks get +20% pen, past the cap', on: 1, stat: t => { t.aaPen += 20 } },
    'The Executioner': { lbl: 'Piercing stacks on the enemy, 7% protections each', s: 4, def: 4, stat: (t, v) => { t.shred += 7 * v } },
    'Avenging Blade': { lbl: 'Debuff stacks on the enemy, 3.5% protections each', s: 3, def: 3, stat: (t, v) => { t.shred += 3.5 * v } },
    'Oath-Sworn Spear': { lbl: 'Physical protections removed (6, up to 20 with kills)', s: 20, def: 6, stat: (t, v) => { t.flatShredP += v } },
    'Spear of the Magus': { lbl: 'Enemy is marked and takes +5% damage', on: 1, stat: t => { t.taken += 5 } },
    'Rage': { lbl: 'God kills or assists: +4% crit each, +10% more at 5', s: 5, def: 0, stat: (t, v) => { t.crit += 4 * v + (v >= 5 ? 10 : 0) } },
    'Doom Orb': { lbl: 'Stacks, +8 Intelligence each', s: 5, def: 5, stat: (t, v) => { t.int += 8 * v } },
    'Necronomicon': { lbl: 'Kill stacks, +30 Intelligence each', s: 6, def: 0, stat: (t, v) => { t.int += 30 * v } },
    "Devourer's Gauntlet": { lbl: 'Stacks (75 is full: +10 Str and +5 pen more)', s: 75, def: 75, stat: (t, v) => { t.str += .4 * v + (v >= 75 ? 10 : 0); if (v >= 75) t.fpen += 5 } },
    "Bancroft's Talon": { lbl: 'At 40% health or less: +60 Intelligence', on: 0, stat: t => { t.int += 60 } },
    'Bracer of The Abyss': { lbl: 'Stacks, +8 Attack Damage each', s: 8, def: 8, stat: (t, v) => { t.ad += 8 * v } },
    'Nimble Ring': { lbl: '+1 Attack Damage and +1% attack speed per 10 Intelligence', on: 1, late: 1, stat: t => { const k = Math.floor(t.int / 10); t.ad += k; t.as += k } },
    'Brawler’s Beat Stick': { lbl: 'In-combat stacks, +2% Str and Int each', s: 5, def: 5, late: 1, stat: (t, v) => { t.str *= 1 + .02 * v; t.int *= 1 + .02 * v } },
    "Shifter's Shield": { lbl: 'Above 75% health: +30 Str or +40 Int', on: 1, stat: (t, v, c) => { if (c.useInt) t.int += 40; else t.str += 30 } },
    "Triton's Conch": { lbl: 'Aura: +Str and +Int that grow with level', on: 1, stat: (t, v, c) => { t.str += 5 + .5 * c.lvl; t.int += 5 + c.lvl } },
    'Toxic Blade': { lbl: 'Attack speed stacks, +7% each', s: 3, def: 3, stat: (t, v) => { t.as += 7 * v } },
    'Demon Blade': { lbl: 'After a crit: +35% attack speed', on: 0, stat: t => { t.as += 35 } },
    'Riptalon': { lbl: 'Below 50% health: attacks deal +25% damage', on: 0, stat: t => { t.aaAmp += 25 } },
    'Blood-Bound Book': { lbl: 'While shielded: +10% pen', on: 0, stat: t => { t.pen += 10 } },
    "Avatar's Parashu": { lbl: 'Active: +25% Strength', on: 0, late: 2, stat: t => { t.str *= 1.25 } },
    "Dreamer's Idol": { lbl: 'Active: +25% Intelligence', on: 0, late: 2, stat: t => { t.int *= 1.25 } },
    'Death Metal': { lbl: 'Active: Int turns into 66% as much Strength, +25% crit', on: 0, late: 2, stat: t => { t.str += t.int * .66; t.int = 0; t.crit += 25 } },
    'Dagger of Frenzy': { lbl: 'Active: +Attack Damage and attack speed that grow with level', on: 0, stat: (t, v, c) => { t.ad += 10 + 4 * c.lvl; t.as += 20 + c.lvl } },
    "Mercury's Talaria": { lbl: 'Stored energy: your first non-ultimate ability deals +10%', on: 1, stat: t => { t.talaria = 1 } },
    'Barbed Carver': { lbl: 'Jagged Wounds stacks, +8% damage each (+1% per 10% lifesteal)', s: 3, def: 3, stat: (t, v) => { t.barbed = v } },

    "Qin's Blade": { lbl: 'Attacks: +2% base health and +5% item health (+1% each per 60 item Str + Basic Attack Power)', on: 1,
      dmg: c => { const b = Math.floor((c.t.iStr + c.t.iBap) / 60); return [{ n: "Qin's Blade", per: c.e.base * (2 + b) / 100 + c.e.ihp * (5 + b) / 100, ty: 'p', onAA: 1 }] } },
    'Soul Reaver': { lbl: 'Each ability: +1.2% base and +3% item health (+0.5% per 80 item Int)', on: 1,
      dmg: c => { const b = .5 * Math.floor(c.t.iInt / 80); return [{ n: 'Soul Reaver', per: c.e.base * (1.2 + b) / 100 + c.e.ihp * (3 + b) / 100, ty: 'm', perAb: 1 }] } },
    'Heartseeker': { lbl: 'Each ability: 2% of your Strength as a % of max health', on: 1, dmg: c => [{ n: 'Heartseeker', per: c.e.hp * c.t.str * .02 / 100, ty: 'p', perAb: 1 }] },
    'The Crusher': { lbl: 'Each ability: +35% Strength', on: 1, dmg: c => [{ n: 'The Crusher', per: c.t.str * .35, ty: 'p', perAb: 1 }] },
    'Divine Ruin': { lbl: 'Chain Lightning once: 40 + 20% Int', on: 1, dmg: c => [{ n: 'Divine Ruin', per: 40 + c.t.int * .2, ty: 'm', hits: 1 }] },
    'Ancient Signet': { lbl: 'Once: 20 + 12 per level', on: 1, dmg: c => [{ n: 'Ancient Signet', per: 20 + 12 * c.lvl, ty: 'm', hits: 1 }] },
    'Soul Gem': { lbl: 'Every third ability: +40% Int', on: 1, dmg: c => [{ n: 'Soul Gem', per: c.t.int * .4, ty: 'm', hits: Math.floor(c.nAb / 3) }] },
    'Polynomicon': { lbl: 'Next attack after an ability: +80% Int', on: 1, dmg: c => [{ n: 'Polynomicon', per: c.t.int * .8, ty: 'm', hits: Math.min(c.nAb, c.nAA) }] },
    "Hydra's Lament": { lbl: 'Next attack after an ability: +30% if melee, +20% if ranged', on: 1, dmg: c => [{ n: "Hydra's Lament", per: c.aaRaw * (c.g.mel ? .3 : .2), ty: c.g.t, hits: Math.min(c.nAb, c.nAA) }] },
    "Bragi's Harp": { lbl: 'Attacks: +10 + 3 per level', on: 1, dmg: c => [{ n: "Bragi's Harp", per: 10 + 3 * c.lvl, ty: 'm', onAA: 1 }] },
    'Tyrfing': { lbl: 'Attacks: +15, and +15 per stack (one per 4 levels, up to 6)', on: 1, dmg: c => [{ n: 'Tyrfing', per: 15 + 15 * Math.min(6, 1 + Math.floor(c.lvl / 4)), ty: 'p', onAA: 1 }] },
    'Golden Blade': { lbl: 'Attacks: +10 + 20% of your item protections', on: 1, dmg: c => [{ n: 'Golden Blade', per: 10 + .2 * (c.t.iPP + c.t.iMP), ty: 'p', onAA: 1 }] },
    "Odysseus' Bow": { lbl: 'Every fourth attack: 15 + 60% Attack Damage', on: 1, dmg: c => [{ n: "Odysseus' Bow", per: 15 + .6 * c.ad, ty: 'p', onAA: .25 }] },
    'Silverbranch Bow': { lbl: 'Every third attack: 25% of attack damage per arrow', on: 1, dmg: c => [{ n: 'Silverbranch Bow', per: .25 * c.aaRaw * Math.max(1, Math.floor(c.as)), ty: 'p', onAA: 1 / 3 }] },
    'Runeforged Hammer': { lbl: 'After you hard-CC a god: 50 + 65% of your item protections', on: 1, dmg: c => [{ n: 'Runeforged Hammer', per: 50 + .65 * (c.t.iPP + c.t.iMP), ty: 'm', hits: 1 }] },
    'Shield Splitter': { lbl: 'Active: 40 + 5 per level true damage', on: 0, dmg: c => [{ n: 'Shield Splitter', per: 40 + 5 * c.lvl, ty: 't', hits: 1 }] },
    'Eye of Erebus': { lbl: 'Active: the eye hits for 15% of max health', on: 0, dmg: c => [{ n: 'Eye of Erebus', per: c.e.hp * .15, ty: 'm', hits: 1 }] },
    'Lernaean Bow': { lbl: 'Active: 3 arrows of 40% attack damage', on: 0, dmg: c => [{ n: 'Lernaean Bow', per: .4 * c.aaRaw, ty: 'p', hits: 3 }] },
    'Totem of Death': { lbl: 'Echo procs in the combo: 25 + 4% missing health (enemy at half health)', s: 10, def: 0, dmg: (c, v) => [{ n: 'Totem of Death', per: 25 + .04 * c.e.hp * .5, ty: 'm', hits: v }] },
    'The Cosmic Horror': { lbl: 'Tentacles in the combo: 20 + 30% Int each', s: 10, def: 0, dmg: (c, v) => [{ n: 'The Cosmic Horror', per: 20 + .3 * c.t.int, ty: 'm', hits: v }] },
    'Eye of the Storm': { lbl: 'Storm ticks in the combo: 10 + 15% Str each', s: 6, def: 0, dmg: (c, v) => [{ n: 'Eye of the Storm', per: 10 + .15 * c.t.str, ty: 'p', hits: v }] }
  };

  const BUFFS = [
    { id: 'fg', n: 'Fire Giant', lbl: '+50 Strength or +75 Intelligence', on: 0, stat: (t, c) => { c.useInt ? t.int += 75 : t.str += 50 } },
    { id: 'insp', n: 'Inspiration (purple buff)', lbl: 'Stacks, +3 Strength or Intelligence each', s: 20, def: 0, stat: (t, c, v) => { c.useInt ? t.int += 3 * v : t.str += 3 * v } },
    { id: 'eStr', n: 'Elixir of Strength', lbl: '+50 Strength for 360s', on: 0, item: 'Elixir of Strength', stat: t => { t.str += 50 } },
    { id: 'eInt', n: 'Elixir of Intelligence', lbl: '+80 Intelligence for 360s', on: 0, item: 'Elixir of Intelligence', stat: t => { t.int += 80 } }
  ];
  return { PAS, BUFFS };
})();
