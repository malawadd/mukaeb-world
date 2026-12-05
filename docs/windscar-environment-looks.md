# Windscar environment comparisons

Open **Free Roam → View & sound → Environment**. Select a preset or use the three independent controls. Set **Time of day** to Noon, Sunset, or Night for a steady comparison, then toggle **Compare with Classic** to switch the same view back and forth. Finish selection, lighting, and sky carry across visits in the browser. The time preview starts at Live on the next visit.

## Matched viewpoints

Individual captures live in [the evidence folder](windscar-environment-evidence). The comparison uses the same customized Mukaeb at Caravan Court, on the ridge facing Glasswind Flats, and inside Amber Cistern. `noon` holds outdoor lighting fixed. The location HUD keeps showing the live phase. The cistern holds its indoor lighting across every outdoor preview time.

The [material swatches](windscar-environment-evidence/material-swatches.png) show the sand, sandstone, masonry, glaze, timber, cloth, salt crust, and water for each new look under neutral lighting.

| Look | Caravan Court | Ridge toward Glasswind Flats | Amber Cistern |
| --- | --- | --- | --- |
| Classic Windscar | [3D](windscar-environment-evidence/after/caravan-court-classic-noon-3d.png) · [2.5D](windscar-environment-evidence/after/caravan-court-classic-noon-25d.png) | [3D](windscar-environment-evidence/after/ridge-to-glasswind-classic-noon-3d.png) · [2.5D](windscar-environment-evidence/after/ridge-to-glasswind-classic-noon-25d.png) | [3D](windscar-environment-evidence/after/amber-cistern-classic-noon-3d.png) · [2.5D](windscar-environment-evidence/after/amber-cistern-classic-noon-25d.png) |
| Sunlit Caravan | [3D](windscar-environment-evidence/after/caravan-court-sunlit-noon-3d.png) · [2.5D](windscar-environment-evidence/after/caravan-court-sunlit-noon-25d.png) | [3D](windscar-environment-evidence/after/ridge-to-glasswind-sunlit-noon-3d.png) · [2.5D](windscar-environment-evidence/after/ridge-to-glasswind-sunlit-noon-25d.png) | [3D](windscar-environment-evidence/after/amber-cistern-sunlit-noon-3d.png) · [2.5D](windscar-environment-evidence/after/amber-cistern-sunlit-noon-25d.png) |
| Saltglass | [3D](windscar-environment-evidence/after/caravan-court-saltglass-noon-3d.png) · [2.5D](windscar-environment-evidence/after/caravan-court-saltglass-noon-25d.png) | [3D](windscar-environment-evidence/after/ridge-to-glasswind-saltglass-noon-3d.png) · [2.5D](windscar-environment-evidence/after/ridge-to-glasswind-saltglass-noon-25d.png) | [3D](windscar-environment-evidence/after/amber-cistern-saltglass-noon-3d.png) · [2.5D](windscar-environment-evidence/after/amber-cistern-saltglass-noon-25d.png) |
| Honey Dunes | [3D](windscar-environment-evidence/after/caravan-court-honey-noon-3d.png) · [2.5D](windscar-environment-evidence/after/caravan-court-honey-noon-25d.png) | [3D](windscar-environment-evidence/after/ridge-to-glasswind-honey-noon-3d.png) · [2.5D](windscar-environment-evidence/after/ridge-to-glasswind-honey-noon-25d.png) | [3D](windscar-environment-evidence/after/amber-cistern-honey-noon-3d.png) · [2.5D](windscar-environment-evidence/after/amber-cistern-honey-noon-25d.png) |

At Caravan Court, compare [Honey Dunes at night in 3D](windscar-environment-evidence/after/caravan-court-honey-night-3d.png) and [in 2.5D](windscar-environment-evidence/after/caravan-court-honey-night-25d.png). The custom sunset mixes Sunlit lighting, Honey textures, and Saltglass sky in [3D](windscar-environment-evidence/after/caravan-court-custom-sunset-3d.png) and [2.5D](windscar-environment-evidence/after/caravan-court-custom-sunset-25d.png).

## Switching looks

The test changed looks 20 times in each view with the same canvas. Times run from the first frame that sees the selection to the frame submitted with the new look. Reduced motion pinned the avatar pose so the texture count measured the renderer and material resources without loading new animated poses.

| View | First pass | Repeat median | Repeat p95 | Resident textures |
| --- | ---: | ---: | ---: | ---: |
| 3D | 52–62 ms | 54 ms | 59 ms | 8 |
| 2.5D | 648–794 ms | 651 ms | 755 ms | 10 |

The previous 2.5D look stays visible while the renderer stages new ground and landmark colors. [Raw switch timings](windscar-environment-evidence/appearance-switch-timings.json)

## Frame pacing

Honey Dunes ran with Live time and Default detail in headless Chrome 158 on Windows 10 build 19045, Ryzen 7 2700, and GeForce RTX 2080 SUPER using ANGLE Direct3D 11. Each view traveled 2,700 units in its three-minute circuit. Both kept 576 terrain cells resident and completed the circuit and Max sweep without graphics loss.

| Workload | 3D p95 / p99 | 2.5D p95 / p99 |
| --- | ---: | ---: |
| Three-minute circuit, 1280 × 800, DPR 1 | 16.8 / 16.8 ms | 16.8 / 16.8 ms |
| Max road and ridge, 1280 × 800, DPR 1 | 16.8 / 16.9 ms | 16.8 / 16.8 ms |
| Max road and ridge, 1920 × 1200, DPR 1.5 | 16.8 / 17.0 ms | 16.8 / 33.3 ms |

The Max rows show the highest percentile across the road and ridge traces for each view. Both standard-resolution runs met the 20 ms p95 and 33.4 ms p99 targets. At high resolution, the 2.5D road trace reached a 33.3 ms p99 and a 6.6 ms median CPU draw time. [Three-minute run](windscar-environment-evidence/endurance-1280x800.ndjson) · [Max run](windscar-environment-evidence/max-1280x800.ndjson) · [High-resolution Max run](windscar-environment-evidence/max-1920x1200.ndjson)

## Reproduce the performance checks

Serve a browser-save production build and run the benchmark from PowerShell. Set `MUKAEB_ROAM_APPEARANCE` to `classic`, `sunlit`, `saltglass`, or `honey`. The comparison records all three appearance IDs and the visual preview time. It holds the chosen appearance across both views.

```powershell
$env:MUKAEB_ROAM_APPEARANCE = 'honey'
$env:MUKAEB_ROAM_RUN = 'endurance'
npm run benchmark:roam -- http://127.0.0.1:5252 baseline
$env:MUKAEB_ROAM_RUN = 'stress sweep'
npm run benchmark:roam -- http://127.0.0.1:5252 max
```

Set `MUKAEB_ROAM_WIDTH`, `MUKAEB_ROAM_HEIGHT`, and `MUKAEB_ROAM_DPR` to `1920`, `1200`, and `1.5` respectively for the high-resolution run.
