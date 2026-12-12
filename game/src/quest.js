// quest.js — each seed sets exactly one quest, with one true clue.
// The clue always names the real region and the gear that gates the way.
import { rngFor, pick } from './random.js';
import { REGIONS } from './world.js';

const QUESTS = [
  {
    id: 'relic', glyph: '!',
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (!) and carry it home to Trailhead Camp (H).',
    done: 'The Sun Relic is in your pack, warm against the cold.',
  },
  {
    id: 'curse', glyph: '&',
    title: 'Break the Pass Curse',
    goal: 'Reach the cursed shrine (&) and break it, then return home (H).',
    done: 'The shrine cracks; the whispering in the wind stops.',
  },
  {
    id: 'beast', glyph: 'B',
    title: 'Drive Out the Beast',
    goal: 'Find the great beast (B), drive it from the pass, then return home (H).',
    done: 'The beast flees over the ridge. The pass breathes again.',
  },
];

const CLUE_FORMS = [
  (place, gear) => `A cairn note reads: "True path: ${place}. Bring ${gear}, or turn back."`,
  (place, gear) => `An old guide swears: "It waits in ${place}. ${gear} first — trust me."`,
  (place, gear) => `Carved on the camp post: "${place}. No ${gear}, no summit."`,
];

export function questForSeed(seed) {
  const rng = rngFor(seed, 42);
  const quest = { ...pick(rng, QUESTS) };
  // Far northern corner, so the whole pass must be crossed.
  quest.region = pick(rng, [0, 2]);
  const place = REGIONS[quest.region].name;
  quest.clue = pick(rng, CLUE_FORMS)(place, 'crampons and a warm cloak');
  quest.place = place;
  return quest;
}

export function questProgressText(state) {
  if (state.won) return 'Quest complete — you made it home.';
  if (state.questDone) return 'Quest done! Return to Trailhead Camp (H) — the pass has changed.';
  return state.quest.goal;
}
