# Windscar creature animation pack

Open **Animation Preview → Creatures** from the title menu, or go to `#/animations/creatures`. Choose **Solo** to inspect a creature from eight facings, or **Encounters** to see two or three actors on a shared timeline. Play, pause, or select a cue and switch between 2.5D sprites and 3D rigs at the same frame.

## Sprite library

- The [sprite index](sprites/index.json) lists all seven species and ten encounter tracks. Every species manifest links its individual clips. The pack contains 157 animations across 401 transparent atlas pages.
- Each sheet is eight facing columns wide, with one 256 × 256 cell per facing and up to eight time samples per page. Use the species-specific floor pivot and `worldUnitsPerPixel` to place characters together at their relative sizes. Forward is local +Z and up is +Y.
- A clip’s `sampleFrames` maps the sheet rows to a 24 fps clock. Sampling is nominally 12 fps with exact cue frames inserted. A page’s `firstSample` indexes that list from zero. Select the latest sample at or before the playhead. Wrap loops at `frames` and clamp one-shots and holds.
- `travel` contains optional displacement samples in the creature’s local axes. The sprite has its own pose lift and tilt around the pivot. An encounter’s path keys give frame, X, Y, Z, and direction, and each action key gives the frame and clip ID for one actor. Cue, prop, and path data can be used independently of the rendered pages.
- Run `npm run export:creature-animations` to regenerate and validate the pages and encounter data from the Three rigs in `src/creatures/species`.

## Illustrated boards

Read each board left to right, then top to bottom. The motion notes explain the intended contacts and shape changes. For frame timing, consult the matching clip’s cues. The [ImageGen prompt set](reference/prompts.md) records the Kiln & Canopy references and prompts.

| Creature | Daily life | Movement and contacts |
|---|---|---|
| Salt Skitter | [Life board](reference/salt-skitter-life.png) shows alert, rake, pick up, feed, tuck, and sleep. | [Motion board](reference/salt-skitter-motion.png) shows crouch, launch, alternating plants, side scuttle, roll, and righting. Keep the feet close to the body through the tumble. |
| Glass Lizard | [Life board](reference/glass-lizard-life.png) shows basking, head reactions, an insect snap, feeding, and settling. | [Motion board](reference/glass-lizard-motion.png) shows crawl, dash, ledge grip, climb, tail warning, and tumble. Plant the pads before pulling the torso up. |
| Dune Hare | [Life board](reference/dune-hare-life.png) shows alert ears, scrub feeding, grooming, thump, tuck, and sleep. | [Motion board](reference/dune-hare-motion.png) shows load, push-off, tuck, extension, forepaw landing, and an evasive hop. Ears lag through lift and landing. |
| Lantern Moth | [Life board](reference/lantern-moth-life.png) shows folded perch, grooming, nectar, sleep, wake, and launch. | [Motion board](reference/lantern-moth-motion.png) shows takeoff, hover, flutter, bank, tumble, and landing. The legs meet the perch as the amber panels brake. |
| Ridge Kite | [Life board](reference/ridge-kite-life.png) shows talon stance, call, feed, preen, tuck, and roost. | [Motion board](reference/ridge-kite-motion.png) shows launch, flap, glide, bank, dive, and airbrake. The forked tail counters the bank before talon contact. |
| Silt Hound | [Life board](reference/silt-hound-life.png) shows scenting, alert, pack bow, digging, eating, and sleep. | [Motion board](reference/silt-hound-motion.png) shows trot, gallop, wind-up, jaw snap, braced recovery, and shoulder roll. Keep the jaw snap distinct from the wind-up. |
| Shardback | [Life board](reference/shardback-life.png) shows forage, den scrape, feeding, shell settle, tuck, and sleep. | [Motion board](reference/shardback-motion.png) shows heavy walk, shell warning, charge, impact, roll, and righting. Lift the shell first so the charge is readable. |

[Basin life](reference/encounters-basin-life.png) illustrates gathering, foraging, lantern flight, roosting, and scent work. [Warnings and escapes](reference/encounters-warnings.png) illustrates the chase, evasions, and the Traveler’s dodge.
