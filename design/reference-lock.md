# StringHues reference lock (draft, before your pick)

This draft is written before the direction is chosen. Once you pick, it is narrowed to one direction and becomes binding for the build: if the build drifts from it, the build is corrected, not the lock.

## Shared by all three directions

**Product truths**
- A tuner and practice toolkit for every string instrument.
- Offline, private, free.
- The main job is getting from opening the app to a tuned instrument quickly.

**Tuner rules** (from `refs/screensdesign-tuner-feedback.png`, `refs/screensdesign-guitartuna.png`, `refs/screensdesign-tuner-ukulele-bass.png`)
- **Distinct states:** listening, detected, fading and in tune each look different. An idle needle never looks like success.
- **Words with colour:** "Too low · Tune up", "Too high · Tune down", "In tune".
- **Target always shown:** the instrument, the tuning, and the target string with its octave.
- **Hidden extras:** cents and Hz live behind Options, out of the beginner's view.

**Semantic colours** (reserved, never decorative)

| Token | Meaning |
|---|---|
| `--state-low` | Flat. A cool hue. |
| `--state-high` | Sharp. A warm hue. |
| `--state-ok` | In tune. Green. |
| `--state-idle` | Listening or idle. Neutral. |
| `--color-error` | Something failed. |
| `--color-focus` | Keyboard focus ring. |

Flat and sharp always carry their word, so colour-blind players are never relying on hue.

**Refero anti-slop and UI UX Pro Max**
- No indigo, emoji icons, cards inside cards, decorative stripes or tracked capitals.
- One filled primary action per screen; about 80 words per screen.
- Light and dark both.
- Reduced motion respected; instant focus rings.

**Icons:** Lucide strokes (ported from movingicons.dev), moving only on tap.

## Direction 1: Instrument panel

- **Primary source:** `refs/collectui-music-player.png`, the hardware players (speaker-grille device, synth panel with amber display, dot-matrix waveform screen).
- **Preserve:**
  - A neutral metal body.
  - One dark display window that holds the meter and note.
  - Chunky key-like buttons.
  - Small labels like engraving (sentence case, not capitals).
  - A segmented LED-style meter.
- **Borrow:** Shazam's single central target (`refs/gummble-shazam.jpg` shows only its discovery pages, so this comes from the pattern, not the capture).
- **Type:**
  - Tektur: display, note letter, figures.
  - Hanken Grotesk: reading text.
- **Reject:** skeuomorphic photo textures and fake screws. The device feel comes from layout and contrast, not imitation materials.

## Direction 2: String hues

- **Primary source:** the name. Each instrument and string has its own hue, used only for identity.
- **Preserve:**
  - A clean neutral canvas.
  - Hue bands on instrument rows and string keys.
  - A tuner that stays neutral, so state colours never fight identity hues.
- **Borrow:** the Strum layout from the screensdesign article: circled target note, tick strip, text direction.
- **Type:**
  - Rethink Sans: display.
  - Figtree: reading text.
- **Reject:** rainbow decoration. Hues appear only where they name an instrument or string.

## Direction 3: Stage light

- **Primary source:** performer use: the phone on a music stand, read at arm's length.
- **Preserve:**
  - An oversized note.
  - A thick high-contrast meter bar.
  - One bright accent kept for the primary action only.
- **Borrow:** the GuitarTuna big-letter layout from screensdesign.
- **Type:**
  - Antonio: the giant note and headings (condensed, heavy).
  - Karla: reading text.
- **Reject:** dark as the only mode. A high-contrast light version ships too.

## Tells to avoid


- No purple/indigo gradients, no neon, no raw framework colours. Palette is the locked tokens only: enclosure neutral, amber LCD, one orange action, three state colours.
- No emoji as icons. One stroke icon set, 22px, 2px stroke.
- No decorative glow, aurora or heavy shadows. Glow only on a lit LED that means something; key shadow is the single 3px "raised" edge.
- No card overload or cards in cards. Lists (log, settings, care, practice) are rows with hairline dividers inside one panel. Keys are only for things you press.
- Hue bars only on instrument identity (instrument keys, tuner title, wordmark). Never as side accents on other blocks.
- Every LED/dot maps to a labelled state (lamps: Low / In tune / High; string LEDs: tuned, with "Tuned x of n"; tab LED: current page plus bold label). Otherwise no dot.
- One radius scale: key 9px, panel 18px, LCD 14/9px. Flat vs raised is fixed by role, never mixed.
- Type: three families by role, few weights (400, 600, 700; Doto 800–900 on LCD only). Clear scale.
- One spacing scale: 4, 8, 12, 16, 24.
- No inert controls: every visible control does something real. Every list has an empty state. Contrast 4.5:1 for text.
