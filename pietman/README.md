# Boer Pietman

Boer Pietman walks down his Karoo farm, one still picture at a time (as in
Boer Johan: the map stands still and he walks about on it):

- **The farmhouse**: the stone house with its green roof and stoep, the water
  can on the shelf and his crate. The stone path from the steps leads down.
- **The farm gate**: his white bakkie by the wooden gate in the wire fence.
- **The windmill**: the windmill (its wheel turning slowly in the wind: `public/assets/windmill-rotor.png`, cut from the picture), the water tank and the trough by the road.
- **The bridge**: the road crosses a stony stream on a wooden footbridge, past
  a signpost pointing right (to the chicken run), a gate, and a fence with a
  slanted brace post.

Tap where he should walk; tap almost anything (the bakkie, its tyres, the
windmill, the tank, the stream, the bushes, the hills…) and he walks over and
says what he thinks of it. The roads run off the picture's edges:
walk off along one to the next place.

**Inside the farmhouse.** Tap the front door and he goes in: two rooms drawn
as pixel art in code, the way Boer Johan's interiors are (`src/InsideScene.js`,
`src/furniture.js`). The main room has the kitchen in the corner, the fireplace
with the sofa, and the table where Betty, his wife, has the Catan board set
out: tap the board for a round of dice with her (first to 10 points wins), or
tap Betty to talk. The door in the back wall goes to the bedroom (the double
bed, the wedding photo, the bookshelf). Tap anything to look at it. Out of the
front door is back to the stoep.

**In the bakkie.** Tap the bakkie by the farm gate and he climbs in at the
driver's door: the view from behind the wheel is a painted picture too
(`public/assets/bakkie.jpg`, `src/BakkieScene.js`). Tap the cap, the eggs, the
flask, the radio, the keys and the rest to look at them; "Klim uit" is back
out by the gate. His sunglasses lie on the dashboard: tap them and he puts them on,
and keeps them on wherever he goes (`src/save.js` keeps it), until he puts
them back.

**At the lavender.** Tap any lavender bush and he goes over for a closer look:
a painted picture (`public/assets/laventel.jpg`, `src/LavenderScene.js`) with a
blue-headed koggelmander on the rock, which he remarks on by himself (more the
first time he sees it). Tap the rest of it to look at it; "Terug" goes back to
where he stood.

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
- `scripts/`: the app icon: Pietman (`icon-pietman.svg`) in front of the farm,
  made into `public/icons/` by `node pietman/scripts/make-icons.mjs`.

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
