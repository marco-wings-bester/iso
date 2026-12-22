// Pietman's save (localStorage 'boer-pietman'): where he is ({ place, room })
// and, as he goes from place to place, what he's wearing ({ shades }) and
// whether he's met the koggelmander at the lavender ({ koggelmander }).
const SAVE = 'boer-pietman';

export function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE)) ?? {};
  } catch {
    return {};
  }
}

// where he is now (the rest stays as it is)
export function save(data) {
  const { shades, koggelmander } = load();
  write({ ...data, shades, koggelmander });
}

export function wearingShades() {
  return !!load().shades;
}

export function setShades(on) {
  write({ ...load(), shades: on });
}

export function seenKoggelmander() {
  return !!load().koggelmander;
}

export function setSeenKoggelmander() {
  write({ ...load(), koggelmander: true });
}

function write(data) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(data));
  } catch {
    // private mode: for this visit only
  }
}
