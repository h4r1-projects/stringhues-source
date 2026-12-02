// Real-phone regression test. Run: npm test
// tests/phone-session*.json hold every reading a OnePlus CPH2767 (Android 16) gave the tuner on 2026-10-23, guitar in
// standard tuning: [ms, Hz (-1 = no pitch), loudness] per frame, plus {mark} where each step started: silence, step2
// (low E plucked three times), step3 (each string once, low to high), step4 (A string detuned and turned back up while
// ringing), step5 (talking near the phone, no guitar). Session 2 (silence and speech not recorded) has fast re-plucking
// while tuning. Both replay through the app's own onReading() and show(), so this checks what the screen showed.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };

// The display code with the DOM stubbed out; `frame` reports what the screen showed after each reading
const app = new Function('performance', 'clock', `
  ${grab(/const NAMES[\s\S]*?\nconst NOTE_RE.*\n/)}${grab(/const midiOf[\s\S]*?function foldOctave[\s\S]*?\n}\n/)}
  const DIAL_DEG = 110, inTuneCents = () => fine ? 2 : 5, el = { classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, style: { setProperty() {} } }, $ = () => el;
  let inst = 'Guitar', mode = 'auto', sel = 0, nextUp = -1, tuned = new Set(), recent = [], wobble = [], hold = 0, silent = 0, smoothed = -Infinity, noteRef = -Infinity, stream = true, a4 = 440, fine = false;
  let micLevel = 0, sensitivity = 'Normal', armed = true, chimeUntil = 0, needleTarget = 0, needleNow = 0, arcFull = false, color = '', locks = 0;
  const shown = {}, put = (id, html) => { shown[id] = html; if (id === 'note') shown.at = clock(); }, setColor = c => { color = c; }, renderStrings = () => {};
  const lockIn = () => { if (armed) { armed = false; locks++; } };
  const strings = TUNINGS.Guitar.Standard.split(' ').map(n => ({ midi: midiOf(n), label: n[0], oct: n.slice(-1) }));
  ${grab(/const allTuned[\s\S]*?\n}\n\n\/\/ Pitch detection runs off/).replace(/\n\/\/ Pitch detection runs off$/, '')}
  ${grab(/let lastRms = [\s\S]*?\nfunction onReading[\s\S]*?\n}\n/)}
  return { setInst: k => { inst = k; }, onReading: (d, t) => { readAt = t; onReading(d); }, frame: () => ({ fresh: shown.at === clock(), note: shown.note, state: shown.state || '', needle: needleTarget, sel, green: color === 'tuned', locks, pluck: pluckAt }), strings };`);

function replay(file) {
  const session = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  const clock = { now: 0 }, { onReading, frame, strings } = app({ now: () => clock.now }, () => clock.now);
  const steps = {}, frames = [];
  let step = '';
  for (const e of session) {
    if (!Array.isArray(e)) { step = e.mark; continue; }
    const [t, f, rms] = e;
    clock.now = t;
    onReading({ f, rms }, t); // the recorded Hz already come from the post-pluck window the phone used
    const s = { t, f, rms, step, ...frame() };
    frames.push(s);
    (steps[step] ??= []).push(s);
  }

  const midi = f => 69 + 12 * Math.log2(f / 440);
  const noteShown = s => s.note && s.note !== '–' && !/Play|Pluck|Listening/.test(s.state); // a note on screen, held or fresh
  // Needle reversals: the needle target changing direction by more than 3 degrees, counted per second of display
  const reversals = fs => { let n = 0, dir = 0; for (let i = 1; i < fs.length; i++) { const d = fs[i].needle - fs[i - 1].needle; if (Math.abs(d) > 3) { if (dir && Math.sign(d) !== dir) n++; dir = Math.sign(d); } } return n; };

  // Plucks as the app detected them. Which string was really played comes from the first 5 readings after each pluck
  // after the attack skip (all clean on this recording); a frame shows the wrong string if its highlighted string differs while that note rings.
  const pluckList = name => { const out = []; for (const s of steps[name]) if (s.pluck > -Infinity && s.pluck !== out.at(-1)?.t) out.push({ t: s.pluck, first: [] });
    for (const p of out) { p.first = steps[name].filter(s => s.pluck === p.t && s.f > 0 && s.t - p.t >= 80).slice(0, 5).map(s => midi(s.f)); p.end = steps[name].filter(s => s.pluck === p.t).at(-1).t; } return out.filter(p => p.first.length === 5); };
  if (!steps.step3) return { report: {}, steps, frames };
  const plucks = pluckList('step3');
  // The string played is the highest one that 5+ of the pluck's readings land on: a second string still ringing only ever
  // adds readings below it (the pair's shared period), so the highest is the one just plucked
  for (const p of plucks) { const all = steps.step3.filter(s => s.pluck === p.t && s.f > 0 && s.t - p.t >= 80).map(s => midi(s.f));
    p.string = strings.reduce((b, x, j) => all.filter(m => Math.abs(m - x.midi) < 0.5).length >= 5 ? j : b, -1); }
  plucks.splice(0, plucks.length, ...plucks.filter(p => p.string >= 0));
  const s3 = steps.step3.filter(s => s.f > 0 && s.t - s.pluck >= 80 && noteShown(s) && s.fresh && plucks.some(p => p.t === s.pluck)); // after the attack skip
  const wrongString = s3.filter(s => s.sel !== plucks.find(p => p.t === s.pluck).string).length;
  const stringFlips = steps.step3.reduce((n, s, i, a) => n + (i && s.sel !== a[i - 1].sel ? 1 : 0), 0);
  const shownIn = name => steps[name].filter(s => noteShown(s)).length; // frames with a note on screen
  const greenIn = name => steps[name].filter(s => s.green).length;
  // ms from each pluck to the first frame showing that note, median over the step's plucks
  const latency = name => { const ms = pluckList(name).map(p => steps[name].find(s => s.pluck === p.t && s.t - p.t >= 80 && s.fresh && noteShown(s))).filter(Boolean).map((s, i) => s.t - s.pluck).sort((a, b) => a - b); return ms.length ? Math.round(ms[ms.length >> 1]) : null; };

  const report = {
    'step2 needle reversals': reversals(steps.step2.filter(s => noteShown(s))),
    'step2 ms from pluck to a note (median)': latency('step2'),
    'step3 ms from pluck to a note (median)': latency('step3'),
    'step3 shown frames on the wrong string': `${wrongString} of ${s3.length}`,
    'step3 highlighted-string changes': stringFlips,
    'step3 needle reversals': reversals(steps.step3.filter(s => noteShown(s))),
    'step4 needle reversals (peg turn)': reversals(steps.step4.filter(s => noteShown(s))),
    ...steps.step5 && {
      'step5 speech: frames with a note on screen': `${shownIn('step5')} of ${steps.step5.length}`,
      'step5 speech frames shown in tune': greenIn('step5'),
      'in-tune ticks during speech': steps.step5.at(-1).locks - steps.step4.at(-1).locks },
    ...steps.silence && { 'silence frames shown as a note': shownIn('silence') },
    'step4 times the screen went back to Listening while a string rang': steps.step4.filter((s, i, a) => i && !noteShown(s) && noteShown(a[i - 1]) && a.slice(i, i + 20).some(x => x.f > 0)).length,
    'in-tune ticks over the session': frames.at(-1).locks,
  };
  return { report, steps, frames };
}

const { report } = replay('./phone-session.json'), { report: report2 } = replay('./phone-session-2.json');
// Session 3: singing held notes at a phone on a table, no guitar. Share of the time a note was on screen
const sung = replay('./phone-session-3.json').steps.sing, onScreen = sung.filter(s => s.note && s.note !== '–' && !/Play|Pluck|Listening/.test(s.state)).length;
report['singing: frames with a note on screen'] = `${onScreen} of ${sung.length}`;
report['singing: frames shown in tune'] = sung.filter(s => s.green).length;
report['singing: fresh readings shown'] = sung.filter(s => s.fresh && s.note && !/Play|Pluck|Listening/.test(s.state)).length;
for (const [k, v] of Object.entries(report)) console.log(`phone ${k.padEnd(62)} ${v}`);
for (const [k, v] of Object.entries(report2)) console.log(`phone 2 ${k.padEnd(60)} ${v}`);
export { report, report2 };

// Pass bars, set just above what the current code does. Before these fixes session 1 gave 12 / 210 / 22 / 20 / 23,
// a note on screen for 40 frames of silence, 10 green frames of speech and ~93 ms to the first note
const num = v => parseInt(String(v), 10);
assert(num(report['step2 needle reversals']) <= 5, 'needle swings back and forth on repeated low E plucks');
assert(num(report['step3 shown frames on the wrong string']) <= 40, 'a ringing string pulls the reading onto another string');
assert(report['step3 highlighted-string changes'] <= 12, 'the highlighted string flips while changing strings');
assert(report['step3 needle reversals'] <= 15 && report['step4 needle reversals (peg turn)'] <= 10, 'needle unsteady while tuning');
assert(report['silence frames shown as a note'] === 0 && report['in-tune ticks during speech'] === 0, 'silence or speech shown as a tuned string');
assert(num(report['step5 speech: frames with a note on screen']) <= 650, 'speech held on screen as a note'); // 1655 before the swell check, 1185 before the 7-reading and far-from-string rules
assert(report['step2 ms from pluck to a note (median)'] <= 260 && report['step3 ms from pluck to a note (median)'] <= 260, 'too slow to show a plucked note');
assert(report['step5 speech frames shown in tune'] === 0, 'speech turns the dial green');
// Session 2 (fast re-plucking while tuning). Before these fixes: 40 / 113 / 45 / 49 / 20
assert(report2['step2 needle reversals'] <= 10, 'session 2: needle swings across re-plucks of one string');
assert(num(report2['step3 shown frames on the wrong string']) <= 50 && report2['step3 highlighted-string changes'] <= 24, 'session 2: string changes read as another string');
assert(report2['step3 needle reversals'] <= 28 && report2['step4 needle reversals (peg turn)'] <= 13, 'session 2: needle unsteady while tuning');
assert(report2['step2 ms from pluck to a note (median)'] <= 260 && report2['step3 ms from pluck to a note (median)'] <= 260, 'session 2: too slow to show a plucked note');
// Singing: before the vibrato check 607 fresh readings reached the needle. Pitch alone can't reject a voice entirely
assert(report['singing: fresh readings shown'] <= 180 && report['singing: frames shown in tune'] === 0, 'singing moves the needle or turns it green'); // 302 before the swell check
assert(num(report['singing: frames with a note on screen']) <= 1350, 'singing held on screen as a note'); // 1997 before the swell check
// A note that swells after its onset is hidden on a plucked instrument but shown on a bowed one (a bow swells too)
const swell = k => { const clock = { now: 0 }, a = app({ now: () => clock.now }, () => clock.now); a.setInst(k); let n = 0;
  for (let t = 0; t <= 1500; t += 16) { clock.now = t; a.onReading({ f: t < 32 ? -1 : 110, rms: t < 32 ? 0.001 : Math.min(0.2, 0.02 + t / 4000) }, t); if (a.frame().fresh) n++; } return n; };
console.log(`swell test: cello ${swell("Cello")} fresh frames, guitar ${swell("Guitar")}`);
assert(swell('Cello') > 40 && swell('Guitar') < 10, `swelling note: cello ${swell('Cello')} fresh frames, guitar ${swell('Guitar')}`);
// The green "In Tune!" window: a plucked E2 held steady at an offset turns green (and ticks) within ±5 cents, never beyond
const tuneAt = cents => { const clock = { now: 0 }, a = app({ now: () => clock.now }, () => clock.now); let rms = 0.06;
  for (let t = 0; t <= 2500; t += 16) { clock.now = t; a.onReading({ f: t < 32 ? -1 : 82.407 * 2 ** (cents / 1200), rms: t < 32 ? 0.001 : (rms *= 0.998) }, t); }
  const f = a.frame(); return { green: f.green, locks: f.locks }; };
for (const c of [0, 3, -4]) assert(tuneAt(c).green && tuneAt(c).locks === 1, `${c} cents off should read in tune`);
for (const c of [7, -8, 15, -30]) assert(!tuneAt(c).green && tuneAt(c).locks === 0, `${c} cents off read as in tune`);
console.log('phone session replay passes');
