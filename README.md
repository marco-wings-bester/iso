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

`designer/` is the House designer, an app to draw a house in layers and walk
through it in 3D, at https://marco-wings-bester.github.io/iso/designer/. Plain
scripts, no bundler: `core.js` the plan and its rules, `edit.js` the drawing,
`mesh.js`, `bake.js` and `view.js` the 3D house and its light, `app.js` the
designs and their PDF, `phone.js` installing, updates and backups, `start.js`
the first design. `designer/build.mjs` (part of `npm run build`) copies it to
the site and numbers the version. Designs are kept on the phone
(localStorage, `house-designer`). A design gets in from
outside as a backup file, through the phone's Share menu (`share_target`), or
as a link: `/iso/designer/#d=` and then the backup's JSON, deflate-raw and
base64url. The part after `#` never leaves the phone.

`site/` is the site's top (`/iso/`), where Boer Johan used to be: its page
sends the old address on to `johan/` (Johan's install file keeps the old
app's id, so an app installed from there updates to the new address), and
its service worker replaces Johan's old one there once and unregisters.
