// What makes this an app of its own on a phone: installing it, working offline, new versions, and a backup of the designs.
window.Phone = (() => {
  const BUILD = '__BUILD__', built = !BUILD.startsWith('__'), UA = navigator.userAgent, android = /Android/i.test(UA), ios = /iPhone|iPad|iPod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), samsung = /SamsungBrowser/i.test(UA);
  const el = id => document.getElementById(id), HERE = location.origin + location.pathname.replace(/index\.html$/, ''), LATER = 'house-designer-later', TARGET = 'house-designer-update';
  const asApp = () => ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  const ses = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v) } catch { } return null };
  let tt = 0; function toast(text, act) { el('toast')?.remove(); const t = document.createElement(act ? 'button' : 'div'); t.id = 'toast'; t.textContent = text; t.setAttribute('role', 'status'); if (act) t.onclick = act; document.body.append(t); clearTimeout(tt); if (!act) tt = setTimeout(() => t.remove(), 3200) }

  // ---------- installing
  let prompt = null, installed = asApp(); const card = el('card'), pill = el('install');
  function steps() {
    if (prompt) return '';
    const li = a => `<ol>${a.map(s => `<li>${s}</li>`).join('')}</ol>`;
    if (samsung) return li(['Tap <b>☰</b> at the bottom right.', 'Tap <b>Add page to</b>, then <b>Home screen</b>.']);
    if (android) return li(['Tap <b>⋮</b> at the top right in Chrome.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Tap <b>Install</b>.']) + '<p class="mute">Opened from another app? Open it in Chrome first.</p>';
    if (ios) return li(['Open this page in Safari and tap the <b>Share</b> button.', 'Tap <b>Add to Home Screen</b>, then <b>Add</b>.']) + '<p class="mute">Install it before you start: the app doesn’t see designs made in Safari.</p>';
    return '<p>In Chrome or Edge, click the install button at the right of the address bar.</p>' }
  function show() { const chrome = `intent://${HERE.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(HERE)};end`;
    card.firstElementChild.innerHTML = `<div class="top"><img src="icons/icon-192.png" alt=""><h2>Install House designer</h2></div><p>It opens like any other app and works without internet.</p>${steps()}<div class="btns">${prompt ? '<button type="button" class="main" data-i="now">Install</button>' : android && !samsung ? `<a class="main" href="${chrome}">Open in Chrome</a>` : ''}<button type="button" data-i="later">Not now</button></div>`; card.hidden = false }
  async function install() { if (!prompt) return show(); const p = prompt; prompt = null; card.hidden = true; p.prompt(); const { outcome } = await p.userChoice; if (outcome === 'accepted') done() }
  function done() { installed = true; pill.hidden = true; card.hidden = true }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; installed = false; pill.hidden = false; if (!card.hidden) show() });
  addEventListener('appinstalled', done);
  card.addEventListener('click', e => { const b = e.target.closest('button'), i = b?.dataset.i; if (i === 'now') install(); if (i === 'later' || e.target === card) { card.hidden = true; try { localStorage.setItem(LATER, 1) } catch { } } });
  addEventListener('keydown', e => { if (e.key === 'Escape') card.hidden = true });
  pill.onclick = install; pill.hidden = installed;
  let later = null; try { later = localStorage.getItem(LATER) } catch { } if (!installed && !later) setTimeout(() => { if (!installed && !asApp()) show() }, 900);

  // ---------- offline, and new versions: every change is already saved, so a newer version can open straight away
  if (built && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.storage?.persist?.().catch(() => { });
  const server = async () => { try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); return r.ok ? (await r.json()).build || null : null } catch { return null } };
  async function check(force) { if (!built) return 'latest'; const b = await server(); if (!b) return 'offline'; if (b === BUILD) return 'latest'; if (force || ses(TARGET) !== b) { ses(TARGET, b); location.reload(); return 'updating' } toast('New version ready. Tap to open it.', () => location.reload()); return 'waiting' }
  if (ses(TARGET) === BUILD) { ses(TARGET, null); toast('Updated to the newest version') }
  check(); document.addEventListener('visibilitychange', () => { if (!document.hidden) check() });

  // ---------- the backup: one file with every design
  const tell = m => { sheet(); toast(m) }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  async function save() { const all = Object.fromEntries(Object.entries(shelf).map(([id, d]) => [id, { name: d.name, at: d.at, design: d.design }])), n = Object.keys(all).length; await give(`House designs ${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'house-designer', at: now(), designs: all })); tell(`Saved ${n} design${n > 1 ? 's' : ''} to your downloads.`) }
  function load() { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { const file = f.files[0]; if (!file) return; let got = null, n = 0, there = 0; try { const j = JSON.parse(await file.text()); if (j.app === 'house-designer') got = j.designs } catch { } if (!got) return tell('That file isn’t a backup of House designer.');
      for (let [id, d] of Object.entries(got)) { let s; try { s = whole(d.design); if (!good(s)) continue } catch { continue } const have = shelf[id]; if (have && same(whole(have.design), s)) { there++; continue } let name = String(d.name || 'House').slice(0, 40); if (have) { id = fresh() + n; name = free1(name + ' backup') } shelf[id] = { name, at: String(d.at || now()), design: s }; n++ } local(); tell(n ? `Added ${n} design${n > 1 ? 's' : ''}.` : there ? 'You already have everything in that backup.' : 'There are no designs in that file.') }; f.click() }
  async function share() { try { if (navigator.share) return void await navigator.share({ title: 'House designer', url: HERE }); await navigator.clipboard.writeText(HERE); tell('The link is copied.') } catch (e) { if (e.name !== 'AbortError') tell(HERE) } }

  return {
    rows: () => `<h3>Backup</h3><p style="margin:0;color:var(--mute)">Your designs are saved on this phone only. Clearing the browser’s data removes them, so save a backup now and then.</p><div class="act"><button type="button" data-x="save">Save a backup</button><button type="button" data-x="load">Open a backup</button></div><h3>App</h3><div class="act">${installed ? '' : '<button type="button" data-x="install">Install app</button>'}<button type="button" data-x="share">Share app</button><button type="button" data-x="update">Update app</button></div>`,
    act(x, b) { if (x === 'save') save(); else if (x === 'load') load(); else if (x === 'share') share(); else if (x === 'install') { shut(); install() } else if (x === 'update') { b.textContent = 'Checking'; check(true).then(r => { if (r === 'updating') return; tell(r === 'latest' ? 'You have the newest version.' : 'Can’t check now. Are you offline?') }) } else return false; return true } } })();
