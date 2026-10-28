# Emberluth pixel-art redesign (visual proposal)

Open `index.html` in a browser at phone width (or Chrome devtools device mode). It is a clickable prototype: Home, instrument picker (Change instrument), tuner (Flat / In tune / Sharp chips simulate a reading), Practice, Log, Care, Settings.
It changes no app behaviour or saved data: nothing here touches `tuner.html`.

Pixel art is atmosphere only: a 96x40 pixel room header (window, hearth with a two-frame flame, shelf, rug, a small ember sprite) and 12 original instrument sprites and 9 icons, all drawn in code. Every control is a normal labelled button in the Jost font. Nothing in the room is tappable.

## Fastest path
Open the app → tap your instrument on Home (1 tap) → its tuner. No instrument is assumed: the primary action is **Choose your instrument**, shown as 12 labelled choices. On later visits a secondary **Tune [last used]** button sits above the choices. In the tuner, three labelled chips are always in reach: **Instrument**, **Tuning**, **Reference** (A4).

## Checked (screenshots in `shots/`)
- 412x915 (home, picker, tuner sharp and in tune, practice, log, care, settings), 360x640 small (home, tuner, picker), 430x932 large (home, tuner).
- Text scaled to 150% at 360x740 (home, tuner, picker, settings): the tool grid drops to one column, nothing clips.
- Reduced motion (`rm=1`, also follows the phone setting): flame frozen, needle jumps instead of easing, no transitions.
- Tap targets 44px or more, body text 16px or more, no pixel text, contrast 9.7:1 or better for body text on the panels.
- Not checked: a real device, landscape, tablets, screen readers beyond the labels in the markup.
