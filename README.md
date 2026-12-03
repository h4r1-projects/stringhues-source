# StringHues

<img src="fastlane/metadata/android/en-US/images/icon.png" alt="StringHues app icon" width="96" align="right">

A free, private tuner and practice kit for string players. It works fully offline, has no accounts, no ads and no tracking,
and collects no data.

[Website](https://h4r1-projects.github.io/stringhues/) · [Privacy policy](https://h4r1-projects.github.io/stringhues/privacy.html) · [Terms](https://h4r1-projects.github.io/stringhues/terms.html)

<p>
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" width="19%" alt="Tuner">
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2.png" width="19%" alt="Screenshot 2">
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/3.png" width="19%" alt="Screenshot 3">
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/4.png" width="19%" alt="Screenshot 4">
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5.png" width="19%" alt="Screenshot 5">
</p>

## What it does

**Tuner**
- 12 instruments: guitar, 12-string guitar, baritone, bass, double bass, ukulele, violin, viola, cello, banjo, tenor banjo
  and mandolin
- Auto mode finds the string you play; manual and chromatic modes for everything else
- Alternate tunings for each instrument, plus your own custom tuning
- Adjustable reference pitch, fine mode, headstock view and a left-handed layout
- Optional in-tune chime and haptic feedback

**Practice tools**
- Metronome, pitch pipe for every open string, chord library with fingering diagrams, scales and arpeggios on the fretboard
- Check my playing: play a few notes and see how in tune each one was
- Instrument sounds are synthesised on the phone (plucked and bowed string models), so there are no sample files

**Log and care**
- Practice log with goals, notes and a weekly goal; optional daily reminder scheduled on the phone
- Care guides, string-change records and notes for each instrument
- Back up and restore everything to a file you keep

## Privacy

The microphone is used only while the tuner is open, and sound is analysed on the phone as it arrives. Nothing is recorded or
sent anywhere, and the app contains no code that makes network requests. Everything you write stays on your phone. Details are in the
[privacy policy](https://h4r1-projects.github.io/stringhues/privacy.html).

## Install

- **F-Droid:** submission in progress.
- **Build it yourself:** see below.

## Build

You need Node.js, a JDK 21 (`JAVA_HOME`) and the Android SDK (`ANDROID_HOME`).

```sh
npm ci
npm test                          # pitch, phone replay, chords, lifecycle, records and intonation tests
npm run e2e                       # end-to-end checks in headless Chrome (macOS, needs Google Chrome)
npm run sync                      # copies tuner.html into www/ and runs cap sync
cd android && ./gradlew assembleDebug      # debug APK
cd android && ./gradlew assembleRelease    # release APK, minified with R8
```

Release builds are signed with the key named in `android/keystore.properties`, which is not in git. Without that file the
release APK is left unsigned, which is what F-Droid expects. Application id: `com.stringhues.app`.

## How it is built

The whole app is one file, [`tuner.html`](tuner.html), wrapped for Android with [Capacitor](https://capacitorjs.com/). Pitch
detection and sound synthesis run in the page with the Web Audio API. [`DESIGN.md`](DESIGN.md) describes the design tokens and
behaviour. The tests cut code out of `tuner.html` by regular expression, so renaming a function can break a test quietly.

## Licence

Apache-2.0, see [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE). Bundled fonts and other third-party components are listed in
[`THIRD_PARTY.md`](THIRD_PARTY.md), with their licence texts in [`licenses/`](licenses/).

## Contact

Feedback and bug reports: [open an issue](https://github.com/h4r1-projects/stringhues-source/issues) or email
stringhues@proton.me.
