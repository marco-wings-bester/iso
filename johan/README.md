# Boer Johan (once called Farm Walk)

A small Phaser 3 game: walk around a farm with the arrow keys / WASD, or tap where you want to go.
Walk into the farmhouse, barn or tool shed (or tap one) to go inside, where
everything is shown about 3x bigger; walk out the door to leave. Tap a well, the
pond or a tractor and he walks over and you see what he sees: down the well,
out over the pond from the end of the jetty, or from the tractor's seat. In
the farmhouse, tap the fireplace to look into the fire (`src/views/`). Tap the
big pine at the bottom right of the farm to stand under it among its pine cones
(a secret: tap the bottom right cone, then the top right one, to choose a
day of the week to start on, with the story done up to then).

The story: the farmhouse is locked, so first find the house key (Farmer Jones
left it in the tractor: tap the tractor, then the key); read the recipe book
(farmhouse bookshelf); fetch the apple picker
from the tool shed and pick an apple (tap an apple tree, then an apple); bake
the pie (kitchen cupboard; `src/baking.js`) and eat half of it (tap it on the
table), which makes Farmer Jones sleepy; go to sleep, and Bob turns up at the
farm gate (and gets the other half). When Bob has finished it, there's a knock
at the farmhouse door: it's Bob's wife, Louise (Wiesie in Afrikaans), and Bob
needs hiding (tap the big chest; `src/sarah.js`). Then she comes in for a
chat: Jones can own up that Bob's in the chest (she waits) or keep mum (she
leaves). Either way the
chest is stuck: the crowbar in the tool shed prises it open, and Bob goes
home, with Louise or alone. Then Farmer Jones wants to go to the beach: tap
right at the bottom of the farm and he walks down the road past the gate to
the crossroads (`src/RoadScene.js`; the map is
`public/assets/crossroads.jpg`). On Tuesday the beach is the only way on
from there: down to town, right to Derik's place and off to the river he turns
back, saying why ("the town can wait; today I'm off to the beach"). Up goes
back to the farm (or tap right at the top); left goes to **the beach**, a little seaside village with
its cafe, the sand and a jetty (`src/BeachScene.js`). Its people are real
characters like Farmer Jones and Bob, drawn the same way, each with a name
(`src/villagers.js`): Anika and Kobus stroll the village road, Derik fishes
off the jetty with Lientjie watching, three guests sit at the cafe and two
sunbathers on the sand; tap one and Farmer Jones walks over. Boats rock gently
at anchor, a fish jumps now and then, coffee steams at the cafe, and the
umbrellas are drawn in front of whoever sits under them (`src/seaside.js`; the
boats and canopies are cut out of the picture, `art/beach-source.jpg`, and its
people taken out, by `scripts/cut-seaside.py`). Tap the **Cozy Seaside Cafe**
(or its deck) and Boer Johan goes in (`src/cafe.js`, the room in
`src/interiors.js`): he'd love a coffee, so he orders one from Marinel (Marinel in
English) at the counter, checks his wallet (his view of it,
`src/views/wallet.js`) and finds he hasn't a cent in cash; she says to come
back when he has some. Derik, fishing off the jetty, lends him R15 (tap him;
`src/derik.js`): "Bring dit sommer oormore aand as jy by ons kom braai." Back
at the counter Johan pays, Marinel makes his coffee, and he carries it about,
steaming: tap a table and he sits down with it, sipping, or tap the window at
the back to look out at the garden behind the cafe (`src/views/garden.js`)
over his cup. Out of the door it's finished, and he says how wide awake he
is, and ready for some exercise (the hints name the bike). Back home that coffee keeps him up: in bed he's not tired enough,
and needs some exercise first. His **bicycle** is in the barn (tap it; before
the coffee he'd love to, but he's got other things to do today): from
then on he rides it everywhere he'd walk, only faster: the farm, the
crossroads, the beach, and indoors too (`src/bike.js`; the sprite is drawn in
`src/CharacterSprite.js`). The barn is the only place it's put away: ride in
there and he leaves it on its stand. On Tuesday a good long ride tires him
out, and then he can sleep; other days he can ride it, but it doesn't tire
him enough to sleep.

**Days.** The game is a week long: the story starts on a **Monday**, each
night is a new day, and after Sunday night the week, and the game, is done
(under the stars, "the week is done!", then a new week). Each night is a new day
(`src/days.js`; the day is always shown at the top of the screen, and in the menu). Farmer Jones only goes to
sleep when he's tired: after eating the pie, after Tuesday's good long bike
ride (coffee wakes him up again), or once the day's story is done. Then the room goes dark, and the night passes
over the farm as a pixel-art animation (`src/night.js`): the sun setting in
gold and pink, dusk, stars and the moon going down behind the hills (a
shooting star, the farmhouse dark: he's asleep), first light and the sun coming
up; the day at the top changes with the dawn. He's up in the early light,
thinking of what the day holds (`src/morning.js`). So: Monday he bakes and eats the pie and sleeps; Tuesday Bob comes by,
and so on. Derik's braai is the evening of the day after tomorrow from when
he lent the R15: Derik, and Johan's first thought of the day, remind him as it comes up, and
it can't be before then. **Thursday** is the braai, at Derik's place: only the farm,
the beach and Derik's place are open (the town and the river not today), and
Derik's not fishing but waiting by the fire in his boma; tapping him there,
Johan pays back the R15 ('repaid'). He's lit the fire, but a jackal's stolen the
meat off his stoep: would Johan bring some? Back on the farm, tapping the hen house looks
inside it (`src/views/coop.js`): hens on their nests and in the straw. To
take two for the braai Johan needs a knife; it's on the workbench in the tool
shed (from then on). With two chickens, back to Derik's: on a grill over the
fire. Only, his salt's finished, the last of it on the fish he dries. In the kitchen cupboard at home Johan finds his salt pot empty;
Marinel at the cafe lends him hers, after a chat; back at Derik's, the
chicken's salted. A little later it's done: they sit on the log behind the
fire and eat, night falling as they talk, till Johan's off home to bed.
That evening it's dark everywhere he goes (`src/evening.js`); all that's left
is bed. (On the way there he can lend a hand: at the crossroads Bob's mending
his fence, Louise standing over him, and his hammer's broken; there's one in
Johan's tool shed. `src/fence.js`; it's not needed to go on.) Then it's Friday: rain, all day, everywhere out of doors
(`src/weather.js`), and Johan hears it as he wakes. He won't go out in it
without his umbrella, which is in the big chest in the farmhouse; out of
doors he holds it up over his head (indoors it's shut). That day Derik's at
home: tapping his farmhouse, Johan goes in, and Derik and his friend Abraham
are at the kitchen table over coffee (`src/derikHouse.js`). They ask him to
join them, and talk about the fountain on the town square, which has
stopped working (it's dry: `scripts/dry-fountain.py`); could Johan have a
look at it? He does, and back at Derik's there's a book about finding water,
with his own oupa's name in it. He gets his tools ready for the morning, the
saw and his oupa's old spade, and goes to bed. Nobody else is out in the rain.

**Saturday**: at the river he meets Steffi, asks her out for the evening (she
lives in the pink house by the beach road) and cuts a willow stick, which
leads him to where the fountain's water is seeping away at the top of the
town (`src/dowsing.js`). He digs (`src/fountainFix.js`), and looks down into
an old stone-built spring, choked with roots (`src/views/spring.js`): with
the roots chopped through, the water wells up and washes the front stone
clean. "J. d. W. 1958": his oupa built it. The fountain runs, and Lize at the
restaurant won't let him pay for dinner. The tuxedo from Faan
(`src/tailor.js`), Steffi from her door, dinner (`src/restaurant.js`), and
home.

**Oupa** runs through the week, a word at a time: Marinel at the cafe
remembers him (Tuesday), he taught Johan to plough and dug the well
(Wednesday), it's his book and his spade (Friday), his spring (Saturday), and
his grave and the party (Sunday).

**Bedtime**: before he gets into bed he goes to the table, quickly changes
into his boxers and folds his clothes on it (on Saturday night the
tuxedo); in the morning he's dressed again.

**Sunday**, the last day (`src/sunday.js`): the salt pot (on his table since
Thursday night) and the folded tuxedo are to pick up and take back, Marinel's
to her at the cafe and the tuxedo to Faan. Nothing reminds him but walking in
at their doors ("O ja, ek moet onthou…"). Johan takes Marinel's salt pot
back to the cafe, and she asks him and Steffi round for tea that afternoon
at her house, the little light blue one beside Steffi's at the beach. He
fetches Steffi from her door (she walks with him from then on), they have
tea and milk tart at Marinel's (`ROOMS.marinel`), and Steffi comes along to
his oupa's grave in the churchyard. As they stand there the evening falls, and
there's music from the town: everyone's at the fountain, for him
(`src/party.js`). Derik, Abraham, Marinel with the rest of the milk tart, Bob
and Louise (what she says depends on whether Johan owned up on Monday, and on
whether her fence is mended), Lily in the water, and Faan (who asks after his
tuxedo if it isn't back yet). Tomorrow Steffi will teach him to pan for gold;
and then they dance, and that's the end: it goes dark while they're still
dancing, and under the stars the week is done. (His tuxedo was for Saturday:
on Sunday he's in his farm clothes again.)

**Wednesday** there's farm work before bed (`src/chores.js`; the morning
screen and the menu list it, ticked off as it's done). Plough the land: in
the tractor the keys are gone again, the engine silent; they're on the
bookshelf in the farmhouse, and with them the engine starts and off he goes,
clods rolling past. And see that the wells work: a bucket from each. The top
one comes up full (and the pail beside that well has water in it after); the
bottom one, by the orchard, comes up empty: that well has run dry (an old
shoe in its pipe, which he fishes out off the jetty). And he still owes Derik
R15, with an empty wallet: a dozen eggs from under the hens in the nest boxes
(`src/views/coop.js`), which the neighbour in town, always baking, buys from
him at her door (`src/townDoors.js`). All done, he's tired out and can go to
bed. With the farm work done **the town** opens: down the road from the crossroads (before then
he turns back: "not today", or "farm work first"), a square with a fountain,
houses, a cafe and a restaurant to walk round (`src/TownScene.js`; the map is
`public/assets/town.jpg`, from `art/town-source.jpg`, its paths baked into
`src/townMask.js` by `scripts/build-masks.py`). The road out at the top right
goes back to the crossroads. Right from the crossroads (from Thursday) is **Derek's place**
(Derik se plek: `src/DerikScene.js`, `public/assets/derik.jpg`): in by the
road from the left, up to his farmhouse's stoep, and down the path to the
boma with its fire going. Its cows and sheep are cut out of the picture
(`scripts/cut-derik.py`, from `art/derik-source.jpg`) so they can graze, step
about and turn round; the fire flickers and throws sparks, and the chimney
smokes (`src/derikLife.js`). Off the bottom left of the crossroads (from
Friday), a path leads to **the river** (`src/RiverScene.js`, `public/assets/river.jpg`): a gold
diggers' camp with a tent, pans and a sluice, a rocker on the near sandbar and
more pans on the far one. The river flows (Johan can't wade it), and the
sluice has its own water. Steffi is there in the shallows, panning for gold
(`src/steffi.js`): Johan's quite taken with her, asks what she's doing and
about the town's dry fountain, and asks her out for Saturday night. (He saw
her once before: on Tuesday she walks past at the crossroads, a pan under her
arm, `src/stranger.js`.) The picture maps are
`src/MapScene.js` scenes. Only in the talks with Bob and Louise (Pieter and
Wiesie: at the gate, and in the farmhouse, where it matters whether she finds
out) are Farmer Jones's replies picked from two (`src/dialog.js`); everywhere
else he just says his line in a bubble of his own, a tap moving it along. Every speech
bubble, thought and caption stays up until a tap (or Space/Enter) moves it
along, so there's always time to read it; place names and messages stay until
the next tap. Doing things out of order gets a hint from Farmer Jones; how
much he gives away is set under **Hints** in the ☰ menu (None, the default /
Subtle / Explicit).

The game is in **Afrikaans** by default, where Farmer Jones is **Boer Johan**,
Bob is **Pieter** and Louise is **Wiesie**; switch to **English** under
**Taal / Language** in the ☰ menu. Every text is written in both languages side
by side as `{ af, en }`, and `t()` in `src/i18n.js` picks the one to show.

All lettering is drawn at the phone's own screen sharpness: the game draws
at up to twice the page's pixel size (`UI` in `src/screen.js`) and every size
on screen (text, bubbles, buttons, the tap marker) is scaled by it. Speech,
thoughts, captions and replies are a sturdy bold monospace (`FONT` in
`src/bubble.js`) with a little space between lines.

## Play / install

**Play: https://marco-wings-bester.github.io/iso/**

Opened in a browser (a shared link, say), the game greets you each time
with a **welcome card**: how to install it, step by step for the phone and
browser it's open in (or, when Chrome offers it, a one-tap **Install now**;
from an iPhone app's own browser, how to get it into Safari), and where the
menu is. Closing it points at the menu button; until it's installed, a
yellow **⬇ Install** button sits beside it (`src/menu.js`).

Open the **☰ menu** (bottom-left) to **Install app**, **Share game** (sends
the link through the phone's share sheet), **Update game** (load the newest
version now), start a **New game** (back to the farm gate with the story
reset, so Bob isn't waiting there yet), or choose the language and hints. Installing on Android needs Chrome;
if the link opened inside another app, the menu offers **Open in Chrome** first.

Open the GitHub Pages site (deployed from the default branch, `claude/phaser-character-walk-game-gej34`). It's an installable app (PWA) that works offline once it's loaded (the service worker, `src/sw.js`, is built with each release's id in its cache's name, and pictures are loaded with it in their address, `src/asset.js`, so a new release never shows pictures cached for an older one):

- **Android (Chrome):** menu ⋮ → *Install app* / *Add to Home screen*
- **iPhone/iPad (Safari):** Share → *Add to Home Screen*
- **Desktop (Chrome/Edge):** click the install icon in the address bar

The icon, Johan with the barn behind him, is made by `scripts/make-icons.py`
(the barn cut out of the farm's map, Johan drawn in his sprite's colours). Give
the files a new name when the picture changes: that's how an installed app
notices.

## Develop

From the repository's top folder (this game lives in `johan/`; Boer Pietman,
a separate game, in `pietman/`: see the top README):

```sh
npm install
npm run dev:johan   # http://localhost:3000/iso/johan/
npm run build       # both games: this one into dist/johan/, Boer Pietman into dist/pietman/
```

## The automatic playthrough

`npm test` builds the game and plays the whole week by itself, Monday to
Sunday, tapping what a player would tap (`test/week.js`: each day's steps;
`test/player.js`: how it taps, reads and waits; `test/clock.js`: its own time,
so a week takes under half a minute). It plays twice: right through, and with
each day begun from the day select. It fails, saying where, if Johan gets
stuck, if the game breaks, or if someone says something that makes no sense
that day. It runs before every publish (`.github/workflows/deploy.yml`), and
nothing is published if it fails. When the story changes, change
`test/week.js` with it.

```
node johan/test/playthrough.mjs --dev --only 3 --lines   # Thursday only, with all that's said
node johan/test/playthrough.mjs --dev --pictures shots   # …and pictures (of where it got stuck, too)
```

## Walkable area

The character can only walk on the dirt path. It's baked from the map into
`src/walkMask.js` by `scripts/build-walkmask.py` (needs Pillow + numpy) —
re-run it if you change `public/assets/map.png`. Set `DEBUG_PATH = true` in
`src/constants.js` to see the walkable area in-game. The crossroads' four roads
and the beach's road, sand and jetty are baked the same way, into
`src/roadMask.js` and `src/beachMask.js`, by `scripts/build-masks.py` from
`public/assets/crossroads.jpg` and `public/assets/seaside.jpg`.

## Buildings

Door positions on the farm are in `src/buildings.js`. The interiors are drawn
as pixel art in code in `src/interiors.js` (room size, door gap, furniture
that blocks walking, and a `draw` function per room).
