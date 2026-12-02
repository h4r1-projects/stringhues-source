# Submitting StringHues to F-Droid

F-Droid builds the app from source and signs it with its own key, so the signed APK in `~/Downloads` is for sideloading and
testing only. What F-Droid needs from this repo is already in place: an Apache-2.0 `LICENSE`, no Google libraries or
trackers, and Fastlane metadata in `fastlane/metadata/android/en-US/` (title, descriptions, changelog, icon, screenshots).

## Before submitting
1. Make `h4r1-projects/stringhues-source` **public** (F-Droid must be able to clone it). Review what is tracked first:
   `launch/` (marketing notes), `docs/rebuild-plan.md` and `docs/security-report.md` are internal; remove or move them if
   you do not want them public. Secrets scan of the whole history: clean (gitleaks, 2026-12-02).
2. Merge `redesign/hardware` into `main`, then tag the release: `git tag v2.0.0 && git push origin v2.0.0`.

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
