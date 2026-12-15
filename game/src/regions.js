// regions.js — the mountain's data: nine regions in climbing order, the gear
// that gates them, the creatures that live there and what they telegraph.

export const MAP_W = 55;
export const MAP_H = 32;

// Region number -> cell in the 3x3 grid. The path snakes: 1-2-3 along the
// pines, 4-5-6 across the middle, 7-8-9 to the summit.
export const REGION_CELL = {
  1: [0, 2], 2: [1, 2], 3: [2, 2],
  4: [2, 1], 5: [1, 1], 6: [0, 1],
  7: [0, 0], 8: [1, 0], 9: [2, 0],
};

export const REGIONS = [
  null,
  { name: 'Pine Trailhead', altitude: 1180, zone: 'pines' },
  { name: 'Marmot Meadows', altitude: 1640, zone: 'pines' },
  { name: 'Scree Slopes', altitude: 2110, zone: 'scree' },
  { name: 'Frozen Falls', altitude: 2580, zone: 'ice' },
  { name: 'Wind Gallery', altitude: 3050, zone: 'wind' },
  { name: 'Dark Gallery', altitude: 3390, zone: 'dark' },
  { name: 'Blizzard Wall', altitude: 3810, zone: 'storm' },
  { name: 'Summit Ice', altitude: 4280, zone: 'ice' },
  { name: 'The Summit', altitude: 4710, zone: 'summit' },
];

// Gear gates danger. The pack holds four pieces, so carrying the key to the
// next gate means leaving something else behind.
export const PACK_SLOTS = 4;
export const GEAR = {
  axe:      { glyph: '/', name: 'Ice Axe',      region: 2, gate: 'F', blurb: 'chops the Frozen Falls (F); strikes +1' },
  snowshoes:{ glyph: 'u', name: 'Snowshoes',    region: 2, gate: null, blurb: 'no slipping on scree or ice' },
  rope:     { glyph: '&', name: 'Climbing Rope',region: 3, gate: 'v', blurb: 'crosses the crevasse (v)' },
  lantern:  { glyph: 'o', name: 'Storm Lantern',region: 5, gate: 'd', blurb: 'lights the Dark Gallery; reveals stalkers' },
  charm:    { glyph: '@', name: 'Wolf Charm',   region: 5, gate: null, blurb: 'howls summon nothing while you wear it' },
  parka:    { glyph: 'P', name: 'Down Parka',   region: 6, gate: 'B', blurb: 'passes the Blizzard Wall (B); warmth drains half' },
  flask:    { glyph: '!', name: 'Ember Flask',  region: 6, gate: null, blurb: 'throw (F) for fire, or warmth in a pinch' },
  crampons: { glyph: 'x', name: 'Crampons',     region: 7, gate: 'I', blurb: 'climbs Summit Ice (I); never slides' },
};

// The doors between regions, and what each one demands.
export const GATES = {
  F: { name: 'Frozen Falls', needs: 'axe', hint: 'solid ice. An ice axe could chop steps.' },
  v: { name: 'Crevasse', needs: 'rope', hint: 'a blue crack, too wide to jump. A rope would do.' },
  d: { name: 'Dark Gallery mouth', needs: null, hint: 'dark inside. A lantern would help; courage works too.' },
  B: { name: 'Blizzard Wall', needs: 'parka', hint: 'wind like knives. You need a parka to pass.' },
  I: { name: 'Summit Ice', needs: 'crampons', hint: 'glass-smooth ice. Crampons or nothing.' },
  '+': { name: 'pass', needs: null, hint: '' },
  '=': { name: 'new crack', needs: null, hint: 'the mountain opened this on your way back.' },
  '%': { name: 'avalanche rubble', needs: null, hint: 'sealed by the avalanche. Find another way.' },
};

// Creatures telegraph their next intent one turn early. Every intent has a
// counter, and the counter is the game:
//   LUNGE  -> brace (it stuns itself) or step away (it overshoots)
//   GUARD  -> throw a stone to crack it; striking only hurts your hands
//   HOWL   -> strike or shout to interrupt, or the pack answers
//   GRAZE  -> leave it be and it drops food; chase it and it bolts
//   STEAL  -> brace to keep your food, throw to down the thief
//   STALK  -> it is lining up a heavy lunge; break line or hit it first
export const CREATURES = {
  marmot:  { glyph: 'm', name: 'marmot', hp: 4, dmg: 1, intents: ['graze', 'graze', 'flee', 'guard'], regions: [1, 2, 3] },
  goat:    { glyph: 'g', name: 'cliff goat', hp: 8, dmg: 3, intents: ['guard', 'lunge', 'graze', 'lunge'], regions: [2, 3, 4, 7] },
  raven:   { glyph: 'r', name: 'raven', hp: 3, dmg: 1, intents: ['steal', 'flee', 'graze', 'steal'], regions: [3, 4, 5, 8] },
  wolf:    { glyph: 'w', name: 'wolf', hp: 9, dmg: 3, intents: ['lunge', 'howl', 'stalk', 'lunge'], regions: [4, 5, 6, 7] },
  leopard: { glyph: 'l', name: 'snow leopard', hp: 11, dmg: 4, intents: ['stalk', 'lunge', 'guard', 'stalk'], regions: [6, 7, 8] },
  shepherd:{ glyph: 'Y', name: 'Pale Shepherd', hp: 26, dmg: 5, intents: ['stalk', 'lunge', 'howl', 'guard'], regions: [9] },
};

export const INTENT_TEXT = {
  lunge: { label: 'LUNGE', counter: 'BRACE [Space] stuns it — or step away and it overshoots' },
  guard: { label: 'GUARD', counter: 'THROW [F] cracks its guard — striking hurts your hands' },
  howl:  { label: 'HOWL', counter: 'STRIKE or SHOUT [E] interrupts — else the pack answers' },
  graze: { label: 'GRAZE', counter: 'leave it be: it drops food. Chase it and it bolts' },
  flee:  { label: 'FLEE', counter: 'let it go, or spend stamina chasing a maybe' },
  steal: { label: 'STEAL', counter: 'BRACE [Space] keeps your food — THROW [F] downs it' },
  stalk: { label: 'STALK', counter: 'a heavy LUNGE comes next — hit it first or break away' },
  stunned: { label: 'STUNNED', counter: 'free hit: strike now' },
};

export const QUESTS = {
  relic: { title: 'RECOVER THE RELIC', verb: 'Take the Sun Relic ($) from the summit shrine, then get back down.' },
  curse: { title: 'BREAK THE CURSE', verb: 'Ring the three curse bells (O) in regions 7, 8 and 9, then get back down.' },
  beast: { title: 'DRIVE OUT THE BEAST', verb: 'Drive the Pale Shepherd (Y) from the summit, then get back down.' },
};
