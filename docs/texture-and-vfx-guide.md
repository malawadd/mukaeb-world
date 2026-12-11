# Mukaeb texture and VFX guide

Run `npm run dev` and open **Animation Preview**. Start in **Textures** for a surface or prop, **Hand Gear** for an attachment and **VFX** for a timed effect. The [graphics guide](world-graphics.md) describes the playable renderers and the quality selector.

## Start with the shape

Mukaeb lives in a world of softened blocks, stepped rock faces, enamel inlays and small angular highlights. Pick one shape that reads at gallery size, then choose a material cue and a motion cue. A still frame should already tell the player what they are looking at.

| Subject | Main shape | Material detail | Motion to preserve on Low |
| --- | --- | --- | --- |
| Campfire | Uneven tapered tongues around a low core | Wine-red edge, orange middle, lemon center | Offset the curl of each tongue and drift embers upward |
| Waterfall | A curved sheet turning over a ledge | Turquoise lanes with broken white crests | Carry highlights over the lip and open rings where the sheet lands |
| Oasis water | A flat pool with a clear shoreline | Deep blue-green under pale moving cell edges | Drift the cell centers and keep the shore fixed |
| Canyon | Large ledges stacked in an irregular rhythm | Wide strata, thin dark seams and sunlit caps | Keep the rock still and move the surrounding grit |
| Palm and reeds | A few broad leaves with visible gaps | One vein and alternating bands of olive and lime | Pin the roots and let the tips trail the gust |
| Market silk | A hanging curve with a weighted hem | Gold edging and a repeating woven motif | Offset the movement of the fringe from the cloth |

Build a short ramp of shadow, body, light and accent colors. Use the accent on a small part of the silhouette. In a pool, for example, the blue-green field carries most of the area and the pale color traces the narrow gaps between cells. Check it at thumbnail size before adding grain.

## Make a repeatable tile

1. Choose a stable material ID. Add the pigment to [materials.ts](../src/workshop/materials.ts) and use the same ID for the scene's companion tile in [catalog.ts](../src/workshop/catalog.ts). A scene can contain several materials. The fountain exposes marble while its moving water has its own shader.
2. Paint in normalized coordinates. The workshop samples a 128 × 128 grid, caches the canvas and creates an sRGB texture with repeat wrapping. Use `kit.texture(id)` to share it across meshes in one exhibit. Keep the largest bands several texels wide.
3. Make the pattern periodic. Use integer cycles in `wave`, wrap cell indices before hashing, and use seeded variation. For a striped glaze, try `wave(6 * v + .08 * wave(3 * u))` for the band and `wave(18 * v)` for a fine line. Quantize the sum with `ramp` and reserve the brightest color for the ridge.
4. Give one feature a direction in [tile.ts](../src/workshop/tile.ts). The shader receives `phase` from 0 to 1. A whole-tile translation or a sine with a whole number of cycles returns to its starting point. Use a separate phase offset for a secondary feature. Animate the sheen on stone and the surface itself on liquid.
5. Inspect **Texture tile** at 1× for the pattern, 2× for edge joins and 4× for obvious repeated clusters. Pause near the end, go back to zero and check for a jump. View the same material on the model in grazing light.

### Place it in a diorama

Add a scene to the [catalog](../src/workshop/catalog.ts). Route it through [exhibit.ts](../src/workshop/exhibit.ts) and the matching [element](../src/workshop/elements/index.ts), [nature](../src/workshop/nature/index.ts) or [craft](../src/workshop/craft.ts) builder. Keep the base within the 4.4-unit platform. Check the highest silhouette against the caption on a narrow screen.

Create geometry once. The [element studio](../src/workshop/elements/studio.ts) merges fixed pieces and collects motion callbacks. Parent moving pieces to a live group under `kit.root`. Sample the complete state from the four-second loop phase. A useful review sequence is frames 0, 47, 95, 0, 47. Both visits to frame 47 should look identical. Release any resources owned outside the scene tree in the study's destroy callback.

After changing a silhouette or catalog order, keep Vite running and execute `node scripts/render-workshop-catalog.mjs`. Set `MUKAEB_TEST_ORIGIN` to the server origin for a custom port. Track the regenerated [thumbnail atlas](../src/workshop/catalog.webp) with the source.

### Two worked examples

- **Fire.** The [flame builder](../src/workshop/elements/flame.ts) varies the height, width, bend and phase of neighboring shapes. Keep the root of the flame close to its fuel. Stagger the small sparks, the glow and the main silhouette so the light has a different rhythm from the geometry. [NVIDIA's fire study](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-6-fire-vulcan-demo)
- **Water.** The [falling sheet](../src/workshop/elements/cascade.ts) carries the direction of flow. The [pool shader](../src/workshop/elements/liquid.ts) compares distances to the two nearest animated cell centers to find bright ripples. Quantized coordinates give these highlights the same scale as the painted tile. Use a short band of foam to connect the two surfaces. [NVIDIA's water study](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-18-using-vertex-texture-displacement)

## Animate hand gear

The [hand builder](../src/workshop/hands/index.ts) mounts each design on Mukaeb's existing hand joints. Use **Round hands** as a size reference. Make the silhouette and the distribution of visual weight different for each design. Keep a clear space around the eyes.

In the [mitt model](../src/workshop/hands/mitts.ts), the cuff sits at local −Y, the knuckle row at +Y and the decorated back at +Z. At rest, hang the cuffs beside the coat with the thumbs forward and palms turned toward the body. Give each finger a slightly different bend. In the raised guard, close the fingers and bring the hands toward the cheeks. [Lee and Jung on resting finger and wrist posture](https://pubmed.ncbi.nlm.nih.gov/24629871/)

Author the [wrist](../src/workshop/hands/wrist.ts) in radians. Pitch carries the fingers from up through forward to down. Twist rolls the palm around that axis. Spread fans the hands apart and turn steers the arc. Blend these controls before converting them to the rig's XYZ angles. The joint handles left and right turns, and the mount mirrors the thumb once.

Scrub **Boxing combo** to frames 14 and 26. From the side, the cuff should trail the knuckle row. From above, the three stitched marks should face the camera. For **Vine whip**, compare frames 15, 20 and 26. The fingers rise, tighten around the stem and turn downward as the long curve catches up. Keep the first bend attached to the rotating hand and let the far end follow through. [Boxing Canada pose reference, page 57](https://boxingcanada.org/wp-content/uploads/2025/01/Instruction-Beginners-Reference-Manual-EN.pdf#page=57) · [Nathaniel Seymour on overlap and follow-through](https://www.animationmentor.com/blog/tutorial-animate-overlap-and-follow-through/)

The [pose sampler](../src/workshop/hands/motion.ts) drives the body, feet, expression and cuffs together. For Cloud gloves, a small pendulum motion precedes the change in weight. The floating hands follow on offset beats and the coat settles last. The [boxing poses](../src/workshop/hands/boxing.ts) and [pose helpers](../src/workshop/hands/stagePose.ts) show how to translate this rhythm to a character with a rigid torso. [Boxing Canada movement reference, page 46](https://boxingcanada.org/wp-content/uploads/2025/01/Instruction-Beginners-Reference-Manual-EN.pdf#page=46) · [Wayne Gilbert on animation body mechanics](https://www.animationmentor.com/blog/animation-tips-tricks-what-makes-or-breaks-a-good-body-mechanics-shot/)

At 24 fps, attacks typically peak near frame 20 of 48 and specials near frame 45 of 72. For Supernova, the support glove follows the star charm during the hold. Small stars gather inward before the bright core opens. Contrast this with the staggered flashes in Comet flurry or the delayed ground ring in Quake vault. Scrub backward through each beat and check the silhouette from the side.

Register a matching effect in [hands/effects](../src/workshop/hands/effects/index.ts). The [ribbon helper](../src/workshop/hands/effects/flow.ts) precomputes hand positions from the pose sampler. Give the strip a tapered width, a colored body and a thin bright edge. Fade both ends and reduce subdivisions and particle counts on Low. [Epic's ribbon overview](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-ribbon-effect-in-niagara-for-unreal-engine)

### Check motion between moves

Open **Animations → Combos** in development. Register new moves and their timing in the [sequence catalog](../src/combat-motion/combos/sequence.ts). Reuse the original clip cues or the hand animation's peak times. The [pose sampler](../src/combat-motion/combos/performance.ts) blends the outgoing and incoming poses for six frames. Keep each hand's orientation, grip and gear size continuous throughout the blend.

Select a step to inspect its contact frame. Turn **Effects** off and check that the silhouette reads in both views against the Silt Hound and the Ridge Kite. Turn effects back on to verify that [trails](../src/combat-motion/combos/accents.ts) follow the blended hand sockets when you scrub backward. In **Live**, try an early input and another during recovery. Both should preserve the animation up to the moment of input.

## Build an effect for both Pixi views

1. Pick an outcome in the [VFX catalog](../src/vfx/catalog.ts). Keep warning, cast, travel, contact and aftermath tied to the authored cues. Reuse simulation ticks for playable references. Anchor a moving effect to the current joint and a lingering mark to its contact frame.
2. Give each phase one dominant shape. Ember Bolt stretches into a split orange tail. Frost Shard uses hard blue facets. Sunthread weaves two narrow strands around a steady beam. Keep the most intense highlight short and reserve a quieter value range for the aftermath. [Riot's visual effects lesson](https://www.riotgames.com/en/artedu/visual-effects) · [Riot on visual hierarchy](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/)
3. Emit world-space points with the [drawing helpers](../src/vfx/art.ts). Use [streamers and glints](../src/vfx/spellShapes.ts) for tapered curves or short highlights. Put floor marks in the ground layer. The [shared renderer](../src/vfx/drawing.ts) projects them for Pixi and the transparent sprite export.
4. Preserve the main shape, timing and warning footprint in reduced effects. The [light masks](../src/vfx/light.ts) add bounded highlights to bright marks. The [Pixi layer](../src/vfx/pixiLight.ts) reuses sprites and allocates masks on demand. Use a few authored secondary shapes before raising the per-layer budget. [Pixi performance guidance](https://pixijs.com/8.x/guides/production/performance-tips/)
5. Compare a busy courtyard, bright sand and dark cistern. Check **Effects only**, the warning overlay, a side view and an edge-on view. Review full speed for rhythm and quarter speed for attachment drift. Choose a cue, switch between sprites and meshes, and check the same instant.

## Review and promote

See [The Seven Keepers](seven-keepers.md) for a complete example of Workshop materials, hand animation and effects in playable environments, with links to the simulation, camera views and film workflow.

The Hand Gear and Textures tabs use two camera angles on Three.js models. The VFX tab exercises Pixi's mesh and baked sprite paths. To bring a study into the world, carry the palette, timing, silhouette and attachment points to the world renderers. Keep logic, saved appearance and progression in their existing shared systems.

Start with one location or action. Inspect it in daylight, in shadow, and beside overlapping characters on both Low and High. Measure frame time with several copies visible. Reduce particle density, light masks, shadow cost and mesh subdivision before simplifying the primary shape.

Run `npm run check:lines`, `npm run build` and `npm run test:browser -- tests/workshop.spec.ts tests/vfx-preview.spec.ts`. For VFX source changes also run `npx vitest run --dir src/vfx`. When publishing sprite sheets, use the [VFX export workflow](../assets/vfx/README.md) to check framing, transparent padding and cue registration. Keep review captures and timing data under `.evidence/<feature>/`.
