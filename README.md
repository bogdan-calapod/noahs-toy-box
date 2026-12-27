# Noah's Toy Box
A small offline Android app holding simple games for a young child. No ads, no tracking.

## Run
- Browser: `npm ci && npm run build`, then open `dist/index.html`.
- APK: `npm ci && npm run apk` (packages listed in `android/build.sh`).

## Layout
- `launcher/` – game selection screen
- `games/<id>/` – one game each: `index.html`, `icon.png`, `src/game.ts`
- `android/` – WebView shell and APK build

## Add a game
1. Create `games/<id>/` with the three files above.
2. Add it to `launcher/games.js`.
3. Give it a button back to `../index.html`.

## Commits
`npm ci` enables a hook that rejects commits without an `AGENTS.md` update (skip with `--no-verify`).

## Signing key
`android/family.keystore` is not committed. Back it up: updates must be signed with the same key.
