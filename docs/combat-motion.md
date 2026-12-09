# Combat Motion Preview

Start `npm run dev` and choose **Animation Preview → Combat Motion** from the title menu. The preview opens side-on at Dad’s sword-spacing drill. Click the first **Hit** cue, switch reach styles at the same frame, then widen the starting gap to 3.50 units. Current and Subtle pass clear at that spacing while Elastic and Exaggerated can connect. **Use style gap** moves the opponent to that style’s suggested mark. The second swing repeats the move after a retreat. The same timeline drives the 2.5D sprites and the live 3D rigs.

Choose **Elastic Trial** for a playable spar with Dad. The [trial guide](combat-trial.md) covers controls, a short playtest, and the developer research behind the changes.

## Compare a pose

Choose **Compare** beside **Encounters** and **Solo** to watch Current, Subtle, Elastic, and Exaggerated together. Select **Dad · Sword spacing** or **Dad · Guard, parry, riposte**. The four panels share the starting gap, facing, playback, and scrubber. Each panel reports its own contact result. Try 3.50 units in Sword spacing and jump to **First reach test** to see the difference in reach.

- Use the scrubber or the frame-step buttons to inspect anticipation, contact, and recovery. Choose quarter speed to see the hand lead and the coat settle. Switch off **Effects** to judge the silhouettes.
- Turn on **Contact overlays** to see the blade path in amber, shield face in green, target bounds in blue, and the detected intersection in cream. Gap measurements are between root marks. The blade, shield, and the tilted cube can extend into that gap.
- Choose **Solo** for the 60 sword, unarmed, defense, damage, magic, and footwork studies. Spell treatments add the six Windscar recipes and their available outcomes. **Gesture study** shows the underlying cast motion. The stage uses the saved appearance or the Original wizard for a fresh profile.
- The two Dad studies cover reach, block, parry, and riposte. Two bandit studies add a shield feint, flanking, and a beam interruption. The Hound, Shardback, Kite, and Warden expose different attack lanes and recovery windows. The spell lane adds a target, cover, and a receiver.

## What the references showed

Ubisoft producer Loïc Gounon describes the detached glove flying outward while Rayman leans into the punch. The original *Legends* controls distinguish a quick hit from a held power attack. Designers Michel Ancel and Emile Morel describe using rhythm to help players time kicks, jumps, and punches. Mukaeb uses that separation between preparation, action, and release to show the edge of an attack at game scale. [Ubisoft developer interview](https://80.lv/articles/how-ubisoft-rebuilt-rayman-legends-in-3d-with-over-7-000-handcrafted-animations) · [Legends controls manual](https://manuals.plus/ubisoft/300059142-xbox-360-rayman-legends-manual.pdf) · [Ancel and Morel interview](https://www.digitalspy.com/videogames/a498931/michel-ancel-talks-rayman-legends-wii-u-and-beyond-good-evil-2/)

UbiArt’s GenAnim workflow paired drawn shapes with rigged motion. Ubisoft’s 3D adaptation used keyframed animation and tested deformation with the rigging team to preserve readable poses. Mukaeb adapts those methods to its own cube, detached extremities, and equipment. The visible palm and shoe shapes deform independently of the weapon sockets. A plant offsets the shoe’s shape change around the sole. Guard, spells, and the dimensions below are original Mukaeb choices. [Rayman Reinvented](https://gdcvault.com/play/1019017/Rayman) · [Ubisoft’s UbiArt postmortem](https://media.gdcvault.com/GD_Mag_Archives/GDM_October_2012.pdf#page=31) · [Ubisoft on the 3D rigs](https://80.lv/articles/how-ubisoft-rebuilt-rayman-legends-in-3d-with-over-7-000-handcrafted-animations)

| Style | Extra hand travel limit | Peak free-hand stretch | Suggested spar gap |
|---|---:|---:|---:|
| Current | 0.00 | 1.00× | 1.60 units |
| Subtle | 0.20 | 1.10× | 2.15 units |
| Elastic | 0.60 | 1.28× | 2.55 units |
| Exaggerated | 1.15 | 1.55× | 3.20 units |

## Pose breakdowns

Frames below use the solo clip’s 24 fps clock. Staged encounters add separate root travel, timed reactions, and geometry-based contact cues.

| Study | Prepare | Contact or release | Recover |
|---|---|---|---|
| Outward slash | Frame 6 draws the right hand across and counter-tilts the cube. | Frame 10 sends the rigid blade forward on the swinging hand. | Frame 13 follows through across the body, then the sword returns to ready by frame 22. |
| Heavy overhead | Hold the raised silhouette through frame 17 so the incoming cut is clear. | Frame 21 keeps the blade and the shield lane high enough to meet in the staged guard drill. | Frame 24 follows downward. Frame 36 finishes back at ready. |
| Punch | Frame 11 draws the fist back and extends the opposite hand for balance. | Frame 15 leads with the enlarged fist and rotates the cube behind it. | Frame 17 pulls the hand across the contact line before returning to rest. |
| Bolt | Frame 6 gathers between the hands. | Frame 9 sends the projectile from the posed palm. | Frame 13 braces the wrists while the projectile continues on its own track. |
| Walk | Frame 0 starts with the left foot planted. | Frame 12 switches the planted support to the right shoe. | The swing foot lengthens through the air. The sole returns to the same contact as the shape compresses. |

The preview renders from source and bakes the visible sprite cells on demand. Review captures and local sprite exports belong under `.evidence/combat-motion/`, which Git ignores.
