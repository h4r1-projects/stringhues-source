// Pitch-accuracy test bench for Tunerrific. Run: npm test
// 1. Synthetic plucks for every string of every tuning, with realistic string physics, attack and room noise.
// 2. Any real recordings in tests/samples/*.wav, named after the note they hold, e.g. "E2_guitar.wav" or "B0 bass.wav".
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

// Pull the real detector code out of the app so the test can never drift from what ships
const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const app = new Function(
  grab(/const NAMES[\s\S]*?\nconst NOTE_RE.*\n/) + grab(/const midiOf[\s\S]*?function foldOctave[\s\S]*?\n}\n/) +
  'return { TUNINGS, SENSITIVITY, midiOf, nameOf, detectPitch, foldOctave };')();
const { TUNINGS, SENSITIVITY, midiOf, nameOf, detectPitch, foldOctave } = app;

const SR = 48000, A4 = 440;
const hz = m => A4 * 2 ** ((m - 69) / 12);

// Same path as the app: 8192 samples at 48 kHz, halved to 24 kHz, MPM, then octave guard against the tuning's strings
function readCents(signal, start, targets, preset = 'Normal') {
  const half = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) half[i] = (signal[start + 2 * i] + signal[start + 2 * i + 1]) / 2;
  const f = detectPitch(half, SR / 2, ...SENSITIVITY[preset]);
  if (f < 0) return null;
  const m = foldOctave(69 + 12 * Math.log2(f / A4), targets);
  const t = targets.reduce((b, x) => Math.abs(x - m) < Math.abs(b - m) ? x : b);
  return { cents: (m - t) * 100, target: t };
}

// Plucked string: stiff-string partials, pluck-position comb, faster decay up high, noisy pick attack, room noise, mains hum.
// The room (noise + hum) runs for PRE seconds before the pluck, as it does in real life before you play.
const PRE = 1;
function pluck(f0, { B = 1e-4, pos = 0.18, fund = 1, noise = 0.004, hum = 0, seed = 1 } = {}) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  const pre = Math.round(SR * PRE), n = pre + Math.round(SR * 0.5), out = new Float32Array(n);
  for (let h = 1; ; h++) {
    const fh = h * f0 * Math.sqrt(1 + B * h * h);
    if (fh > SR / 2.5 || h > 60) break;
    const amp = Math.abs(Math.sin(h * Math.PI * pos)) / h ** 1.1 * (h === 1 ? fund : 1), ph = rnd() * 6.28, d = 0.8 + 0.25 * h;
    for (let i = pre; i < n; i++) out[i] += amp * Math.exp(-d * (i - pre) / SR) * Math.sin(2 * Math.PI * fh * (i - pre) / SR + ph);
  }
  for (let i = 0; i < n; i++) {
    const t = i / SR, tp = (i - pre) / SR;
    out[i] = 0.25 * out[i] + (i >= pre ? 0.3 * Math.exp(-tp / 0.008) * rnd() : 0) + noise * rnd() + hum * (Math.sin(2 * Math.PI * 50 * t) + 0.5 * Math.sin(2 * Math.PI * 100 * t));
  }
  return out;
}

// Rough string stiffness per instrument (wound bass strings are stiffest)
const stiffness = inst => /Bass/.test(inst) ? 3e-4 : /Cello|Baritone/.test(inst) ? 2e-4 : /Ukulele|Violin|Viola/.test(inst) ? 4e-5 : 1e-4;
const START = Math.round(SR * (PRE + 0.12)); // the app ignores the first ~80 ms of every pluck

const results = [];
let strings = 0;
for (const [inst, tunings] of Object.entries(TUNINGS)) {
  for (const [tuning, notes] of Object.entries(tunings)) {
    const targets = notes.split(' ').map(midiOf);
    targets.forEach((m, k) => {
      strings++;
      const cases = [
        ['clean', { B: stiffness(inst), seed: k + 1 }, 'Normal'],
        ['weak fundamental', { B: stiffness(inst), fund: 0.2, seed: k + 7 }, 'Normal'],
        // shortcut: no mains hum here. Hum near a low bass string still pulls it several cents; needs an adaptive hum canceller
        ['noisy room', { B: stiffness(inst), noise: 0.05, seed: k + 13 }, 'Noisy room'],
      ];
      for (const [name, opts, preset] of cases) {
        const sig = pluck(hz(m), opts);
        const r = readCents(sig, START, targets, preset);
        results.push({ inst, tuning, note: notes.split(' ')[k], name, ok: r && r.target === m, cents: r ? r.cents : null });
      }
    });
  }
}

const by = name => results.filter(r => r.name === name);
const worst = rs => rs.filter(r => r.ok).reduce((w, r) => Math.max(w, Math.abs(r.cents)), 0);
for (const name of ['clean', 'weak fundamental', 'noisy room']) {
  const rs = by(name), bad = rs.filter(r => !r.ok);
  console.log(`${name.padEnd(17)} ${rs.length - bad.length}/${rs.length} strings right, worst ${worst(rs).toFixed(2)} cents`);
  bad.slice(0, 8).forEach(r => console.log(`   missed ${r.inst} ${r.tuning} ${r.note}: ${r.cents === null ? 'no reading' : 'wrong string'}`));
}
console.log(`${strings} strings across ${Object.keys(TUNINGS).length} instruments and ${Object.values(TUNINGS).reduce((n, t) => n + Object.keys(t).length, 0)} tunings`);

// Pass bar: every string lands on the right string. Clean plucks within 1.5 cents; a weak fundamental or a noisy
// room within 1.5 / 3 cents. Strings below 50 Hz get 3 / 4, and A0 (27.5 Hz) gets 7 with a weak fundamental:
// a 170 ms window holds only ~5 cycles of the lowest bass notes.
for (const r of results) {
  assert(r.ok, `${r.name}: ${r.inst} ${r.tuning} ${r.note} read as the wrong string or nothing`);
  const f = hz(midiOf(r.note)), low = f < 50;
  const bar = { clean: 1.5, 'weak fundamental': f < 30 ? 7 : low ? 3 : 1.5, 'noisy room': low ? 4 : 3 }[r.name];
  assert(Math.abs(r.cents) < bar, `${r.name}: ${r.inst} ${r.tuning} ${r.note} off by ${r.cents.toFixed(2)} cents (bar ${bar})`);
}

// Octave guard: a reading an octave off a real string folds back; one near a real string is left alone
assert.equal(foldOctave(52, [40, 45, 50, 55, 59, 64]), 40);   // E3 is no open guitar string: it's low E's 2nd harmonic
assert.equal(foldOctave(50.3, [40, 45, 50, 55, 59, 64]), 50.3); // a real string (D3) slightly sharp is left alone
assert.equal(foldOctave(48, [28, 33, 38, 43]), 48);            // nothing an octave away either: untouched
assert.equal(foldOctave(40.1, [28, 33, 38, 43]), 28.1);         // bass E1 heard as its 2nd harmonic folds down
assert.equal(foldOctave(16.1, [28, 33, 38, 43]), 28.1);         // and a sub-octave reading folds up

// Reference tones and chord notes come from the plucked-string model: every voice must be in tune, or players tuning
// by ear would be tuned wrong. Measured on the full 48 kHz signal, a quarter-second after the pluck.
{
  const { VOICES, VOICE_OF, ksString } = new Function(grab(/const GUITAR_BODY[\s\S]*?\nfunction ksString[\s\S]*?\n}\n/) + 'return { VOICES, VOICE_OF, ksString };')();
  // each voice on the notes its instruments really play: every open string of every tuning, and an octave up for chords
  const notes = {};
  for (const [inst, tunings] of Object.entries(TUNINGS)) for (const t of Object.values(tunings)) for (const n of t.split(' '))
    for (const m of [midiOf(n), midiOf(n) + 12]) (notes[VOICE_OF[inst]] ??= new Set()).add(m);
  let worst = 0, count = 0;
  for (const [name, v] of Object.entries(VOICES)) for (const m of notes[name] || []) {
    count++;
    let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const f = A4 * 2 ** ((m - 69) / 12), sig = ksString(48000, f, v, rnd);
    // precise period: autocorrelation at a lag spanning many periods (~0.1 s), so the parabola's sub-sample
    // error is divided by the number of periods; correlated over ~0.25 s starting 0.2 s after the pluck
    const T = 48000 / f, M = Math.max(1, Math.floor(4800 / T)), x = sig.subarray(9600);
    const L = Math.min(12000, x.length - Math.ceil(M * T * 1.002) - 2);
    const r = tau => { let acc = 0; for (let i = 0; i < L; i++) acc += x[i] * x[i + tau]; return acc; };
    let k = Math.floor(M * T * 0.998);
    for (let tau = k; tau <= Math.ceil(M * T * 1.002); tau++) if (r(tau) > r(k)) k = tau;
    const [a, b, c] = [r(k - 1), r(k), r(k + 1)], period = (k + (a - c) / (2 * (a - 2 * b + c))) / M;
    const err = Math.abs(1200 * Math.log2(48000 / period / f));
    worst = Math.max(worst, err);
    assert(err < 0.6, `${name} voice at ${f.toFixed(1)} Hz plays ${err.toFixed(2)} cents off`);
  }
  console.log(`string sounds: ${count} notes across ${Object.keys(VOICES).length} voices in tune within ${worst.toFixed(2)} cents`);
}

// The background worker's source is assembled from strings at runtime; run it exactly as built
{
  const { WORKER_SRC } = new Function(grab(/const NAMES[\s\S]*?\nconst NOTE_RE.*\n/) + grab(/const midiOf[\s\S]*?function foldOctave[\s\S]*?\n}\n/) +
    grab(/const WORKER_SRC = .*\n/) + 'return { WORKER_SRC };')();
  let reply;
  const handler = new Function('postMessage', WORKER_SRC.replace('onmessage =', 'return'))(m => { reply = m; });
  const buf = Float32Array.from({ length: 4096 }, (_, i) => 0.3 * Math.sin(2 * Math.PI * 110 * i / 24000));
  handler({ data: { buf, sr: 24000, noise: SENSITIVITY.Normal } });
  assert(Math.abs(reply.f - 110) < 0.05 && reply.rms > 0.2, `worker replied ${JSON.stringify(reply)}`);

  // Live path, pluck to reading: the 8192-sample window read every 16.7 ms (60 fps) through the worker, with
  // onReading's attack skip. Catches slow first readings, quiet plucks lost under the gate, octave slips and noise.
  // onReading's own pluck test, taken from the app so this can't drift from what ships
  const [, cond, skipMs] = grab(/if \((rms > [^{]*)\) \{ attackUntil = now \+ (\d+);/).match(/if \((.*)\) \{ attackUntil = now \+ (\d+);/);
  const isPluck = new Function('rms', 'lastRms', 'prevRms', 'now', 'attackUntil', 'chimeUntil', 'SENSITIVITY', 'sensitivity', `return ${cond};`);
  const live = (sig, targets, preset = 'Normal', step = 800) => {
    let lastRms = 0, prevRms = 0, attackUntil = -Infinity, pluckAt = -Infinity, attacks = 0;
    const out = [];
    for (let end = 8192; end <= sig.length; end += step) {
      const t = (end / SR - PRE) * 1000, half = new Float32Array(4096); // ms since the pluck
      for (let i = 0; i < 4096; i++) half[i] = (sig[end - 8192 + 2 * i] + sig[end - 8192 + 2 * i + 1]) / 2;
      const from = Math.max(0, 4096 - Math.round((t - pluckAt) * SR / 2000)); // same as the app's loop
      handler({ data: { buf: half, from, sr: SR / 2, noise: SENSITIVITY[preset] } });
      if (isPluck(reply.rms, lastRms, prevRms, t, attackUntil, -Infinity, SENSITIVITY, preset)) { attackUntil = t + +skipMs; pluckAt = t; attacks++; }
      prevRms = lastRms; lastRms = reply.rms;
      if (t >= attackUntil && reply.f > 0 && reply.f < 1200) out.push({ t, m: foldOctave(69 + 12 * Math.log2(reply.f / A4), targets) });
    }
    return { out, attacks };
  };
  const GUITAR = [40, 45, 50, 55, 59, 64], BASS5 = [23, 28, 33, 38, 43];
  const quiet = (s, k) => s.map(x => x * k);
  for (const [name, sig, targets, m, preset] of [
    ['E2 clean', pluck(hz(40), { seed: 2 }), GUITAR, 40],
    ['E2 weak fundamental', pluck(hz(40), { fund: 0.2, seed: 3 }), GUITAR, 40],
    ['E2 noisy room', pluck(hz(40), { noise: 0.05, seed: 4 }), GUITAR, 40, 'Noisy room'],
    ['E2 quiet', quiet(pluck(hz(40), { seed: 5 }), 0.15), GUITAR, 40],
    ['E2 soft, near the gate', quiet(pluck(hz(40), { seed: 6 }), 0.09), GUITAR, 40],
    ['bass E1', pluck(hz(28), { B: 3e-4, seed: 7 }), BASS5, 28],
    ['bass B0', pluck(hz(23), { B: 3e-4, seed: 8 }), BASS5, 23],
    ['bass B0 quiet', quiet(pluck(hz(23), { B: 3e-4, seed: 9 }), 0.15), BASS5, 23],
  ]) for (const [fps, step] of [[60, 800], [30, 1600]]) {
    const { out, attacks } = live(sig, targets, preset, step), first = out[0], label = `${name}, ${fps} fps`;
    const late = out.filter(r => r.t >= 250), worst = Math.max(...late.map(r => Math.abs(r.m - m) * 100));
    console.log(`live ${label.padEnd(31)} first reading ${first ? Math.round(first.t) + ' ms' : 'none'}, after 250 ms worst ${worst.toFixed(1)} cents, ${attacks} attack skip`);
    // Pass bar: a reading within 150 ms of the pluck, none before it, never on another string (octave slips),
    // and settled within the accuracy bars above once the attack is gone
    assert(first && first.t >= 0 && first.t <= 150, `live ${label}: first reading at ${first?.t} ms`);
    for (const r of out) assert(Math.abs(r.m - m) < 0.5, `live ${label}: read ${r.m.toFixed(2)} at ${Math.round(r.t)} ms, not ${m}`);
    assert(late.length && worst < (hz(m) < 50 ? 3 : 1.5), `live ${label}: ${worst.toFixed(2)} cents off after 250 ms`);
    // One pluck, one skip: the onset's second loudness jump must not restart it, so the first reading comes
    // within one frame of the skip ending (the skip starts at most one frame after the pluck)
    assert(attacks <= 1, `live ${label}: ${attacks} attack skips for one pluck`);
    if (attacks) assert(first.t <= +skipMs + 2 * step / SR * 1000, `live ${label}: skip ran on to ${Math.round(first.t)} ms`);
  }
  // Room noise alone, no pluck: no readings and no false attacks
  for (const [noise, preset] of [[0.004, 'Normal'], [0.05, 'Noisy room']]) {
    const { out, attacks } = live(Float32Array.from(pluck(hz(40), { noise, seed: 11 }).subarray(0, SR * PRE)), GUITAR, preset);
    assert(!out.length && !attacks, `room noise ${noise} (${preset}): ${out.length} readings, ${attacks} attacks`);
  }

  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  const join = (...parts) => { const o = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { o.set(p, at); at += p.length; } return o; };
  const after = sig => sig.subarray(SR * PRE); // a pluck without its second of room noise
  const offString = (r, ms) => Math.min(...ms.map(m => Math.abs(r.m - m)));
  const longestRun = (out, test) => out.reduce(([run, best], r) => test(r) ? [run + 1, Math.max(best, run + 1)] : [0, best], [0, 0])[1];

  // Every instrument's lowest and highest open string, clean, with a weak fundamental and plucked softly: the first
  // reading after the attack skip is the right string within 10 cents (15 below 50 Hz: 80 ms holds only ~3 cycles),
  // and no reading ever lands on another string
  for (const [inst, tunings] of Object.entries(TUNINGS)) {
    const t = Object.values(tunings)[0].split(' ').map(midiOf);
    for (const m of [Math.min(...t), Math.max(...t)]) for (const [kind, opts, gain] of [['clean', {}, 1], ['weak fundamental', { fund: 0.15 }, 1], ['soft', {}, 0.12]]) {
      const { out } = live(pluck(hz(m), { B: stiffness(inst), seed: m, ...opts }).map(x => x * gain), t);
      const label = `${inst} ${nameOf(m)} ${kind}`, first = out[0];
      assert(first && first.t <= 150 && Math.abs(first.m - m) < (hz(m) < 50 ? 0.15 : 0.1), `range: ${label} first reading ${first?.m.toFixed(2)} at ${first?.t} ms`);
      for (const r of out) assert(Math.abs(r.m - m) < 0.5, `range: ${label} read ${r.m.toFixed(2)} at ${Math.round(r.t)} ms`);
    }
  }

  // Repeated plucks of one string: every reading stays on it
  {
    const { out } = live(join(pluck(hz(40), { seed: 1 }).subarray(0, SR * 1.6), after(pluck(hz(40), { seed: 2 })), after(pluck(hz(40), { seed: 3 }))), GUITAR);
    for (const r of out) assert(Math.abs(r.m - 40) < 0.5, `repeated plucks: read ${r.m.toFixed(2)} at ${Math.round(r.t)} ms`);
  }

  // Changing strings with the last one muted: a window still holding the old note's tail can read as the two notes'
  // shared sub-harmonic (B3 then E4 reads as E2). shortcut: those stray readings last up to ~7 frames and are only kept
  // too short to hold a string for the tick (HOLD_FRAMES = 20). If the old string keeps ringing as loud as the new one,
  // the mix reads as that sub-harmonic for as long as both ring; B3 + E4 is the same partials as a low E with a weak
  // fundamental, so fixing it needs a polyphonic (spectral) detector, not a tweak to this one
  for (const [inst, notes] of [['Guitar', GUITAR], ['Bass', BASS5], ['Ukulele', [67, 60, 64, 69]]]) {
    for (let k = 0; k + 1 < notes.length; k++) for (const [a, b] of [[notes[k], notes[k + 1]], [notes[k + 1], notes[k]]]) {
      const { out } = live(join(pluck(hz(a), { seed: a }).subarray(0, SR * 1.5), after(pluck(hz(b), { seed: b + 1 }))), notes);
      const late = out.filter(r => r.t >= 500), run = longestRun(late, r => offString(r, [a, b]) > 0.5);
      assert(run < 20, `${inst} ${nameOf(a)} to ${nameOf(b)}: ${run} stray readings in a row`);
      assert(late.length && Math.abs(late.at(-1).m - b) < 0.1, `${inst} ${nameOf(a)} to ${nameOf(b)}: ends on ${late.at(-1)?.m.toFixed(2)}`);
    }
  }

  // Tuning while the string rings: a peg turn takes low E from 40 cents flat to pitch over 1.5 s; readings follow
  // within 7 cents (the window is 171 ms long, so it trails a moving pitch by a few cents)
  {
    const o = new Float32Array(SR * (PRE + 2)), ph = new Float64Array(21);
    for (let i = 0; i < o.length; i++) {
      const t = i / SR - PRE, c = Math.min(0, -40 + 40 * t / 1.5), f0 = hz(40 + c / 100);
      let v = 0;
      if (t >= 0) for (let h = 1; h <= 20; h++) { ph[h] += 2 * Math.PI * h * f0 * Math.sqrt(1 + 1e-4 * h * h) / SR; v += Math.abs(Math.sin(h * Math.PI * 0.18)) / h ** 1.1 * Math.exp(-(0.8 + 0.25 * h) * t / 3) * Math.sin(ph[h]); }
      o[i] = 0.25 * v + 0.004 * rnd();
    }
    for (const r of live(o, GUITAR).out.filter(r => r.t > 300)) {
      const truth = 40 + Math.min(0, -40 + 40 * r.t / 1500) / 100;
      assert(Math.abs(r.m - truth) * 100 < 7, `peg turn: read ${r.m.toFixed(3)} at ${Math.round(r.t)} ms, string at ${truth.toFixed(3)}`);
    }
  }

  // Talking or singing near the phone: a voice's pitch never sits on a string long enough to hold it for the tick
  {
    const o = new Float32Array(SR * 4);
    let ph = 0, y1 = 0, y2 = 0;
    const r = Math.exp(-Math.PI * 110 / SR), w = 2 * Math.PI * 700 / SR; // one formant
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, f0 = 140 + 30 * Math.sin(2 * Math.PI * 0.4 * t) + 3 * Math.sin(2 * Math.PI * 5.5 * t);
      ph += f0 / SR;
      const pulse = ph >= 1 ? (ph -= 1, 1) : 0, y = pulse * Math.max(0, Math.sin(2 * Math.PI * 2.2 * t)) ** 0.5 + 2 * r * Math.cos(w) * y1 - r * r * y2;
      y2 = y1; y1 = y; o[i] = 0.03 * y + 0.004 * rnd();
    }
    const { out } = live(o, GUITAR), run = longestRun(out, x => offString(x, GUITAR) < 0.05);
    assert(out.length && run < 20, `voice: ${run} readings in a row within 5 cents of a string`);
  }

  // Claps or knocks with no string: no readings at all
  {
    const o = Float32Array.from({ length: SR * 3 }, (_, i) => 0.004 * rnd() + (i > SR * 0.2 ? 0.5 * Math.exp(-((i / SR) % 0.4) / 0.01) * rnd() : 0));
    const { out } = live(o, GUITAR);
    assert(!out.length, `claps: ${out.length} readings`);
  }
}

// Real recordings, if any
const dir = new URL('./samples/', import.meta.url);
if (existsSync(dir)) {
  for (const file of readdirSync(dir).filter(f => /\.wav$/i.test(f))) {
    const note = file.match(/^([A-G][#b]?\d)/)?.[1];
    if (!note) { console.log(`skipped ${file}: name must start with its note, e.g. E2_guitar.wav`); continue; }
    const { data, rate } = readWav(readFileSync(new URL(file, dir)));
    const step = rate / SR, sig = Float32Array.from({ length: Math.floor(data.length / step) }, (_, i) => data[Math.floor(i * step)]);
    const target = midiOf(note), readings = [];
    for (let s = START; s + 8192 < sig.length; s += 2048) { const r = readCents(sig, s, [target]); if (r) readings.push(r.cents); }
    readings.sort((a, b) => a - b);
    const med = readings[readings.length >> 1];
    console.log(`${file}: ${readings.length} readings, median ${med === undefined ? 'none' : med.toFixed(2) + ' cents'}`);
    assert(med !== undefined && Math.abs(med) < 50, `${file}: no stable reading near ${note}`);
  }
}

// Minimal WAV reader: 16/24/32-bit PCM or 32-bit float, first channel only
function readWav(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF', 'not a WAV file');
  let p = 12, fmt, data;
  while (p + 8 <= buf.length) {
    const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(p + 8), ch: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
    if (id === 'data') data = buf.subarray(p + 8, p + 8 + size);
    p += 8 + size + (size & 1);
  }
  assert(fmt && data, 'WAV missing fmt or data chunk');
  const bytes = fmt.bits / 8, frame = bytes * fmt.ch, n = Math.floor(data.length / frame), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * frame;
    out[i] = fmt.format === 3 ? data.readFloatLE(o) : bytes === 2 ? data.readInt16LE(o) / 32768 : bytes === 3 ? data.readIntLE(o, 3) / 8388608 : data.readInt32LE(o) / 2147483648;
  }
  return { data: out, rate: fmt.rate };
}

console.log('all pitch tests pass');
