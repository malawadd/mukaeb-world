# Windscar Basin environment build

Three subagents assessed the concept images for landmark readability, character scale, originality, and construction cost. Two selected **Split Spillway**. The bracketing cliffs frame the entrance clearly from the road, and the broad water levels and lintels translate to solid modular shapes. The third reviewer preferred the Salt Observatory silhouette for flight. Its distant vanes influenced the ridge.

| Study | Read from the concepts |
| --- | --- |
| [Split Spillway](../assets/windscar/concepts/split-spillway.png) | A clearly framed approach, a distinct split gate, and sandstone ledges that can be built as walkable terraces |
| [Caravan Steps](../assets/windscar/concepts/caravan-steps.png) | A dense service court with strong market staging and a more crowded character silhouette |
| [Salt Observatory](../assets/windscar/concepts/salt-observatory.png) | A strong aerial destination and wind-driven details with slimmer profiles at ground level |

Weathering and settlement details follow how each place is used. Caravan Court has shade, wells, and loading space. Canyon Crossing channels traffic under carved stone. Amber Cistern pairs a rock-cut gate and exterior spillway with a warmer interior. Windscar Ridge carries rotating vanes against a resident mesa horizon. East Waystation groups provisions and shelter around the road. Glasswind Flats uses salt crust and low windbreaks to keep its silhouette open. The art direction draws on Nintendo's discussion of practical-effect surfaces and character readability, and Pearl Abyss's use of shared wind and time-of-day atmosphere. [Nintendo developer interview](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-24-the-legend-of-zelda-ocarina-of-time-part-2/) · [Pearl Abyss engine archive](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=40)

## Matched views

All captures use the Indigo Traveler at 1280 × 800, DPR 1. The script travels through the playable scene using regular movement, flight and interaction. Matching positions have small drift from keyboard stepping. The old and new camera systems have different framing.

| Viewpoint | Before | After |
| --- | --- | --- |
| Caravan Court | [Before](windscar-evidence/before/caravan-court.png) | [After](windscar-evidence/after/caravan-court.png) |
| Canyon approach | [Before](windscar-evidence/before/canyon-approach.png) | [After](windscar-evidence/after/canyon-approach.png) |
| Windscar Ridge | [Before](windscar-evidence/before/windscar-ridge.png) | [After](windscar-evidence/after/windscar-ridge.png) |
| Flight | [Before](windscar-evidence/before/flight.png) | [After](windscar-evidence/after/flight.png) |
| Amber Cistern | [Before](windscar-evidence/before/amber-cistern.png) | [After](windscar-evidence/after/amber-cistern.png) |

Additional views show [the full rock-cut cistern](windscar-evidence/after/amber-cistern-exterior.png), [the ridge tower and mesa skyline](windscar-evidence/after/windscar-ridge-destination.png), and [Caravan Court in 2.5D](windscar-evidence/after/caravan-court-overhead.png).

## Iteration notes

| Pass | Result |
| --- | --- |
| Terrain and camera | The resident floor and horizon hold during camera rotation. Detail has a four-build-per-frame budget and a 1.8-second eviction grace period. A sweep against simulation solids alone still clipped the carved gates and layered cliffs. Camera-only profiles now cover those faces, and a raised boom keeps the avatar in view in tight corners. |
| Set art | The textured stone kit initially gave the 3D sand visible repeated stripes. Terrain now uses a softer, nondirectional finish and smoothly sampled sand tones. Teal tile, timber and layered edges remain on architecture and furniture. |
| NPC activity | Blocking masses for the buildings and well exposed two work positions overlapping solids. Moving Hala's rest point and Sami's well stop restored their routes. Bram gained a separate front bench after the original seat overlapped the player. |
| Lighting and effects | Shared daylight, lanterns and localized effects work in both views. The wind controlling dust, cloth and vanes also controls the ambient gust sound. Experimental levels increase the detail radius and effect counts. |

The [original stress test](windscar-benchmark.md) used six-second traces. Its hardware and preset counts are comparable, and its shorter camera paths sampled a different workload.

## Hardware runs

Measured on December 5, 2026 with the production preview on Windows 10 build 19045, AMD Ryzen 7 2700 and RTX 2080 SUPER with driver 32.0.16.1062. Headless Chrome 158 used ANGLE / D3D11. Desktop runs used 1280 × 800 at DPR 1. The target is p95 ≤ 20 ms and p99 ≤ 33.4 ms. The browser ran at roughly 60 Hz.

The [four-load candidate sweep](windscar-evidence/candidate-stress.ndjson) preceded the final cliff camera profiles and sand tone pass. Each row below takes the higher p99 and median CPU draw values from its two outdoor traces. All p95 values were 16.8 ms. The first noticeable pacing change was at Max in 2.5D ridge flight, where p99 reached 33.2 ms.

| Load | 3D p99 | 2.5D p99 | 3D CPU draw | 2.5D CPU draw |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 16.9 | 16.9 | 2.9 | 2.9 |
| Busy | 16.8 | 16.9 | 3.1 | 5.0 |
| Dense | 16.9 | 16.9 | 4.6 | 6.3 |
| Max | 16.8 | 33.2 | 5.0 | 9.0 |

### Three minutes of continuous travel

Both views passed [the final Default circuit](windscar-evidence/default-endurance.ndjson) at Baseline, covering 2,700 units each with rotating views and repeated chunk crossings. The replay completed without graphics loss and kept all 576 outdoor terrain cells resident throughout. The connected-floor and camera-culling tests cover the terrain and landmark continuity rules. An early circuit waited at waypoints. The final replay follows a moving guide, and a simulation regression checks that it keeps moving for the full three minutes.

| View | p95 ms | p99 ms | CPU draw ms | Long frames | Chunks built / evicted | Peak terrain / detail / material textures | First ready ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3D | 16.8 | 16.8 | 2.5 | 1 | 1,813 / 1,745 | 576 / 96 / 8 | 227 |
| 2.5D | 16.8 | 16.8 | 2.0 | 2 | 1,611 / 1,519 | 576 / 123 / 0 | 399 |

### Full route and delivery

The [full route run](windscar-evidence/default-full-route.ndjson) completed the wagon orbit, flight reversals, cistern combat and shuttle delivery in both views. Each view registered one delivery to Iris during the 40-second delivery trace. The simulation tests check every crate handoff and the optional player-assisted delivery. Cistern entry took 24 ms to submit its first frame in 3D and 26 ms in 2.5D. The worst p99 across the full run was 16.9 ms.

### Experimental cap

The final outdoor sweep stepped through all detail presets at Max, with 192 additional actors, 40 carts and 8,192 scenery blocks available for the renderers to cull. This was the highest configured load. Both views stayed within the desktop limits at Experimental 3. Every p95 was 16.8 ms. Experimental 1 through 3 repeatedly put 2.5D ridge p99 near 33 ms. Default retained more headroom for both views.

| Detail preset at Max | 3D p99 ms | 2.5D p99 ms | 3D CPU draw ms | 2.5D CPU draw ms | Long frames 3D / 2.5D |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Default](windscar-evidence/default-max.ndjson) | 16.8 | 17.0 | 4.7 | 8.8 | 1 / 2 |
| [Experimental 1](windscar-evidence/experimental-1-max.ndjson) | 16.9 | 33.3 | 5.4 | 9.8 | 2 / 5 |
| [Experimental 2](windscar-evidence/experimental-2-max.ndjson) | 16.8 | 33.3 | 5.6 | 9.7 | 1 / 9 |
| [Experimental 3](windscar-evidence/experimental-3-max.ndjson) | 16.8 | 33.2 | 5.7 | 9.6 | 1 / 6 |

The [high-resolution run](windscar-evidence/high-resolution.ndjson) used 1920 × 1200 at DPR 1.5, Default detail and Max load. Both views completed the outdoor traces. The 3D p95 and p99 held at 16.8 ms with zero long frames. The 2.5D wagon road reached 17.0 ms p95, 33.4 ms p99 and 12.5 ms median CPU draw. It recorded five long frames on the road and four on the ridge.

## Verification

The production build, 40 unit and simulation tests, and the local SpacetimeDB profile integration test passed. The browser suite passed 11 tests, including the 390 px touch camera, saved appearance, Saltglass Gate, view switches during travel, cargo carrying, cistern persistence, and recovery from WebGL context loss. Four opt-in Integration Lab fixture tests were skipped. The line check covered all 308 handwritten runnable files.

## Reproduce the runs

```powershell
npm run build
npm run preview -- --port 5252
# In a second terminal
$env:MUKAEB_ROAM_CAPTURE_EXTRAS = '1'
node scripts/capture-windscar.mjs http://127.0.0.1:5252 docs/windscar-evidence/after
$env:MUKAEB_ROAM_RUN = 'stress sweep'
$env:MUKAEB_ROAM_QUALITY = '0'
npm run benchmark:roam -- http://127.0.0.1:5252 baseline busy dense max
```

Choose `endurance` for three simulated minutes of basin travel per view or `comparison` for the full route including dungeon combat and the automatic supply delivery. Use `MUKAEB_ROAM_QUALITY` values 1 through 3 for experimental detail. Set `MUKAEB_ROAM_WIDTH`, `MUKAEB_ROAM_HEIGHT` and `MUKAEB_ROAM_DPR` for high-resolution runs. Frame percentiles measure time between rendered frames. CPU draw is the median time in the renderer call, and long frames exceed 33.4 ms.
