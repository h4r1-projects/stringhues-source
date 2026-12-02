# StringHues

The musician's common room: a free, offline Android app for string players. Swipe around a living, painted room to
tune 12 instruments, practise (metronome, scales, chords, ear and fretboard training, a practice timer), plan setlists
and gig packing lists, log string changes and keep a journal. No ads, no accounts, no tracking; nothing leaves the phone.

## Build

```
npm test                 # pitch, chord, lifecycle and room-record tests
npm run sync             # copies tuner.html and art/ into www/, then cap sync
cd android && ./gradlew assembleRelease bundleRelease
```

The whole app is `tuner.html`; the paintings and instrument art are in `art/`. Release signing reads
`android/keystore.properties`, which is not in git.
