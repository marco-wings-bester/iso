# Two farm games

This repository holds two separate games. Each has its own folder, code,
pictures, save, offline copy and install (its own app on a phone). They share
only the build tools (`package.json`: Phaser and Vite) and the deploy to
GitHub Pages, which puts both on one site:

| Game | Folder | Address |
| --- | --- | --- |
| **Boer Johan**: the story-driven week on the farm, the beach and the town | [`johan/`](johan/README.md) | https://marco-wings-bester.github.io/iso/johan/ |
| **Boer Pietman**: a Karoo farm in painted pixel-art pictures, his farmhouse, Betty and a game of Catan, and a seat in the bakkie | [`pietman/`](pietman/README.md) | https://marco-wings-bester.github.io/iso/pietman/ |

```
npm install
npm run dev:johan      # or: npm run dev
npm run dev:pietman
npm run build          # both: dist/johan/, dist/pietman/, and site/ at the top
npm test               # builds, then plays Boer Johan's whole week by itself (johan/test/)
```

Nothing in one folder is used by the other: each has its own copies of the
little helpers they have in common (walking, speech bubbles, the menu), so a
change to one game never touches the other. On the site they keep apart too:
each game's service worker, offline cache and saved data (localStorage) go by
its own names. Neither game's address is inside the other's, so a phone
installs them as two apps.

`house/` is not a game: a 3D house to walk through, at
https://marco-wings-bester.github.io/iso/house/. It arrives finished (one page
with everything inside it, made in Blender) and the build only copies it, so
there is nothing to edit here: a new version replaces the whole folder. It
installs as an app of its own too, with its own service worker and cache.

`site/` is the site's top (`/iso/`), where Boer Johan used to be: its page
sends the old address on to `johan/` (Johan's install file keeps the old
app's id, so an app installed from there updates to the new address), and
its service worker replaces Johan's old one there once and unregisters.
