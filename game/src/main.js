// main.js — game state and turn flow: move, hazards gated by gear,
// encounters, the changed return journey, death, and ?shot= scenes.
import { makeRng } from './random.js';
import { buildWorld, changePassForReturn, GEAR, RW, RH, START_REGION } from './world.js';
import { questForSeed } from './quest.js';
import { resolveChoice } from './combat.js';
import { render } from './render.js';
import { bindInput } from './input.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const rng = makeRng(seed * 7919 + 13);

const quest = questForSeed(seed);
const state = {
  seed, quest, world: buildWorld(seed, quest),
  region: START_REGION, player: { x: 17, y: 11 },
  hp: 14, maxHp: 14, rations: 3, turn: 0, kills: 0,
  gear: new Set(), visited: new Set([START_REGION]),
  encounter: null, questDone: false, over: false, won: false,
  log: [
    'You stand at Trailhead Camp (H). The mountain calls.',
    'Find gear first: crampons, rope, lantern, cloak gate the dangers.',
    'Cross the pass, finish the quest, then come home — it will change.',
  ],
};
const region = () => state.world.regions[state.region];
const tileAt = (r, x, y) => r.grid[y]?.[x] ?? '#';
const enemyAt = (r, x, y) => r.enemies.find(e => e.x === x && e.y === y);
const say = line => state.log.push(line);

function checkDeath() {
  if (state.hp <= 0 && !state.over) {
    state.over = true; state.won = false;
    say('You fall in the snow. Death ends the run.');
  }
}

function pickups() {
  const r = region();
  const item = r.items.find(i => i.x === state.player.x && i.y === state.player.y);
  if (!item) return;
  r.items = r.items.filter(i => i !== item);
  if (item.kind === 'gear') {
    state.gear.add(item.id);
    say(`Picked up ${GEAR[item.id].name} (${item.glyph}) — now you can ${GEAR[item.id].use}.`);
  } else if (item.kind === 'ration') {
    state.rations += 2; say('Ration cache (+2). Bribes and bad days covered.');
  } else if (item.kind === 'quest' && !state.questDone) {
    state.questDone = true;
    say(state.quest.done);
    changePassForReturn(state.world, seed);
    say('AVALANCHE! Two passes are buried and a storm rises. Get home another way!');
  }
}

function crossExit(exit) {
  const pair = [state.region + 1, exit.to + 1].sort((a, b) => a - b).join('-');
  if (state.world.blocked.has(pair)) {
    say(`Avalanche rubble (%) seals this pass (${pair}) — find another way!`);
    return false;
  }
  state.region = exit.to;
  state.visited.add(state.region);
  // Arrive one tile inside the opposite edge of the new region.
  if (exit.y === 0) state.player = { x: exit.x, y: RH - 2 };
  else if (exit.y === RH - 1) state.player = { x: exit.x, y: 1 };
  else if (exit.x === 0) state.player = { x: RW - 2, y: exit.y };
  else state.player = { x: 1, y: exit.y };
  const def = region().def;
  say(`Region ${state.region + 1}/9: ${def.name} (${def.hazard}).`);
  if (def.biome === 'dark' && !state.gear.has('lantern'))
    say('Pitch dark — without a lantern you see only 4 tiles.');
  if ((def.biome === 'storm' || def.biome === 'ice') && !state.gear.has('cloak'))
    say('The storm bites: without a warm cloak it drains HP.');
  return true;
}

function hazardStep(tile) {
  if (tile === '*' && !state.gear.has('crampons') && rng() < 0.55) {
    state.hp -= 1; say('Ice! Without crampons you slip hard (-1 HP).');
  }
  if (tile === '~' && !state.gear.has('cloak')) {
    state.hp -= 1; say('The river is bone-cold (-1 HP without a warm cloak).');
  }
  const stormy = state.region <= 2 || (state.world.changed && state.region <= 5);
  if (stormy && !state.gear.has('cloak') && state.turn % 4 === 0) {
    state.hp -= 1; say('Storm exposure drains 1 HP (a warm cloak would stop this).');
  }
}

function enemyPhase() {
  const r = region();
  for (const e of r.enemies) {
    if (e.stunned > 0) { e.stunned--; continue; }
    const dist = Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y);
    if (dist === 1) { state.encounter = e; continue; }
    if (dist <= 6) {
      const dx = Math.sign(state.player.x - e.x), dy = Math.sign(state.player.y - e.y);
      for (const [mx, my] of [[dx, 0], [0, dy]]) {
        const nx = e.x + mx, ny = e.y + my;
        if (!'#TO%'.includes(tileAt(r, nx, ny)) && !enemyAt(r, nx, ny) &&
            !(nx === state.player.x && ny === state.player.y)) {
          e.x = nx; e.y = ny; break;
        }
      }
      if (Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1)
        state.encounter = e;
    }
  }
  if (state.encounter) say(`A ${state.encounter.name} blocks you — choose 1–5!`);
}

function afterTurn() {
  state.turn++;
  pickups();
  hazardStep(tileAt(region(), state.player.x, state.player.y));
  if (!state.encounter) enemyPhase();
  if (state.questDone && state.region === START_REGION &&
      tileAt(region(), state.player.x, state.player.y) === 'H') {
    state.over = true; state.won = true;
    say('Home. The mountain lets you go — this time.');
  }
  checkDeath();
  render(state);
}

function move(dx, dy) {
  if (state.over || state.encounter) return;
  const r = region();
  const nx = state.player.x + dx, ny = state.player.y + dy;
  const foe = enemyAt(r, nx, ny);
  if (foe) { state.encounter = foe; say(`A ${foe.name} blocks you — choose 1–5!`); render(state); return; }
  const tile = tileAt(r, nx, ny);
  if (tile === '+') {
    const exit = Object.values(r.exits).find(e => e.x === nx && e.y === ny);
    if (exit && crossExit(exit)) afterTurn(); else render(state);
    return;
  }
  if ('#T%^'.includes(tile)) { say(tile === '%' ? 'Avalanche rubble (%) — impassable.' : 'Blocked.'); render(state); return; }
  if (tile === 'O' && !state.gear.has('rope')) {
    say('A chasm (O)! Without climbing rope you cannot cross.'); render(state); return;
  }
  if (tile === 'O') say('You inch across the chasm on your rope.');
  state.player.x = nx; state.player.y = ny;
  afterTurn();
}

function choose(key) {
  if (!state.encounter || state.over) return;
  const ids = { 1: 'fight', 2: 'flee', 3: 'bribe', 4: 'gear', 5: 'shove' };
  const lines = resolveChoice(state, region(), state.encounter, ids[key], rng);
  lines.forEach(say);
  state.turn++;
  checkDeath();
  render(state);
}

// ---- deterministic screenshot scenes (?shot=start|play|return|end) ----
function setupShot(shot) {
  if (shot === 'play') {
    state.region = 4; state.visited = new Set([6, 7, 3, 4]);
    state.gear = new Set(['rope', 'lantern', 'crampons']);
    state.hp = 11; state.rations = 3; state.turn = 84;
    const r = region();
    // Stage a wolf with the chasm at its back: shove vs fight vs bribe.
    let spot = null;
    for (let y = 4; y < RH - 4 && !spot; y++)
      for (let x = 4; x < RW - 4; x++)
        if (r.grid[y][x] === 'O' && r.grid[y][x - 1] !== 'O') { spot = { x, y }; break; }
    const wolf = { x: spot.x - 1, y: spot.y, glyph: 'w', name: 'snow wolf', hp: 6, maxHp: 6, atk: 2 };
    r.grid[wolf.y][wolf.x] = '='; r.grid[wolf.y][wolf.x - 1] = '=';
    r.enemies = [wolf];
    state.player = { x: wolf.x - 1, y: wolf.y };
    state.encounter = wolf;
    state.log = [
      'Chasm Crossing: rope lets you cross the O tiles.',
      'A snow wolf blocks the ledge — the chasm yawns behind it.',
      'Fight, flee, bribe, flash the lantern, or shove it in?',
    ];
  } else if (shot === 'return') {
    state.questDone = true;
    changePassForReturn(state.world, seed);
    state.region = 1; state.visited = new Set([6, 3, 0, 1, 2, 5, 4]);
    state.gear = new Set(['crampons', 'rope', 'lantern', 'cloak']);
    state.hp = 9; state.rations = 2; state.turn = 176; state.kills = 3;
    state.player = { x: 17, y: 12 };
    region().enemies = region().enemies.filter(
      e => Math.abs(e.x - 17) + Math.abs(e.y - 12) > 3);
    state.log = [
      state.quest.done,
      'AVALANCHE! Passes 2↔5 and 3↔6 are buried under rubble (%).',
      'Storm wraiths (W) rise. Go west over the crown, then south home.',
    ];
  } else if (shot === 'end') {
    state.questDone = true; state.over = true; state.won = true;
    state.region = START_REGION; state.player = { x: 17, y: 10 };
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.gear = new Set(['crampons', 'rope', 'lantern', 'cloak']);
    state.hp = 7; state.rations = 1; state.turn = 231; state.kills = 5;
    state.log = ['Home at Trailhead Camp (H). The mountain lets you go.'];
  }
}

setupShot(params.get('shot') || 'start');
bindInput({
  move,
  wait: () => { if (!state.over && !state.encounter) afterTurn(); },
  choose,
  restart: () => { location.search = '?seed=' + Math.floor(Math.random() * 100000); },
});
render(state);
