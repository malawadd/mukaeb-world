# Windscar district playtests

The development menu exposes seven district starts plus a connected candidate. Each standalone starts with the chosen appearance, the district layout, and its own work state. Restart resets that district. The setup panel changes the prototype or starts it under a different condition. The joined preview uses the same district definitions and the wallet-free Practice freight service when the Lab backend is present.

## Route and elevation sections

Read each section from the ordinary arrival. Elevations are world units from the basin floor.

| District | Public approach and lower route | Upper route and return |
| --- | --- | --- |
| Court | Forebay arch → Hala’s board → pale stones beside the pool → swatches → shaded arcade | West ramp → loom at 5.4 → level roof bridge → fitting frame. Return by the west ramp or land in the public square. |
| Canyon | Water counter → blue-edged service lane → lower relief at ground level → road and dispatch rack. The road continues under the aqueduct. | East ramp → 10.8-unit turnout → aqueduct deck → west terrace and ramp. The cistern door is on the lower service route. |
| Ridge | Main switchback → rest at 38 → weather deck at 43 | Fly northwest to the sheltered roost at 50 or direct to the summit at 58. The lee shelf offers a recovery landing before returning to the west-side advisory board. |
| Northwatch | Graded southwest switchbacks → refuge near 22.4 → low track board → lee signal | Main ramp from the refuge → 35.8-unit watch shelf. Return down the ramp to the refuge and the public trail. |
| East | Entrance apron → loading yard → lower scale → forward lane around the east side → return road | North ramp → manifest deck at 7.2 → look back over the yard. Return by the same ramp to the wagon. |
| Glasswind | Raised white causeway → order board → pans and drain → grading trays | At the eastern pavers, take the ramp to the packing deck at 4.8. Return down to the freight rack beside the wagon lane. |
| West Spring | Public switchback → growers’ board near 26.3 → kitchen beds along the lower path | Headgate ramp → orchard at 27.2 → return to the packing rack. The milestone on the west approach rejoins the public switchback. |

The public wagon circuit runs from Court through East, Glasswind, and West Spring back to Court. The first salt order takes the wagon directly to Glasswind for pickup, East for inspection, and Court for receipt. Canyon is linked by the aqueduct and service road. The high northern connections use the marked trails and landing shelves.

## Compare and revise

Give an independent tester a district link and a neutral goal. They start at the normal entrance with the work pin disabled and use the game controls. Record the first wrong turn, what the player expected, the action they took, the world result, and their recovery. A second reviewer replays both strategies and tries a wrong input, leaving before completion, and a renderer switch. Record each result, including unsuccessful runs, under `.evidence/windscar-districts/`.

Score wayfinding, meaningful choice, interaction between systems, feedback and recovery, and replay variation from 0 to 2. A 2 requires an observed result. A district release needs at least 8 points, no zeroes, two successful approaches with different consequences, and a changed starting condition that favors a different choice. Revise the weakest result, rerun the same case, and also try a changed case before evaluating the dressed layout. [Naughty Dog on blockout iteration](https://davidshaver.net/DShaver_Invisible_Intuition_DirectorsCut.pdf#page=13) · [MDA on iterative design](https://www.cs.northwestern.edu/~hunicke/pubs/MDA.pdf)

## Windscar Ridge

The first goal is to read the weather and post a usable report. The station opens onto a sheltered middle roost and an exposed summit. The approach climbs through the existing switchback to the weather station. The sheltered line gives players a physical rest and recovery pad. A gust can push an exposed crossing east, while the center of the lee stays calm. The exposed route saves a landing during clear weather. The summit records the reading, and the station publishes the courier advisory on return. The secondary discoveries are the switchback carving and bent vane pieces. [Nintendo on gameplay at height](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-9-the-legend-of-zelda-tears-of-the-kingdom-part-3/)

## Northwatch

The refuge reads as a safe node between the lower trail and the watch ramp. Follow the graded switchbacks from the south into the refuge. From the refuge, the high ramp leads to the reflector shelf and the lee route follows the old boundary marks. Old prints favor a high signal and fresh tracks call for the lower signal. The player can return from a failed attempt by the ramp and complete the lee signal without losing the reflector. The cache and the shelf sightline are optional stops. [Wadi Rum](https://whc.unesco.org/en/list/1377/) · [Omani aflaj and watchtowers](https://whc.unesco.org/en/list/1207/)

See the district briefs for [Court, East, and Glasswind](windscar-market-districts.md) and [Canyon and West Spring](windscar-water-districts.md). Keep the regular Free Roam and story destinations on their existing layout until the connected candidate meets the per-district, flow, and performance gates.

## Future release

Add shared player listings, cross-player orders, and shared inventory. Keep the physical production and delivery routes from the Practice pilot. Verify server-authoritative deliveries and simultaneous order settlement before using player-owned stock.
