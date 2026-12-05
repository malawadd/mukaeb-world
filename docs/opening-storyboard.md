# A Light in the Court

Windscar’s opening starts at blue hour in a sandstone home off Caravan Court. A lamp lights the mother’s face and hands while the window keeps a trace of the cool sky. The newborn’s first sound leaves a beat for the room to go still. The father enters through the doorway established in the first shot. The final time jump returns to that doorway in daylight and hands control to the child Mukaeb.

| Time | Shot | Camera and action | Sound | In-engine frame |
| --- | --- | --- | --- | --- |
| 00–07 | A Light in the Window | Approach the room from the courtyard. See the cot and window before moving closer. | Cloth in the wind and quiet room tone. | [First light](opening-evidence/01-first-light-desktop.png) |
| 07–19 | First Breath | Frame the mother’s face and the linen in her hand. Hold through the birth and the baby’s first breath. | Breathing, cloth, then one soft first cry. | [First breath](opening-evidence/02-first-breath-desktop.png) |
| 19–31 | Held Close | Come to the front of the cot as the mother draws the bundle to her chest. Keep the baby’s face and the mother’s supporting hand in view. | The cry falls quiet and the melody begins. | [Cradle](opening-evidence/03-cradle-desktop.png) |
| 31–43 | At the Door | Look from beside the cot toward the threshold. Follow the father past the doorframe, through his pause, and as he kneels. | Footsteps on stone, a pause, then the quiet approach. | [At the door](opening-evidence/04-at-the-door-desktop.png) |
| 43–55 | Together | Return to the front of the cot for a single close shot. The father leans in where the mother can keep both hands on the baby. Hold on the three faces. | Let the melody finish under the family’s breathing. | [Desktop](opening-evidence/05-family-embrace-desktop.png) · [Phone](opening-evidence/05-family-embrace-phone.png) |
| 55–60 | Years Later | Match the doorway in daylight. The child approaches the courtyard before the player takes control. | Wind and the start of daytime courtyard ambience. | [Childhood](opening-evidence/06-childhood-desktop.png) |

## Framing and review

The cutscene stages six shots in PixiJS 3D, with a shared timeline for the camera, actors, and cues. The camera samples in world units with +Y up. Portrait viewports widen the lens enough to keep the action inside the frame. Reduced motion uses fixed compositions for each shot, including a wider view across the father’s full path.

In a local development build, open `/?time=27&animatic=1#/origin-preview` and scrub **Timeline**. Check the first breath near 17 seconds, the cradle near 25, the threshold near 33, and the embrace near 49. Check again at 390 × 844 with reduced motion. Keep the baby’s face and supporting hands readable, watch the father’s foot plants by the doorway, and make sure the child is visible after the daylight cut. Review with the audio muted to check that the timing and captions convey the scene.

## Playthrough checks

A first save starts the opening and advances to the courtyard. After a reload, **Continue Story** returns to the saved checkpoint. **Replay Opening** uses the current appearance and preserves progress. Players who saved before the opening was added can replay it from the title menu.

Chrome played all six shots for a default browser-save Mukaeb and a customized, muted SpacetimeDB Mukaeb. The courtyard was ready after 60.7 and 60.6 seconds respectively. Both runs reloaded the childhood checkpoint, lit the lantern, and reloaded the completed checkpoint. [Full playback timings](opening-evidence/full-playback.json)

The 390 × 844 reduced-motion run kept all three faces visible during the embrace. After an injected WebGL context loss, **Retry graphics** restored the exact paused frame. [Phone frame](opening-evidence/05-family-embrace-phone.png)
