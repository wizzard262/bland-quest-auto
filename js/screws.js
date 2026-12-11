// Bland Quest Auto: the screw jar.
// Screw 4 on the bench snapped; its stub has to come out with the pliers from the drawers (the extractors fail). Then the fourth hole needs a
// screw, and somewhere in the screw jar on the garage shelf there's one that matches. Take the jar down and the
// bottom falls out: hundreds of screws all over the garage floor, till you get the dustpan and brush from the corner
// and sweep them up (move the
// pointer over them), then sort through a tray of them, trying each in the hole. Most are wrong; one is right.
//   S.flags.jarSwept: the floor's been swept up; S.flags.screw3: the fourth screw's found and in (the flag keeps its old name)
//   S.flags.screwsTried: the tray screws you've tried (by number)

const SCREW_JAR = 'Screw jar';
// Do you need a screw for the fourth hole? (the stub's out, and you haven't found one yet)
const screwNeeded = () => !!S.flags.stubOut && !S.flags.screw3;

// ---------- the jar, on the garage shelf ----------
function shelfJar() {
  if (!screwNeeded()) return say(SCREW_JAR, 'An old coffee jar full of screws. Hundreds of them. None of them match anything.');
  if (S.flags.jarSwept) { S.screwPick = null; return show('screwtray'); }   // swept up already: sort through them
  say(SCREW_JAR, 'Somewhere in here there\'s a screw that matches. There\'s always one.', [
    { label: 'Take the jar down', run: jarSpill },
    { label: 'Leave it', run() {} }
  ]);
}
// You lift it down… and the bottom falls out. Then it's the dustpan
function jarSpill() {
  show('garage');
  S.flags.jarSpilt = true;                                             // (they're on the floor till you sweep them up)
  SWEEP.got = new Set();
  sfx('glass', 0.2); sfx('screws', 0.3);
  // the screws fly halfway, it stops for Steve's painting of them going everywhere (stills/screw.webp), then they land (Steve)
  momentWithStill('jarspill', 1600, 0.5, 'screw', { then: jarSpilt });
}
// Once the screws have landed: the anger, the dustpan on the list, and the message
function jarSpilt() {
  anger(10);                                                           // hundreds of screws: annoying
  lead('screw3', 'dustpan', 'Sweep the screws up: the dustpan and brush, in the corner of the garage', 'you', 'sure', 'garage');
  say('CRASH', 'The bottom falls out of the jar. Hundreds of screws, all over the garage floor. In every corner. Under everything.\n\nYou\'ll need the dustpan and brush.');
}
// What's standing on the garage floor: [x0, y0, x1, y1, how tall]
function garageThings() {
  const things = [[60, 0, 86, 18, 50], [98, 0, 176, 26, 40], [0, 0, 16, 140, 60]];   // the tool chest, the workbench, the shelves and boxes down the left
  things.push([152, 26, 176, 54, 6]);                                   // the dustpan and brush
  if (!carAway()) things.push([40, 46, 70, 104, 30]);                   // your car
  return things;
}
// Is this bit of floor clear? Not under anything, and not hidden behind it (a screw there would look as if it's on top of it)
function floorClear(x, y) {
  for (const [x0, y0, x1, y1, tall] of garageThings()) {
    for (let z = 0; z <= tall; z += 2) {                                // each step up is a step nearer you, on screen
      const under = x + z > x0 - 3 && x + z < x1 + 3 && y + z > y0 - 3 && y + z < y1 + 3;
      if (under) return false;
    }
  }
  return true;
}
// Where spilt screw k lands: anywhere on the clear floor, never on the car (Steve)
function spillSpot(k) {
  for (let go = 0; go < 60; go++) {                                     // try places till one's clear
    const x = 20 + hash(k, 5 + go * 13) * 152, y = 14 + hash(5 + go * 13, k) * 118;
    if (floorClear(x, y)) return [x, y];
  }
  return [110 + hash(k, 3) * 50, 60 + hash(3, k) * 60];                 // (the open floor)
}
// The moment: from the shelf, screws everywhere across the floor
MOMENTS.jarspill = function (p) {
  [ISO.ox, ISO.oy] = VIEW.garage;
  for (let k = 0; k < SWEEP_N; k++) {
    const sx = 20 + hash(k, 2) * 20, sy = 4 + hash(2, k) * 4;             // from the jar, on the shelf
    const [tx, ty] = spillSpot(k);                                       // to anywhere on the floor (not on the car)
    const q = Math.min(1, p * (1 + hash(k, 8))), z = 44 * (1 - q) + Math.sin(q * Math.PI) * 12;
    const pt = P(lerp(sx, tx, q), lerp(sy, ty, q), z);
    rect(pt[0], pt[1], 2, 1, C.steel);
  }
};

// ---------- left on the garage floor, and the dustpan and brush that get them up ----------
const screwsOnFloor = () => !!S.flags.jarSpilt && !S.flags.jarSwept;
// The screws lying about in the garage, till they're swept up (less any you've already got)
function floorScrews() {
  const falling = ANIM && ANIM.kind === 'jarspill';                     // (still in the air: the moment draws them)
  if (!screwsOnFloor() || falling) return;
  for (let k = 0; k < SWEEP_N; k++) {
    if (SWEEP.got.has(k)) continue;
    const pt = P(...spillSpot(k));
    rect(pt[0], pt[1], 2, 1, C.steel);
  }
}
// The dustpan and brush: always in the corner, past the end of the workbench
const DUSTPAN = [160, 34];
function dustpanAndBrush() {
  const [x, y] = DUSTPAN;
  ibox(x, y, x + 14, y + 12, 0, 1, shade(C.red, 0.7));                  // the pan…
  ibox(x, y, x + 14, y + 2, 1, 5, C.red);                               // …its back…
  ibox(x, y + 2, x + 2, y + 12, 1, 3, C.red); ibox(x + 12, y + 2, x + 14, y + 12, 1, 3, C.red);   // …its sides…
  ibox(x + 5, y - 8, x + 9, y, 1, 3, C.redDim);                         // …and its handle
  ibox(x + 2, y + 15, x + 14, y + 18, 0, 3, hex('#2a2a2a'));            // the brush: bristles…
  ibox(x + 2, y + 15, x + 14, y + 18, 3, 5, C.wood);                    // …its wooden back…
  ibox(x - 8, y + 16, x + 2, y + 17, 3, 5, C.wood);                     // …and its handle
  spot('Dustpan and brush', isoArea(x - 8, y - 8, x + 15, y + 19, 0, 5), 'act:dustpan', [x - 12, y + 22]);
}

// ---------- sweeping up: move the dustpan over the screws ----------
const SWEEP_N = 150;                                                    // how many screws are on the floor
const SWEEP_PAN = [44, 24];                                             // the dustpan's mouth: wide, tall
const SWEEP_DONE = 1;                                                   // swept up only when every last one is back: none left on the floor (Steve)
const SWEEP = { pos: [240, 150], got: new Set() };
// Where screw k lies, and which way it points
const sweepScrew = k => [24 + hash(k, 31) * 432, 40 + hash(31, k) * 214, hash(k, 7) * 3.1];
SCREENS.sweep = {
  size: [480, 270],
  paint() {
    grime(0, 18, W, H - 18, C.floor, 0.12, 77);                         // the garage floor, close up
    for (let k = 0; k < 10; k++) ellipse(40 + hash(k, 4) * 400, 60 + hash(4, k) * 190, 14 + hash(k, k) * 18, 5, shade(C.floor, 0.85));   // oil stains
    rect(0, 18, W, 14, C.cream);                                        // the bottom of the wall
    tip('Sweep them up', 'Move the dustpan over the screws to sweep them in.', 1, 8);
    hud();
  },
  animate(t) {
    for (let k = 0; k < SWEEP_N; k++) {                                  // the screws still on the floor
      if (SWEEP.got.has(k)) continue;
      const [x, y, a] = sweepScrew(k);
      pipe(x, y, x + Math.cos(a) * 10, y + Math.sin(a) * 4, 2, C.steel2);   // the shank
      disc(x, y, 2, hex('#e8ecf0'));                                    // the head, catching the light
    }
    const [px0, py0] = SWEEP.pos, [w, h] = SWEEP_PAN;
    rect(px0 - w / 2, py0 - h / 2, w, h, C.red);                        // the dustpan: red plastic
    rect(px0 - w / 2 + 2, py0 - h / 2 + 2, w - 4, h - 6, shade(C.red, 0.7));   // its scoop
    rect(px0 + w / 2, py0 - 3, 22, 6, shade(C.red, 0.85));              // its handle
    text(`SWEPT UP ${SWEEP.got.size} OF ${SWEEP_N}`, 330, 24, C.ink);
  },
  actions() { return [{ label: 'Leave them for now', act: 'go:garage' }]; }
};
// The pointer moved: the dustpan goes there and takes in any screws under it
function sweepMove(x, y) {
  if (S.flags.jarSwept) return;
  SWEEP.pos = [Math.max(24, Math.min(W - 24, x)), Math.max(40, Math.min(H - 12, y))];
  const [w, h] = SWEEP_PAN, before = SWEEP.got.size;
  for (let k = 0; k < SWEEP_N; k++) {
    if (SWEEP.got.has(k)) continue;
    const [sx, sy] = sweepScrew(k);
    if (Math.abs(sx - SWEEP.pos[0]) < w / 2 && Math.abs(sy - SWEEP.pos[1]) < h / 2) SWEEP.got.add(k);
  }
  if (SWEEP.got.size > before) sfx('clink');
  if (SWEEP.got.size >= SWEEP_N * SWEEP_DONE) sweptUp();
}
// Every one back in the jar: now sort through them
function sweptUp() {
  S.flags.jarSwept = true;
  pass(30);
  closeLead('jar', 'ok');
  closeLead('dustpan', 'ok');
  S.screwPick = null;
  show('screwtray');
  say('Swept up', 'Half an hour on your knees. Every last one is back in a jar.\n\nNow: one of these will fit. Tip a handful in the tray and try them.');
}

// ---------- the tray: try screws in the fourth hole ----------
// [what it looks like: length, head, thread, colour], what you find when you try it, and how it goes:
//   [how far in it winds (0 to 1), what it does then: 'bind' (jams and shakes), 'spin' (never bites), 'loose' (rattles about), 'big' (won't go in) or 'fits']
const TRAY = [
  [[30, 'flat', 'coarse', C.steel], 'A wood screw. It goes in three turns and starts chewing the alloy. Out it comes.', [0.35, 'bind']],
  [[14, 'round', 'fine', C.steel2], 'Too short. It doesn\'t reach the thread.', [1, 'loose']],
  [[40, 'hex', 'fine', C.steel], 'Far too long. It bottoms out with the sensor still rocking.', [0.6, 'bind']],
  [[22, 'round', 'fine', hex('#c8a048')], 'Brass, and the thread\'s too fine. It spins and spins and never bites.', [0.5, 'spin']],
  [[22, 'flat', 'coarse', C.steel2], 'A self-tapper. It\'d go in, once. Then never come out. You put it back.', [0.2, 'bind']],
  [[24, 'hex', 'fine', C.steel], 'Imperial. Close, so close. It crosses the thread and binds.', [0.4, 'bind']],
  [[18, 'round', 'fine', C.steel2], 'Nearly. One turn short. The sensor still wobbles.', [0.95, 'loose']],
  [[24, 'round', 'fine', C.steel], null, [1, 'fits']],                               // the one that's right
  [[26, 'flat', 'fine', hex('#2a2a2a')], 'A black one off something else entirely. The head\'s too big to sit flat.', [0.85, 'bind']],
  [[20, 'hex', 'coarse', C.steel2], 'A coach bolt, really. Not a chance.', [0, 'big']],
  [[24, 'round', 'fine', C.rust], 'The right size! Rusted solid. The thread\'s gone.', [0.15, 'bind']],
  [[12, 'flat', 'fine', C.steel], 'A tiny one from a pair of glasses. Why is that in here?', [1, 'loose']]
];
const TRAY_RIGHT = 7;
const trayAt = k => [60 + (k % 4) * 100, 76 + Math.floor(k / 4) * 60];   // where each lies in the tray
SCREENS.screwtray = {
  size: [480, 270],
  paint() {
    rect(0, 18, W, H - 18, C.bench);                                    // the workbench
    rbox(30, 50, 420, 190, 10, C.steel2); rbox(36, 56, 408, 178, 8, hex('#4a4c50'));   // the magnetic tray
    const tried = S.flags.screwsTried || [];
    TRAY.forEach(([[len, head, thread, col]], k) => {
      const [x, y] = trayAt(k);
      const c = tried.includes(k) ? shade(col, 0.45) : col;           // tried ones, dulled
      rect(x, y - 2, len * 2, 4, c);                                    // the shank
      for (let i = 4; i < len * 2; i += thread === 'coarse' ? 5 : 3) line(x + i, y - 2, x + i - 1, y + 2, shade(c, 0.7));   // its thread
      if (head === 'hex') rect(x - 8, y - 6, 8, 12, c);
      else if (head === 'flat') poly([[x - 6, y - 7], [x, y - 2], [x, y + 2], [x - 6, y + 7]], c);
      else disc(x - 4, y, 6, c);
      if (tried.includes(k)) { line(x - 8, y - 8, x + len * 2, y + 8, C.red); return; }   // tried: crossed out
      spot(`Try screw ${k + 1}`, [x - 12, y - 14, len * 2 + 16, 28], 'act:trayscrew:' + k);
    });
    tip('The screw tray', 'Tap a screw to try it in the fourth hole.', 1, 8);
    hud();
  },
  actions() { return []; }   // ◀ Back to the workbench
};
// Try screw k in the fourth hole: you see it tried, right or wrong (Steve)
function trayScrew(k) {
  S.flags.screwsTried = S.flags.screwsTried || [];
  if (S.flags.screwsTried.includes(k)) return;
  pass(5);
  SCREW_TRYING = k;
  if (k === TRAY_RIGHT) {                                               // the one
    benchForGood();                                                     // the tray's done with: ◀ Back from the bench goes to the garage, not the tray (Steve)
    screwSounds(SCREW_TEST_MS, 'ratchet');
    moment('screwTest', SCREW_TEST_MS);                                 // you see it go in the hole (Steve)
    ANIM.then = () => rightScrew(k);
    return render();
  }
  S.flags.screwsTried.push(k);
  S.screen = 'bench';                                                   // over to the box to try it (and back: not a step for ◀ Back)
  screwSounds(SCREW_TRY_MS, 'creak');
  moment('screwTest', SCREW_TRY_MS);
  ANIM.then = () => wrongScrew(k);
  render();
}
// Over to the workbench with the right screw, for good: the tray (and the shelf or the sweeping before it) drop out of the way back
const TRAY_WAY = ['screwtray', 'stores', 'sweep'];
function benchForGood() {
  while (TRAY_WAY.includes(S.history[S.history.length - 1])) S.history.pop();   // how you got to the tray
  if (S.history[S.history.length - 1] !== 'garage') S.history.push('garage');  // ◀ Back from the bench: the garage
  S.screen = 'bench';
}
// It's the one: in it stays
function rightScrew(k) {
  S.flags.screw3 = true;
  sfx('ding');
  finishJob('screw3', `Screw ${k + 1} from the jar: a perfect match`);
  const snug = 'It winds in. Snug. Not too long, not too short, the right thread.\n\n';
  const withSensor = 'All four screws. The sensor doesn\'t move. Now the box can go back on the car.';
  const noSensorYet = 'Out it comes again, and it\'s kept safe till there\'s a sensor in there to hold.';
  say('Screw ' + (k + 1), snug + (S.flags.fits ? withSensor : noSensorYet));
}
// It isn't: back in the tray with it
function wrongScrew(k) {
  S.screen = 'screwtray';
  anger(3);
  say('Screw ' + (k + 1), TRAY[k][1]);
}

// ---------- trying one in the hole: it comes down to it, the screwdriver winds it in as far as it'll go, and it fits or it doesn't ----------
const SCREW_TEST_MS = 3200, SCREW_TRY_MS = 2600;                        // the right one; a wrong one
let SCREW_TRYING = TRAY_RIGHT;                                          // which one it is
function screwSounds(ms, end) {
  sfx('clink', ms * 0.28 / 1000);                                       // it touches the box…
  sfx('ratchet', ms * 0.36 / 1000);                                     // …winds in…
  sfx(end, ms * 0.65 / 1000);                                           // …and is home, or jams
}
// A screw standing on its point, its head at (x, y) and turned by a; its shank is only drawn down to row `hideBelow` (the rest is in the hole)
const shankPx = k => Math.round(TRAY[k][0][0] * 0.6);                   // how long its shank is, stood up on the bench
function standingScrew(k, x, y, a, hideBelow) {
  const [, head, thread, col] = TRAY[k][0];
  const wide = thread === 'coarse' ? 4 : 3;
  const foot = Math.min(hideBelow, y + shankPx(k));                     // the lowest bit you can see
  if (foot - y > 1) pipe(x, y, x, foot, wide, col);
  for (let ry = y + 5; ry < foot; ry += thread === 'coarse' ? 4 : 2) line(x - wide / 2, ry, x + wide / 2, ry - 1, shade(col, 0.6));   // its thread
  if (head === 'hex') {
    nutAt(x, y, 5, a, col);
    return;
  }
  const r = head === 'flat' ? 5 : 4;                                    // a countersunk head's wider
  disc(x, y, r, col); ring(x, y, r, C.greyDark);
  line(x - Math.cos(a) * 3, y - Math.sin(a) * 1.5, x + Math.cos(a) * 3, y + Math.sin(a) * 1.5, C.greyDark);   // its slot, turning
}
MOMENTS.screwTest = function (p) {
  [ISO.ox, ISO.oy] = [240, 64];
  const k = SCREW_TRYING, [goesIn, how] = TRAY[k][2];
  const [x, y] = BOX_SCREWS[S.flags.sheared || SENSOR_SCREWS];
  const hole = P(x, y, 40).map(Math.round), shank = shankPx(k);
  const part = (from, to) => Math.max(0, Math.min(1, (p - from) / (to - from)));   // how far through that bit of it
  const down = ease(part(0, 0.3)), wound = part(0.34, 0.64), fail = part(0.64, 0.86);
  const away = how === 'fits' ? 0 : ease(part(0.88, 1));                // a wrong one's lifted off again
  let rise = shank + 34 * (1 - down) - shank * goesIn * wound;          // how far its head is above the box
  let dx = 0, turn = TIGHTEN * wound * Math.PI * 10;                 // winding in: clockwise (life.js)
  const failing = fail > 0 && fail < 1;
  if (failing && how === 'bind') dx = Math.round(Math.sin(fail * 60) * 1.5);          // jammed: it shakes
  if (failing && how === 'loose') dx = Math.round(Math.sin(fail * 26) * 2.5);         // it rattles from side to side
  if (how === 'spin') { turn += TIGHTEN * fail * Math.PI * 16; if (failing) rise += Math.abs(Math.sin(fail * 20)) * 2; }   // round and round, riding up and down
  if (how === 'big') { turn = 0; if (wound > 0) rise += Math.abs(Math.sin((wound + fail) * 9)) * 6 * (1 - fail); }   // it bounces off the hole
  rise += away * 40;
  const hx = hole[0] + dx, hy = Math.round(hole[1] - rise);
  standingScrew(k, hx, hy, turn, hole[1]);
  if (failing && how === 'bind') sparks(hole[0], hole[1], 5, fail, k + 3);   // (chewing at the alloy)
  const driving = p > 0.32 && p < (how === 'fits' ? 0.94 : 0.86) && how !== 'big';
  if (!driving) return;
  const handle = TRAY[k][0][1] === 'hex' ? C.car : C.red;               // a nut spinner for a hex head, else the screwdriver
  pipe(hx, hy - 2, hx + 10, hy - 30, 3, C.steel2);
  pipe(hx + 10, hy - 30, hx + 16, hy - 44, 6, handle);
};

// The fourth screw: a job once the stub's out
function screwJob() {
  job('screw3', 'Find a screw to match the fourth hole', null);
  lead('screw3', 'jar', 'The screw jar on the garage shelf', 'you', 'hopeful', 'stores');
}

Object.assign(ACTIONS, {
  dustpan() {                                                           // in the corner of the garage: for the screws
    if (screwsOnFloor()) return show('sweep');
    say('Dustpan and brush', 'They live in the corner. Nobody has ever swept this garage.');
  },
  trayscrew(k) { trayScrew(+k); }                                       // the tray: try one in the hole
});
