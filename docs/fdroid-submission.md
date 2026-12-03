# Submitting StringHues to F-Droid

F-Droid builds the app from source and signs it with its own key, so the signed APK in `~/Downloads` is for sideloading and
testing only. What F-Droid needs from this repo is already in place: an Apache-2.0 `LICENSE`, no Google libraries or
trackers, and Fastlane metadata in `fastlane/metadata/android/en-US/` (title, descriptions, changelog, icon, screenshots).

## Status
- Submitted as a Draft merge request: https://gitlab.com/fdroid/fdroiddata/-/merge_requests/60384 (opened 2026-12-03).
- The recipe pins commit `acb39e70ef89dfec73a7a89cf49b6685cbb8e367`, which is what the `v2.0.0` tag points at.
- Open points raised in the MR: project age (history starts 2026-10-23, so under F-Droid's three-month guideline until about
  2027-01-23), CI not yet triggered (the fork needs GitLab account verification, so the maintainers are asked to run it), and
  reproducible builds not enabled (`classes.dex` differs by a few bytes between two builds of the same commit).
- `INTERNET` stays in the manifest although the app makes no network requests: without it the WebView's `getUserMedia` never
  opens the microphone (tested on an emulator, the tuner hung on "Listening").
- If the tag or commit moves, update `commit:` in the recipe and the MR.

## Draft recipe (`metadata/com.stringhues.app.yml` in your fork of gitlab.com/fdroid/fdroiddata)
This is a starting point, not tested against F-Droid's build server. Check it with `fdroid lint` and `fdroid build`.

```yaml
Categories:
  - Multimedia
License: Apache-2.0
AuthorName: Harikrishnan B
SourceCode: https://github.com/h4r1-projects/stringhues-source
IssueTracker: https://github.com/h4r1-projects/stringhues-source/issues
AutoName: StringHues

RepoType: git
Repo: https://github.com/h4r1-projects/stringhues-source.git

Builds:
  - versionName: 2.0.0
    versionCode: 1
    commit: v2.0.0
    subdir: android/app
    sudo:
      - apt-get update
      - apt-get install -y nodejs npm
    init: cd ../.. && npm ci && npm run sync
    gradle:
      - yes
    output: build/outputs/apk/release/app-release-unsigned.apk

AutoUpdateMode: Version
UpdateCheckMode: Tags
CurrentVersion: 2.0.0
CurrentVersionCode: 1
```

Notes: the web app is `tuner.html`; `npm run sync` copies it into `www/` and runs `cap sync`, which regenerates the
Capacitor Gradle includes. The release build is unsigned when `android/keystore.properties` is absent, which is what F-Droid
expects.
