// input.js — keyboard turns: WASD/arrows move, '.' waits,
// 1–5 answer an encounter, R starts a fresh seed.
const MOVES = {
  w: [0, -1], arrowup: [0, -1],
  s: [0, 1], arrowdown: [0, 1],
  a: [-1, 0], arrowleft: [-1, 0],
  d: [1, 0], arrowright: [1, 0],
};

export function bindInput(handlers) {
  window.addEventListener('keydown', ev => {
    const key = ev.key.toLowerCase();
    if (MOVES[key]) { ev.preventDefault(); handlers.move(MOVES[key][0], MOVES[key][1]); }
    else if (key === '.' || key === ' ') { ev.preventDefault(); handlers.wait(); }
    else if (['1', '2', '3', '4', '5'].includes(key)) handlers.choose(key);
    else if (key === 'r') handlers.restart();
  });
}
