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

Tap where he should walk; tap a thing and he walks over and says something
about it. The arrows at the picture's edges are the roads: walk off along one
to the next place.

**The story, two days.** Day 1 is the good day: two fried eggs for breakfast
and a clear head; everything's in order, and the road right at the signpost
(to the chicken run) ends the day. That night the hens lay nothing. Day 2: no
eggs, brain fog. He trips on his own step, forgets his keys (they're in the
crate at the house), the gate bangs his knee, the wire by the brace post hangs
slack… until, at the signpost, it dawns on him: he can't think without his
eggs. What he finds at the chicken run comes in the next chapter.

The places are painted pictures (`public/assets/<place>.jpg`, 720 × 1280).
Where he can walk, what he walks behind (cut out of the picture and drawn over
him), the roads out and his thoughts on each day are marked by hand on each
picture in `src/PietmanScene.js` (`PLACES`, `STORY`). Pietman himself is pixel
art drawn in code, the way Boer Johan's farmer is (`src/pietmanSprite.js`).

- `src/`: the game (Phaser 3): `main.js`, `PietmanScene.js`,
  `pietmanSprite.js`, and its own copies of the menu, walking (`Player.js`,
  `WalkGrid.js`), speech bubbles, settings and updates.
- `public/`: the pictures (`assets/`), the icons and the install file
  (`manifest.webmanifest`).

From the repository's top folder: `npm run dev:pietman` to play it locally;
`npm run build` builds it into `dist/pietman/`, published at
https://marco-wings-bester.github.io/iso/pietman/.
