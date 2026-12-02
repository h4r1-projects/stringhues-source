# StringHues design system

An instrument panel: a mineral-grey enclosure, raised keys, one amber display, one orange action key. Full rules and the
checklist are in `design/reference-lock.md`; the target page is `design/directions/final-panel-hues.html`.

## Tokens (light; dark has its own set in `tuner.html`)
| Role | Token | Value |
|---|---|---|
| Enclosure / panel / key / well | `--enclosure` `--panel` `--key` `--well` | `#d8dde0` `#e3e7e9` `#f1f3f4` `#ced4d8` |
| Hairline / key edge | `--rule` `--key-edge` | `#c2c8cc` `#6c747a` |
| Text / secondary / engraved | `--ink` `--ink-2` `--engrave` | `#181b1d` `#41484d` `#566067` |
| Display | `--lcd` `--lcd-ink` | `#e2a43a` `#2a1d07` |
| The one action colour | `--action` | `#c24b18` |
| Tuning state | `--state-low` `--state-ok` `--state-high` | `#1859a3` `#16683a` `#ad2c18` |
| Instrument identity | `--hue-<Instrument>` | one colour band per instrument, never a state |

## Type
Doto for the display, Chivo Mono for engraved device labels (caps only on the device), Hanken Grotesk for everything else.
All three are embedded, so nothing loads from the network.

## Shape and space
- Corner radius: 9 px for keys, 18 px for panels, full round for switches and dots. No other radii.
- Spacing runs on a 2 px grid (2 4 6 8 10 12 14 16 24); touch targets are at least 44 px.
- Lists are one panel with hairline rows. No cards inside cards, no per-row borders or shadows.
- Shadows: the key's 3 px shade, an inset ring for a selected key, one soft shadow for floating sheets. No glow, no gradients
  except the LCD's dot texture. A lit LED gets a flat ring, not a blur.

## Behaviour
- Colour only means something: three state colours for tuning, instrument bands for identity, one orange key per screen.
- Haptics: a light tap on every button, a stronger buzz when a string locks in tune.
- Motion: screens slide in the direction of travel (`body[data-dir]`); reduced motion keeps short colour and opacity fades.
- Skeleton: the tuner display pulses only while the microphone is slow to start. Local data renders at once.
- Copy: sentence case, plain words, every error says what happened and what to do.
