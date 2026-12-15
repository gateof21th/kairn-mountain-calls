// render.js — draws the whole game as ASCII on one canvas: the nine-region
// pass on the left, and a panel that names the seed, region, quest, clue,
// gear and the nearest creature's telegraphed intent on the right.

import { MAP_W, MAP_H, REGIONS, GEAR, CREATURES, INTENT_TEXT, QUESTS, PACK_SLOTS } from './regions.js';
import { regionAt, cellOrigin } from './pass.js';
import { tileAt, hasGear, playerRegion, nearestCreature } from './rules.js';

export const VIEW_W = 1280, VIEW_H = 800;
const CELL_W = 13, CELL_H = 18.5, MAP_X = 14, MAP_Y = 92;

const TILE_STYLE = {
  '#': ['#5b6b7d', null], '.': ['#9db4c6', null], ',': ['#c9a86a', null],
  'T': ['#4caf7d', null], '~': ['#7fd4e8', '#12303e'], '*': ['#ffb347', '#3a2408'],
  '<': ['#ffe27a', '#3a3208'], 'F': ['#aee9ff', '#173a4d'], 'v': ['#6ab8ff', '#0d2440'],
  'd': ['#8a7fd4', '#1c1838'], 'B': ['#ffffff', '#3d4a63'], 'I': ['#c8f4ff', '#1a3d4d'],
  '+': ['#d8c9a3', null], '=': ['#ffd27a', '#38300f'], '%': ['#e07a5f', '#381a12'],
  'O': ['#ffd700', '#38300f'],
};
const ZONE_TINT = ['#101a24', '#101a24', '#121c22', '#141a20', '#12161f', '#101820', '#0d0f1c', '#141824', '#121a26', '#161c28'];

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxWidth && line) { lines.push(line); line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  return lines;
}

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.fillStyle = '#cfe0ee'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = '#24303e'; ctx.fillRect(x + 62, y - 8, w, 13);
  ctx.fillStyle = color; ctx.fillRect(x + 62, y - 8, Math.max(0, Math.min(1, frac)) * w, 13);
  ctx.fillStyle = '#e8f2fa'; ctx.fillText(value, x + 70 + w, y + 4);
}

export function draw(ctx, state, ui = {}) {
  const p = state.player;
  const region = playerRegion(state);
  ctx.fillStyle = '#0b1119'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Title block with original ASCII peaks.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fd4e8'; ctx.font = 'bold 15px monospace';
  ctx.fillText('   /\\        /\\  /\\', MAP_X, 26);
  ctx.fillText('  /  \\  /\\  /  \\/  \\   WHEN THE MOUNTAIN CALLS', MAP_X, 44);
  ctx.fillStyle = '#8fa8bc'; ctx.font = '13px monospace';
  ctx.fillText('  /____\\/  \\/________\\  an ASCII roguelike — listen to the telegraphs', MAP_X, 62);
  ctx.fillStyle = state.phase === 'return' ? '#ffb347' : '#ffe27a';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(state.phase === 'return' ? '▼ THE DESCENT — the pass has changed ▼'
    : state.phase === 'climb' ? '▲ THE CLIMB ▲' : '', 470, 44);

  // Region tints + numbers, so the nine regions read at a glance.
  for (let r = 1; r <= 9; r++) {
    const o = cellOrigin(r);
    ctx.fillStyle = ZONE_TINT[r];
    ctx.fillRect(MAP_X + o.x * CELL_W, MAP_Y + o.y * CELL_H, 17 * CELL_W, 10 * CELL_H);
    ctx.fillStyle = state.visited.has(r) ? '#ffd27a' : '#54687c';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(String(r), MAP_X + o.x * CELL_W + 3, MAP_Y + o.y * CELL_H + 13);
  }

  // Tiles.
  ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
  const darkHere = region === 6 && !hasGear(state, 'lantern');
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const t = tileAt(state, x, y);
      const px = MAP_X + x * CELL_W + CELL_W / 2, py = MAP_Y + y * CELL_H + 14;
      const r = regionAt(x, y);
      let [fg, bg] = TILE_STYLE[t] || ['#cfe0ee', null];
      if (r && !state.visited.has(r)) fg = shade(fg, 0.55);
      if (r === 6 && !hasGear(state, 'lantern') && Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 4) fg = '#232a3d';
      if (state.weather === 'blizzard' && Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 11) fg = shade(fg, 0.45);
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(MAP_X + x * CELL_W, MAP_Y + y * CELL_H, CELL_W, CELL_H); }
      ctx.fillStyle = fg;
      ctx.fillText(t === '.' && r >= 7 ? '.' : t, px, py);
    }
  }

  // Items, then creatures (intent colour), then the adventurer.
  ctx.font = 'bold 16px monospace';
  for (const item of state.items) {
    const px = MAP_X + item.x * CELL_W + CELL_W / 2, py = MAP_Y + item.y * CELL_H + 14;
    if (item.kind === 'gear') { ctx.fillStyle = '#ffd700'; ctx.fillText(GEAR[item.id].glyph === '@' ? '!' : GEAR[item.id].glyph, px, py); }
    else if (item.kind === 'relic') { ctx.fillStyle = '#ffe27a'; ctx.fillText('$', px, py); }
    else if (item.kind === 'food') { ctx.fillStyle = '#9be15d'; ctx.fillText('+', px, py); }
    else { ctx.fillStyle = '#b8c9d9'; ctx.fillText(';', px, py); }
  }
  for (const c of state.creatures) {
    if (!c.alive) continue;
    const px = MAP_X + c.x * CELL_W + CELL_W / 2, py = MAP_Y + c.y * CELL_H + 14;
    const intentColor = { lunge: '#ff5252', howl: '#ff9800', guard: '#ffd54f', steal: '#ff80ab', stalk: '#e040fb', stunned: '#69f0ae' }[c.intent] || '#e8a87c';
    ctx.fillStyle = '#2a1418'; ctx.fillRect(MAP_X + c.x * CELL_W, MAP_Y + c.y * CELL_H, CELL_W, CELL_H);
    ctx.fillStyle = intentColor;
    ctx.fillText(CREATURES[c.kind].glyph, px, py);
    if (Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) <= 6 && c.intent !== 'graze' && c.intent !== 'flee') {
      ctx.font = 'bold 10px monospace'; ctx.fillStyle = intentColor;
      ctx.fillText('!', px + 5, py - 9);
      ctx.font = 'bold 16px monospace';
    }
  }
  const px = MAP_X + p.x * CELL_W + CELL_W / 2, py = MAP_Y + p.y * CELL_H + 14;
  ctx.fillStyle = p.braced ? '#2e5d3a' : '#5d4a12';
  ctx.fillRect(MAP_X + p.x * CELL_W - 1, MAP_Y + p.y * CELL_H, CELL_W + 2, CELL_H);
  ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 18px monospace';
  ctx.fillText('@', px, py + 1);

  drawPanel(ctx, state, region, darkHere);
  drawFooter(ctx, state, ui);

  if (state.bannerTurns > 0 && state.banner) {
    ctx.fillStyle = 'rgba(20,12,4,0.92)'; ctx.fillRect(90, 330, 620, 74);
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.strokeRect(90, 330, 620, 74);
    ctx.fillStyle = '#ffd27a'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
    wrap(ctx, state.banner, 580).slice(0, 3).forEach((line, i) => ctx.fillText(line, 400, 358 + i * 19));
  }
  if (ui.help) drawHelp(ctx);
  if (state.outcome) drawOutcome(ctx, state);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

function drawPanel(ctx, state, region, darkHere) {
  const p = state.player;
  const X = 752, W = 514;
  let y = 92;
  ctx.fillStyle = '#101a26'; ctx.fillRect(X, 78, W, 618);
  ctx.strokeStyle = '#2c4258'; ctx.lineWidth = 1; ctx.strokeRect(X, 78, W, 618);
  ctx.textAlign = 'left';
  const line = (text, color = '#d7e6f2', font = '14px monospace', dy = 19) => {
    ctx.fillStyle = color; ctx.font = font;
    for (const l of wrap(ctx, text, W - 24)) { ctx.fillText(l, X + 12, y); y += dy; }
  };

  line(`SEED ${state.seed}   TURN ${state.turn}   WEATHER ${state.weather.toUpperCase()}${state.weather === 'wind' ? ` (gust ${state.gustDir > 0 ? 'EAST' : 'WEST'} soon — pines T shelter)` : ''}`, '#8fd8ef', 'bold 14px monospace');
  line(`REGION ${region}/9 — ${REGIONS[region].name} · ${REGIONS[region].altitude} m${darkHere ? ' · DARK (no lantern!)' : ''}`, '#ffe27a', 'bold 16px monospace', 22);
  line(`QUEST: ${QUESTS[state.quest.kind].title}${state.quest.done ? ' — SETTLED, get back to <' : ''}`, '#ffd27a', 'bold 15px monospace');
  line(QUESTS[state.quest.kind].verb, '#d7e6f2');
  if (state.quest.kind === 'curse') line(`Bells rung: ${state.quest.bells.filter((b) => b.rung).length}/3`, '#ffd27a', 'bold 14px monospace');
  line('CLUE (always true): ' + state.clue, '#a8c8a0', '13px monospace', 17);
  y += 4;
  bar(ctx, X + 12, y, 300, p.hp / p.maxHp, p.hp <= 7 ? '#ff5252' : '#69f0ae', 'HEALTH', `${Math.max(0, p.hp)}/${p.maxHp}`); y += 22;
  bar(ctx, X + 12, y, 300, p.stamina / p.maxStamina, '#ffd54f', 'STAMINA', `${p.stamina}/${p.maxStamina}`); y += 22;
  bar(ctx, X + 12, y, 300, p.warmth / 100, p.warmth <= 25 ? '#ff9800' : '#7fd4e8', 'WARMTH', `${Math.round(p.warmth)}/100`); y += 26;

  line(`PACK ${p.pack.length}/${PACK_SLOTS} — gear gates the danger:`, '#8fd8ef', 'bold 14px monospace');
  if (!p.pack.length) line('  (empty — gear glints gold on the map)', '#8fa8bc');
  p.pack.forEach((id, i) => line(`  ${i + 1}. ${GEAR[id].name} — ${GEAR[id].blurb}`, '#ffe9b0', '13px monospace', 17));
  line(`Food ${p.food} [Q eat] · Stones ${p.stones} [F throw]${hasGear(state, 'flask') ? ' · Shift+F ember flask' : ''}`, '#d7e6f2', '13px monospace', 17);
  y += 4;

  // The encounter box: the tactical choice, spelled out every turn.
  const near = nearestCreature(state, 7);
  const boxY = y;
  ctx.fillStyle = near ? '#241318' : '#131e2a'; ctx.fillRect(X + 8, boxY - 14, W - 16, near ? 128 : 44);
  ctx.strokeStyle = near ? '#e07a5f' : '#2c4258'; ctx.strokeRect(X + 8, boxY - 14, W - 16, near ? 128 : 44);
  if (near) {
    const def = CREATURES[near.kind];
    const d = Math.max(Math.abs(near.x - p.x), Math.abs(near.y - p.y));
    line(`ENCOUNTER: ${def.glyph} ${def.name} (${near.hp}/${near.maxHp} HP, ${d} away) intends ${INTENT_TEXT[near.intent].label}${near.heavy ? ' (heavy!)' : ''}`, '#ffb59d', 'bold 15px monospace', 20);
    line('Counter: ' + INTENT_TEXT[near.intent].counter, '#ffe9b0', 'bold 13px monospace', 17);
    line('Your move: bump=strike · [Space] brace · [F] throw · [E] shout · step away', '#d7e6f2', '13px monospace', 17);
    y = boxY + 128;
  } else {
    line('No creature close. The pass is quiet — for now.', '#8fa8bc', '13px monospace', 17);
    y = boxY + 44;
  }

  y += 8;
  line('LOG', '#8fd8ef', 'bold 13px monospace', 17);
  ctx.font = '12.5px monospace';
  const logLines = [];
  for (const entry of state.log.slice(-9)) logLines.push(...wrap(ctx, '· ' + entry, W - 24));
  for (const l of logLines.slice(-8)) {
    ctx.fillStyle = '#b9cddd'; ctx.fillText(l, X + 12, y); y += 16;
    if (y > 688) break;
  }
}

function drawFooter(ctx, state, ui) {
  ctx.textAlign = 'left'; ctx.fillStyle = '#8fa8bc'; ctx.font = '13px monospace';
  ctx.fillText('Move arrows/WASD/hjkl+yubn · bump=strike · Space brace · F throw · E shout · Q eat · X drop · . wait · ? help · N new seed', MAP_X, 724);
  ctx.fillText('Legend: @ you · T pine cover · ~ ice slides · , scree · * campfire · < trailhead · F/v/d/B/I gear gates · % avalanche · = new crack · gold glyphs gear', MAP_X, 744);
  ctx.fillStyle = '#6d859c';
  ctx.fillText('Original ASCII art & code by kairn — no external art packs. A complete run: climb 1→9, settle the quest, survive the changed pass back down.', MAP_X, 766);
  if (ui.message) { ctx.fillStyle = '#ffe27a'; ctx.fillText(ui.message, MAP_X, 788); }
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,12,18,0.96)'; ctx.fillRect(240, 110, 800, 560);
  ctx.strokeStyle = '#7fd4e8'; ctx.lineWidth = 2; ctx.strokeRect(240, 110, 800, 560);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe27a'; ctx.font = 'bold 22px monospace';
  ctx.fillText('HOW TO LISTEN TO THE MOUNTAIN', 280, 152);
  ctx.font = '15px monospace'; ctx.fillStyle = '#d7e6f2';
  const rows = [
    'Nine seeded regions snake from the pines (1) to the summit (9).',
    'One quest per seed — relic, curse bells, or beast — and a true clue.',
    '',
    'Every creature telegraphs its INTENT a turn early. Counters:',
    '  LUNGE  brace [Space] to stun it, or step away so it overshoots',
    '  GUARD  throw a stone [F] to crack it; striking hurts your hands',
    '  HOWL   strike or shout [E] to interrupt, or the pack answers',
    '  GRAZE  leave it alone and it drops food; chase it and it bolts',
    '  STEAL  brace to keep your food, throw to down the thief',
    '  STALK  a heavy lunge is coming — hit first or break away',
    '',
    'Gear gates the pass (pack holds 4): axe→Frozen Falls F, rope→',
    'crevasse v, lantern→Dark Gallery, parka→Blizzard Wall B,',
    'crampons→Summit Ice I. Drop with X; old keys become dead weight.',
    '',
    'Settle the quest and the mountain answers: storm, avalanches (% )',
    'seal the old way, new cracks (=) open. Reach the trailhead (<).',
    'Death is permanent. Warmth, stamina and food are your real HP.',
    '',
    'Press ? or Esc to return.',
  ];
  rows.forEach((r, i) => ctx.fillText(r, 280, 188 + i * 22));
}

function drawOutcome(ctx, state) {
  const o = state.outcome;
  ctx.fillStyle = 'rgba(6,10,16,0.88)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#101a26'; ctx.fillRect(290, 190, 700, 400);
  ctx.strokeStyle = o.won ? '#69f0ae' : '#ff5252'; ctx.lineWidth = 3; ctx.strokeRect(290, 190, 700, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd4e8'; ctx.font = 'bold 16px monospace';
  ctx.fillText('   /\\        /\\  /\\', 640, 240);
  ctx.fillText('  /  \\  /\\  /  \\/  \\', 640, 260);
  ctx.fillStyle = o.won ? '#69f0ae' : '#ff8a80'; ctx.font = 'bold 34px monospace';
  ctx.fillText(o.title, 640, 312);
  ctx.fillStyle = '#d7e6f2'; ctx.font = '16px monospace';
  let y = 356;
  for (const para of o.lines) {
    for (const l of wrap(ctx, para, 620)) { ctx.fillText(l, 640, y); y += 23; }
    y += 10;
  }
  ctx.fillStyle = '#8fa8bc'; ctx.font = '13px monospace';
  ctx.fillText('Original ASCII art & code by kairn · seed ' + state.seed, 640, 578);
}
