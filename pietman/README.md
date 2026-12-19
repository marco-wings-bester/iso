# Boer Pietman

Boer Pietman walks down his Karoo farm, one still picture at a time (as in
Boer Johan: the map stands still and he walks about on it):

- **The farmhouse**: the sandstone house with its green roof, the bench on the
  stoep, his crate of gear and the water can on the shelf. The stone path from
  the steps leads down.
- **The farm gate**: his white bakkie by the gate in the wire fence. The farm
  road comes up from below and runs along the fence.
- **The bridge**: the road crosses a stony stream on a wooden footbridge, past
  a signpost pointing right (to the chicken run, not built yet) and a fence
  with a slanted brace post.

Tap where he should walk; tap a thing and he says something about it. Walk off
along a road at the picture's edge to the next place.

Everything is modelled and rendered in Blender (`scripts/render-pietman.py`),
seen from 30° up, with the buildings and the fence on the diagonal, so it's
isometric pixel art (288 × 576 pixels a place). The game
(`src/PietmanScene.js`) shows each picture filling the screen, blown up with
even, sharp pixels at any phone size, and draws whatever stands in front of him
over him (a baked "front" layer per place).

- `src/`: the game (Phaser 3): `main.js`, `PietmanScene.js`, the walk masks,
  and its own copies of the menu, walking (`Player.js`, `WalkGrid.js`),
  speech bubbles, settings and updates.
- `public/`: the pictures (`assets/`), the icons and the install file
  (`manifest.webmanifest`).
- `scripts/render-pietman.py`: renders the places and his sprite sheet, and
  writes the walk masks. Run with Blender's Python module (bpy, Python 3.11):
  `python3.11 pietman/scripts/render-pietman.py house|gate|bridge|sprite [--preview] [--out DIR]`

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
