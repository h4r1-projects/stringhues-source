// Common room: stored records, upgrades, checklists, care logs, the journal, the door and Back. Run: npm test
// Runs the app's own code from tuner.html with only localStorage, toast and the screens stubbed.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../tuner.html', import.meta.url), 'utf8');
const grab = re => { const m = src.match(re); assert(m, `code block not found: ${re}`); return m[0]; };
const INSTRUMENTS = ['Guitar', '12-String', 'Bass', 'Ukulele', 'Violin', 'Cello'];
const records = grab(/const ROOM_KEY = [\s\S]*?\/\/ Room records end/);

function load(store = {}) {
  const calls = { set: [], toast: [] };
  const localStorage = { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { calls.set.push(k); store[k] = String(v); } };
  const m = new Function('INSTRUMENTS', 'localStorage', 'toast', `${records}\nlet room = loadRoom();\nreturn { cleanRoom, R, opensDoor, loadRoom, saveRoom: () => saveRoom(), get room() { return room; }, isoDay, ROOM_KEY, dayPart, activeStreak, fireLevel, rainyDay, transposeChord, transposeLine, capoSounds, SCALES, scaleMarks, makeBackup, readBackup };`)(
    INSTRUMENTS, localStorage, msg => calls.toast.push(msg));
  return { m, store, calls };
}

// A fresh install: valid empty records, the three starter templates, the door still to play
{
  const { m } = load();
  const r = m.room;
  assert.equal(r.v, 1); assert.equal(r.intro, false);
  assert.deepEqual([r.lists, r.journal, r.care, r.tuned].map(x => Object.keys(x).length), [0, 0, 0, 0]);
  assert.deepEqual(r.templates.map(t => t.name), ['Acoustic gig', 'Band gig', 'Orchestra or rehearsal']);
  assert(r.templates.every(t => t.items.length >= 9 && t.items.every(i => i.text && i.done === false)));
}

// Upgrading from 1.0.x: the tuner's own settings key is never read or written by the room
{
  const settings = JSON.stringify({ inst: 'Bass', tuning: 'Drop D', custom: { Guitar: 'D2 A2 D3 G3 B3 E4' }, onboarded: true, a4: 442 });
  const { m, store, calls } = load({ tunerrific: settings });
  m.room.intro = true; m.saveRoom();
  assert.equal(store.tunerrific, settings, 'tuner settings changed');
  assert.deepEqual(calls.set, ['tunerrific-room'], 'room wrote a key other than its own');
}

// Upgrading from the first room build (journal entries without titles): nothing is lost
{
  const old = { v: 1, intro: true, templates: [], lists: [{ id: 'g1', name: 'Friday', items: [{ id: 'i1', text: 'Capo', done: true }] }],
    journal: [{ id: 'j1', date: '2026-09-01', kind: 'goal', inst: 'Violin', text: 'Vibrato', done: true }, { id: 'j2', date: '2026-09-02', kind: 'practice', inst: '', text: 'Scales' }],
    care: { Violin: { changes: [{ id: 'c1', date: '2026-08-30', note: 'Dominants' }], checks: ['Wiped'], notes: 'Bridge leans' } }, tuned: { Violin: '2026-09-02' } };
  const { m, store } = load({ 'tunerrific-room': JSON.stringify(old) });
  const r = m.room;
  assert.equal(r.intro, true, 'the door would play again after an upgrade');
  assert.deepEqual(r.journal.map(e => [e.id, e.kind, e.inst, e.text, e.title, e.done]), [['j1', 'goal', 'Violin', 'Vibrato', '', true], ['j2', 'practice', '', 'Scales', '', false]]);
  assert.deepEqual(r.lists, old.lists); assert.deepEqual(r.care, old.care); assert.deepEqual(r.tuned, old.tuned); assert.deepEqual(r.templates, []);
  m.saveRoom(); assert.deepEqual(load(store).m.room, r, 'save and reload changed the upgraded record');
}

// Upgrading from 1.0.2, which had no room yet: the room starts fresh and the door plays once, then never again
{
  const { m, store } = load({ tunerrific: JSON.stringify({ inst: 'Cello', onboarded: true }) });
  assert.equal(m.opensDoor(m.room, false), true);
  m.room.intro = true; m.saveRoom();
  assert.equal(load(store).m.opensDoor(load(store).m.room, false), false);
}

// A record written by a newer build: fields this build knows are kept, unknown ones don't break loading
{
  const newer = JSON.stringify({ v: 2, intro: true, theme: 'zen', future: { x: 1 }, journal: [{ text: 'Hi', kind: 'setlist', mood: 'good' }] });
  const { m, store } = load({ 'tunerrific-room': newer });
  assert.deepEqual([m.room.v, m.room.intro, m.room.journal[0].kind, m.room.journal[0].text], [1, true, 'setlist', 'Hi']);
  assert.equal('theme' in m.room, false, 'the retired Zen theme setting is dropped');
  assert.equal(store['tunerrific-room-newer'], newer, 'the newer record was not kept whole');
  assert.equal(load({ 'tunerrific-room': JSON.stringify({ v: 1 }) }).store['tunerrific-room-newer'], undefined);
}

// Cleaning is idempotent, and user choices survive: deleted templates are not seeded again
{
  const { m } = load();
  const once = m.cleanRoom({ intro: true, templates: [], lists: [{ id: 'a', name: 'Gig', items: [{ id: 'i', text: 'Cable', done: true }] }] });
  assert.deepEqual(once.templates, []);
  assert.deepEqual(m.cleanRoom(JSON.parse(JSON.stringify(once))), once, 'cleaning twice changed the data');
}

// Broken or hostile storage: unreadable JSON is kept aside, bad fields are dropped, sizes are capped
{
  const { m, store } = load({ 'tunerrific-room': '{"lists":[{' });
  assert.equal(m.room.intro, false);
  assert.equal(store['tunerrific-room-unreadable'], '{"lists":[{', 'unreadable data was not kept');
  const r = m.cleanRoom({ intro: 'yes', lists: 'nope', journal: [{ text: '' }, { text: 'x'.repeat(9000), kind: 'rant', inst: 'Theremin', date: 'soon' }, 7],
    care: { Guitar: { changes: [{ date: '2026-02-30x' }, { date: '2026-02-01', note: 'D’Addario 12s' }], checks: [1, 'Wiped'], notes: 5 }, Kazoo: { notes: 'hi' } },
    tuned: { Guitar: '2026-01-02', Bass: 'today' }, templates: [{ name: '', items: [{ text: '  ' }, { text: 'Rosin' }] }] });
  assert.equal(r.intro, false);
  assert.deepEqual(r.lists, []);
  assert.equal(r.journal.length, 1);
  assert.deepEqual([r.journal[0].text.length, r.journal[0].kind, r.journal[0].inst], [4000, 'note', '']);
  assert.deepEqual(Object.keys(r.care), ['Guitar']);
  assert.deepEqual(r.care.Guitar.changes.map(c => c.date), ['2026-02-01']);
  assert.deepEqual(r.care.Guitar.checks, ['Wiped']); assert.equal(r.care.Guitar.notes, '');
  assert.deepEqual(r.tuned, { Guitar: '2026-01-02' });
  assert.deepEqual([r.templates[0].name, r.templates[0].items.map(i => i.text)], ['Checklist', ['Rosin']]);
  assert.equal(m.cleanRoom({ lists: Array.from({ length: 200 }, () => ({ name: 'L', items: [] })) }).lists.length, 60);
}

// Checklists: start from a template, add, tick, untick all, duplicate, save as a template, delete with undo
{
  const { m } = load();
  const { R, room } = m, tpl = room.templates[0];
  const l = R.addList(room, ' Friday at the Crown ', tpl);
  assert.equal(l.name, 'Friday at the Crown');
  assert.equal(l.items.length, tpl.items.length);
  assert(l.items.every((i, k) => i.text === tpl.items[k].text && i.id !== tpl.items[k].id && !i.done), 'template items not copied fresh');
  assert.equal(R.addItem(l, '   '), null);
  const cap = R.addItem(l, ' Capo ');
  assert.equal(cap.text, 'Capo');
  l.items[0].done = cap.done = true;
  R.reset(l); assert(l.items.every(i => !i.done));
  const copy = R.addList(room, `${l.name} (copy)`, l);
  copy.items[0].text = 'changed'; assert.notEqual(l.items[0].text, 'changed', 'duplicate shares items with the original');
  const t2 = R.asTemplate(room, l);
  assert.equal(room.templates[0], t2); assert(R.isTemplate(room, t2)); assert(!R.isTemplate(room, l));
  const before = l.items.map(i => i.id), gone = R.remove(l.items, l.items[2].id);
  assert.equal(l.items.length, before.length - 1);
  R.restore(l.items, gone); assert.deepEqual(l.items.map(i => i.id), before, 'undo did not restore the item in place');
  assert.equal(R.remove(l.items, 'missing'), null);
  assert.equal(R.find(room, l.id), l); assert.equal(R.find(room, t2.id), t2);
}

// Care records stay with their instrument, newest first; bad dates and unknown instruments are refused
{
  const { m } = load();
  const { R, room } = m;
  R.addChange(room, 'Violin', '2026-03-01', 'Dominants');
  R.addChange(room, 'Violin', '2026-05-09', '');
  R.addChange(room, 'Guitar', '2026-04-04', '10s');
  assert.deepEqual(room.care.Violin.changes.map(c => c.date), ['2026-05-09', '2026-03-01']);
  assert.deepEqual(room.care.Guitar.changes.map(c => c.note), ['10s']);
  R.addChange(room, 'Violin', '2026-05-09', 'Evening restring'); assert.equal(room.care.Violin.changes[0].note, 'Evening restring', 'a same-day record goes first');
  room.care.Violin.changes.shift();
  assert.equal(R.addChange(room, 'Violin', '9 May', 'x'), null);
  assert.equal(R.addChange(room, 'Kazoo', '2026-05-09', 'x'), null);
  assert.equal(room.care.Violin.changes.length, 2);
}

// Journal: entries are trimmed, newest first, keep their kind and title, and survive a save and reload
{
  const { m, store } = load();
  const { R, room } = m;
  assert.equal(R.addEntry(room, 'goal', 'Guitar', '   '), null);
  R.addEntry(room, 'goal', 'Guitar', ' Clean F barre chord ');
  R.addEntry(room, 'setlist', 'Nope', 'Wonderwall, Hallelujah', ' Friday set ');
  assert.deepEqual(room.journal.map(e => [e.kind, e.inst, e.text, e.title]), [['setlist', '', 'Wonderwall, Hallelujah', 'Friday set'], ['goal', 'Guitar', 'Clean F barre chord', '']]);
  room.journal[1].done = true; m.saveRoom();
  const again = load(store).m.room;
  assert.deepEqual(again.journal.map(e => [e.text, e.done]), [['Wonderwall, Hallelujah', false], ['Clean F barre chord', true]]);
}

// Storage full: the save fails loudly instead of losing changes silently
{
  const { m, calls } = (() => { const x = load(); return x; })();
  const full = new Function('INSTRUMENTS', 'localStorage', 'toast', `${records}\nlet room = cleanRoom(null);\nreturn () => saveRoom();`)(
    INSTRUMENTS, { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }, msg => calls.toast.push(msg));
  assert.equal(full(), false); assert.match(calls.toast[0], /storage/i);
}

// The window follows the clock: boundaries fall where the light changes
{
  const { m } = load();
  assert.deepEqual([0, 5, 6, 10, 11, 16, 17, 19, 20, 23].map(h => m.dayPart(h)), ['night', 'night', 'morning', 'morning', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
  assert(['morning', 'day', 'dusk', 'night'].includes(m.dayPart()));
}

// The fire burns by how recently you played; the streak counts days in a row; rain is the same for everyone on a date
{
  const { m } = load();
  const r = m.cleanRoom({ tuned: { Guitar: '2026-10-27', Violin: '2026-10-26' }, journal: [{ kind: 'practice', text: 'Scales', date: '2026-10-25' }, { kind: 'idea', text: 'Riff', date: '2026-10-24' }] });
  assert.equal(m.activeStreak(r, '2026-10-27'), 3, 'an idea is not practice; three days played');
  assert.equal(m.activeStreak(r, '2026-10-28'), 3, 'yesterday still counts until today ends');
  assert.equal(m.activeStreak(r, '2026-10-30'), 0);
  assert.deepEqual(['2026-10-27', '2026-10-28', '2026-10-30', '2026-11-03', '2026-12-01'].map(d => m.fireLevel(r, d)), [1.2, 1, .8, .6, .45]);
  assert.equal(m.fireLevel(m.cleanRoom(null), '2026-10-27'), .6, 'a new room starts with a low fire');
  const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)), wet = days.filter(m.rainyDay).length;
  assert(wet > 60 && wet < 160, `rainy days per year: ${wet}`); assert.equal(m.rainyDay('2026-10-27'), m.rainyDay('2026-10-27'));
  assert.equal(m.cleanRoom(null).sound, true, 'fire and rain sounds are on until turned off');
  assert.equal(m.cleanRoom(null).explored, false); assert.equal(m.cleanRoom({ explored: true }).explored, true); assert.equal(m.cleanRoom({ sound: false }).sound, false);
}

// Music helpers: transposing keeps the chord quality and bass note; capo keys; scale positions land on the right frets
{
  const { m } = load();
  assert.deepEqual(['C', 'Am7', 'F#m7b5', 'Cmaj7/G', 'Bb', 'E/G#', 'N.C.', 'Hello'].map(c => m.transposeChord(c, 2)), ['D', 'Bm7', 'G#m7b5', 'Dmaj7/A', 'C', 'F#/A#', 'N.C.', 'Hello']);
  assert.equal(m.transposeChord('A', -3, true), 'Gb'); assert.equal(m.transposeChord('G', 12), 'G');
  assert.equal(m.transposeLine('G  D/F#   Em C', 5), 'C  G/B   Am F', 'spacing between chords is kept');
  assert.deepEqual([m.capoSounds('G', 2), m.capoSounds('C', 3), m.capoSounds('Bb', 1), m.capoSounds('E', 0)], ['A', 'D#', 'B', 'E']);
  const marks = m.scaleMarks([40, 45, 50, 55, 59, 64], 43, m.SCALES['Major pentatonic'], 12);   // G major pentatonic on a guitar
  assert(marks.every(({ s, f }) => [0, 2, 4, 7, 9].includes(((([40, 45, 50, 55, 59, 64][s] + f) - 43) % 12 + 12) % 12)), 'a mark off the scale');
  assert.deepEqual(marks.filter(x => x.s === 0).map(x => x.f), [0, 3, 5, 7, 10, 12], 'low E string, G major pentatonic');
  assert.deepEqual(marks.filter(x => x.root).map(x => [x.s, x.f]).slice(0, 3), [[0, 3], [1, 10], [2, 5]]);
}

// Setlists: songs keep a known key and a capo between 0 and 11; junk is dropped
{
  const { m } = load();
  const { R, room } = m, l = R.addSetlist(room, ' Friday at the Crown ');
  assert.equal(l.name, 'Friday at the Crown');
  assert.equal(R.addSong(l, '  '), null);
  R.addSong(l, 'Wonderwall', 'F#', 2, 'Standard'); R.addSong(l, 'Jolene', 'H', 40);
  assert.deepEqual(l.songs.map(x => [x.title, x.key, x.capo, x.tuning]), [['Wonderwall', 'F#', 2, 'Standard'], ['Jolene', '', 11, '']]);
  const back = m.cleanRoom(JSON.parse(JSON.stringify({ ...room, setlists: [...room.setlists, { name: 'Bad', songs: [{ title: 'x', capo: -3, key: 7 }, 'nope'] }] })));
  assert.deepEqual(back.setlists[1].songs.map(x => [x.key, x.capo]), [['', 0]]);
  assert.equal(m.cleanRoom({ practiceStart: 'soon' }).practiceStart, 0); assert.equal(m.cleanRoom({ fretBest: 12 }).fretBest, 12);
}

// Backup file: a round trip keeps everything; foreign, newer or tampered files are refused or cleaned before anything is replaced
{
  const { m } = load();
  const { R, room } = m;
  R.addEntry(room, 'goal', 'Violin', 'Vibrato on the A string', 'Vibrato'); const sl = R.addSetlist(room, 'Friday'); R.addSong(sl, 'Jolene', 'C#', 4);
  R.addChange(room, 'Violin', '2026-10-01', 'Dominants');
  const settings = { inst: 'Violin', tuning: 'Standard', a4: 442, onboarded: true }, file = m.makeBackup(settings, room);
  const back = m.readBackup(file);
  assert.deepEqual(back.settings, settings);
  assert.deepEqual(back.room, m.cleanRoom(JSON.parse(JSON.stringify(room))), 'the room did not survive the round trip');
  assert.equal(back.saved, new Date().toISOString().slice(0, 10));
  for (const bad of ['not json', '{"app":"Other","v":1}', '[]', 'null']) assert.throws(() => m.readBackup(bad), /isn’t an Emberluth backup/);
  assert.throws(() => m.readBackup(JSON.stringify({ app: 'Emberluth', v: 99 })), /newer Emberluth/);
  const evil = m.readBackup(JSON.stringify({ app: 'Emberluth', v: 1, settings: [1], room: { journal: [{ text: 'x'.repeat(9000), kind: '<script>' }], lists: 'nope' } }));
  assert.equal(evil.settings, null, 'settings must be an object');
  assert.deepEqual([evil.room.journal[0].text.length, evil.room.journal[0].kind, evil.room.lists.length], [4000, 'note', 0]);
}

// The door: first entry only, never with reduced motion
{
  const { m } = load();
  assert.equal(m.opensDoor({ intro: false }, false), true);
  assert.equal(m.opensDoor({ intro: true }, false), false);
  assert.equal(m.opensDoor({ intro: false }, true), false);
}

// Back walks the screens in order; a double tap doesn't stack a screen twice; leaving the tuner stops the mic
{
  const els = {}, log = [];
  const $ = id => els[id] ||= { hidden: true, children: [], querySelector: () => null };
  const document = { body: { classList: { toggle() {} } } };
  const nav = new Function('document', '$', 'closeSheet', 'stopAmbience', 'stopMic', 'startMic', 'idle', 'scrollTo', 'renderRoom', 'renderGallery', 'renderHub', 'renderTunings', 'renderCare', 'renderGig', 'renderChecklist', 'renderJournal', 'renderSettings', 'renderPractice', 'requestAnimationFrame', 'inst', 'stream',
    `${grab(/const SCREENS = [\s\S]*?\/\/ Navigation end/)}\nreturn { go, back, tab, stack, showScreen };`)(
    document, $, () => log.push('closeSheet'), () => log.push('stopAmbience'), () => log.push('stopMic'), () => log.push('startMic'), () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, () => {}, 'Guitar', null);
  const visible = () => ['welcome', 'room', 'gallery', 'hub', 'tunings', 'tuner', 'practice', 'care', 'gig', 'checklist', 'journal', 'settings'].filter(s => !$(s).hidden);
  nav.stack.push('room'); nav.showScreen('room');
  nav.go('hub'); nav.go('hub'); nav.go('tuner');
  assert.deepEqual(nav.stack, ['room', 'hub', 'tuner']); assert.deepEqual(visible(), ['tuner']);
  assert(log.includes('startMic'));
  assert.equal(nav.back(), true); assert.deepEqual(visible(), ['hub']); assert(log.includes('stopMic'), 'mic left running after leaving the tuner');
  assert(log.includes('stopAmbience'), 'fire and rain kept playing after leaving the room');
  assert.equal(nav.back(), true); assert.deepEqual(visible(), ['room']);
  assert.equal(nav.back(), false, 'Back at the room should let Android leave the app');
  // Tabs are top-level: from deep inside, a tab sits directly on the room, and the tab bar shows only on tab screens
  nav.go('hub'); nav.go('care'); nav.tab('journal');
  assert.deepEqual(nav.stack, ['room', 'journal']); assert.equal($('tabs').hidden, false);
  nav.go('gig'); assert.equal($('tabs').hidden, true, 'tab bar shown on a screen that is not a tab');
  nav.back(); nav.back(); assert.deepEqual(visible(), ['room']);
}
console.log('common room records, upgrades, checklists, care, journal, door and Back pass');
