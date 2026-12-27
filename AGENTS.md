# Noah's Toy Box: context for agents

Offline Android app of simple games for the owner's 4-year-old. No ads, no tracking.
Keep this file current: the pre-commit hook rejects commits that don't touch it.
Update the relevant section and add a line to the log; prune what is no longer true.

## How the owner likes to work
- Short replies, plain words. Push back when something is a bad idea.
- Test in a web preview first. **Build the APK only when asked.**
- **Commit and push only when asked.**

## Design rules
- The player can't read: big picture buttons, no text needed to play.
- Forgiving: nothing to lose, no way to get stuck or "die".
- Leaving a game screen needs a one-second hold.
- Original characters and vehicles; no brands or logos.
- Works fully offline; assets are inlined or local.

## Layout
- `launcher/` selection screen (`games.js` lists the games)
- `games/<id>/` one game: `index.html`, `icon.png`, `src/game.ts`
- `android/` WebView shell and `build.sh` (package id `ro.family.kidrails`, kept so updates install over)
- `scripts/build.js` builds everything into `dist/`
- `npm run build` for the web, `npm run apk` for Android. Bump the manifest version for each release.
- `android/family.keystore` is **not** committed. Updates must be signed with the same key.

## Games
### vroom-choo (three.js)
- Metro, CFR-style, express trains and toy racers. Trains look like wooden toys, which the owner likes.
- Trains: go/stop, turbo, horn, doors (only when stopped), junction switch, stations beside the track.
- Cars: hold left/right (can't leave the road), stars, jumps, two loop-the-loops, harmless traffic, no doors/jingle.
- Sounds (BigSoundBank, CC0): train and car horns play only from the horn button; ride loop behind trains.

### my-pet (three.js)
- 12 animals from Kenney "Cube Pets" 3.0 (CC0, licence in `src/models/`), using their built-in animations.
- Feed, play, wash, medicine (refused when healthy), sleep.
- Dragging the pet turns it; release swings it back to the front (not while washing).
- Stats: health, food, fun, energy, plus mud. Saved in localStorage; health never drops below 15.
- The `.glb` files have their texture reference stripped; `colormap.png` is applied in code.
- Sounds are synth placeholders; the owner will supply recordings.
- Rejected: hand-built furry realistic models (the owner found them creepy).

## Web previews (private claude.ai artifacts)
Single-file builds of one game each; the toy box button is disabled in them.
- Vroom Choo: https://claude.ai/artifact/NMfjVovekaxfce8otf1pyU
- My Pet: https://claude.ai/artifact/QXiUVjc3xqaoreapJ6thBD

## Log
- 2026-12-25 Vroom Choo built: 2D, then 3D, car steering, loops, APK.
- 2026-12-27 Became a multi-game toy box; train/traffic fixes and sounds; My Pet first version; AGENTS.md and hook added; My Pet switched to Cube Pets.
