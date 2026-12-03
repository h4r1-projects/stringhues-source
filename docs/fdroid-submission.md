# Submitting StringHues to F-Droid

F-Droid builds the app from source and signs it with its own key, so the signed APK in `~/Downloads` is for sideloading and
testing only. What F-Droid needs from this repo is already in place: an Apache-2.0 `LICENSE`, no Google libraries or
trackers, and Fastlane metadata in `fastlane/metadata/android/en-US/` (title, descriptions, changelog, icon, screenshots).

## Status
- First attempt: Draft merge request https://gitlab.com/fdroid/fdroiddata/-/merge_requests/60384 (opened and closed 2026-12-03). The
  reviewer asked for reproducible builds and to come back after three months of development. History starts 2026-10-23, so
  resubmit on or after **2027-01-23**.
- Reproducibility: a clean build of the pinned commit using the recipe steps has the same content checksum for every APK entry
  as the published release APK (363 entries), and two clean builds in different folders are byte-identical. The recipe now sets
  `binary:` (the GitHub release asset) and `AllowedAPKSigningKeys` (the release certificate's public SHA-256) so F-Droid can verify.
- The recipe pins commit `acb39e70ef89dfec73a7a89cf49b6685cbb8e367`, which `v2.0.0` points at. If the tag or commit moves, update
  `commit:` and rebuild the release asset from the new tag.
- `INTERNET` stays in the manifest although the app makes no network requests: without it the WebView's `getUserMedia` never
  opens the microphone (tested on an emulator, the tuner hung on "Listening").
- GitLab pipelines on a fork need identity verification (optional; the maintainers can trigger CI instead).

## Draft recipe (`metadata/com.stringhues.app.yml` in your fork of gitlab.com/fdroid/fdroiddata)
This is a starting point, not tested against F-Droid's build server. Check it with `fdroid lint` and `fdroid build`.

```yaml
Categories:
  - Multimedia
License: Apache-2.0
AuthorName: Harikrishnan B
AuthorEmail: stringhues@proton.me
WebSite: https://h4r1-projects.github.io/stringhues/
SourceCode: https://github.com/h4r1-projects/stringhues-source
IssueTracker: https://github.com/h4r1-projects/stringhues-source/issues
Changelog: https://github.com/h4r1-projects/stringhues-source/releases

AutoName: StringHues

RepoType: git
Repo: https://github.com/h4r1-projects/stringhues-source.git

Builds:
  - versionName: 2.0.0
    versionCode: 1
    commit: acb39e70ef89dfec73a7a89cf49b6685cbb8e367
    subdir: android/app
    sudo:
      - apt-get update
      - apt-get install -y nodejs npm
    gradle:
      - yes
    binary: https://github.com/h4r1-projects/stringhues-source/releases/download/v%v/StringHues-%v.apk
    prebuild:
      - cd ../..
      - npm ci --omit=dev --ignore-scripts
      - npm run assets:android

AllowedAPKSigningKeys: a285728a139bd05704333eaa5cd0534a8452261e307f2158eda7ed88e1e7ff05

AutoUpdateMode: Version
UpdateCheckMode: Tags
CurrentVersion: 2.0.0
CurrentVersionCode: 1
```

Notes: the web app is `tuner.html`; `npm run sync` copies it into `www/` and runs `cap sync`, which regenerates the
Capacitor Gradle includes. The release build is unsigned when `android/keystore.properties` is absent, which is what F-Droid
expects.
