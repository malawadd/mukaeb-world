# Windscar Basin fieldwork

The basin has 26 authored stops, 32 fixed finds, eight multipart stories, seven repeatable activities, five wildlife species, and two hostile species. Look for pennants, cookfires, silhouettes and tracks from the road. Western Watch has a refuge along the dangerous Northwatch trail. Red pennants also mark two optional dens away from the main wagon routes.

Ten additional waymarks close gaps along the outer road, Northwatch, and ridge. Measured along road centerlines, with visible sites and landforms grouped within 22 units of their nearest segment, the longest gaps dropped to 49.0, 41.6, and 39.1 units respectively. The canyon shortcut uses the surveyor, chimes, den markers and existing cistern approach to lead players through its shorter bends.

Stories, finds, sightings, and times carry through view switches, knockouts and dungeon visits. The Field Journal groups them into one visit record. Returning to the title menu or choosing **Reset basin** starts a fresh visit.

## Spells and activities

Choose a spell with **1–6** and cast with **K**. The scene also has a touch selector and **Cast** button. Focus holds eight points and replenishes during quiet stretches or at rest posts. For the ridge, wagon and horse challenges, start at the marked sign on foot. The timer begins at the first gate while using the correct form of travel.

| Spell | Focus | Action |
| --- | ---: | --- |
| Ember Bolt | 1 | Straight projectile and marked lamp ignition |
| Frost Shard | 1 | Straight slowing shot |
| Clay Orb | 2 | Short lob with splash damage |
| Ridge Lightning | 3 | Charged ranged strike and marked vane activation |
| Fault Ring | 2 | Close ground burst and marked cache excavation |
| Sunthread Beam | 3 | Short line attack with pulses |

The combat timings follow the existing saved-character clips. Original spatial sounds play at the shared simulation events for releases, impacts, discoveries and creature calls. The magic pool and distinct spell roles draw on the original Ocarina of Time. [Nintendo's Ocarina of Time manual](https://www.nintendo.com/eu/media/downloads/games_8/emanuals/nintendo_8/Manual_Nintendo64_TheLegendOfZeldaOcarinaOfTime_FR.pdf#page=14)

The [production art and review scores](../assets/windscar/fieldwork/README.md) include the three concept sheets, the chosen Kiln & Canopy direction, and the original sounds. The journal and spell selector use the individual illustrated cards.

## Hardware measurements

The production runs used Chrome 158, Windows 10, a Ryzen 7 2700, and an RTX 2080 SUPER through ANGLE / D3D11. The desktop target was p95 ≤ 20 ms and p99 ≤ 33.4 ms at 1280 × 800 and DPR 1.

In the [initial Max sweep](windscar-fieldwork-evidence/initial-max.ndjson), rebuilding 2.5D traffic geometry each frame put ridge flight at 33.3 ms p95. The renderer now streams the same projected faces and depth order into one traffic mesh. The [first rerun](windscar-fieldwork-evidence/default-max.ndjson) brought 2.5D ridge CPU draw from 11.3 ms to 4.4 ms. The [final scenery sweep](windscar-fieldwork-evidence/verified-max.ndjson) kept the full workload of 192 extra actors, 40 carts, and 8,192 scenery blocks available for culling. Both views met the desktop targets.

| Max route | p95 ms | p99 ms | Median CPU draw ms | Long frames |
| --- | ---: | ---: | ---: | ---: |
| 3D wagon road | 16.8 | 16.9 | 4.7 | 1 |
| 3D ridge flight | 16.8 | 16.8 | 4.9 | 0 |
| 2.5D wagon road | 16.8 | 16.9 | 3.8 | 0 |
| 2.5D ridge flight | 16.8 | 16.8 | 3.2 | 0 |

The [final three-minute circuit](windscar-fieldwork-evidence/verified-endurance.ndjson) traveled 2,700 units per view and kept the 576 terrain cells resident. The benchmark also tracked chunk churn and the separately bounded 2.5D pose textures. The [first circuit](windscar-fieldwork-evidence/default-endurance.ndjson) ran after the traffic fix and before the final landmark dressing.

| View | p95 ms | p99 ms | Median CPU draw ms | Long frames | Detail cells built / evicted |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3D | 16.8 | 16.8 | 2.9 | 1 | 1,813 / 1,745 |
| 2.5D | 16.9 | 19.8 | 3.3 | 12 | 1,611 / 1,519 |

The [fieldwork replay](windscar-fieldwork-evidence/fieldwork.ndjson) took both views 166 units through Northwatch. The player collected one find, completed one tracking trial, and released two spells in each view. Both p95 and p99 were 16.8 ms.

[Experimental 3 at Max](windscar-fieldwork-evidence/experimental-max.ndjson) reached 16.8 ms p95 in both views and no more than 16.9 ms p99. The largest 3D ridge frame submitted 8,418 scene blocks. The [1920 × 1200 Max sweep](windscar-fieldwork-evidence/high-resolution.ndjson) used DPR 1.5 and Default detail. Its highest p99 was 16.9 ms in 3D and 16.8 ms in 2.5D.

[Fault Ring in 3D](windscar-fieldwork-evidence/fault-ring.png) · [Field Journal in 2.5D](windscar-fieldwork-evidence/field-journal.png) · [Max traffic in 2.5D](windscar-fieldwork-evidence/max-traffic-overhead.png) · [Caravan Court wildlife](windscar-fieldwork-evidence/caravan-wildlife.png)

## Verification

The full production build, 69 unit and simulation tests, 15 game browser tests, the SpacetimeDB appearance test, and the 300-line check passed. Browser coverage included the 390 px journal and spell picker, Focus across view switches, visit reset, existing ride and cargo flows, and recovery after graphics loss. Placement tests covered 91 authored interaction and travel points. Spell tests exercised all six active receivers at Spellcraft Yard.

## Reproduce the benchmark

```powershell
npm run build
npm run preview -- --port 5252
# In a second terminal
$env:MUKAEB_ROAM_RUN = 'fieldwork'
npm run benchmark:roam -- http://127.0.0.1:5252 baseline
```

Fieldwork replays the same collection, tracking, and frontier combat in both views. The report includes finds, completed activities and released spells alongside the timing and workload counters. Use `endurance` for three minutes of continuous travel per view and `stress sweep` for the outdoor load comparison. The [prior environment report](windscar-environment.md) records the reference hardware and workload.
