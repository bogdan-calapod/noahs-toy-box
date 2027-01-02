# Noah's Toy Box: context for agents

Offline Android app of simple games for the owner's 4-year-old. No ads, no tracking.
Keep this file current: the pre-commit hook rejects commits that don't touch it.
Update the relevant section and add a line to the log; prune what is no longer true.

## How the owner likes to work
- Short replies, plain words. Push back when something is a bad idea.
- Test in a web preview first. **Build the APK only when asked.**
- **Commit and push to `main` after each change without asking** (owner said so on 2026-12-28; builds that fail `tsc` are never pushed).


## Design rules
- The player can't read: big picture buttons, no text needed to play.
- Forgiving: nothing to lose, no way to get stuck or "die".
- Leaving a game screen needs a one-second hold.
- Original characters and vehicles; no brands or logos.
- Works fully offline; assets are inlined or local.

## Layout
- `launcher/` selection screen (`games.js` lists the games). A grid whose column count is picked in JS to make the tiles as big as possible, so every game always fits on screen without scrolling; remote up/down moves a row.
- `games/<id>/` one game (`beach-buggy` is the fourth): `index.html`, `icon.png`, `src/game.ts`
- `android/` WebView shell. `build.sh` makes a sideload APK; `build.gradle` makes the Play AAB. Icon: blocks N-T-B, in `android/res/mipmap-*` (512 px Play copy in `android/play-store-icon-512.png`, banner `android/play-feature-graphic-1024x500.png`; store listing was set via the Play API on 2026-12-28). Package id `com.noah.toybox` (the old `ro.family.kidrails` sideload is a separate app).
- `scripts/build.js` builds everything into `dist/`
- `npm run build` for the web, `npm run apk` (sideload) or `npm run aab` (Play) for Android. Bump the manifest versionName for each release.
- Play internal track (ntfy notice on success): every push to `main` (except docs/deploy/web-only files) or run the "Internal Build and Submit" workflow (`.github/workflows/android-submission.yml`). Secrets: `NTFY_TOPIC`, `SERVICE_ACCOUNT_JSON`, `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`. CI sets versionCode to the run number. Play signs with its own key; `family.keystore` is only the upload key. The first release must be uploaded by hand in Play Console: run the workflow with "upload" off and download the `app-aab` artifact.
- `android/family.keystore` is **not** committed. Updates must be signed with the same key.

## TV / remote
- The shell passes `?tv=1` to the launcher on Android TV (stored in localStorage; preview with `?tv=1`, clear with `?tv=0`). Games with `tv: false` in `launcher/games.js` are hidden there (My Pet).
- Remote keys arrive as keyboard events. Launcher: left/right moves, OK opens. Hold Back (sent as Escape by `MainActivity`) for one second to leave a game. Back alone does nothing.
- Vroom Choo menus: arrows move a ring between buttons, OK presses. Playing: up go/stop, OK horn (Ship Ahoy differs: OK tap = weather, hold = horn). Trains: down doors, left junction switch, right turbo. Cars: left/right steer, down turbo.
- Toy Town: arrows move between cars; driving: up/down = forward/back (held), left/right tap = blinker for the next junction, hold left 0.5 s = U-turn, OK tap = next camera, OK hold (0.45 s) = horn; all touch buttons hidden on TV.
- Ship Ahoy: arrows move between ships; playing: left/right steer, up go/stop, OK tap = change weather and OK hold (0.45 s) = horn (the on-screen horn button is hidden on TV), down load/unload (on TV the box button always shows a down arrow; on touch it shows up to load, down to unload).
- Manifest has the TV launcher entry and banner (`res/drawable-xhdpi/banner.png`). Untested on a real TV; Play needs the TV form factor added in Console.

## Games
### vroom-choo (three.js)
- Metro, CFR-style, express trains and toy racers. Trains look like wooden toys, which the owner likes.
- Kenney "Train Kit" 1.1 (CC0, licence in `src/models/`): 17 extra trains built from its models (`parts` in the vehicle list, `kit.ts`). Texture stripped, `colormap.png` applied in code; models parse one at a time after start, thumbnails fill in when ready. Their bogies are solid blocks, so `kit.ts` adds four small spinning wheels to each (dark disc, three spokes); steam locos also spin their own big wheels. No opening doors (the doors button only chimes).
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

### beach-buggy (three.js)
- Kart racing in the spirit of Beach Buggy Racing, all original: three tracks (Beach, Jungle, Volcano; closed loops from `tracks.ts`, road half-width 8.5, ~880 units, 3 laps, about 90 s) and six little animal drivers (dog, cat, frog, monkey, panda, fox) in code-built buggies (`buggy.ts`). Picker: pick a track, then a driver.
- Forgiving: the buggy drives itself (cruise 31 units/s); hold left/right to steer; soft walls keep you on the road and never stop you. Turbo button (🔥, two charges, one comes back every 6 s). Power-up boxes (gold cubes, three lanes at eight places, back after 5 s): rocket (homes on the next buggy ahead, who spins for a second), speed boost, shield (pops a rocket). Nothing can hurt or stop you for long.
- Three computer buggies follow the road with a little rubber banding (they speed up if you fall 16+ steps behind, slow down if they are 6+ ahead) so races stay close but a clean run usually wins. They use power-ups after a short random delay. Cars push each other apart softly.
- Start: 3-2-1 countdown, then GO. After the finish: medal (🥇🥈🥉, a shell for 4th), confetti, a 🔁 button to race again. Hold the home button for 1 s to go back to the picker.
- TV: left/right steer, up = turbo, OK = power-up; hold Back to leave. Phone: arrow buttons, 🔥 and the power-up button.
- Checked headless on this server (Chrome with software GL via the CDP port, see log): all three tracks run 3 laps, finish and show the medal. `#race=<track>,<driver>` in the URL starts a race straight away (for testing); `window.__buggy` exposes the state.
- Sounds are synth (engine hum, countdown beeps, pick-ups, rocket, finish chime); no music yet. Scenery is instanced code-built shapes (palms, trees, mushrooms, rocks, lava), no model files.

### toy-town (three.js)
- Free driving around a town that looks like Noah's foam play mat (green puzzle tiles with jigsaw seams, grey roads with dashed lines, two roundabouts, a loop, a car park with P bays, zebra crossings, red and white flowers). The mat is one canvas texture painted in code (`town.ts`, 4096 px, 2048 on TV), 240 x 240 units, on a wooden floor; 3D props stand on it: office blocks with window textures in roundabout A (with traffic lights), a toy castle with a clock tower in roundabout B, a shop with a striped roof in the loop, houses with striped awnings, benches, signs, a striped barrier, a pond, instanced cartoon trees.
- Nine everyday cars built in code from side profiles (`cars.ts`: hatchback, sedan, sports, SUV, estate, pickup, van, taxi, city car; no brands). Picker = car pictures rendered once with the main renderer.
- Controls: up/down forward/back (hold); the car is locked to the right-hand lane of the road graph (`NODES`/`EDGES` in `town.ts`: 18 junctions, 26 road pieces; the car park end is a dead end where the car stops). Tap left or right = blinker (orange lamps and the button blink); the car takes that turn at the next junction, otherwise the straightest way (at a roundabout entry it turns right, so roundabouts go anticlockwise). Hold left 0.5 s = U-turn into the other lane. The car eases onto its lane spot, so corners and U-turns are smooth. It waits behind a car ahead in its lane. 🎥 = next camera (behind, left side, right side, top-down GTA2-style that rises with speed), 📯 horn (the Vroom Choo car horn, CC0). Start on the car park drive, facing the road. Nothing to win or lose.
- Traffic: 10 cars (6 on TV) drive round the outer road, both roundabouts and the loop in the right-hand lane; they stop behind you or each other and beep if stuck for 4 s.
- `#drive=<car>[,<camera>]` starts driving straight away; `window.__town` exposes the state.
- Checked headless: looks right from behind, side and top; traffic stops for you, buildings and the mat edge hold; TV OK tap/hold works. Not tried on a device; frame rate on the Mi stick is unknown (software GL headless ran at ~4 fps, so no guide).

### boom-plane (2D canvas, no libraries)
- A plane flies left to right across the screen at a steady speed and comes back in from the left. A tap anywhere on the screen (or any arrow/OK on a remote) drops a bomb; the 💣 button is hidden but still in the page (0.45 s cooldown). A bomb takes the top floor off the building it hits (2-5 floors each), so each building needs several hits; bricks fly, dust, a small shake. A flattened building gives a star; flatten the whole town and a new one rises. Missed bombs just puff on the ground. No way to lose.
- Win or lose: every time the plane re-enters from the left it flies 48 units lower (8 passes, about 10 s each, shown as dots top centre). If the plane touches a building it crashes and you lose (💥 + stars + 🔁); fly through all 8 passes and you win (🏆 + stars + confetti + 🔁). So you have to bomb the tall buildings down before the plane gets low: on pass 5 a 5-floor building is hit, on pass 6 4+ floors, on pass 7 3+ floors; 2 floors or less never blocks. A ⚠️ blinks over buildings (ahead of the plane) that the current pass would hit. A town rebuilt after you flatten everything never has floors that block the plane's next pass. Stars = buildings flattened; a win with 0 stars is possible. This breaks the 'no way to lose' rule on purpose (owner asked, 2026-12-31).
- Buildings have random brown rust speckles (fixed per building).
- Bomb physics: gravity 900, it keeps the plane's forward speed (190), so you drop before you are over the target. The world is 720 high and as wide as the screen needs (`W` follows the aspect ratio); a wide phone gets about 7 buildings, about 25 hits a town.
- Hold the 🧸 button (or Back) for 1 s to leave. Synth sounds only (engine hum, whistle, boom).
- Checked in headless Chrome: a scripted player cleared towns; screenshot looked right. Not tried on a real device.

### pixel-hop (2D canvas, 8-bit style)
- Original side-scrolling platformer: a round pixel blob hero (same shape, six colours to pick), purple horned blob enemies, coins, a rainbow gem power-up. Controls: left, right, jump (TV: arrows, up or OK = jump). Rendered at about 192 px high (12 tiles of 16 px) and scaled up by a whole number with `image-rendering: pixelated` (a fractional scale made moving sprites shiver); spare height is extra sky on top, or up to 16 px of the top sky row is cropped. Sprites are rounded to world pixels before the camera is subtracted. On TV the touch arrows are hidden; sprites are pixel strings in `game.ts`, tiles drawn in code per theme.
- Three scenes of 8 levels (`PER_SCENE` in `levels.ts`). Level 1 of each scene is hand-built from pieces ( runs, gaps up to 3, steps up to 2, floating brick platforms, and "pens" = ground fenced by two 2-high rocks with enemies walking between them; enemies also turn at ledges): scenes: meadow 🌳, desert 🏜️, snowy night ❄️. Levels 2-8 are generated by `generate()` from the same pieces with a fixed seed (same level every time), longer and with more enemies and wider gaps further in; its rules: ground 2-5 high, steps at most 2 up and at least 4 wide, a 3-gap never goes up, a 2-gap at most 1 up, a 1-gap at most 2 up, floating bricks leave 3 clear columns before the next piece. Each level ends with a flag in the hero's colour; touching it raises the flag, fireworks, then the next level of the scene; after level 8 an end screen (🏆 + coins + 🔁 = the scene again from level 1). Picker: colour, then scene, then level (numbered cards, ⭐ on levels finished, saved in localStorage `hopDone`; a ⬅️ card goes back a step). All levels stay open. Holding 🏠 goes back to the level picker. The HUD shows a dot per level of the scene.
- Jump on an enemy to squash it (you bounce). Touching one from the side only bumps you back and you blink for 1.5 s (no lives, no game over). Falling down a gap puts you back on the last safe ground. The gem gives 10 s of invincibility (rainbow colours, faster music, a bar at the top; enemies you touch fly off); it blinks in the last 2 s. Coyote time and a jump buffer make jumps forgiving. Jump ~3.9 tiles high, ~5 across.
- Sound: square-wave blips and a short original chiptune loop per level.
- Checked headless: a bot that only holds right and jumps at walls, gaps and enemies reaches the flag on all 24 levels (12-29 s each; it also presses jump just after an edge or just before landing, as the game allows); screenshots looked right. `#play=<scene>,<colour>[,<level>]` starts a level directly (level 0-based); `window.__hop` exposes the state.

### ship-ahoy (three.js)
- 17 boats to pick from, in a scrolling row: four pirate ships (small, medium, large, ghost), container and cargo ships, ocean liner and a bigger cruise ship (same size as the traffic liner), fishing boat, two tugs, sailboat, speedboat, rowboat, houseboat, merchant ship, little sailer, pirate rowboat (every Kenney boat except the wreck). Steer left/right, go/stop, horn. Cargo spots for the newer boats (`rayY` hulls in `ships.ts`) were computed from the models' top profiles, not checked by eye.
- Weather (`weather.ts`): automatic by default, drifting between clear, rain and storm every 45-90 s with a six-second fade; the top-right button cycles auto, sun, rain, storm (↻ mark = automatic); on TV the button is shown as a status icon and the remote's OK tap cycles it. Looks and sound only: darker sky and sea, closer fog, rain streaks (fewer on TV), bigger bobbing, lightning flashes and soft thunder in storms, a quiet rain hiss. Never affects steering or speed. Waves (`waves.ts`): the sea is a disc mesh (fine near the ship) whose vertices follow three moving swells, 0.6 high in rain and 20 in a storm, never below the calm level, and fading to calm within ~30 units of any island or port (`waves.land`); the surface is shaded darker in troughs, with foam on the crests: a second see-through copy of the sea (`foamGeometry`, shares the heights) textured with `foamTexture()` speckles, alpha per vertex = foam strength (none in calm, faint in rain, strong at storm crests); the camera rides the swell a little; on TV the mesh updates every other frame; every boat reads the same wave function, so it heaves, pitches and rolls with the water (plus a left-right rock in rough weather). Phone only: a 💡 button left of the weather button forces the player's headlights (and everyone's, they share materials) on or off until the next game; it starts automatic. Storm headlights: every boat gets a lamp and a soft additive beam (shared materials, no real lights, for old TVs) that fade in once the weather passes rain.
- Every game starts on the home island (`home.ts`, radius 80, off to the side of the route, its ramp facing the first port): you pick a boat, and it sits on a trailer behind the Vroom Choo toy racer (`car.ts`, copied shape, scaled down). Drive with the usual buttons (left/right steer, go/stop, horn = car beeps); the car can't leave the road (a loop road plus a long straight road to the ramp, `Home.clamp`), the trailer's axle trails the hitch so it follows bends. Near the ramp the big button shows 🚤⬇️ (the same button and the same down key as load/unload); pressing it makes the boat vanish from the trailer and appear in the water at the ramp with a splash, and the controls become the boat's. The car and trailer stay parked there. The arrow points to the ramp while driving. Sinking (hitting a boat) restarts the game back on the island. Sail back to the ramp (within 14 + half the boat's length of the launch spot) and the same big button shows 🚤⬆️ (🚤⬇️ on TV, like the other down-key buttons); pressing it puts the boat, with any cargo, back on the trailer where the car waits, and you drive again. Launch and return can repeat any number of times. Not seen on screen: road, ramp, car and trailer sizes and the camera distance for big boats (it backs off for boats longer than 14) are guesses; `Home.clamp` and the trailer follow were checked in Node.
- Two port islands (red and blue lighthouses) placed at random each game; scenery islands are generated in chunks around the ship, so the sea is endless.
- Rowers: the two boats with a `paddles` node (Rowboat, Pirate rowboat, and the matching traffic) get a little rower and two oars built in `ships.ts` (`addRower`); the model's own one-piece paddles are hidden. `rowAnim` swings the oars and leans the rower, faster when the boat goes faster, and rests when it stops. Seat and oar positions come from the paddles node; not seen on screen.
- Funnel smoke (`smoke.ts`, a pool of 90 puffs, 40 on TV): the Ocean liner, Cruise ship and traffic liners puff from two stacks (`FUNNELS`, model z -3.5 and 3, found from the mesh's top profile, not seen on screen); darker and quicker while the player is going.
- The big box button appears inside the buoy ring: load when empty, unload when full. The round arrow points to the next port.
- Ramming another boat sinks both: the player's ship (stern first, bubbles, three low tones, about 3.4 s) and the boat that was hit (same sink, then it reappears far away) and the game restarts from the first port with the same ship, nothing carried over (`sink()` in `game.ts`). The hit distance is 0.8 x the two boats' radii (0.35 x model length). This goes against the forgiving rule; the owner asked for it on 2026-12-29. Traffic still passes through each other and the buoys.
- Ships and buoys are from Kenney "Watercraft Kit" 2.1 (CC0, licence in `src/models/`), texture stripped and `colormap.png` applied in code.
- Pirate ships, island props, piers and some traffic are from Kenney "Pirate Kit" 2.1 (CC0) in `src/models/pirate/`, which has its own colormap.
- Background music at 30% volume: the owner's full 80 minute `pirate.mp3`, re-encoded to 48 kbps mono (`games/ship-ahoy/music.mp3`, ~29 MB, a separate file, never inlined). Horn and loading sounds are synth placeholders.

Every hold-to-leave home button fills from the bottom while held.

## Web previews
- "Noah's Toy Box" multi-file artifact = the whole `dist/` folder (home screen plus games). (private claude.ai artifacts)
Single-file builds of one game each; the toy box button is disabled in them.
- Vroom Choo: https://claude.ai/artifact/NMfjVovekaxfce8otf1pyU
- My Pet: https://claude.ai/artifact/QXiUVjc3xqaoreapJ6thBD

## Web deploy
- https://toybox.noahbox.org is Cloudflare Pages (project `noahs-toy-box`). `.github/workflows/web-deploy.yml` deploys on every push to `main`; secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. `launcher/_headers` has the cache rules.
- Pages rejects files over 25 MiB, so the workflow shrinks the music to 32 kbps.
- The old home server (LXC CT 123, nginx) is gone; AdGuard resolves the name straight to Cloudflare.

## Log
- 2026-12-25 Vroom Choo built: 2D, then 3D, car steering, loops, APK.
- 2026-12-27 Became a multi-game toy box; train/traffic fixes and sounds; My Pet first version; AGENTS.md and hook added; My Pet switched to Cube Pets.
- 2026-12-27 Play internal track setup: Gradle AAB build, package id `com.noah.toybox`, GitHub Actions workflow reused from AppGram. Untested until the first CI run.
- 2026-12-27 New app icon (toy blocks N T B).
- 2026-12-28 Target API 36 (Play requires it). Gradle-only overlay `android/AndroidManifest.release.xml` keeps back-does-nothing and landscape lock.
- 2026-12-27 Web deploy to toybox.noahbox.org in LXC CT 123; Cloudflare Pages workflow kept for later.
- 2026-12-28 Both pipelines run on push to main: Play internal build, and web to Cloudflare Pages (domain still to be pointed at Pages).
- 2026-12-28 Web deploy workflow: ffmpeg needs an explicit -f mp3 for the shrunken music.
- 2026-12-28 TV support: launcher hides My Pet, d-pad and Back-hold controls in Vroom Choo and Ship Ahoy (tested in the web preview with keys only).
- 2026-12-28 Web moved to Cloudflare Pages; the home LXC was destroyed and `deploy/` removed.
- 2026-12-28 Ship Ahoy was blank on an old Philips TV (Android 8, 1 GB): build target is now chrome61, models parse one at a time, and Ship Ahoy/Vroom Choo show script errors on screen. Not yet confirmed on the TV.
- 2026-12-28 Ship Ahoy: added 11 boats and a scrolling picker. Built and type-checked only; the browser tool was down, so not yet run.
- 2026-12-28 Ship Ahoy remote: up = go/stop, OK = horn, down = load/unload; box button icon is always 📦⬇️ on TV only; touch keeps up arrow = load, down = unload.
- 2026-12-28 Ship Ahoy picker: the focused card is scrolled to the middle of the row (explicit scrollLeft, for old TV WebViews). Untested; no browser available.
- 2026-12-28 Ship Ahoy: added a big Cruise ship (the ocean liner model at .7). The kit has no other cruise-type model; kenney.nl blocks scripted downloads, so any more must be added by hand.
- 2026-12-28 Vroom Choo: 17 Kenney Train Kit trains added (subway, city, green metro, three trams, steam passenger and freight, diesels, container train, double-decker, bullet). Built and type-checked only: the browser tool died while loading the page, so it has not been seen running.
- 2026-12-28 Vroom Choo: Kenney trains now have spinning wheels (checked numerically in Node: positions and axle direction; not seen on screen).
- 2026-12-28 Vroom Choo: the steam train's coupling rod now circles with the wheels. Fixed blurry/pixelated rendering: menu thumbnails drawn after start left the renderer at 480x240; thumbnail() now restores size, pixel ratio and clear colour.
- 2026-12-28 Vroom Choo remote: up = go/stop, OK = horn.
- 2026-12-28 Remote keys act once per press in Vroom Choo and Ship Ahoy: a `down` set ignores repeats, because the TV WebView may not set `e.repeat` (a held OK was honking continuously).
- 2026-12-28 Ship Ahoy picker on phone: cards were buttons with touch-action:none, so dragging never scrolled; the cards now allow pan-x and there are ◀ ▶ buttons (hidden on TV).
- 2026-12-28 Ship Ahoy weather (auto/sun/rain/storm) added. Built and type-checked only; the browser tool is down so it has not been seen. Android key forwarding is also uncompiled until CI.
- 2026-12-28 Weather button hidden on TV (stays automatic); removed the Android spare-key forwarding for it.
- 2026-12-28 Ship Ahoy storm waves (moving sea surface, boats ride them) and boat headlights. Checked in Node (faces up, boats within 0.08 of the surface, flat when calm); not seen on screen. Buoys and islands do not move with the waves.
- 2026-12-28 Ship Ahoy: owner reported the horn silent in rain/storm (cause not reproduced; no audio testing possible here). Hardened sound: one AudioContext created when a game starts (a button press) and resumed on every press; `tone()` waits for it to be running; the rain hiss only sends a gain event when its level really changes (was one per frame); sound errors are swallowed. If the horn is still silent in bad weather, suspect the rain noise graph and drop it.
- 2026-12-28 Ship Ahoy storm waves made big and visible (3 units, contrast shading, whitecaps, calm near land, camera rides the swell). Checked in Node only; not seen on screen. The heights, colours and speed are guesses.
- 2026-12-28 Ship Ahoy: real foam layer on the wave tips (alpha overlay with a speckle texture, drifting with the wind). Alpha values checked in Node; not seen on screen, and the foam texture and its 60-unit tiling are guesses.
- 2026-12-28 Working rule changed: commit and push to main after every change without asking.
- 2026-12-28 Ship Ahoy storm waves made 5x bigger (3 -> 15 units). Checked with tsc only; not seen on screen, the look is a guess.
- 2026-12-28 Ship Ahoy storm waves doubled again (15 -> 30 units, 10x the original). tsc only; not seen on screen. Steep: slopes near 1.3, boats tilt is capped at ~20 degrees.
- 2026-12-28 Play workflow sends an ntfy message (ntfy.noahbox.org, secret NTFY_TOPIC = the AppGram topic) after each internal upload.
- 2026-12-29 Ship Ahoy storm waves cut back from 30 to 20 units (30 was too big). tsc only; not seen on screen.
- 2026-12-29 Ship Ahoy: funnel smoke on liners and a sink-and-restart when the player hits a boat. tsc only; funnel positions and hit sizes are guesses, not seen on screen.
- 2026-12-29 Ship Ahoy: rowers and rowing oars on the two paddle boats. tsc only; not seen on screen. The owner confirmed the sink-and-restart stays as is.
- 2026-12-29 Ship Ahoy funnel smoke made more see-through (opacity .28 going, .18 idle).
- 2026-12-29 Ship Ahoy: phone-only headlight button (💡). tsc only; not seen on screen.
- 2026-12-29 Ship Ahoy: home island with road, car, trailer and boat ramp; every game starts by driving the boat to the ramp and launching it. tsc and Node checks only; not seen on screen.
- 2026-12-29 Ship Ahoy: sail back to the ramp and the boat goes back on the trailer, so you can drive again. tsc only; not seen on screen.
- 2026-12-31 Ship Ahoy on TV: weather button shown, OK tap cycles weather, OK hold honks, horn button hidden; the boat you ram sinks too. tsc only; not seen on screen.
- 2026-12-31 New game: Beach Buggy (3 tracks, 6 animal drivers, power-ups, 3 computer racers, medals). Looked at in headless Chrome with software GL (the shared-browser Chromium started with --no-sandbox, driven over CDP); sound and real-device feel are untested.
- 2026-12-31 New game: Boom Plane (2D, drop bombs that take a floor off each building).
- 2026-12-31 Boom Plane: the plane flies lower on every pass and lands after 8, then an end screen with stars and a replay button. Checked headless with a scripted player (ends after ~86 s).
- 2026-12-31 Boom Plane: rust speckles on buildings; the plane now crashes (lose) if it touches a building, with a win after 8 passes and ⚠️ warnings. Scripted checks: no bombing loses on pass 5, bombing the tall ones wins.
- 2026-12-31 Boom Plane: no building in the first 270 units from the left edge (too hard to hit as the plane enters).
- 2026-12-31 Boom Plane: bomb button hidden; tap anywhere drops a bomb.
- 2027-01-01 New game: Pixel Hop (8-bit platformer, 3 levels, colours, squash enemies, coins, 10 s invincibility gem, flag). Also fixed a first-frame bug in all games' loops: the first requestAnimationFrame time can be earlier than `last`, giving a negative dt (in Pixel Hop it crashed drawing); dt is now clamped at 0.
- 2027-01-01 Launcher: all games always fit on screen (grid sized in JS); remote up/down moves by a row. Checked headless at phone landscape/portrait, TV and tablet sizes.
- 2027-01-01 Pixel Hop: fixed shivering sprites (whole-number pixel scale, sprites snapped in step with the tiles); touch arrows hidden on TV. Checked headless at phone (dpr 2.625) and TV sizes.
- 2027-01-01 Pixel Hop: 8 levels per scene (24 in all; levels 2-8 generated with a fixed seed), level picker with stars. A bot finished all 24 headless.
- 2027-01-01 New game: Toy Town (drive everyday cars around a play-mat town, 4 cameras, traffic). A separate game, not a Vroom Choo mode (Vroom Choo runs on fixed tracks).
- 2027-01-02 Toy Town: the car stays on the roads and in the car park (slides along the edge). Checked headless: straight, angled, circling and random driving all stay on the road.
- 2027-01-02 Toy Town: the car is locked to its lane on a road graph; tap left/right = blinker for the next junction, hold left = U-turn. Checked headless: blinkers take the right turn, the U-turn lands in the other lane, 60 s of random driving never stalls.
