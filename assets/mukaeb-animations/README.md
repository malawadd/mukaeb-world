# Mukaeb sword and magic animations

Open **Animation Preview** from the Mukaeb World title menu, or go to `#/animations`. Pick one of the 81 clips, set its facing, and play or scrub it in 2.5D or 3D. Use the Effects control to view the body movement on its own. The preview uses your saved look or the Original wizard when you have yet to create a character.

## Use the pack

- [Sprite index](sprites/index.json) lists the 81 actor clips by family and the 13 independent spell effects. The checked-in PNGs depict the Original wizard. The live preview bakes sprites for the current saved look.
- Asset paths follow `sprites/actors/<clip-id>/clip.json` and `sprites/effects/<effect-id>/clip.json`. Each manifest lists the PNGs in playback order. An effect manifest names its source clip and the interval during which its layer is active.
- Columns follow the eight yaw angles in the index. Each column represents a separately rendered direction. All pages have 256 × 256 cells, eight facing columns, up to eight sample rows, and the same floor pivot in pixels from the top left.
- `sampleFrames` maps rows to the 24 fps authoring clock. The default sheet cadence is 12 fps, with extra samples on timed cues. Each page's `firstSample` is a zero-based index into that list. Convert playback seconds to authoring frames, then use the greatest sample time at or before the playhead. Wrap loops at `frames` and clamp one-shots and held poses there.
- `cues` mark foot plants, grips, contacts, and spell release points. `travel` gives optional displacement in world units along the actor's local axes. The PNGs include the pose's lean, lift, and articulation around the pivot.
- Use `npm run export:animations` to regenerate the sheets from the shared rig and check each cell for alpha and padding. Use `npm run export:animations -- --verify-traveler` to check the same catalog with the indigo Traveler. Set `MUKAEB_TEST_BROWSER=msedge` to use Edge in place of Chrome.

## Illustrated movement boards

Read each row left to right. The boards capture key gestures and shape changes for animators. Use the sprite manifest and the rig for exact hand, foot, and prop positions. The [ImageGen prompt set](reference/prompts.md) records each board's inputs.

| Board | Pose order and contact notes |
|---|---|
| [Ground](reference/01-ground.png) | Idle, step, stride, launch, flight, brace. The planted boot leads the body. Walking keeps contact and sprinting lifts both boots. |
| [Airborne](reference/02-airborne.png) | Load, launch, tuck, float, fall, land. Both boots take the landing load while the cube stays rigid. |
| [Traversal](reference/03-traversal.png) | Reach, hang, climb, vault, glide, swim. Hold the hands on the ledge during the body lift. Let the coat trail in the glide. |
| [Sword basics](reference/04-sword-basics.png) | Draw, ready, outward cut, return cut, thrust, recover. The right mitten keeps the grip through each transition. |
| [Advanced sword](reference/05-sword-advanced.png) | Set, overhead wind-up, downward impact, spin cut, running cut, aerial cut. Let the blade follow the planted foot and cube turn. |
| [Defense](reference/06-defense.png) | Raise, brace, absorb, parry, dodge, roll. The shield follows the left mitten. Load and tuck the boots before the roll. |
| [Damage](reference/07-damage.png) | Flinch, stagger, recoil in air, down, brace to rise, settle. Lead each recovery with a hand plant or a boot set. |
| [Offensive magic](reference/08-offensive-magic.png) | Aim, bolt, lob, charge, lightning release, ground burst. Keep the launch point at the palm and drive the ground cast low. |
| [Support magic](reference/09-support-magic.png) | Ward, heal, enchantment gesture, summon, gather for departure, open on arrival. Separate the ward's wide silhouette from the heal's close hands. |
| [Interaction](reference/10-interaction.png) | Reach, carry, place, push, bite, wave. Keep the carried cube centered between the mittens and the bread at the same hand through the bite. |

## Movement sources

Mukaeb's existing turnaround sets the proportions, palette, and detached anatomy. The existing detached walk, run, eat, and punch boards informed the cadence and anticipation. Both source sets live in `.inspiration`.

Walk and run, ledge jumps, facing-preserving strafes, shield orientation, cut directions, thrust, roll, and common interactions came from Nintendo's original manuals. The spell list informed separate gestures for burst, protection, and relocation. [Nintendo 3DS controls guide](https://www.nintendo.com/eu/media/downloads/games_8/quick_start_guide/QuickStartGuide_3DS_TheLegendOfZeldaOcarinaOfTime3D_EN.pdf#page=1) · [Nintendo 64 booklet](https://m1.nintendo.net/docvc/NUS/USA/CZLE/CZLE_E.pdf)

Linked weapon skills, guard and parry recovery, roll versus quick evade, and expanded climbing, water, and aerial movement informed the other action families. [Pearl Abyss combat overview](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=58) · [Combat and movement notes](https://crimsondesert.pearlabyss.com/en-us/News/Notice/Detail?_boardNo=84) · [Traversal notes](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=81)
