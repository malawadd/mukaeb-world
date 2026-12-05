# Windscar Basin benchmark

All four presets completed in both views. Each of the 24 measured combinations reported 59.9 median FPS, a 16.7 ms median frame interval, and a 16.8 ms 95th-percentile frame interval. The **Max** wagon-road trace took 3.0 ms median CPU draw time in 3D and 8.2 ms in 2.5D. Frame pacing held at the browser's roughly 60 Hz cadence while CPU draw time rose with outdoor load.

## Test setup

Measured on December 5, 2026 with the production build, Windows, Chrome 158, an AMD Ryzen 7 2700, and an NVIDIA GeForce RTX 2080 SUPER through ANGLE / Direct3D 11. The viewport was 1280 × 800 at device pixel ratio 1. The harness loaded both views before measurement and replayed six simulation seconds each on the wagon road, over the ridge, and in Amber Cistern. Each preset ran once per view and route with the same seed, customized Traveler, and scripted input.

| Preset | Extra actors | Extra carts | Extra blocks |
| --- | ---: | ---: | ---: |
| Baseline | 0 | 0 | 0 |
| Busy | 32 | 8 | 512 |
| Dense | 96 | 20 | 2,048 |
| Max | 192 | 40 | 8,192 |

## CPU and setup timing

All values are milliseconds. CPU draw measures the median time spent in the renderer call. Ready and transition timings end with the first submitted draw. The first two frame intervals in each trace are excluded from steady-state timing. Animations and scene resources can still load on demand.

| Preset | View | Road CPU | Ridge CPU | Cistern CPU | Road ready | Ridge transition | Cistern transition |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 3D | 1.9 | 1.7 | 0.7 | 116 | 77 | 22 |
| Baseline | 2.5D | 2.7 | 1.8 | 1.2 | 255 | 89 | 144 |
| Busy | 3D | 2.0 | 1.8 | 0.6 | 181 | 75 | 20 |
| Busy | 2.5D | 4.0 | 2.4 | 1.0 | 126 | 89 | 20 |
| Dense | 3D | 2.5 | 2.3 | 0.6 | 176 | 71 | 20 |
| Dense | 2.5D | 5.3 | 3.3 | 1.0 | 162 | 104 | 20 |
| Max | 3D | 3.0 | 2.6 | 0.6 | 157 | 72 | 20 |
| Max | 2.5D | 8.2 | 5.8 | 1.0 | 135 | 109 | 17 |

### Peak outdoor workload at Max

The counts are conservative estimates of the workload submitted by each renderer. Camera coverage and terrain detail selection differ by view. The stress preset adds traffic and scenery outdoors, so the cistern provides a steady indoor reference.

| View and route | Cells | Actors | Carts | Blocks |
| --- | ---: | ---: | ---: | ---: |
| 3D wagon road | 88 | 87 | 24 | 3,139 |
| 3D ridge flight | 123 | 81 | 22 | 3,014 |
| 2.5D wagon road | 61 | 46 | 13 | 2,385 |
| 2.5D ridge flight | 97 | 32 | 7 | 2,954 |

## Repeat the measurement

Run `npm run build` and `npm run preview`, then run `npm run benchmark:roam` from another terminal. Pass the preview URL and load names to run a subset, such as `npm run benchmark:roam -- http://127.0.0.1:4173 baseline max`. The script prints its device details and each route's measurements.
