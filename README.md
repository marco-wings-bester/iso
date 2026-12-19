# Two farm games

This repository holds two separate games. Each has its own folder, code,
pictures, save, offline copy and install (its own app on a phone). They share
only the build tools (`package.json`: Phaser and Vite) and the deploy to
GitHub Pages, which puts both on one site:

| Game | Folder | Address |
| --- | --- | --- |
| **Boer Johan** (Farm Walk): the story-driven week on the farm, the beach and the town | [`johan/`](johan/README.md) | https://marco-wings-bester.github.io/iso/ |
| **Boer Pietman**: a Karoo farm in isometric pixel art, all rendered in Blender | [`pietman/`](pietman/README.md) | https://marco-wings-bester.github.io/iso/pietman/ |

```
npm install
npm run dev:johan      # or: npm run dev
npm run dev:pietman
npm run build          # both, into dist/ (Boer Pietman into dist/pietman/)
```

Nothing in one folder is used by the other: each has its own copies of the
little helpers they have in common (walking, speech bubbles, the menu), so a
change to one game never touches the other. On the site they keep apart too:
each game's service worker, offline cache and saved data (localStorage) go by
its own names, and Boer Johan's service worker leaves `pietman/` alone.
