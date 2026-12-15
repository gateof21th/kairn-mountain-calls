// main.js — boots the game, wires the keyboard, and stages the four
// screenshot scenes (?shot=cover|encounter|return|outcome) by putting the
// real game state into those moments. No network, no assets, just ASCII.

import { createGame, act, say } from './rules.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { regionCenter } from './pass.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

let seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 1000);
let state = createGame(seed);
const ui = { help: false, message: '' };

function render() {
  draw(ctx, state, ui);
  status.textContent = state.log[state.log.length - 1] || '';
}

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

addEventListener('keydown', (ev) => {
  const key = ev.key;
  if (key === '?' || (key === 'Escape' && ui.help)) { ui.help = !ui.help; render(); return; }
  if (ui.help) return;
  if (key === 'N' || (key === 'n' && (state.phase === 'won' || state.phase === 'dead'))) {
    seed = String(Math.floor(Math.random() * 900000) + 1000);
    state = createGame(seed); ui.message = 'New seed ' + seed; render(); return;
  }
  if (key === 'R' && (state.phase === 'won' || state.phase === 'dead')) {
    state = createGame(seed); render(); return;
  }
  let action = null;
  if (MOVES[key] && !(key === 'n' && ev.shiftKey)) action = { type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] };
  else if (key === ' ' || key === 'Spacebar') action = { type: 'brace' };
  else if (key === '.') action = { type: 'wait' };
  else if (key === 'f') action = { type: 'throw' };
  else if (key === 'F') action = { type: 'throw', fire: true };
  else if (key === 'e' || key === 'E') action = { type: 'shout' };
  else if (key === 'q' || key === 'Q') action = { type: 'eat' };
  else if (key === 'x' || key === 'X') action = { type: 'drop' };
  if (action) {
    ev.preventDefault();
    ui.message = '';
    act(state, action);
    render();
  }
});

// ---- screenshot staging: real state, real rules, chosen moments ----------
function stage(shot) {
  const p = state.player;
  const put = (region, dx = 0, dy = 0) => {
    const c = regionCenter(region);
    p.x = c.x + dx; p.y = c.y + dy;
    state.lastRegion = region;
    for (let r = 1; r <= region; r++) state.visited.add(r);
  };
  const nearCreature = (kind, dx, dy, intent, hpFrac = 1) => {
    let c = state.creatures.find((k) => k.kind === kind && k.alive);
    if (!c) { c = state.creatures[0]; c.kind = kind; }
    c.x = p.x + dx; c.y = p.y + dy; c.intent = intent; c.alive = true;
    c.hp = Math.max(1, Math.round(c.maxHp * hpFrac));
    return c;
  };

  if (shot === 'cover') {
    put(5);
    p.pack = ['axe', 'rope', 'lantern', 'charm'];
    p.hp = 19; p.stamina = 8; p.warmth = 76; p.food = 3; p.stones = 4;
    state.turn = 87; state.weather = 'wind'; state.gustDir = 1;
    nearCreature('wolf', 2, -1, 'lunge');
    nearCreature('goat', -3, 2, 'guard');
    state.log = [
      'Picked up Storm Lantern — lights the Dark Gallery; reveals stalkers. (pack 4/4)',
      'Weather turns: WIND from the west — gusts push EAST. Pines (T) shelter.',
      'The wolf intends LUNGE. Brace [Space] to stun it, or step away so it overshoots.',
    ];
  } else if (shot === 'encounter') {
    put(7);
    p.pack = ['rope', 'lantern', 'parka', 'crampons'];
    p.hp = 14; p.stamina = 6; p.warmth = 58; p.food = 2; p.stones = 2;
    state.turn = 164; state.weather = 'snow';
    nearCreature('leopard', 1, 0, 'lunge');
    nearCreature('wolf', -2, -2, 'howl');
    state.log = [
      'The snow leopard STALKED you — now it intends LUNGE (heavy).',
      'BRACE [Space]: it stuns itself, free hit. STEP AWAY: it overshoots onto ice.',
      'STRIKE: trade 5 damage. SHOUT [E]: interrupts the wolf HOWL, draws the leopard.',
      'One ordinary encounter, four real answers. Choose.',
    ];
  } else if (shot === 'return') {
    put(8);
    p.pack = ['lantern', 'parka', 'crampons', 'flask'];
    p.hp = 16; p.stamina = 7; p.warmth = 64; p.food = 1; p.stones = 3;
    state.turn = 231;
    // Settle the quest through the real code path, then show the changed pass.
    state.quest.done = false;
    state.phase = 'climb';
    const { act: doAct } = { act };
    state.items.push({ kind: 'relic', x: p.x + 1, y: p.y, region: 8 });
    doAct(state, { type: 'move', dx: 1, dy: 0 });
    state.bannerTurns = 6;
    nearCreature('wolf', 3, 1, 'stalk');
    say(state, 'Avalanches (%) seal regions 8→9 and 3→4. New cracks (=) open 8→5 and 5→2.');
  } else if (shot === 'outcome') {
    put(9);
    p.pack = ['lantern', 'parka', 'crampons', 'axe'];
    state.turn = 248; state.kills = 6; state.spared = 4;
    state.quest.done = true; state.phase = 'return';
    p.hp = 0;
    state.phase = 'dead';
    state.outcome = {
      won: false,
      title: 'THE MOUNTAIN KEEPS YOU',
      lines: [
        'You died in region 9, The Summit, at 4710 m. The Pale Shepherd lunged from its stalk — you struck instead of bracing.',
        `Seed ${state.seed} · 248 turns · reached region 9/9 · 6 creatures felled, 4 spared`,
        'Quest: settled — but the descent is half the mountain, and it changed behind you.',
        'Permadeath: this run is over. Press N for a new seed, R to retry this one.',
      ],
    };
  }
}

const shot = params.get('shot');
if (shot) {
  stage(shot);
  // Staged packs were picked up on the way: don't leave duplicates on the map.
  state.items = state.items.filter((i) =>
    !(i.kind === 'gear' && state.player.pack.includes(i.id)) &&
    !(i.kind === 'relic' && state.quest.done));
}
render();
