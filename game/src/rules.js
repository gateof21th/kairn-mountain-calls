// rules.js — the turn engine. Keyboard turns, telegraphed creature intents
// with real counters, gear-gated doors, weather, warmth, and the changed
// pass you must cross on the way back down. Death ends the run.

import { generatePass, regionAt, regionCenter } from './pass.js';
import { MAP_W, MAP_H, REGIONS, GEAR, GATES, CREATURES, PACK_SLOTS } from './regions.js';
import { makeRng } from './rng.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function createGame(seed) {
  const pass = generatePass(seed);
  const rng = makeRng('run:' + seed);
  const state = {
    seed, rng, grid: pass.grid, doors: pass.doors, quest: pass.quest, clue: pass.clue,
    items: pass.items.map((i) => ({ ...i })),
    creatures: pass.creatures.map((c, i) => ({
      ...c, id: i, hp: CREATURES[c.kind].hp, maxHp: CREATURES[c.kind].hp,
      intent: 'graze', intentTurns: 0, stunned: 0, guardBroken: false,
      interrupted: false, grazed: 0, alive: true,
    })),
    player: {
      x: pass.start.x, y: pass.start.y, hp: 24, maxHp: 24,
      stamina: 10, maxStamina: 10, warmth: 100,
      pack: [], food: 2, stones: 3, braced: false, moved: false,
    },
    turn: 0, phase: 'climb', // climb -> return -> won | dead
    weather: 'clear', gustIn: 0, gustDir: 1, weatherTurns: 14,
    visited: new Set([1]), log: [], kills: 0, spared: 0, outcome: null,
    banner: '', bannerTurns: 0,
  };
  for (const c of state.creatures) chooseIntent(state, c);
  say(state, 'The mountain calls. ' + state.clue.split(': ').slice(1).join(': '));
  say(state, 'Move with arrows/WASD. Bump a creature to strike. Watch its INTENT — every intent has a counter.');
  return state;
}

export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}
export const tileAt = (s, x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? '#' : s.grid[y][x]);
export const hasGear = (s, id) => s.player.pack.includes(id);
export const playerRegion = (s) => regionAt(s.player.x, s.player.y) || s.lastRegion || 1;
export const creatureAt = (s, x, y) => s.creatures.find((c) => c.alive && c.x === x && c.y === y);

function chooseIntent(state, c) {
  if (!c.alive) return;
  if (c.stunned > 0) { c.intent = 'stunned'; return; }
  const def = CREATURES[c.kind];
  const near = dist(c, state.player) <= 6;
  if (c.intent === 'stalk' && near) { c.intent = 'lunge'; c.heavy = true; return; }
  c.heavy = false;
  let intent = state.rng.pick(def.intents);
  if (!near && (intent === 'lunge' || intent === 'steal')) intent = 'graze';
  if (c.hp <= c.maxHp / 3 && state.rng.chance(0.4)) intent = 'flee';
  c.intent = intent;
}

function passable(state, x, y, forCreature = false) {
  const t = tileAt(state, x, y);
  if (t === '#' || t === '%') return false;
  if (GATES[t] && GATES[t].needs && !forCreature) return hasGear(state, GATES[t].needs);
  if (GATES[t] && GATES[t].needs && forCreature) return false;
  return true;
}

function hurtPlayer(state, dmg, why) {
  const p = state.player;
  if (p.braced) dmg = Math.max(0, dmg - 3);
  p.hp -= dmg;
  say(state, `${why} You take ${dmg} damage. (${Math.max(0, p.hp)}/${p.maxHp} HP)`);
  if (p.hp <= 0) endRun(state, false, why);
}

function hurtCreature(state, c, dmg, why) {
  c.hp -= dmg;
  c.interrupted = true;
  if (c.hp <= 0) {
    c.alive = false;
    state.kills++;
    say(state, `${why} The ${CREATURES[c.kind].name} falls.`);
    if (state.rng.chance(0.6)) {
      state.items.push({ kind: state.rng.chance(0.5) ? 'food' : 'stones', x: c.x, y: c.y, region: c.home });
      say(state, 'It drops something useful.');
    }
    if (c.boss) completeQuest(state, 'The Pale Shepherd flees howling into the storm. The summit is quiet.');
  } else {
    say(state, `${why} ${CREATURES[c.kind].name} ${c.hp}/${c.maxHp} HP — its ${c.intent.toUpperCase()} is interrupted.`);
    if (c.intent === 'howl') c.intent = 'flee';
  }
}

function completeQuest(state, line) {
  if (state.quest.done) return;
  state.quest.done = true;
  state.phase = 'return';
  say(state, line);
  // THE MOUNTAIN ANSWERS: the pass changes behind you.
  for (const d of state.doors) {
    if ((d.a === 8 && d.b === 9) || (d.a === 3 && d.b === 4)) {
      state.grid[d.y][d.x] = '%';
    }
    if (d.glyph === '%') state.grid[d.y][d.x] = '=';
  }
  state.weather = 'blizzard';
  state.weatherTurns = 999;
  for (const c of state.creatures) {
    if (c.alive && state.rng.chance(0.7)) { c.intent = 'lunge'; }
  }
  // Fresh wolves pour into the middle regions for the descent.
  for (const r of [5, 2]) {
    const c = regionCenter(r);
    state.creatures.push({
      kind: 'wolf', x: c.x + 4, y: c.y - 2, home: r, id: state.creatures.length,
      hp: CREATURES.wolf.hp, maxHp: CREATURES.wolf.hp, intent: 'stalk',
      intentTurns: 0, stunned: 0, interrupted: false, grazed: 0, alive: true,
    });
  }
  state.banner = 'THE MOUNTAIN ANSWERS — storm rising, avalanches seal the old way, new cracks (=) open. GET BACK TO THE TRAILHEAD (<).';
  state.bannerTurns = 6;
  say(state, state.banner);
}

function endRun(state, won, why) {
  if (state.phase === 'won' || state.phase === 'dead') return;
  state.phase = won ? 'won' : 'dead';
  const region = playerRegion(state);
  state.outcome = {
    won,
    title: won ? 'YOU ANSWERED THE CALL' : 'THE MOUNTAIN KEEPS YOU',
    lines: [
      won ? 'You reached the trailhead with the quest settled. The pass closes behind you like a held breath let go.'
          : `You died in region ${region}, ${REGIONS[region].name}, at ${REGIONS[region].altitude} m. ${why}`,
      `Seed ${state.seed} · ${state.turn} turns · reached region ${Math.max(...state.visited)}/9 · ${state.kills} creatures felled, ${state.spared} spared`,
      `Quest: ${state.quest.kind}${state.quest.done ? ' — settled' : ' — unsettled'} · pack: ${state.player.pack.map((g) => GEAR[g].name).join(', ') || 'empty'}`,
      'Permadeath: this run is over. Press N for a new seed, R to retry this one.',
    ],
  };
}

// ---- player actions -------------------------------------------------------
// action: {type:'move',dx,dy} | {type:'wait'|'brace'|'throw'|'shout'|'eat'|'drop'}
export function act(state, action) {
  if (state.phase === 'won' || state.phase === 'dead') return state;
  const p = state.player;
  p.braced = false;
  p.moved = false;
  let spent = true;

  if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const target = creatureAt(state, nx, ny);
    const t = tileAt(state, nx, ny);
    if (target) {
      if (p.stamina < 1) { say(state, 'Too winded to strike. Brace [Space] or wait to breathe.'); spent = false; }
      else {
        p.stamina -= 1;
        let dmg = state.rng.int(3, 5) + (hasGear(state, 'axe') ? 1 : 0);
        if (target.intent === 'guard' && !target.guardBroken) {
          dmg = 0; p.stamina = Math.max(0, p.stamina - 2);
          say(state, `You strike the ${CREATURES[target.kind].name}'s GUARD — no damage, hands ringing (-2 stamina). Throw a stone [F] to crack it.`);
          target.interrupted = true;
        } else if (target.intent === 'stunned') {
          hurtCreature(state, target, dmg + 3, 'Free hit on the stunned creature!');
        } else {
          hurtCreature(state, target, dmg, 'You strike.');
        }
      }
    } else if (GATES[t] && GATES[t].needs && !hasGear(state, GATES[t].needs)) {
      say(state, `${GATES[t].name}: ${GATES[t].hint} (needs ${GEAR[GATES[t].needs].name})`);
      spent = false;
    } else if (!passable(state, nx, ny)) {
      if (t === '%') say(state, 'Avalanche rubble seals this pass. The new cracks (=) are the way now.');
      spent = false;
    } else {
      p.x = nx; p.y = ny; p.moved = true;
      onEnterTile(state, t);
      // Ice slides, scree slips — unless your gear says otherwise.
      if (t === '~' && !hasGear(state, 'crampons') && !hasGear(state, 'snowshoes')) {
        const sx = p.x + action.dx, sy = p.y + action.dy;
        if (passable(state, sx, sy) && !creatureAt(state, sx, sy)) {
          p.x = sx; p.y = sy;
          say(state, 'Summit ice! You slide an extra step. (Crampons or snowshoes stop this.)');
          onEnterTile(state, tileAt(state, p.x, p.y));
        }
      }
      if (t === ',' && !hasGear(state, 'snowshoes') && state.rng.chance(0.3)) {
        p.stamina = Math.max(0, p.stamina - 1);
        say(state, 'Scree shifts underfoot (-1 stamina). Snowshoes would steady this.');
      }
    }
  } else if (action.type === 'brace') {
    p.braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 3);
    say(state, 'You brace, axe planted, breathing slow (+3 stamina). Lunges will stun themselves on you.');
  } else if (action.type === 'wait') {
    p.stamina = Math.min(p.maxStamina, p.stamina + 1);
    say(state, 'You wait and listen to the mountain.');
  } else if (action.type === 'throw') {
    const target = nearestCreature(state, 6);
    if (!target) { say(state, 'Nothing in throwing range (6).'); spent = false; }
    else if (hasGear(state, 'flask') && action.fire) {
      p.pack = p.pack.filter((g) => g !== 'flask');
      hurtCreature(state, target, 6, 'The ember flask bursts in fire!');
      for (const c of state.creatures)
        if (c.alive && c !== target && dist(c, target) <= 1) hurtCreature(state, c, 3, 'Flames splash.');
    } else if (p.stones < 1) { say(state, 'No stones left. (Shift+F throws the ember flask, if carried.)'); spent = false; }
    else {
      p.stones -= 1; p.stamina = Math.max(0, p.stamina - 1);
      if (target.intent === 'guard' && !target.guardBroken) {
        target.guardBroken = true; target.stunned = 1; target.intent = 'stunned';
        say(state, `Stone cracks the ${CREATURES[target.kind].name}'s GUARD — it is STUNNED. Strike now!`);
        target.interrupted = true;
      } else {
        hurtCreature(state, target, state.rng.int(2, 4), 'Stone thrown.');
      }
    }
  } else if (action.type === 'shout') {
    if (p.stamina < 2) { say(state, 'Too winded to shout.'); spent = false; }
    else {
      p.stamina -= 2;
      let scared = 0;
      for (const c of state.creatures) {
        if (!c.alive || dist(c, p) > 5) continue;
        if (c.intent === 'howl') { c.intent = 'flee'; c.interrupted = true; scared++; }
        else if (['marmot', 'raven', 'goat'].includes(c.kind)) { c.intent = 'flee'; scared++; }
        else if (c.kind === 'wolf' || c.kind === 'leopard') { c.intent = 'stalk'; }
      }
      say(state, `Your echo rolls down the pass. ${scared} creature(s) break off — but predators now know exactly where you are.`);
    }
  } else if (action.type === 'eat') {
    if (p.food < 1) { say(state, 'No food left. Grazing marmots drop berries if left alone.'); spent = false; }
    else {
      p.food -= 1;
      p.hp = Math.min(p.maxHp, p.hp + 6);
      p.warmth = Math.min(100, p.warmth + 25);
      say(state, 'You eat trail food (+6 HP, +25 warmth).');
    }
  } else if (action.type === 'drop') {
    const id = p.pack[action.index ?? p.pack.length - 1];
    if (!id) { say(state, 'Your pack is empty.'); spent = false; }
    else {
      p.pack = p.pack.filter((g) => g !== id);
      state.items.push({ kind: 'gear', id, x: p.x, y: p.y, region: playerRegion(state) });
      say(state, `You leave the ${GEAR[id].name} here. The mountain keeps it for now.`);
    }
  }

  if (!spent) return state;
  state.turn++;
  if (state.bannerTurns > 0) state.bannerTurns--;
  creatureTurns(state);
  weatherTurn(state);
  upkeep(state);
  const r = regionAt(p.x, p.y);
  if (r) { state.lastRegion = r; state.visited.add(r); }
  return state;
}

function onEnterTile(state, t) {
  const p = state.player;
  // Pickups.
  const idx = state.items.findIndex((i) => i.x === p.x && i.y === p.y);
  if (idx >= 0) {
    const item = state.items[idx];
    if (item.kind === 'gear') {
      if (p.pack.length >= PACK_SLOTS) {
        say(state, `${GEAR[item.id].name} here — ${GEAR[item.id].blurb}. Pack full (${PACK_SLOTS}): drop something [X] to take it.`);
      } else {
        p.pack.push(item.id);
        state.items.splice(idx, 1);
        say(state, `Picked up ${GEAR[item.id].name} — ${GEAR[item.id].blurb}. (pack ${p.pack.length}/${PACK_SLOTS})`);
      }
    } else if (item.kind === 'food') { p.food++; state.items.splice(idx, 1); say(state, `Trail food (+1, now ${p.food}). Eat with Q.`); }
    else if (item.kind === 'stones') { p.stones += 2; state.items.splice(idx, 1); say(state, `Throwing stones (+2, now ${p.stones}). Throw with F.`); }
    else if (item.kind === 'relic') {
      state.items.splice(idx, 1);
      completeQuest(state, 'You lift the Sun Relic from the shrine. It is warm, and heavier than it looks.');
    }
  }
  if (t === 'O') {
    const bell = state.quest.bells.find((b) => b.x === p.x && b.y === p.y && !b.rung);
    if (bell) {
      bell.rung = true;
      const rung = state.quest.bells.filter((b) => b.rung).length;
      say(state, `The curse bell rings (${rung}/3). Somewhere below, something stops holding its breath.`);
      if (rung === 3) completeQuest(state, 'The third bell rings. The curse breaks like ice on a lake.');
    }
  }
  if (t === '*') say(state, 'A campfire. Warmth returns while you stand here; brace to rest.');
  if (t === '<') {
    if (state.phase === 'return') endRun(state, true, '');
    else say(state, 'The trailhead. The quest is still up there — the mountain is still calling.');
  }
}

export function nearestCreature(state, range = 99) {
  let best = null, bestD = range + 1;
  for (const c of state.creatures) {
    if (!c.alive) continue;
    const d = dist(c, state.player);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function stepToward(state, c, tx, ty) {
  const options = DIRS.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))
    .filter((t) => passable(state, t.x, t.y, true) && !creatureAt(state, t.x, t.y) &&
      !(t.x === state.player.x && t.y === state.player.y))
    .sort((a, b) => dist(a, { x: tx, y: ty }) - dist(b, { x: tx, y: ty }));
  if (options.length && dist(options[0], { x: tx, y: ty }) < dist(c, { x: tx, y: ty })) {
    c.x = options[0].x; c.y = options[0].y;
    return true;
  }
  return false;
}

function creatureTurns(state) {
  const p = state.player;
  // Snapshot: creatures summoned this turn act next turn, not this one.
  for (const c of state.creatures.slice()) {
    if (!c.alive || state.phase === 'dead' || state.phase === 'won') continue;
    const def = CREATURES[c.kind];
    const d = dist(c, p);
    if (d > 9 && c.intent !== 'howl') { chooseIntent(state, c); continue; }
    c.interrupted = false;

    if (c.stunned > 0) {
      c.stunned--;
      if (d <= 3) say(state, `The ${def.name} shakes its head, stunned.`);
    } else if (c.intent === 'lunge') {
      if (d <= 1) {
        if (p.braced) {
          c.stunned = 1;
          say(state, `The ${def.name} LUNGES — and stuns itself on your brace! Free hit next turn.`);
        } else {
          hurtPlayer(state, def.dmg + (c.heavy ? 2 : 0), `The ${def.name} lunges${c.heavy ? ' from its stalk' : ''}!`);
        }
      } else {
        const ox = c.x, oy = c.y;
        stepToward(state, c, p.x, p.y);
        if (dist(c, p) > 1) stepToward(state, c, p.x, p.y);
        if (p.moved && d <= 3 && dist(c, p) > 1)
          say(state, `The ${def.name} lunges at where you were — overshoot! (${ox},${oy} is empty now)`);
        else if (dist(c, p) <= 1) say(state, `The ${def.name} lunges in close. It will strike next turn unless you brace or move.`);
      }
    } else if (c.intent === 'guard') {
      if (d > 2) stepToward(state, c, p.x, p.y);
      else if (d <= 3) say(state, `The ${def.name} GUARDS, horns lowered. A thrown stone would crack that.`);
    } else if (c.intent === 'howl') {
      const packHere = state.creatures.filter((k) => k.alive && k.kind === 'wolf' && k.home === c.home).length;
      if (hasGear(state, 'charm')) {
        say(state, `The ${def.name} howls — your Wolf Charm answers in a voice it obeys. Nothing comes.`);
      } else if (packHere >= 3) {
        say(state, `The ${def.name} howls, but the pack is already here in force. It stalks instead.`);
        c.intent = 'stalk';
      } else {
        const home = regionCenter(c.home);
        state.creatures.push({
          kind: 'wolf', x: home.x - 5, y: home.y + 2, home: c.home, id: state.creatures.length,
          hp: CREATURES.wolf.hp, maxHp: CREATURES.wolf.hp, intent: 'stalk',
          intentTurns: 0, stunned: 0, interrupted: false, grazed: 0, alive: true,
        });
        say(state, `The ${def.name} HOWLS and the pack answers — another wolf enters region ${c.home}! (Interrupt howls with a strike or shout.)`);
      }
    } else if (c.intent === 'steal') {
      if (d <= 1) {
        if (p.braced) { c.stunned = 1; say(state, 'The raven dives for your pack — your brace swats it stunned!'); }
        else if (p.food > 0) { p.food--; say(state, `The raven STEALS your trail food! (${p.food} left)`); }
        else if (p.stones > 0) { p.stones--; say(state, 'The raven steals a shiny stone. Rude.'); }
        else say(state, 'The raven finds nothing to steal and looks offended.');
      } else stepToward(state, c, p.x, p.y);
    } else if (c.intent === 'graze') {
      c.grazed++;
      if (state.rng.chance(0.5)) stepToward(state, c, c.x + state.rng.int(-2, 2), c.y + state.rng.int(-2, 2));
      if (c.grazed >= 2 && d <= 5) {
        c.grazed = 0;
        state.items.push({ kind: 'food', x: c.x, y: c.y, region: c.home });
        state.spared++;
        say(state, `Left alone, the ${def.name} drops trail berries and ambles off. Mercy pays.`);
        c.intent = 'flee';
      }
    } else if (c.intent === 'flee') {
      stepToward(state, c, c.x + (c.x - p.x) * 2, c.y + (c.y - p.y) * 2);
      if (d > 6) state.spared++;
    } else if (c.intent === 'stalk') {
      stepToward(state, c, p.x, p.y);
      if (d <= 4) say(state, `The ${def.name} STALKS you. A heavy LUNGE comes next — brace, hit it, or break away.`);
    }
    c.guardBroken = false;
    chooseIntent(state, c);
  }
}

function weatherTurn(state) {
  const p = state.player;
  if (state.phase !== 'return') {
    if (--state.weatherTurns <= 0) {
      state.weatherTurns = state.rng.int(12, 20);
      const region = playerRegion(state);
      state.weather = state.rng.pick(region >= 6 ? ['snow', 'blizzard', 'wind', 'clear'] : ['clear', 'clear', 'wind', 'snow']);
      state.gustDir = state.rng.chance(0.5) ? 1 : -1;
      say(state, `Weather turns: ${state.weather.toUpperCase()}${state.weather === 'wind' ? (state.gustDir > 0 ? ' from the west — gusts push EAST' : ' from the east — gusts push WEST') : ''}.`);
    }
  }
  if (state.weather === 'wind') {
    state.gustIn = (state.turn % 4 === 3) ? 0 : 4 - (state.turn % 4);
    if (state.turn % 4 === 0 && tileAt(state, p.x, p.y) !== 'T') {
      const nx = p.x + state.gustDir;
      if (passable(state, nx, p.y) && !creatureAt(state, nx, p.y)) {
        p.x = nx;
        say(state, `A gust shoves you ${state.gustDir > 0 ? 'EAST' : 'WEST'}! Pines (T) break the wind.`);
        onEnterTile(state, tileAt(state, p.x, p.y));
      }
    }
  }
}

function upkeep(state) {
  const p = state.player;
  const region = playerRegion(state);
  let drain = 0;
  if (region >= 7) drain += 2;
  if (state.weather === 'snow') drain += 1;
  if (state.weather === 'blizzard') drain += 4;
  if (region === 6 && !hasGear(state, 'lantern')) drain += 1;
  if (hasGear(state, 'parka')) drain = Math.ceil(drain / 2);
  if (tileAt(state, p.x, p.y) === '*') {
    p.warmth = Math.min(100, p.warmth + 18);
    if (p.braced) p.hp = Math.min(p.maxHp, p.hp + 1);
  } else {
    p.warmth = Math.max(0, p.warmth - drain);
  }
  if (p.warmth <= 0 && state.phase !== 'dead') {
    p.hp -= 1;
    say(state, 'Freezing! Warmth is gone (-1 HP/turn). Find a campfire (*), eat, or descend.');
    if (p.hp <= 0) endRun(state, false, 'The cold took you quietly, the way it takes most.');
  }
  if (!p.braced) p.stamina = Math.min(p.maxStamina, p.stamina + (state.turn % 2 === 0 ? 1 : 0));
}
