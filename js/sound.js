// Bland Quest Auto: sound effects, all made up in the browser (no sound files).
// sfx('clink') plays one; sfx('clink', 0.4) plays it 0.4 seconds from now.
// The browser only allows sound after the first tap, so the first sfx() call starts it up.

let AC = null, MASTER = null, NOISE = null;
let MUTED = false;
// (the browser keys keep the game's old name, so settings and saved games carry over to Bland Quest Auto)
try { MUTED = localStorage.getItem('thankless-task-muted') === '1'; } catch (e) { /* no storage: sound on */ }

// Start the sound system (once), on the first tap
function audioStart() {
  if (AC) { if (AC.state !== 'running') AC.resume().catch(() => {}); return true; }   // paused, or cut off by the phone: wake it up
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    MASTER = AC.createGain();
    MASTER.gain.value = MUTED ? 0 : 0.5;
    MASTER.connect(AC.destination);
    // once the browser lets sound play, start the background for wherever you are
    AC.onstatechange = () => { if (typeof S !== 'undefined') soundScene(S.screen, !!S.flags.running); };
    // two seconds of white noise, reused for every scrape, thud and hiss
    NOISE = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (AC.state !== 'running') AC.resume().catch(() => {});          // some browsers start it paused
    return true;
  } catch (e) { AC = null; return false; }
}
// Run `play` as soon as the sound is really going: now, or the moment it has woken up (so the first words aren't lost)
function whenAwake(play) {
  if (AC.state === 'running') return play();
  AC.resume().then(play).catch(() => {});
}
function setMuted(m) {
  MUTED = m;
  try { localStorage.setItem('thankless-task-muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  if (MASTER) MASTER.gain.value = m ? 0 : 0.5;
  if (typeof S !== 'undefined' && AC) soundScene(S.screen, !!S.flags.running);
}

// ---------- building blocks ----------
// A tone: frequency (or [from, to] for a slide), length, loudness, wave shape
function tone(at, freq, len, vol, type = 'sine') {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  const [f0, f1] = Array.isArray(freq) ? freq : [freq, freq];
  o.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(MASTER);
  o.start(at); o.stop(at + len + 0.05);
}
// A burst of filtered noise: centre frequency (or [from, to]), length, loudness, filter type
function hiss(at, freq, len, vol, kind = 'bandpass', q = 1) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISE;
  f.type = kind; f.Q.value = q;
  const [f0, f1] = Array.isArray(freq) ? freq : [freq, freq];
  f.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f); f.connect(g); g.connect(MASTER);
  s.start(at, Math.random() * 1.5, len + 0.05);
}
// Metal hitting metal: a few bright, slightly out-of-tune partials
function metal(at, base, vol) {
  for (const k of [1, 2.76, 5.4]) tone(at, base * k, 0.25 / k + 0.05, vol / k, 'triangle');
  hiss(at, 6000, 0.03, vol * 0.6, 'highpass');
}

// ---------- the sounds ----------
const SOUNDS = {
  click(t) { tone(t, 900, 0.04, 0.08, 'square'); },
  clink(t) { metal(t, 1400, 0.25); },
  ratchet(t) { for (let i = 0; i < 6; i++) { hiss(t + i * 0.07, 3500, 0.025, 0.25, 'highpass'); tone(t + i * 0.07, 2200, 0.02, 0.05, 'square'); } },
  slip(t) { metal(t, 900, 0.3); hiss(t + 0.02, [2500, 800], 0.25, 0.3); tone(t + 0.05, [500, 180], 0.3, 0.08, 'sawtooth'); },
  drop(t) { [0, 0.28, 0.45, 0.56].forEach((d, i) => metal(t + d, 2200 - i * 150, 0.25 / (i + 1))); hiss(t + 0.6, 4000, 0.9, 0.05, 'highpass'); },
  snap(t) { hiss(t, 5000, 0.05, 0.6, 'highpass'); metal(t + 0.01, 700, 0.35); metal(t + 0.35, 1800, 0.15); },
  creak(t) { tone(t, [140, 90], 0.6, 0.12, 'sawtooth'); hiss(t, [600, 300], 0.6, 0.12, 'bandpass', 4); },
  pop(t) { tone(t, [600, 200], 0.12, 0.25); hiss(t, 2000, 0.05, 0.2); },
  screws(t) { for (let i = 0; i < 40; i++) metal(t + Math.random() * 1.2, 2500 + Math.random() * 3000, 0.06 + Math.random() * 0.06); },
  ding(t) { tone(t, 1046, 0.6, 0.18); tone(t + 0.12, 1568, 0.8, 0.15); },
  bell(t) { tone(t, 1318, 0.7, 0.15); tone(t + 0.18, 1046, 0.9, 0.12); },
  buzz(t) { for (let i = 0; i < 2; i++) tone(t + i * 0.35, 140, 0.22, 0.25, 'square'); },
  thud(t) { tone(t, [120, 50], 0.25, 0.5); hiss(t, 300, 0.12, 0.3, 'lowpass'); },
  kick(t) { tone(t, [160, 40], 0.3, 0.7); hiss(t, 900, 0.3, 0.5, 'lowpass'); metal(t + 0.05, 300, 0.3); hiss(t + 0.4, [3000, 500], 0.5, 0.25); thudLater(t + 0.9); },
  van(t) { tone(t, [55, 70], 1.6, 0.18, 'sawtooth'); hiss(t, [300, 500], 1.6, 0.12, 'lowpass'); tone(t + 1.6, [70, 40], 0.8, 0.15, 'sawtooth'); },
  start(t) { for (let i = 0; i < 5; i++) { tone(t + i * 0.13, [90, 60], 0.11, 0.3, 'sawtooth'); hiss(t + i * 0.13, 400, 0.1, 0.2, 'lowpass'); } tone(t + 0.7, [60, 38], 1.4, 0.2, 'sawtooth'); hiss(t + 0.7, 250, 1.4, 0.15, 'lowpass'); },
  beep(t) { tone(t, 1760, 0.08, 0.12, 'square'); tone(t + 0.12, 1760, 0.08, 0.12, 'square'); },
  pour(t) { hiss(t, [900, 1400], 1.0, 0.18, 'bandpass', 3); },
  drawer(t) { hiss(t, [500, 900], 0.35, 0.25, 'bandpass', 2); metal(t + 0.33, 600, 0.12); },
  door(t) { tone(t, [200, 80], 0.2, 0.3); hiss(t, 500, 0.1, 0.2, 'lowpass'); },
  car(t) { hiss(t, [200, 400], 0.6, 0.08, 'lowpass'); tone(t, [70, 90], 0.6, 0.06, 'sawtooth'); },
  sad(t) { tone(t, [440, 415], 0.3, 0.12, 'triangle'); tone(t + 0.3, [392, 370], 0.5, 0.12, 'triangle'); },
  fanfare(t) { [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.12, f, 0.35, 0.15, 'triangle')); },
  siren(t) { for (let i = 0; i < 4; i++) tone(t + i * 0.45, i % 2 ? 700 : 950, 0.42, 0.08, 'triangle'); },   // nee-naw
  policesiren(t) {                                                     // a proper police two-tone: nee-naw, coming up behind, louder and louder, then off as it pulls in
    const o1 = AC.createOscillator(), o2 = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o1.type = 'sawtooth'; o2.type = 'square';                          // two horns, a little apart: a hard, brassy sound
    for (let i = 0; i < 10; i++) {                                     // hi, lo, hi, lo… half a second each
      const at = t + i * 0.5, hz = i % 2 ? 725 : 960;
      o1.frequency.setValueAtTime(hz, at); o2.frequency.setValueAtTime(hz * 1.01, at);
    }
    f.type = 'lowpass'; f.frequency.value = 2600;                      // take the fizz off the top
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.4);                // far off behind you…
    g.gain.exponentialRampToValueAtTime(0.09, t + 3.6);                // …right on your bumper
    g.gain.setValueAtTime(0.09, t + 4.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5);                // and off
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(MASTER);
    o1.start(t); o2.start(t); o1.stop(t + 5.1); o2.stop(t + 5.1);
  },
  ping(t) { tone(t, 2093, 0.5, 0.2); tone(t, 4186, 0.25, 0.05); },                                            // the breathalyser: done, you can stop blowing
  beep3(t) { for (let i = 0; i < 3; i++) tone(t + i * 0.25, 2000, 0.12, 0.14, 'square'); },                     // the breathalyser at red
  ringtone(t) { for (let i = 0; i < 6; i++) tone(t + i * 0.08, i % 2 ? 1320 : 1040, 0.07, 0.1, 'square'); }   // a mobile ringing (one burst)
};
function thudLater(t) { tone(t, [100, 45], 0.25, 0.4); hiss(t, 300, 0.15, 0.3, 'lowpass'); }

// Play a sound now, or `delay` seconds from now
function sfx(name, delay = 0) {
  if (MUTED || !audioStart() || !SOUNDS[name]) return;
  try { SOUNDS[name](AC.currentTime + 0.01 + delay); } catch (e) { /* a sound failing never stops the game */ }
}

// ---------- the breath test: the blowing, and a beep for each light, climbing from low to high ----------
let BLOW = null;                                                       // the blowing sound while it plays: { src, gain }
function blowSound(on) {
  if (BLOW) {                                                          // stop what's playing (it fades out)
    try { BLOW.gain.gain.setTargetAtTime(0.0001, AC.currentTime, 0.05); BLOW.src.stop(AC.currentTime + 0.3); } catch (e) { /* ignore */ }
    BLOW = null;
  }
  if (!on || MUTED || !audioStart()) return;
  try {
    const src = AC.createBufferSource(), f = AC.createBiquadFilter(), gain = AC.createGain(), lfo = AC.createOscillator(), wob = AC.createGain();
    src.buffer = NOISE; src.loop = true;                               // breath: rushing noise…
    f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.7;     // …round a breathy pitch
    gain.gain.setValueAtTime(0.0001, AC.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.1, AC.currentTime + 0.12);   // (soft, under the beeps)
    lfo.frequency.value = 5; wob.gain.value = 0.05;                    // a little flutter, like lips on the tube
    lfo.connect(wob); wob.connect(gain.gain);
    src.connect(f); f.connect(gain); gain.connect(MASTER);
    src.start(); lfo.start();
    BLOW = { src, gain };
  } catch (e) { /* never stop the game for a sound */ }
}
// Light k (0 to 9) coming on: a short beep, higher for each one
function breathBeep(k) {
  if (MUTED || !audioStart()) return;
  const pitch = 260 * Math.pow(1.2, k);                                // from a low boop to a high beep
  const loud = 0.16 + k * 0.016;                                       // and a bit louder each time
  try { tone(AC.currentTime + 0.01, pitch, 0.13, loud, 'square'); } catch (e) { /* ignore */ }
}

// ---------- muffled chatter when someone talks: syllables of "mwah-mwuh-mwa", no real words ----------
// n = how many syllables (longer speeches chatter longer), pitch = the voice (low for some, higher for others)
function chatter(n, pitch = 140) {
  if (MUTED || !audioStart()) return;
  whenAwake(() => mumble(n, pitch));
}
// The syllables themselves, one after another
function mumble(n, pitch) {
  const lowVoice = pitch < 200;                                          // a man's voice: quieter through the muffling…
  const loudness = lowVoice ? 2.2 : 2;                                   // …so it's played louder, level with a woman's (the filters take most of it away: these come out about half of full volume)
  try {
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;   // muffled, as if through a wall
    lp.connect(MASTER);
    let t = AC.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      const len = 0.07 + Math.random() * 0.09, f = pitch * (0.85 + Math.random() * 0.35);
      const o = AC.createOscillator(), bp = AC.createBiquadFilter(), g = AC.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (0.9 + Math.random() * 0.2), t + len);
      bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(500 + Math.random() * 700, t);   // a different vowel each time
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loudness, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(bp); bp.connect(g); g.connect(lp);
      o.start(t); o.stop(t + len + 0.02);
      t += len + (Math.random() < 0.2 ? 0.12 : 0.025);                                 // little gaps between words
    }
  } catch (e) { /* never stop the game for a sound */ }
}

// A real car horn: two buzzing notes a third apart (about 410 and 510 Hz), held, then let go.
// The buzz comes from clipping the waves hard (like the horn's metal disc slapping); then a filter takes the edge off.
function carHorn(at, len, vol, bright) {
  const shaper = AC.createWaveShaper(), f = AC.createBiquadFilter(), body = AC.createBiquadFilter(), g = AC.createGain();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 6); }         // hard clipping: the buzz
  shaper.curve = curve;
  f.type = 'lowpass'; f.frequency.value = bright;                                                  // how bright it sounds (duller far away)
  body.type = 'peaking'; body.frequency.value = 1100; body.Q.value = 2; body.gain.value = 8;     // the horn's honky middle
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02);                                           // it comes on fast…
  g.gain.setValueAtTime(vol, at + len);                                                          // …holds…
  g.gain.exponentialRampToValueAtTime(0.0001, at + len + 0.08);                                  // …and stops when you let go
  shaper.connect(f); f.connect(body); body.connect(g); g.connect(MASTER);
  for (const [freq, level] of [[410, 0.6], [512, 0.5]]) {                                        // the two horns
    const o = AC.createOscillator(), og = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq * 0.96, at);                                                  // a tiny swoop up as the disc gets going
    o.frequency.linearRampToValueAtTime(freq, at + 0.04);
    og.gain.value = level;
    o.connect(og); og.connect(shaper);
    o.start(at); o.stop(at + len + 0.12);
  }
}

// ---------- the car radio: three stations of chiptunes in the old home-computer style, made up here ----------
// Like the 1980s sound chips: a lead with vibrato, chords played as super-fast arpeggios,
// a bass that bounces between octaves, and drums made of noise. All the tunes are our own.
// Each station: beats per minute, then 4 bars of 16 steps:
//   lead: MIDI notes (0 = rest, -1 = keep holding the note before)
//   chords: one per bar: [root note, 'maj' or 'min']; the bass and the arpeggio follow it
//   bass: per step, how far above the root (0 or 12 bounces an octave; null = rest)
//   drums: per step: k = kick, s = snare, h = hi-hat, . = nothing
const STATIONS = [
  { name: 'CHIP FM', bpm: 140,
    lead: [69, -1, -1, 72, -1, 76, -1, -1, 74, -1, 72, -1, 71, -1, 69, -1,
           72, -1, -1, -1, 69, -1, 72, -1, 77, -1, -1, -1, 76, -1, 74, -1,
           76, -1, -1, 79, -1, -1, 76, -1, 72, -1, 74, -1, 76, -1, -1, -1,
           74, -1, 71, -1, 67, -1, 71, -1, 74, -1, -1, -1, 0, 0, 0, 0],
    chords: [[45, 'min'], [41, 'maj'], [48, 'maj'], [43, 'maj']],
    bass: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 7, 12],
    drums: 'k.h.s.h.k.k.s.hh' },
  { name: '8BIT GOLD', bpm: 118,
    lead: [74, -1, -1, -1, -1, -1, 77, -1, 76, -1, 74, -1, 72, -1, 74, -1,
           70, -1, -1, -1, -1, -1, -1, -1, 74, -1, 72, -1, 70, -1, 69, -1,
           72, -1, -1, -1, 76, -1, -1, -1, 79, -1, -1, -1, 77, -1, 76, -1,
           73, -1, -1, -1, -1, -1, -1, -1, 76, -1, -1, -1, 0, 0, 0, 0],
    chords: [[38, 'min'], [34, 'maj'], [36, 'maj'], [33, 'maj']],
    bass: [0, null, 12, 0, null, 12, 0, 12, 0, null, 12, 0, null, 12, 7, 12],
    drums: 'k...s...k.k.s..h' },
  { name: 'BLEEP 99', bpm: 158,
    lead: [76, 79, 83, 79, 76, 79, 83, 88, 86, 83, 79, 83, 81, 79, 78, 79,
           76, -1, 79, -1, 84, -1, 83, -1, 79, -1, 76, -1, 72, -1, 76, -1,
           78, -1, 81, -1, 86, -1, 85, -1, 81, -1, 78, -1, 74, -1, 78, -1,
           75, -1, 78, -1, 83, -1, -1, -1, 87, -1, -1, -1, 83, -1, 78, -1],
    chords: [[40, 'min'], [36, 'maj'], [38, 'maj'], [35, 'maj']],
    bass: [0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12, 0, 12],
    drums: 'k.hhs.hhk.hks.hh' }
];
let RADIO_PLAYING = { station: -1, timer: null, step: 0, next: 0 };
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);
const CHORD = { maj: [0, 4, 7], min: [0, 3, 7] };

// The lead: two square waves a hair apart (that fat, phasey sound), a quick attack, then vibrato creeping in
function chipLead(at, note, len) {
  const f = midiHz(note), g = AC.createGain(), lp = AC.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 3200;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.045, at + 0.006);
  g.gain.setValueAtTime(0.034, at + 0.05);
  g.gain.setValueAtTime(0.034, at + len * 0.92);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  const lfo = AC.createOscillator(), depth = AC.createGain();
  lfo.frequency.value = 6;
  depth.gain.setValueAtTime(0, at);
  depth.gain.linearRampToValueAtTime(f * 0.012, at + Math.min(0.25, len * 0.6));      // vibrato fades in on long notes
  lfo.connect(depth);
  for (const detune of [-6, 6]) {
    const o = AC.createOscillator();
    o.type = 'square'; o.frequency.value = f; o.detune.value = detune;
    depth.connect(o.frequency);
    o.connect(lp); o.start(at); o.stop(at + len + 0.02);
  }
  lp.connect(g); g.connect(MASTER);
  lfo.start(at); lfo.stop(at + len + 0.02);
}
// A chord as an arpeggio: the three notes in turn, fifty times a second
function chipArp(at, root, kind, len) {
  const o = AC.createOscillator(), g = AC.createGain(), notes = CHORD[kind].map(n => root + 24 + n);
  o.type = 'square';
  for (let t = 0, k = 0; t < len; t += 0.02, k++) o.frequency.setValueAtTime(midiHz(notes[k % 3]), at + t);
  g.gain.setValueAtTime(0.014, at); g.gain.setValueAtTime(0.014, at + len * 0.9); g.gain.linearRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(MASTER); o.start(at); o.stop(at + len + 0.02);
}
// The bass: a short, punchy, muffled square
function chipBass(at, note, len) {
  const o = AC.createOscillator(), g = AC.createGain(), lp = AC.createBiquadFilter();
  o.type = 'square'; o.frequency.value = midiHz(note);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(1400, at); lp.frequency.exponentialRampToValueAtTime(300, at + len);
  g.gain.setValueAtTime(0.07, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len * 0.95);
  o.connect(lp); lp.connect(g); g.connect(MASTER); o.start(at); o.stop(at + len);
}
// The drums: a kick (a quick drop in pitch), a snare (noise and a thump), a hi-hat (a tick of noise)
function chipDrum(at, kind) {
  if (kind === 'k') { tone(at, [170, 42], 0.14, 0.22); return; }
  if (kind === 's') { hiss(at, 1800, 0.13, 0.12); tone(at, [240, 160], 0.07, 0.06, 'triangle'); return; }
  if (kind === 'h') hiss(at, 7500, 0.03, 0.04, 'highpass');
}
// Start a station playing (keeps going until radioOff); a little ahead of time, so it never stutters
function radioOn(k) {
  if (RADIO_PLAYING.station === k) return;
  radioOff();
  const st = STATIONS[k], step = 60 / st.bpm / 4;
  RADIO_PLAYING = { station: k, timer: null, step: 0, next: AC.currentTime + 0.05 };
  const R = RADIO_PLAYING;
  R.timer = setInterval(() => {
    while (R.next < AC.currentTime + 0.3) {                                                     // queue up the next 0.3 seconds
      const n = R.step % st.lead.length, inBar = n % 16, [root, kind] = st.chords[Math.floor(n / 16)];
      const note = st.lead[n];
      if (note > 0) {                                                                            // a new lead note: how long is it held?
        let hold = 1;
        while (hold < 16 && st.lead[(n + hold) % st.lead.length] === -1) hold++;
        chipLead(R.next, note, hold * step);
      }
      if (inBar % 4 === 0) chipArp(R.next, root, kind, step * 4);                                 // the chord, one beat at a time
      const b = st.bass[inBar];
      if (b !== null) chipBass(R.next, root + b, step * 0.9);
      chipDrum(R.next, st.drums[inBar]);
      R.next += step;
      R.step++;
    }
  }, 80);
}
function radioOff() {
  if (RADIO_PLAYING.timer) clearInterval(RADIO_PLAYING.timer);
  RADIO_PLAYING = { station: -1, timer: null, step: 0, next: 0 };
}

// ---------- background sound for each screen, and the engine ----------
let AMB = { name: null, nodes: [], timers: [] };
let ENGINE = null;                       // the running engine: { oscs, filter, gain }
// A looping hum or hiss that runs until the screen changes
function loopNoise(freq, vol, kind = 'lowpass') {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISE; s.loop = true; f.type = kind; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(MASTER); s.start();
  AMB.nodes.push(s);
}
function loopTone(freq, vol, type = 'sine') {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = vol;
  o.connect(g); g.connect(MASTER); o.start();
  AMB.nodes.push(o);
}
// Every so often, play a sound (birds, a distant horn…)
function every(minS, maxS, name) {
  const next = () => { AMB.timers.push(setTimeout(() => { sfx(name); next(); }, (minS + Math.random() * (maxS - minS)) * 1000)); };
  next();
}
function stopAmbience() {
  AMB.nodes.forEach(n => { try { n.stop(); } catch (e) { /* already stopped */ } });
  AMB.timers.forEach(clearTimeout);
  AMB = { name: null, nodes: [], timers: [] };
}
// Start the background for a screen (only changes when the screen does)
const AMBIENCE = {
  home() { loopNoise(400, 0.02); every(2, 5, 'bird'); },
  city() { loopNoise(250, 0.05); every(4, 9, 'horn'); },
  place() { loopNoise(600, 0.015, 'bandpass'); },
  garage() { loopTone(100, 0.012); loopTone(200, 0.006); },
  toolbox() { loopTone(100, 0.01); },
  under() { loopTone(100, 0.008); },
  underZoom() { loopTone(100, 0.008); },
  bonnet() { loopTone(100, 0.01); },
  bench() { loopTone(100, 0.01); },
  yard() { loopNoise(500, 0.03); every(5, 10, 'bark'); }
};
// Rain: a hiss of drops (louder and fuller the harder it rains), and the odd drip off something
function rainSound(level) {
  loopNoise(5000, 0.012 * level, 'highpass');                         // the patter
  loopNoise(1400, 0.008 * level, 'bandpass');                         // the body of it
  if (level >= 3) loopNoise(300, 0.02 * (level - 2));                 // a downpour: a low roar under it
  every(0.4, 1.6 / level, 'drip');
}
// Called after every repaint: the right background, and the engine running or not
function soundScene(screen, engineRunning) {
  if (!AC || AC.state !== 'running' || MUTED) { stopAmbience(); engineOff(); radioOff(); return; }
  // the radio: only heard sitting in the car, with the key at I or more
  const radio = typeof S !== 'undefined' && S.radio;
  if (radio && radio.on && S.key >= 1 && screen === 'dash') radioOn(radio.station); else radioOff();
  const rain = typeof rainLevel === 'function' ? rainLevel(screen) : 0;   // raining here? (road.js)
  const name = screen + (rain ? ':rain' + rain : '');                      // the background changes when the rain does
  if (AMB.name !== name) {
    stopAmbience(); AMB.name = name;
    if (AMBIENCE[screen]) AMBIENCE[screen]();
    if (rain) rainSound(rain);
  }
  const near = ['dash', 'garage', 'bonnet', 'under', 'underZoom', 'toolbox', 'bench'].includes(screen);
  if (engineRunning && near) engineOn(screen === 'dash' ? 0.22 : 0.1); else engineOff();
}
// The engine ticking over: two low buzzes, muffled, pulsing with each firing
function engineOn(vol) {
  if (ENGINE) { ENGINE.gain.gain.setTargetAtTime(vol, AC.currentTime, 0.2); return; }
  const g = AC.createGain(), f = AC.createBiquadFilter(), am = AC.createGain(), lfo = AC.createOscillator(), lfoGain = AC.createGain();
  f.type = 'lowpass'; f.frequency.value = 260;
  g.gain.value = 0.0001; g.gain.setTargetAtTime(vol, AC.currentTime, 0.3);
  am.gain.value = 0.7; lfo.frequency.value = 13; lfoGain.gain.value = 0.3;
  lfo.connect(lfoGain); lfoGain.connect(am.gain);
  const oscs = [36, 72, 108].map((fr, i) => { const o = AC.createOscillator(); o.type = i ? 'sawtooth' : 'square'; o.frequency.value = fr; o.connect(am); o.start(); return o; });
  am.connect(f); f.connect(g); g.connect(MASTER); lfo.start();
  ENGINE = { oscs, lfo, filter: f, gain: g };
}
function engineOff() {
  if (!ENGINE) return;
  const e = ENGINE; ENGINE = null;
  e.gain.gain.setTargetAtTime(0.0001, AC.currentTime, 0.15);
  setTimeout(() => { e.oscs.forEach(o => o.stop()); e.lfo.stop(); }, 800);
}
// A blip of the accelerator: the engine note rises and falls
function engineRev() {
  if (!ENGINE) return;
  const t = AC.currentTime;
  ENGINE.oscs.forEach((o, i) => { const base = [36, 72, 108][i]; o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 3.2, t + 0.35); o.frequency.exponentialRampToValueAtTime(base, t + 1.6); });
  ENGINE.filter.frequency.cancelScheduledValues(t); ENGINE.filter.frequency.setValueAtTime(260, t);
  ENGINE.filter.frequency.linearRampToValueAtTime(1200, t + 0.35); ENGINE.filter.frequency.exponentialRampToValueAtTime(260, t + 1.6);
  ENGINE.lfo.frequency.setValueAtTime(13, t); ENGINE.lfo.frequency.linearRampToValueAtTime(40, t + 0.35); ENGINE.lfo.frequency.exponentialRampToValueAtTime(13, t + 1.6);
}
// More one-off sounds for the backgrounds
SOUNDS.splash = t => {                                               // a car through a deep puddle: a whoosh, a heavy slap of water, then it pattering down
  hiss(t, [400, 2400], 0.25, 0.35, 'bandpass', 0.8);
  hiss(t + 0.05, [1800, 500], 0.7, 0.3, 'lowpass');
  tone(t, [140, 60], 0.3, 0.12, 'sine');
  for (let i = 0; i < 14; i++) hiss(t + 0.35 + i * 0.06 + Math.random() * 0.04, 3000 + Math.random() * 2500, 0.05, 0.06, 'bandpass', 4);
};
SOUNDS.kerching = t => {                                             // an old cash register: the lever, the bell, the drawer shooting out, and the coins
  tone(t, [260, 150], 0.05, 0.25, 'square'); hiss(t, 2400, 0.05, 0.4, 'bandpass', 3);   // ker- (the lever going down)
  hiss(t + 0.07, 3200, 0.03, 0.3, 'bandpass', 5);                     // …and its click
  for (const [f, v] of [[2093, 0.35], [2637, 0.22], [3951, 0.14], [5588, 0.06]]) tone(t + 0.14, f, 1.0, v);   // -CHING (the bell, struck hard, ringing on)
  hiss(t + 0.18, [1200, 400], 0.2, 0.25, 'lowpass');                  // the drawer, shooting out
  tone(t + 0.36, [150, 80], 0.1, 0.35, 'square');                     // it hits its stop…
  for (let k = 0; k < 6; k++) metal(t + 0.38 + k * 0.06 + Math.random() * 0.03, 2800 + Math.random() * 1800, 0.14 - k * 0.015);   // …and the coins in it jump and jingle
};
// The fruit machine: a reel stopping dead (ker-chunk), no win (a flat double beep going down), and a win (coins pouring out)
SOUNDS.kerchunk = t => {
  tone(t, 240, 0.04, 0.12, 'square'); hiss(t, 1800, 0.03, 0.15, 'bandpass', 3);       // ker-
  tone(t + 0.07, [130, 70], 0.12, 0.35); hiss(t + 0.07, 500, 0.08, 0.3, 'lowpass');   // -chunk
};
SOUNDS.nowin = t => { tone(t, 330, 0.16, 0.12, 'square'); tone(t + 0.2, 220, 0.4, 0.12, 'square'); };
SOUNDS.coins = t => {
  for (let k = 0; k < 40; k++) metal(t + 0.25 + k * 0.03 + Math.random() * 0.03, 2600 + Math.random() * 1800, 0.07);   // each coin landing
};
SOUNDS.drip = t => tone(t, [1800 + Math.random() * 1400, 900], 0.05, 0.03);   // a drop off a gutter
SOUNDS.sigh = t => { hiss(t, [900, 260], 1.3, 0.07, 'bandpass', 1.5); tone(t, [190, 120], 1.1, 0.02); };   // a long, heavy sigh
SOUNDS.bird = t => { const f = 2800 + Math.random() * 1200; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(t + i * 0.11, [f, f * 1.35], 0.08, 0.05); };
SOUNDS.hornnear = t => carHorn(t, 0.5, 0.22, 3200);                // our own horn, right here
SOUNDS.horn = t => carHorn(t, 0.35, 0.03, 1400);                     // someone else's, down the street (duller)
SOUNDS.bark = t => { for (let i = 0; i < 2; i++) { tone(t + i * 0.22, [420, 260], 0.12, 0.12, 'sawtooth'); hiss(t + i * 0.22, 900, 0.1, 0.1); } };
SOUNDS.carpass = t => { hiss(t, [180, 700], 0.9, 0.12, 'lowpass'); hiss(t + 0.9, [700, 150], 0.9, 0.12, 'lowpass'); tone(t, [55, 75], 0.9, 0.05, 'sawtooth'); tone(t + 0.9, [75, 48], 0.9, 0.05, 'sawtooth'); };
SOUNDS.rollerdoor = t => {                                          // a roller door going up: a rattle of slats and a low rumble
  for (let i = 0; i < 16; i++) hiss(t + i * 0.07, 1400 + i * 40, 0.045, 0.07, 'bandpass', 4);
  tone(t, [60, 85], 1.15, 0.05, 'sawtooth'); tone(t + 1.1, 120, 0.08, 0.08, 'square');   // …and a clunk at the top
};
SOUNDS.glass = t => { hiss(t, 5000, 0.25, 0.2, 'highpass'); for (let i = 0; i < 9; i++) tone(t + 0.03 + i * 0.045 + Math.random() * 0.04, 2400 + Math.random() * 2600, 0.06, 0.035); };   // breaking glass, and bits tinkling down
// ---------- the siren and the glass smash (Steve picked these for now, 2026-12-02: "none is good", so they may change) ----------
// A held note whose pitch slides through points [[seconds, Hz], ...], through a lowpass filter; fades in and out at its ends
function slide(at, type, pts, len, vol, lowpass) {
  const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(pts[0][1], at);
  for (const [t, hz] of pts.slice(1)) o.frequency.linearRampToValueAtTime(hz, at + t);
  f.type = 'lowpass'; f.frequency.value = lowpass;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.03);              // in…
  g.gain.setValueAtTime(vol, at + len - 0.1);                       // …held…
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);            // …and out
  o.connect(f); f.connect(g); g.connect(MASTER);
  o.start(at); o.stop(at + len + 0.05);
}
// The ANGER meter's full: an air-raid siren, winding up from low to a howl, then dropping (option 4)
SOUNDS.alarm = t => {
  const pts = [[0, 150], [0.8, 850], [1.1, 860], [1.5, 380]];
  slide(t, 'sawtooth', pts, 1.5, 0.12, 3000);
  slide(t, 'sawtooth', pts.map(([s, hz]) => [s, hz * 1.012]), 1.5, 0.12, 3000);   // a second one, slightly out of tune: the howl
};
// One bit of glass hitting the floor: a tick and a few out-of-tune partials, gone fast
function shard(at, hz, vol) {
  for (const [k, v, len] of [[1, 1, 0.09], [2.32, 0.6, 0.06], [4.25, 0.35, 0.04]]) {
    if (hz * k < 16000) tone(at, hz * k, len + Math.random() * 0.05, vol * v);
  }
  hiss(at, 6000, 0.02, vol * 0.8, 'highpass', 0.7);
}
// The headlight kicked in (option B, "headlight crunch"): a sharp crack, the plastic giving, the crunch, then bits bouncing off the floor,
// as long as the still is up
SOUNDS.smash = t => {
  const len = (typeof STILL_MS === 'number' ? STILL_MS : 1800) / 1000;            // as long as the still
  hiss(t, 1000, 0.04, 1.0, 'highpass', 0.7);                                       // the crack
  tone(t, [300, 90], 0.12, 0.35);                                                  // the housing giving
  hiss(t + 0.01, 1800, 0.35, 0.6, 'bandpass', 2);                                  // the crunch
  hiss(t + 0.03, 4000, 0.5, 0.35, 'highpass', 0.7);
  for (let i = 0; i < 28; i++) {                                                   // bits bouncing off the floor, most at the start
    const r = Math.pow(Math.random(), 2);
    shard(t + 0.05 + r * (len - 0.3), 1500 + Math.random() * 3000, 0.14 * (1 - r * 0.8));
  }
};
SOUNDS.angerup = t => { tone(t, [260, 620], 0.28, 0.05, 'sawtooth'); tone(t, [130, 310], 0.28, 0.04, 'square'); };   // anger rising
SOUNDS.msgtone = t => { tone(t, 2093, 0.08, 0.07, 'square'); tone(t + 0.13, 2093, 0.08, 0.07, 'square'); };   // a text message: beep beep
SOUNDS.plink = t => { tone(t, [1900, 1300], 0.09, 0.06); };
SOUNDS.lightning = t => { hiss(t, 3000, 0.08, 0.9, 'highpass'); hiss(t + 0.02, 1500, 0.3, 0.6, 'bandpass'); tone(t, [90, 40], 1.2, 0.35, 'sawtooth'); hiss(t + 0.1, [500, 120], 1.8, 0.35, 'lowpass'); };   // struck by lightning: a sharp CRACK, then the thunder rolling (Steve)
SOUNDS.tinkle = t => { [2637, 3136, 3520, 4186, 3520, 3136].forEach((f, i) => tone(t + i * 0.05, f, 0.1, 0.04, 'triangle')); };   // little feet scuttling off: a quick run of high notes (Steve)
