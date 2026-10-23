// Chord-voicing test: the solver must find the shapes every player learns first. Run: npm test
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const { TUNINGS, CHORD_ROOTS, CHORD_KINDS, KIND_ORDER, midiOf, voiceChord } = new Function(
  grab(/const NAMES[\s\S]*?\nconst NOTE_RE.*\n/) + grab(/const midiOf.*\n/) + 'return { TUNINGS, CHORD_ROOTS, CHORD_KINDS, KIND_ORDER, midiOf, voiceChord };')();
assert.deepEqual([...KIND_ORDER].sort(), Object.keys(CHORD_KINDS).sort(), 'KIND_ORDER must list every chord type once');

const shape = (inst, tuning, root, kind) => {
  const f = voiceChord(CHORD_ROOTS.indexOf(root), CHORD_KINDS[kind], TUNINGS[inst][tuning].split(' ').map(midiOf));
  return f && f.map(x => x < 0 ? 'x' : x).join('');
};

// The classic open shapes (where a song book lists two common shapes, either counts)
const guitar = {
  'C Major': ['x32010'], 'G Major': ['320003', '320033'], 'D Major': ['xx0232'], 'A Major': ['x02220'], 'E Major': ['022100'],
  'A Minor': ['x02210'], 'E Minor': ['022000'], 'D Minor': ['xx0231'], 'E 7': ['020100'], 'A 7': ['x02020'],
  'D 7': ['xx0212'], 'G 7': ['320001'], 'C 7': ['x32310'], 'E m7': ['022030', '020000'], 'A m7': ['x02010'], 'C maj7': ['x32000'],
  'D sus4': ['xx0233'], 'D sus2': ['xx0230'], 'A sus2': ['x02200'], 'A sus4': ['x02230', 'x00230'],
  'F Major': ['133211', 'xx3211'], 'B 7': ['x21202'],
};
for (const [chord, ok] of Object.entries(guitar)) {
  const [root, kind] = chord.split(' ');
  assert(ok.includes(shape('Guitar', 'Standard', root, kind)), `guitar ${chord}: got ${shape('Guitar', 'Standard', root, kind)}, want ${ok.join(' or ')}`);
}
const uke = { 'C Major': ['0003'], 'A Minor': ['2000'], 'F Major': ['2010'], 'G Major': ['0232'], 'D Major': ['2220'], 'E Minor': ['0432', '0402'] };
for (const [chord, ok] of Object.entries(uke)) {
  const [root, kind] = chord.split(' ');
  assert(ok.includes(shape('Ukulele', 'Standard', root, kind)), `ukulele ${chord}: got ${shape('Ukulele', 'Standard', root, kind)}, want ${ok.join(' or ')}`);
}

// Every root and chord type finds a playable guitar shape, and every shape only sounds notes from the chord
let count = 0;
const open = TUNINGS.Guitar.Standard.split(' ').map(midiOf);
for (const [r, root] of CHORD_ROOTS.entries()) for (const [kind, ivs] of Object.entries(CHORD_KINDS)) {
  const f = voiceChord(r, ivs, open);
  assert(f, `no guitar shape for ${root} ${kind}`);
  f.forEach((x, s) => x >= 0 && assert(ivs.map(i => (r + i) % 12).includes((open[s] + x) % 12), `${root} ${kind}: wrong note on string ${s}`));
  count++;
}
console.log(`${Object.keys(guitar).length} guitar and ${Object.keys(uke).length} ukulele reference shapes match; ${count} guitar chords all playable`);
