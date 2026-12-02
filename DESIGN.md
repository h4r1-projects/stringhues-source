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

## Tuner and welcome components
- **Status chips** under the title: mic state (a static status, never a button), then tuning and mode, then reference pitch (both tap to open
  their sheet). Mono caps, 8 px padding inside a 48 px target.
- **String rails**: one hairline rail per string (low strings thicker), string number at the left, note at the right. The heard or selected
  rail takes the state colour; a tuned rail is green. Up to six strings; seven, eight and twelve keep a grid of keys. The headstock view
  is a setting that replaces the rails with pegs.
- **Signal line** under the display: a thin level line with a dB readout. It moves only for string-like notes, never for room noise.
- **Value rows**: label, mono value, chevron (Practice and Settings). The value is the current state, not a description.
- **Welcome**: six full-bleed instrument-colour bands, a large dot-matrix headline in fixed dark ink, and an instrument chooser. Allowing the
  microphone goes straight to the chosen instrument's tuner.
- **Logo** (`design/icon/build_icon.py`): six instrument-hue strings crossing a ring, on the enclosure colour. The script writes the SVG master,
  the Android vectors (adaptive, themed, notification), the legacy PNGs and the Play, F-Droid and site icons.

## Tuner screen
- A row of status chips under the title: the mic as plain status text (no edge, no fill), then the tuning and the reference pitch as
  tappable keys that open their sheets. Sentence case.
- Up to six strings stand as rails: one 48 px hairline row per string, the wire thickest on the lowest string, the note on the right.
  The rail being heard gets a left bar and a coloured wire; a tuned rail goes green. Seven, eight and twelve strings keep a grid of
  keys (octave marks, inverted when selected). The headstock view replaces either with pegs, from the Headstock key or Options.
- Under the display, a signal line with a dB readout. It moves only for string-like notes, so room noise leaves it empty.
- The display shows the measured frequency under the cents, and only while a note is being read.
- Practice and Settings rows can carry a value (label, value, chevron) in Hanken, not mono caps.
- The welcome screen: six full-bleed bands in the instrument hues, a dot-matrix headline, and a chooser whose tiles use the same
  hues. Allowing the mic goes straight to that instrument's tuner.

## Behaviour
- Colour only means something: three state colours for tuning, instrument bands for identity, one orange key per screen.
- Haptics: a light tap on every button, a stronger buzz when a string locks in tune.
- Motion: screens slide in the direction of travel (`body[data-dir]`); reduced motion keeps short colour and opacity fades.
- Skeleton: the tuner display pulses only while the microphone is slow to start. Local data renders at once.
- Copy: sentence case, plain words, every error says what happened and what to do.
