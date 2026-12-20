# Boer Pietman

Boer Pietman walks down his Karoo farm, one still picture at a time (as in
Boer Johan: the map stands still and he walks about on it):

- **The farmhouse**: the stone house with its green roof and stoep, the water
  can on the shelf and his crate. The stone path from the steps leads down.
- **The farm gate**: his white bakkie by the wooden gate in the wire fence.
- **The windmill**: the windmill, the water tank and the trough by the road.
- **The bridge**: the road crosses a stony stream on a wooden footbridge, past
  a signpost pointing right (to the chicken run), a gate, and a fence with a
  slanted brace post.

Tap where he should walk; tap almost anything (the bakkie, its tyres, the
windmill, the tank, the stream, the bushes, the hills…) and he walks over and
says what he thinks of it. The arrows at the picture's edges are the roads:
walk off along one to the next place.

**Inside the farmhouse.** Tap the front door and he goes in: a room drawn as
pixel art in code, the way Boer Johan's interiors are (`src/InsideScene.js`,
`src/furniture.js`). Betty, his wife, is at the table, where the Catan board
is set out: tap the board for a round of dice with her (first to 10 points
wins), tap Betty to talk, and tap the fireplace, the bookshelf, the wedding
photo and the rest to look at them. Out of the door is back to the stoep.

The places are painted pictures (`public/assets/<place>.jpg`, 720 × 1280).
Where he can walk, what he walks behind (cut out of the picture and drawn over
him), the roads out and what he says are marked by hand on each picture in
`src/PietmanScene.js` (`PLACES`). Pietman and Betty are pixel art drawn in
code, the way Boer Johan's people are (`src/pietmanSprite.js`).

- `src/`: the game (Phaser 3): `main.js`, `PietmanScene.js`,
  `InsideScene.js`, `pietmanSprite.js`, `furniture.js`, and its own copies of the menu, walking (`Player.js`,
  `WalkGrid.js`), speech bubbles, settings and updates.
- `public/`: the pictures (`assets/`), the icons and the install file
  (`manifest.webmanifest`).

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
