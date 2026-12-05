# Windscar Basin · Wind and Water Spine

Start at Caravan Court and follow the roof dispatch sign west of the market. Stairs and ramps connect the roofs. You can also land with the windframe, walk across the cloth bridge, and launch again. At Canyon Crossing the low gauge and the upper wheel share a location on the map, with the bridge deck 10.8 units above the wagon lane. The ridge relay finishes on a high shelf at 58 units.

[Concept studies and review](../assets/windscar/vertical-basin/README.md) · [Build map](../assets/windscar/vertical-basin/build-map.svg) · [Terrain section](../assets/windscar/vertical-basin/terrain-section.svg)

## Terrain and wayfinding

The 42 clusters are joined by 45 smaller route marks. On a two-unit sample grid, 45.5% of the surface is now at least four units high, up from 24.8%. The new ground reaches 51.4 units and the highest playable deck reaches 58. The eight ramps, 13 elevated decks and four graded paths share their positions with collision. A fixed-step walk from spawn started Roof Dispatch in 4.48 seconds.

Projecting a cluster or route mark within 12 units of the route centerline gave maximum gaps of 34.0 units on the wagon loop, 29.0 on the shuttle, 20.1 on Canyon Cut, 15.2 at the Amber approach, 35.0 on the ridge, and 25.6 on Northwatch. The longest leg between marked Sky Beacon checkpoints is 16.9 units in three dimensions. These distances measure placement. The matched captures and playthroughs show which cues are readable from the two cameras.

## What changed during the passes

| Pass | What the check found | Change |
| --- | --- | --- |
| Baseline | The approach could be seen from the air, but the court roofs were scenery and the ground between sites offered few large cues. | Captured matched ground, 18-unit flight, high basin, and canyon views before changing the map. |
| Surface blockout | A single terrain height could never represent the bridge and wagon lane at the same x/z. The terrain mesh also drifted away from collision on grade changes. | Added indexed support planes and an exact two-unit terrain grid used by the simulation and both renderers. Kept the lane at ground level and gave the deck independent headroom. |
| Activity pass | The first version of the relay could be flown without settling onto a ledge. | Made the mid and high roosts landing checkpoints. The route also tests a ground interaction below the bridge before continuing on its deck. |
| Density and materials | Continuous corrugated rock alone gave few clues about who lived there. | Grouped terraces around six workers and split the silhouette into awnings, sandstone fins, windcatchers, freight yards, and bright salt pans. Added road flags and a flow change when the seal reaches the Cistern turnout. |

## Matched views

The 32 captures use the same saved appearance, Sunlit Caravan at Noon, and a 1280 × 800 viewport at DPR 1. The pose manifests record coordinates, camera, and ride state. Before-to-final camera settings match, and player positions in the matched set differ by at most about 1.3 units.

| Viewpoint | Before | Early playable build | Final |
| --- | --- | --- | --- |
| Court on foot | [3D](windscar-vertical-basin-evidence/before/court-ground-3d.png) · [2.5D](windscar-vertical-basin-evidence/before/court-ground-25d.png) | [3D](windscar-vertical-basin-evidence/blockout/court-ground-3d.png) · [2.5D](windscar-vertical-basin-evidence/blockout/court-ground-25d.png) | [3D](windscar-vertical-basin-evidence/after/court-ground-3d.png) · [2.5D](windscar-vertical-basin-evidence/after/court-ground-25d.png) |
| Court low flight | [3D](windscar-vertical-basin-evidence/before/court-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/before/court-flight-18-25d.png) | [3D](windscar-vertical-basin-evidence/blockout/court-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/blockout/court-flight-18-25d.png) | [3D](windscar-vertical-basin-evidence/after/court-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/after/court-flight-18-25d.png) |
| High basin | [3D](windscar-vertical-basin-evidence/before/basin-high-steep-3d.png) · [2.5D](windscar-vertical-basin-evidence/before/basin-high-steep-25d.png) | [3D](windscar-vertical-basin-evidence/blockout/basin-high-steep-3d.png) · [2.5D](windscar-vertical-basin-evidence/blockout/basin-high-steep-25d.png) | [3D](windscar-vertical-basin-evidence/after/basin-high-steep-3d.png) · [2.5D](windscar-vertical-basin-evidence/after/basin-high-steep-25d.png) |
| Canyon low flight | [3D](windscar-vertical-basin-evidence/before/crossing-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/before/crossing-flight-18-25d.png) | [3D](windscar-vertical-basin-evidence/blockout/crossing-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/blockout/crossing-flight-18-25d.png) | [3D](windscar-vertical-basin-evidence/after/crossing-flight-18-3d.png) · [2.5D](windscar-vertical-basin-evidence/after/crossing-flight-18-25d.png) |

The final route captures show the [Court roof](windscar-vertical-basin-evidence/after/court-east-roof-3d.png), [canyon underpass](windscar-vertical-basin-evidence/after/canyon-below-deck-25d.png), [bridge deck](windscar-vertical-basin-evidence/after/canyon-bridge-deck-25d.png), and [high perch](windscar-vertical-basin-evidence/after/ridge-high-perch-3d.png). [Final pose manifest](windscar-vertical-basin-evidence/after/poses.json)

## Frame pacing

Hardware runs use Sunlit Caravan with the live clock and Default detail in Chrome 158 on Windows 10 and the RTX 2080 SUPER through ANGLE / Direct3D 11. The playable and benchmark build combines the Windscar changes with the last working application snapshot at `2df781e`.

| Workload | 3D p95 / p99 | 2.5D p95 / p99 |
| --- | ---: | ---: |
| Roof, bridge and ridge, 1280 × 800, DPR 1 | 16.8 / 16.9 ms | 16.8 / 33.4 ms |
| Max road and ridge, 1280 × 800, DPR 1 | 16.8 / 33.2 ms | 16.8 / 16.9 ms |
| Three-minute circuit, 1280 × 800, DPR 1 | 16.8 / 20.3 ms | 16.8 / 17.0 ms |
| Max road and ridge, 1920 × 1200, DPR 1.5 | 17.0 / 33.5 ms | 17.0 / 33.5 ms |

The vertical replay completed in 2,824 simulation ticks in each view with matching activity times of 199, 221, and 304 ticks. It passed under the bridge and subsequently landed on the 10.8-unit deck, then finished on the 50- and 58-unit ridge pads. The 2.5D run measured 32 long frames, with a 7.0 ms median CPU draw time. The Max rows show the highest percentiles across road and ridge for each view. [Vertical replay](windscar-vertical-basin-evidence/vertical-1280x800.ndjson) · [Max sweep](windscar-vertical-basin-evidence/max-1280x800.ndjson)

The circuit traveled 2,700 units per view and kept all 576 terrain cells resident. Both views completed without a graphics interruption. [Circuit measurements](windscar-vertical-basin-evidence/endurance-1280x800.ndjson)

Max was the highest tested load. At 1920 × 1200 and DPR 1.5, the heaviest segments were the 3D ridge and the 2.5D road, both at 33.5 ms p99. The 2.5D road's median CPU draw rose to 11.0 ms. The desktop targets apply to the 1280 × 800 runs, which stayed within both limits. [High-resolution measurements](windscar-vertical-basin-evidence/max-1920x1200.ndjson)

The isolated build passed 97 simulation tests and 25 browser tests. The browser run skipped four fixture-only Integration Lab cases. The combined workspace production build, live SpacetimeDB appearance test, and `npm run check:lines` passed.

## Recreate the evidence

Generate the projection and terrain section from the game data.

```powershell
node --import tsx scripts/export-spine-atlas.mjs
```

Run the in-game **Performance → Roof, bridge and ridge replay**, or run the installed Chrome benchmark against the local browser-save preview. The replay uses the same fixed-step route and reports the same activities and landing sequence for both views.

```powershell
$env:MUKAEB_ROAM_RUN = 'vertical'
$env:MUKAEB_ROAM_APPEARANCE = 'sunlit'
npm run benchmark:roam -- http://127.0.0.1:5253 baseline
```
