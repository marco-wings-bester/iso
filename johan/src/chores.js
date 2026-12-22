import { hasFlag } from './state.js';
import { today } from './days.js';
import { line } from './hints.js';
import { t } from './i18n.js';

// The day's work that has to be done before bed. Wednesday, on the farm:
// plough the land (the tractor's keys are lost: they're on the bookshelf in
// the house; 'tractorKeys', then 'plowed') and see that the wells are
// working, a bucket of water from each ('wellTop'; the bottom one, by the
// orchard, has run dry: 'wellBottom'). Fishing off the jetty with the rod
// from his shed ('rod') he hooks an old shoe ('shoe'), which must have been
// blocking the pipe down to that well; then it gives water again
// ('wellFixed'). And he owes Derik R15, with his braai tomorrow and an empty
// wallet: a dozen eggs from the hen house ('eggs', src/views/coop.js), and,
// once the farm work's done ('farmDone') and the road to town is open to him,
// sold to the neighbour who's always baking ('eggsSold', src/townDoors.js).
// All done ('choresDone'), he's tired out, ready for bed.

export const WEDNESDAY = 2;

// The jobs on the farm itself, on Wednesday.
function farmWork() {
  if (today() !== WEDNESDAY) return [];
  return [
    { text: { af: 'Ploeg die land met die trekker', en: 'Plough the land with the tractor' }, done: hasFlag('plowed') },
    { text: { af: 'Tap ’n emmer water uit albei putte', en: 'Draw a bucket of water from both wells' }, done: hasFlag('wellTop') && hasFlag('wellFixed') },
  ];
}

// Today's jobs: [{ text: { af, en }, done }], or none.
export function chores() {
  if (today() !== WEDNESDAY) return [];
  // ('choresDone' without the eggs: a game saved before there were any)
  return [...farmWork(), { text: { af: 'Kry Derik se R15 bymekaar', en: "Get Derek's R15 together" }, done: hasFlag('eggsSold') || hasFlag('choresDone') }];
}

export const farmWorkLeft = () => farmWork().some(c => !c.done);
export const choresLeft = () => chores().some(c => !c.done);

// Has he still to fetch a dozen eggs to sell? (src/views/coop.js)
export const wantsEggs = () => today() === WEDNESDAY && !hasFlag('eggs') && !hasFlag('choresDone');

// Why he can't go to bed yet: what's still to do.
export function notYet() {
  if (!farmWorkLeft()) {
    if (hasFlag('eggs')) return { af: 'Nog nie! Ek moet eers my eiers verkoop kry.', en: 'Not yet! First I have to get my eggs sold.' };
    const hint = line('eggMoney');
    const why = t({ af: 'Nog nie! Môreaand is Derik se braai, en ek het nog nie sy R15 nie.', en: "Not yet! Derek's braai is tomorrow evening, and I haven't got his R15." });
    return hint ? `${why} ${hint}` : why;
  }
  const plough = !hasFlag('plowed');
  const wells = !(hasFlag('wellTop') && hasFlag('wellFixed'));
  const one = hasFlag('wellTop') || hasFlag('wellFixed');
  const af = [plough && 'die land ploeg', wells && (one ? 'die ander put nagaan' : 'die putte nagaan')].filter(Boolean).join(' en ');
  const en = [plough && 'plough the land', wells && (one ? 'check the other well' : 'check the wells')].filter(Boolean).join(' and ');
  return { af: `Nog nie! Daar is nog werk op die plaas: ek moet eers ${af}.`, en: `Not yet! There's still work on the farm: first I have to ${en}.` };
}
