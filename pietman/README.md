# Boer Pietman

Boer Pietman walks down his Karoo farm, one still picture at a time (as in
Boer Johan: the map stands still and he walks about on it):

- **The farmhouse**: the stone house with its green roof and stoep, the water
  can on the shelf and his crate. The stone path from the steps leads down.
- **The farm gate**: his white bakkie by the wooden gate in the wire fence.
- **The windmill**: the windmill, the water tank and the trough by the road.
- **The bridge**: the road crosses a stony stream on a wooden footbridge, past
  a signpost pointing right (to the chicken run, not built yet), a gate, and a
  fence with a slanted brace post.

Tap where he should walk; tap a thing and he says something about it. Walk off
along a road at the picture's edge to the next place.

The places are painted pictures (`public/assets/<place>.jpg`, 720 × 1280).
Where he can walk, what he walks behind (cut out of the picture and drawn over
him), the roads out and what he says are marked by hand on each picture in
`src/PietmanScene.js` (`PLACES`). Pietman himself is modelled and rendered in
Blender (`scripts/render-pietman.py sprite`).

- `src/`: the game (Phaser 3): `main.js`, `PietmanScene.js`, and its own copies of the menu, walking (`Player.js`, `WalkGrid.js`),
  speech bubbles, settings and updates.
- `public/`: the pictures (`assets/`), the icons and the install file
  (`manifest.webmanifest`).
- `scripts/render-pietman.py`: renders his sprite sheet (and the earlier
  Blender versions of the places, no longer used). Run with Blender's Python module (bpy, Python 3.11):
  `python3.11 pietman/scripts/render-pietman.py house|gate|bridge|sprite [--preview] [--out DIR]`

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
