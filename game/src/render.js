// render.js — draws the ASCII map, HUD panels, encounter choices,
// minimap of the nine regions, legend and the outcome screen.
import { REGIONS, GEAR, RW, RH } from './world.js';
import { questProgressText } from './quest.js';
import { encounterChoices } from './combat.js';

const TILE_CLASS = {
  '#': 'c-wall', 'T': 'c-tree', '*': 'c-ice', '~': 'c-water', 'O': 'c-chasm',
  '=': 'c-road', '%': 'c-rubble', '+': 'c-road', 'H': 'c-home', '^': 'c-road',
  '!': 'c-quest', '&': 'c-quest', 'B': 'c-quest',
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function mapHtml(state) {
  const region = state.world.regions[state.region];
  const dark = region.def.biome === 'dark' && !state.gear.has('lantern');
  const sight = dark ? 4 : 99;
  const cells = region.grid.map(row => row.slice());
  for (const item of region.items) cells[item.y][item.x] = item.glyph;
  for (const e of region.enemies) cells[e.y][e.x] = e.glyph;
  cells[state.player.y][state.player.x] = '@';
  const rows = [];
  for (let y = 0; y < RH; y++) {
    let line = '';
    for (let x = 0; x < RW; x++) {
      const dist = Math.max(Math.abs(x - state.player.x), Math.abs(y - state.player.y));
      if (dist > sight) { line += '<span class="c-dark"> </span>'; continue; }
      const ch = cells[y][x];
      const cls = ch === '@' ? 'c-player'
        : 'wbW'.includes(ch) ? 'c-enemy'
        : 'cRLko'.includes(ch) ? 'c-gear'
        : TILE_CLASS[ch] ?? '';
      line += cls ? `<span class="${cls}">${esc(ch)}</span>` : esc(ch);
    }
    rows.push(line);
  }
  return rows.join('\n');
}

function minimap(state) {
  const cells = REGIONS.map((r, i) => {
    if (i === state.region) return '[@]';
    if (i === state.quest.region && !state.questDone) return '[!]';
    if (i === 6) return '[H]';
    return state.visited.has(i) ? '[·]' : '[ ]';
  });
  return [0, 1, 2].map(r => cells.slice(r * 3, r * 3 + 3).join('')).join(' ');
}

export function render(state) {
  const region = state.world.regions[state.region];
  document.getElementById('seedline').textContent =
    `Seed ${state.seed} · Turn ${state.turn} · HP ${state.hp}/${state.maxHp} · Rations ${state.rations}`;
  document.getElementById('regiontitle').textContent =
    `Region ${state.region + 1}/9 — ${region.def.name}  (${region.def.hazard})`;
  document.getElementById('map').innerHTML = mapHtml(state);

  const banner = document.getElementById('banner');
  if (state.world.changed && !state.over) {
    banner.style.display = 'block';
    banner.textContent = '⚠ AVALANCHE + STORM: passes 2↔5 and 3↔6 are buried (%) — find another way home!';
  } else banner.style.display = 'none';

  document.getElementById('quest').innerHTML =
    `<h2>QUEST — ${esc(state.quest.title)}</h2>` +
    `<div>${esc(questProgressText(state))}</div>` +
    `<div id="clue">Clue: ${esc(state.quest.clue)}</div>` +
    `<div>Pass map (N up): ${minimap(state)}  @ you · ! quest · H home</div>`;

  const enc = document.getElementById('encounter');
  if (state.encounter && !state.over) {
    const e = state.encounter;
    enc.style.display = 'block';
    enc.innerHTML = `<h2>⚔ ENCOUNTER — ${esc(e.name)} (HP ${e.hp}/${e.maxHp}) blocks you!</h2>` +
      encounterChoices(state, region, e)
        .map(c => `<span class="choice"><span class="key">[${c.key}]</span> ${esc(c.label)}</span>`)
        .join('') +
      '<div>Every choice ends this differently — pick with keys 1–5.</div>';
  } else enc.style.display = 'none';

  const gearLine = Object.entries(GEAR).map(([id, g]) =>
    state.gear.has(id)
      ? `<span class="gear-on">✔ ${g.name} (${g.glyph})</span>`
      : `<span class="gear-off">✘ ${g.name} — ${g.use}</span>`).join(' · ');
  document.getElementById('status').innerHTML =
    `<h2>GEAR CARRIED</h2><div>${gearLine}</div>` +
    `<div>HP ${'█'.repeat(Math.max(state.hp, 0))}${'░'.repeat(Math.max(state.maxHp - state.hp, 0))} ${state.hp}/${state.maxHp}` +
    ` · Rations ${state.rations} · Foes beaten ${state.kills}</div>`;

  document.getElementById('legend').innerHTML =
    '<h2>LEGEND</h2><div>@ you · # rock · T pine · * ice · ~ river · O chasm · = road · + pass · ' +
    '% avalanche · H home · w wolf · b bandit · W wraith · c/R/L/k gear · o ration · !/&amp;/B quest</div>';

  document.getElementById('log').innerHTML =
    '<h2>LOG</h2>' + state.log.slice(-4).map(l => `<div>${esc(l)}</div>`).join('');

  const out = document.getElementById('outcome');
  if (state.over) {
    out.style.display = 'flex';
    out.innerHTML = `<div class="card">
      <h2>${state.won ? '★ YOU MADE IT HOME ★' : '✝ THE MOUNTAIN KEEPS YOU'}</h2>
      <pre>   /\\      /\\    /\\
  /  \\    /  \\  /  \\
 / /\\ \\  / /\\ \\/ /\\ \\
/_/  \\_\\/_/  \\_\\/_/  \\_\\</pre>
      <div>${state.won ? 'Quest complete and the pass crossed twice — out and back.'
                         : 'Death ends the run. The pass keeps its secret this time.'}</div>
      <div>Seed ${state.seed} · Quest: ${esc(state.quest.title)} · Turns ${state.turn}</div>
      <div>HP left ${Math.max(state.hp, 0)}/${state.maxHp} · Rations ${state.rations} · Foes beaten ${state.kills}</div>
      <div>Gear carried: ${[...state.gear].map(id => GEAR[id].name).join(', ') || 'none'}</div>
      <div>Regions visited ${state.visited.size}/9 · Press R for a new seed</div>
      <div>Credits: original ASCII art &amp; code by Mbah Jito — no external assets.</div>
    </div>`;
  } else out.style.display = 'none';
}
