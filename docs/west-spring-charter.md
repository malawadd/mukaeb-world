# West Spring Charter

Enter through the standalone West Spring link. Follow the teal flag on Caravan Terrace and speak to Sana. The journal lists open leads, current objectives, bearings, and carried work. Quest progress, decisions, rewards, and carried goods survive a renderer switch or reload in the same local browser and appearance slot.

## Design references

ArenaNet connects the outcome of a local event to what residents and later events do. Use the same principle at the smaller scale of a charter. Irrigation changes the beds, a cargo decision changes the outbound lot, and a completed test sends a wagon through the south gate. [ArenaNet on Dynamic Events](https://www.guildwars2.com/en-gb/the-game/dynamic-events/) · [ArenaNet on Personal Story](https://www.guildwars2.com/en-gb/the-game/personal-story/)

Guerrilla’s environmental puzzle workflow puts playable space and iteration before final dressing. The brake, water controls, course markers, and physical clues belong to actual navigable spaces. A failed choice exposes a clue or a physical recovery step. [Guerrilla on Relic Ruins](https://www.guerrilla-games.com/read/relic-ruins-creating-environmental-puzzles-for-horizon-forbidden-west)

The working waterways, palm-shaded paths, mud masonry, and relationship between homes and productive gardens draw from Al Ain. The characters and institutions of West Spring are original. [UNESCO on the Cultural Sites of Al Ain](https://whc.unesco.org/en/list/1343/)

## Quest portfolio

The design budget is 75–110 minutes for one first-play route through the charter and resident stories. It includes reading the space, trying an approach, talking with residents, and recovering from a mistake. A complete first-time player timing is still needed. The quests have no clock gates that force the player to wait for the budgeted duration.

| Quest | Starting lead | Play and outcome | First-play budget |
| --- | --- | --- | --- |
| The First Manifest | Sana at the teal flag | Compare two physical claims, choose whom the first wagon serves and carry the signed slate. | 7–10 min |
| The Weight of Water | Rima at Cliff Intake | Find the current and flood levels from opposite ends of the gorge. Carry the brake shoe up a graded ramp, fit it, and choose a headrace or a municipal bypass. | 9–13 min |
| Two Beds, One Spring | Meryem at the Orchard Waterworks | Operate a live inlet, two turnouts, and a return grate. Pressure, silt, and the first bed watered affect the resulting crop. | 8–11 min |
| Two Marks on One Crate | Hadi at the freight market | Compare stamps and the scale reading, gather witnesses and send the lot to a supervised sale or a repack. | 8–12 min |
| A Wagon Worth the Road | Rafi on Caravan Terrace | Fit a spare lash, balance a specific load and steer a cart through its wide or tight course. Clear the course at a safe speed to get a receipt. | 9–13 min |
| The Spring’s Word | Sana at the teal flag | Seal the next shift’s terms, deliver the seal and send a wagon. The posted pledge and loading area change. | 6–9 min |
| Above the Orchard | Suhail at the orange flag | Route three airborne readings or follow the ground survey to Jouri. Relight the high and low signals. | 7–10 min |
| Shade on Credit | Sabiha at the guest courtyard | Measure a real frame, compare reeds and test their strength. Recover if they split, then install the screen or sell it. | 7–10 min |
| Second Roots | Nahla at the lower orchard | Trace a viable cutting, test it and prepare a tray for the reserve nursery or the shared herb bed. | 7–11 min |
| Last Bowl Before the Road | Maysa at the terrace kitchen | Compare kitchen ingredients, recover a bad seasoning choice, and serve a guest or a shared table. | 7–11 min |

## Implementation stages and ownership

1. The quest lead defines a clue, an actionable choice, and a visible ending for every arc. The gameplay lead proves the physical action and a recoverable failure against the real movement loop before adding the dialogue around it.
2. The environment lead reserves usable approaches and elevations. The cliff workshops, Reedmere canal and crossings, Claybank kilns, grower yards, and south test lanes receive landforms and distinct silhouettes. Blocked approaches are revised before dressing.
3. The integration pass wires the same quest choices and physical interactions into both renderers. A shared fixed clock owns water, course crossings, cart control and the departure. The quest lead verifies all branch nodes, then another player records real navigation, wrong turns and consequences.
4. Dress the spaces with the art studies. Keep visible clues at eye level and put characters beside the tools they use. Capture both views at the same stop. Rerun the arrival, recovery, load test, reload and 390 px touch after changes.

## Adding authored work

Add a `QuestDefinition` under `src/west-spring/quest/` and a `QuestSite` for each actionable location. Register both in `questBook.ts`. A node contains an objective and one or more visits. Each visit is tied to an accessible world site and its own choices. A choice can check evidence flags, set outcome flags, take or consume one named cargo item, advance a node, or close the quest. Put a reward on a transition the player can complete only once.

Place a visible clue or piece of equipment at each important visit. Connect its approach to a public path with width for two or more avatars to pass. Add one meaningful recovery or alternative approach. A new mechanical verb should update through the shared simulation, with its view effects in a separate module.

For a review, start at the regular spawn in both cameras with markers off. Test the intended choice, a plausible wrong choice, an interrupted handoff, and the alternate ending. Record actual duration from first objective to outcome and preserve the raw evidence in an ignored feature directory.
