import * as state from './state.js';
import { BUILDINGS, SPOTS } from './buildings.js';
import { HOUSES as BEACH_HOUSES } from './beachDoors.js';
import { HOUSES as TOWN_HOUSES } from './townDoors.js';
import { setSetting } from './settings.js';

// The way in for the automatic playthrough (test/playthrough.mjs), which plays
// the week from Monday to Sunday before every publish: opened with
// ?playthrough in its address, the page hands it the game, the story so far
// and where things are, so that it can tap them like a player would. (Loaded
// for that only: src/main.js.)
export function openToTests(game) {
  window.johanTest = { game, state, setSetting, BUILDINGS, SPOTS, BEACH_HOUSES, TOWN_HOUSES };
}
