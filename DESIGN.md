# StringHues design system

An instrument panel: a mineral-grey enclosure, flat keys with hairline edges, one amber display, one orange action key. Full rules and the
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
Doto for the display, Chivo Mono for labels and section headings, Hanken Grotesk for everything else.
All three are embedded, so nothing loads from the network.

## Shape and space
- Corners are engineered, not soft: 3 px on keys, fields and menus, 4 px on panels and the display, 6 px on the top of a sheet.
  Only LEDs and the headstock pegs are round. Never a pill, never a large radius.
- Keys are flat: a 1 px edge, no shadow. A press or a selection inverts the key (ink fill, light text), like a latched button.
  The action key is flat orange and darkens when pressed. Switches are square-cornered slide switches.
- The tab bar is flat; the current tab gets a 3 px orange rule on top.
- Section headings and device labels are Chivo Mono, 12 px, upper case, letter-spaced. Titles, rows and buttons are sentence case.
- Icons are 1.75 px strokes with square ends and mitred joins.
- Spacing is the 4 8 12 16 24 scale; touch targets are at least 48 px.
- Lists are one panel with hairline rows. No cards inside cards, no per-row borders or shadows.
- Shadows: one soft shadow for floating sheets and tips. No glow, no gradients except the LCD's dot texture. A lit LED gets a
  flat ring, not a blur.

## Behaviour
- Colour only means something: three state colours for tuning, instrument bands for identity, one orange key per screen.
- Haptics: a light tap on every button, a stronger buzz when a string locks in tune.
- Motion: screens slide in the direction of travel (`body[data-dir]`); reduced motion keeps short colour and opacity fades.
- Skeleton: the tuner display pulses only while the microphone is slow to start. Local data renders at once.
- Copy: sentence case, plain words, every error says what happened and what to do.
