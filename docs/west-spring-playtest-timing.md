# Timing a supervised West Spring playtest

From the repository root, start `npm run dev -- --host 127.0.0.1 --port 5272 --strictPort --bypass-lock` if a suitable local build is not already serving there. Start the recording in a second terminal.

```powershell
node scripts/playtest-west-spring.mjs
```

The launcher opens Chrome with a fresh, isolated profile. For a frozen local preview, pass its URL with `--url http://127.0.0.1:5351`. The default view opens at `/#/west-spring`.

- **F8** starts active timing or pauses it for an out-of-game break. Rendering continues during a timing pause.
- **F9** records a hint marker. Pause with F8 first if the player leaves the game to read or discuss it.
- **F10** finishes the run. Use it with the game still open to preserve the exact quest save.

Evidence goes to a timestamped directory under `.evidence/west-spring-expeditions/`. It contains `playtest.webm`, `playtest.jsonl`, and `end-quest-save.json` when the final save could be read. The save preserves the actual West Spring localStorage key and value. Closing the browser directly can prevent capture of the final save.

The JSONL records explicit starts, pauses and hints, scene and quest transitions, and receipt candidates when the visible marks balance increases. It retains periodic timing snapshots and a final summary. The active clock runs while timing is enabled, the browser document is visible and focused, and the scene reports ready graphics. With timing enabled, focus loss and graphics loading have separate buckets. The part of a frame gap after 100 ms counts as a renderer stall while the same active conditions hold. Reading a dialogue and waiting for an in-game event count as active play if the player stays engaged in the focused game. Mark breaks explicitly. Browser monitoring cannot detect where the player is looking or recover all intervals after a page or renderer crash.

A full reload starts a new paused segment, and the final total includes time from the earlier segments. The recorder briefly keeps the previous segment’s last sample in the tab’s session storage so that it can recover a dropped event when Chrome replaces the document. This sample is separate from the quest save. Press F8 again after reloading to continue timing.

Each browser event carries its document’s `epoch` and a local `atMs` timestamp. A recovered `reload-tail` can arrive after the next document starts. The `finish` row records when the recorder received the finish request. The summary is written after video export.

The pure timing check, the Chrome reload regression, and a no-input headless capture can be run independently.

```powershell
node scripts/playtest-west-spring.mjs --self-test
node --test scripts/playtest-west-spring.test.mjs
node scripts/playtest-west-spring.mjs --headless --seconds 4
```

A headless capture exercises the recording and save pipeline and reports zero active time if nobody starts the clock. This mode is for tool verification.
