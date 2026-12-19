# Boer Pietman

Boer Pietman walks his Karoo farm: the farm gate, where his bakkie stands
by the wire fence, and down the farm road to the sandstone farmhouse with its
green roof and stoep. Tap where he should walk; tap the bakkie, the gate or the
house and he says something about it.

Everything is modelled and rendered in Blender (`scripts/render-pietman.py`),
seen from 30° up, with the buildings and the fence on the diagonal, so it's
isometric pixel art. The game (`src/PietmanScene.js`) shows each picture blown
up with sharp pixels, follows him with the camera, and draws whatever stands in
front of him over him (a baked "front" layer per place).

- `src/`: the game (Phaser 3): `main.js`, `PietmanScene.js`, the walk masks,
  and its own copies of the menu, walking (`Player.js`, `WalkGrid.js`),
  speech bubbles, settings and updates.
- `public/`: the pictures (`assets/`), the icons and the install file
  (`manifest.webmanifest`).
- `scripts/render-pietman.py`: renders the places and his sprite sheet, and
  writes the walk masks. Run with Blender's Python module (bpy, Python 3.11):
  `python3.11 pietman/scripts/render-pietman.py gate|house|sprite [--preview] [--out DIR]`

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
