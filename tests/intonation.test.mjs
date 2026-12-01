// Intonation check: readings from a played passage become notes with their cents offset. Run: npm test
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const scorePlaying = new Function(grab(/const NAMES = .*\n/) + grab(/function scorePlaying[\s\S]*?\n}\n/) + 'return scorePlaying;')();

const hz = (midi, cents = 0) => 440 * 2 ** ((midi - 69 + cents / 100) / 12);
let t = 0;
const note = (midi, cents, n = 10) => Array.from({ length: n }, (_, i) => ({ t: (t += 40), f: hz(midi, cents + (i % 2 ? 2 : -2)) }));
const gap = () => { t += 400; return []; };

// A3 in tune, C4 30 cents sharp, a 2-reading slide (dropped), E4 25 cents flat, dropouts (f -1) ignored
const readings = [...note(57, 0), ...gap(), ...note(60, 30), ...gap(), ...note(62, 0, 2), ...gap(), { t: t += 40, f: -1 }, ...note(64, -25)];
const r = scorePlaying(readings);
assert.deepEqual(r.notes.map(n => n.name + n.oct), ['A3', 'C4', 'E4'], 'notes found, slide dropped');
assert.ok(Math.abs(r.notes[0].cents) <= 3 && Math.abs(r.notes[1].cents - 30) <= 3 && Math.abs(r.notes[2].cents + 25) <= 3, JSON.stringify(r.notes));
assert.equal(r.inTune, 1);

// Legato: no gap, but a semitone step still starts a new note
t = 0; assert.deepEqual(scorePlaying([...note(69, 0), ...note(71, 0)]).notes.map(n => n.name), ['A', 'B']);

// Reference pitch: A4 = 442 makes a 442 Hz A read in tune
t = 0; assert.equal(scorePlaying(note(69, 0).map(x => ({ ...x, f: x.f * 442 / 440 })), 442).notes[0].cents, 0);

// Nothing played
assert.deepEqual(scorePlaying([]), { notes: [], inTune: 0, lean: 0 });
console.log('intonation check finds notes and cents');
