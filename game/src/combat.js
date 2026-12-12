// combat.js — ordinary encounters as a real tactical choice.
// Fight, flee, bribe, use gear, or shove the foe onto bad terrain:
// each option costs something different and ends the fight differently.
import { randInt } from './random.js';

// What lies behind the enemy decides whether a shove is clever or useless.
export function terrainBehind(region, player, enemy) {
  const dx = Math.sign(enemy.x - player.x), dy = Math.sign(enemy.y - player.y);
  const x = enemy.x + dx, y = enemy.y + dy;
  const tile = region.grid[y]?.[x] ?? '#';
  if (tile === 'O') return { tile, label: 'the chasm (O) yawns behind it', deadly: true };
  if (tile === '*') return { tile, label: 'slick ice (*) behind it', deadly: false };
  if (tile === '~') return { tile, label: 'the cold river (~) behind it', deadly: false };
  if (tile === '#') return { tile, label: 'bare rock (#) behind it', deadly: false };
  return { tile, label: 'open snow behind it', deadly: false };
}

export function encounterChoices(state, region, enemy) {
  const behind = terrainBehind(region, state.player, enemy);
  const hasLantern = state.gear.has('lantern');
  const hasRope = state.gear.has('rope');
  return [
    { key: '1', id: 'fight', label: `Fight — strike for 3–5, it hits back (${enemy.atk})` },
    { key: '2', id: 'flee', label: 'Flee — slip 3 tiles back, maybe take a parting hit' },
    { key: '3', id: 'bribe', label: state.rations > 0
        ? `Bribe — toss 1 ration (have ${state.rations}), it leaves fed`
        : 'Bribe — no rations left!' },
    { key: '4', id: 'gear', label: hasLantern
        ? 'Lantern flash — blind it, walk past unhurt'
        : hasRope ? 'Rope snare — trip it, strike free once'
        : 'Use gear — you carry nothing useful here' },
    { key: '5', id: 'shove', label: `Shove — ${behind.label}` },
  ];
}

function removeEnemy(region, enemy) {
  region.enemies = region.enemies.filter(e => e !== enemy);
}

// Returns log lines. Mutates state/region; sets state.encounter = null
// when the fight is over, or leaves it open after a non-finishing blow.
export function resolveChoice(state, region, enemy, choiceId, rng) {
  const lines = [];
  const hurt = (n, why) => { state.hp -= n; lines.push(why); };
  if (choiceId === 'fight') {
    const dmg = randInt(rng, 3, 5);
    enemy.hp -= dmg;
    lines.push(`You strike the ${enemy.name} for ${dmg} (its HP ${Math.max(enemy.hp, 0)}/${enemy.maxHp}).`);
    if (enemy.hp <= 0) { removeEnemy(region, enemy); state.kills++; lines.push(`The ${enemy.name} falls. +1 ration from its cache.`); state.rations++; state.encounter = null; }
    else hurt(enemy.atk, `It rakes you back for ${enemy.atk} HP.`);
  } else if (choiceId === 'flee') {
    const dx = Math.sign(state.player.x - enemy.x) || 1;
    const dy = Math.sign(state.player.y - enemy.y);
    for (let i = 0; i < 3; i++) {
      const nx = state.player.x + dx, ny = state.player.y + dy;
      if ('#TO%'.includes(region.grid[ny]?.[nx] ?? '#')) break;
      state.player.x = nx; state.player.y = ny;
    }
    if (rng() < 0.45) hurt(1, 'You flee — a parting swipe costs 1 HP.');
    else lines.push('You flee cleanly into the snow.');
    enemy.stunned = 2; state.encounter = null;
  } else if (choiceId === 'bribe') {
    if (state.rations <= 0) { lines.push('No rations to bribe with — choose again!'); return lines; }
    state.rations--; removeEnemy(region, enemy);
    lines.push(`You toss a ration; the ${enemy.name} eats and wanders off. No blood.`);
    state.encounter = null;
  } else if (choiceId === 'gear') {
    if (state.gear.has('lantern')) {
      enemy.stunned = 3; state.encounter = null;
      lines.push(`Lantern flash! The ${enemy.name} is blinded — you walk past unhurt.`);
    } else if (state.gear.has('rope')) {
      enemy.hp -= 4; enemy.stunned = 2;
      lines.push(`Rope snare! The ${enemy.name} crashes down, taking 4.`);
      if (enemy.hp <= 0) { removeEnemy(region, enemy); state.kills++; lines.push('It does not get up.'); }
      state.encounter = null;
    } else lines.push('No gear helps here — fight, flee, bribe or shove!');
  } else if (choiceId === 'shove') {
    const behind = terrainBehind(region, state.player, enemy);
    if (behind.deadly) {
      removeEnemy(region, enemy); state.kills++;
      lines.push(`You shove — the ${enemy.name} drops into the chasm. Terrain wins.`);
      state.encounter = null;
    } else if (behind.tile === '*' || behind.tile === '~') {
      enemy.hp -= 4; enemy.stunned = 2;
      lines.push(`Shoved onto ${behind.tile === '*' ? 'ice' : 'the river'}! It slides, taking 4.`);
      if (enemy.hp <= 0) { removeEnemy(region, enemy); state.kills++; lines.push('It does not get up.'); }
      state.encounter = null;
    } else if (behind.tile === '#') {
      enemy.hp -= 2;
      lines.push(`You slam it into the rock for 2 (its HP ${Math.max(enemy.hp, 0)}/${enemy.maxHp}).`);
      if (enemy.hp <= 0) { removeEnemy(region, enemy); state.kills++; state.encounter = null; }
      else hurt(1, 'It shoves back: 1 HP.');
    } else {
      hurt(enemy.atk, `Open snow — the shove fails and it hits you for ${enemy.atk}.`);
    }
  }
  return lines;
}
