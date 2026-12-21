// Pietman's save (localStorage 'boer-pietman'): where he is ({ place, room })
// and what he's wearing ({ shades }), which stays as he goes from place to
// place.
const SAVE = 'boer-pietman';

export function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE)) ?? {};
  } catch {
    return {};
  }
}

// where he is now (his sunglasses stay as they are)
export function save(data) {
  write({ ...data, shades: load().shades });
}

export function wearingShades() {
  return !!load().shades;
}

export function setShades(on) {
  write({ ...load(), shades: on });
}

function write(data) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(data));
  } catch {
    // private mode: for this visit only
  }
}
