# Keeper films

Open the offline gallery from `.social-exports/keepers/index.html` after rendering. Each MP4 is self-contained, with game footage and a stereo score. Keep the neighboring `assets` and `covers` folders beside the index when moving the gallery. The video files themselves can travel separately.

## Capture

Use a local Vite development server with Chrome, Playwright and the FFmpeg tools available. The capture scripts default to `http://127.0.0.1:5247`. Set `MUKAEB_TEST_ORIGIN` to use another local origin.

```powershell
npm run dev -- --host 127.0.0.1 --port 5247 --strictPort
```

Run the following in another terminal at the repository root. A fresh render replaces the corresponding named exports.

```powershell
node scripts/reels/record.mjs
node --import tsx scripts/reels/gallery.mjs
node --import tsx scripts/reels/review.mjs
```

Pass one or more film IDs or groups from [list.mjs](list.mjs) to render a subset. For example, `node scripts/reels/record.mjs gear-cannon boss-suhail` regenerates two films. The gallery needs all twenty masters in the staging area. Rerun the gallery and review steps after changing a clip or caption.

Add `--proof` to inspect sample frames without encoding a video. The sheets, audio buffers, encoded masters and validation data live under `.evidence/dungeons/reels/`. Keep the previous complete masters when comparing a proof against the staged gallery. Browser review plays the staged HTML using local file links and checks all poster images, captions, categories and video dimensions.

## Editing

- [workshop.mjs](workshop.mjs) animates the same character and material exhibits as the game at fractional timestamps.
- [keepers.mjs](keepers.mjs) combines close-ups with rematch footage. [spar.mjs](spar.mjs) supplies movement and button inputs on the gameplay clock. After a balance change, check that every rematch still finishes before the reward shot.
- [motion.mjs](motion.mjs) uses the game’s animation, spell and combo samplers. [launch.mjs](launch.mjs) cuts between gear, guardian close-ups and live encounters.
- [music.mjs](music.mjs) synthesizes the original score at 48 kHz. Update accents when moving a cut. [captions.mjs](captions.mjs) supplies the written posts and poster frame selections.

The encoder produces 1080 × 1920 H.264 at 30 fps with AAC stereo and fast start. Each staged master must pass stream validation and a full decode before it is copied to the delivery folder. Nothing is posted online.
