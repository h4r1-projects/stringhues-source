<p align="center">
  <img src="docs/banner.svg" alt="StringHues: a free, offline tuner and practice kit for string players" width="100%">
</p>

<p align="center">
  <a href="https://github.com/h4r1-projects/stringhues-source/releases/latest"><img src="https://img.shields.io/badge/Download-Android%20APK-c24b18?style=for-the-badge&logo=android&logoColor=white" alt="Download the Android APK"></a>
</p>

<p align="center">
  <a href="https://github.com/h4r1-projects/stringhues-source/releases/latest"><img src="https://img.shields.io/github/v/release/h4r1-projects/stringhues-source?label=release&color=e2a43a" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Android-7.0%2B-3ddc84?logo=android&logoColor=white" alt="Android 7.0 and up">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-Apache--2.0-3e82d4" alt="Apache-2.0 licence"></a>
  <img src="https://img.shields.io/badge/data%20collected-none-2fb49a" alt="No data collected">
  <img src="https://img.shields.io/badge/works-offline-b4559e" alt="Works offline">
</p>

<p align="center">
  <a href="https://github.com/h4r1-projects/stringhues-source/releases/latest"><b>Download</b></a> ·
  <a href="https://h4r1-projects.github.io/stringhues/">Website</a> ·
  <a href="https://h4r1-projects.github.io/stringhues/privacy.html">Privacy policy</a> ·
  <a href="https://h4r1-projects.github.io/stringhues/terms.html">Terms</a>
</p>

A free, private tuner and practice kit for string players. It works fully offline, has no accounts, no ads and no tracking,
and collects no data.

<p align="center">
<img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1.png" width="19%" alt="Tuner locked on E2, in tune">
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

1. Open the [latest release](https://github.com/h4r1-projects/stringhues-source/releases/latest) on your phone and download `StringHues-2.0.0.apk`.
2. Open the file. Android will ask you to allow installs from your browser or file manager the first time.
3. Check the download against the `.sha256` file on the release page if you want to be sure it is untouched.

Android 7.0 or newer. F-Droid is planned. You can also build it yourself, see below.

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
