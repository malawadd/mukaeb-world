# Mukaeb World graphics

The playable worlds use PixiJS. Perspective scenes use `@pixi/3d`. West Spring, Windscar and Saltglass use projected artwork and baked character sprites for their overhead views. The homestead uses an orthographic 3D camera overhead. Three.js supplies the character rig, the preview and the source for sprite baking. A change to the preview lights affects only that preview.

## Graphics quality

Choose **Market settings → Graphics** in Caravan Exchange. The sliders button beside **Graphics quality** opens the same controls on the title menu, in West Spring’s **Controls & settings**, in Windscar’s **View & sound**, and next to **Restart** in Saltglass. Preferences apply to every character on this browser. Animation Preview and the separate Three.js boss arenas use the base quality preset.

- **Auto** starts on Low when the browser reports up to four logical processors or up to 4 GiB of memory. Otherwise it starts on High. The menu shows the active level in parentheses.
- **Low** caps the game canvas at one render pixel per CSS pixel and keeps the updated artwork and palette. It skips antialiasing, full-screen effects, shadow maps, projected scenery shadows and custom sand, stone and water shaders.
- **High** enables the enhanced effects and caps the game canvas at 1.5×. Both manual levels stay fixed.

During gameplay, Auto allows two seconds for warm-up and then checks average frame rate in three-second windows. Two consecutive windows below 26 fps switch the game to Low for the rest of the page session. A reload or switching back to Auto starts a new assessment. Loading screens and Windscar comparison runs are excluded. The [quality settings and frame monitor](../src/graphics/quality.ts) control these thresholds. Choose a fixed level for repeatable benchmarks.

### Custom world settings

Choose a preset, adjust individual controls, then select **Apply changes**. The market rebuilds its cameras once and keeps your location and session. **Reset to preset** clears custom choices when you apply. Closing the editor discards pending changes. The quick quality dropdown immediately loads a fresh preset.

| Control | What changes |
| --- | --- |
| Sun shadows | Choose Off, 512, 1024 or 2048 pixels per shadow map. Try Low with 1024 shadows for a lighter market that still has cast shadows. |
| Shadow edges | Crisp, Soft and Extra soft select progressively wider shadow filters. Scene default uses Soft in the market. |
| Ambient occlusion | Adds soft contact shading around nearby surfaces in perspective. Turn it off to save a full-screen pass while keeping sun shadows. |
| 2.5D scenery shadows | Toggles projected shadows from structures in overhead sprite scenes. Small grounding shadows beneath actors remain visible. |
| Render scale | Auto uses the preset cap and device density. Manual values from 75% to 200% set the world canvas relative to its CSS size. 200% draws four times the pixels of 100%. The HUD keeps its size. |
| Anti-aliasing, material detail and color grading | Smooth edges, enable richer surface shading, and apply the world color treatment independently. |
| FPS counter | Displays completed renders per second and the active canvas resolution. The market ignores its background camera while counting. |

### Keeping NPCs stable

Leave clearance between a costume's outer surface and the head underneath. Mount hats to the head motion and move carried loads with the hands. [Rig tests](../src/character/rig/costumes.test.ts) check all trade outfits and variants, Guild uniforms, family clothing and base outfits. [Crowd tests](../src/market/marketCitizenArt.test.ts) check animated citizens and equipment, including rotated loads. Regenerate the [clerk sheets](caravan-guild-art.md) after changing trade costumes.

The [sun settings](../src/playground/renderers/worldLight.ts) scale the depth comparison offset with filter width and map resolution. Pixi calculates the normal offset from the area covered by each map. The market devotes the nearer of its two maps to close subjects, with a tighter range during wide-screen conversations. Check the mint keeper from above and Saff in conversation while they move. The brim should cast a continuous shadow across the forehead.

## Previewing materials and hand gear

Run `npm run dev` and choose **Animation Preview** on the title menu. Both new tabs use a Three.js stage with the existing 24 fps preview clock. **3D** gives a low viewing angle and **2.5D** frames the same model from above. Drag to orbit, zoom in to inspect the edges, or turn on **Plain backdrop** to judge the silhouette. Scrubbing pauses the timeline. Both cameras keep the selected frame.

### Textures

Filter the 20 scenes by Fire, Water, Sky, Land or Craft. **Texture tile** shows a companion 128 × 128 material at one, two or four repeats vertically. Each scene combines several materials and moving parts. For example, the fountain tile shows marble while the diorama shows the moving water and stonework together. Use the 4× setting to spot distracting repetition.

- Check the campfire and brazier from behind. Tapered, independently moving flame shapes preserve volume at different angles. The glowing center, sparks and pool of light move at different speeds. The layering builds on the approach in [GPU Gems on fire animation](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-6-fire-vulcan-demo).
- Compare the waterfall lip, moving bands, splash and expanding rings at quarter speed. The falling surface follows a curved mesh, while the pool uses a separate shader for the moving light pattern. The separation of water shape and foam draws on [GPU Gems 2 on water rendering](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-18-using-vertex-texture-displacement).

### Hand Gear

Each design has six clips. Idle, Equip and Celebrate show how it fits the character. The named gesture, Attack and Special demonstrate its movement. The Attack lasts 48 frames and the Special lasts 72 frames. Try frame 37 of Supernova to see the two hands come together, then advance to frame 46 for the burst. The [authoring guide](texture-and-vfx-guide.md) covers the pose and effect timing.

**Round hands** is the original silhouette. On **Cloud gloves**, play **Equip** and scrub through frames 11–23 to see the cuffs expand around the floating palms. Compare **Boxing combo** with **Brass clash** and **Star burst**. The glove poses follow the character's existing hand pivots, with animated fingers and a distinct shape for each design. The selected character supplies the face, palette, markings and clothing. All equipment choices live in the preview.

The floating gloves take their cue from the separation between hands and body in Rayman. For the asymmetric Star cannon and the other variations, the silhouette and color make each power recognizable from a distance. [Ubisoft’s Rayman retrospective](https://www.ubisoft.com/en-us/games/rayman/editions/30th-anniversary) and [Capcom’s character designers on equipment silhouettes](https://news.capcomusa.com/lets/browse/mega-man-get-equipped-art-contest-winners-have-been-decided)

### Updating the gallery

The [catalog](../src/workshop/catalog.ts) pairs a diorama with a tile or a hand design with its action. The [stage](../src/workshop/exhibit.ts) creates one exhibit at a time and samples it from a normalized time, so the same frame works when playing or scrubbing backward. The thumbnail sheet keeps the other models off the GPU. After changing a design, run `node scripts/render-workshop-catalog.mjs` with Vite running. The script defaults to `http://localhost:5173/` and accepts `MUKAEB_TEST_ORIGIN` for a different local port.

For a gameplay trial, start with a single West Spring pool or brazier. Compare the same view at both quality levels, then check the overhead silhouette and motion in a crowd. The preview’s overhead camera uses a 3D model. The playable overhead renderer needs a matching sprite or projected effect.

## What made the world look flat

The terrain stored display colors directly in a vertex buffer that the lighting shader reads as linear light. A middle gray of 128 became roughly 188 on display. This washed out the warm sand next to the buildings. The terrain now converts each channel once when building the mesh. Keep authored palette values in sRGB and convert at the vertex buffer boundary. Pixi handles the conversion for ordinary material colors.

In Windscar and Saltglass the sun lit faces but cast no directional shadows. Ambient light filled most of the dark areas, so a cart and its background had similar brightness. The new shadows show where wheels touch the ground. West Spring uses two shadow ranges to concentrate detail near the camera. Overhead views project the outlines of buildings and awnings onto the ground, then apply opacity to the combined shape.

## Where to tune the picture

| Goal | First file to open | What to check in play |
| --- | --- | --- |
| Give a location its own colors | [West Spring masonry](../src/west-spring/stonework/masonry.ts), [Windscar palette](../src/free-roam/renderers/storybookKit.ts), [Saltglass scenery](../src/playground/renderers/landscape.ts) | Reserve the brightest accents for destinations. Check that a player can pick out the entrance at street level and overhead. |
| Control light through the day | [Environment profiles](../src/free-roam/renderers/environmentPalette.ts) and [Windscar lighting](../src/free-roam/renderers/perspective.ts) | Compare the same stall at noon and night. Check the fabric under the awning and the edge of each lantern pool. |
| Shape depth and shadows | [3D passes](../src/playground/renderers/worldLight.ts) and [projected shadows](../src/playground/renderers/castShade.ts) | Check corners, feet and roof edges while moving. The half-resolution ambient occlusion pass uses perspective depth. |
| Give each surface a distinct response | [Material shaders](../src/playground/renderers/worldMaterials.ts) and [overhead water](../src/west-spring/renderers/overheadWater.ts) | Watch the ripples while walking sideways. They should stay attached to the pool. Reduced motion holds the wave clock at zero. |
| Balance the final image | [Color grade](../src/playground/renderers/colorGrade.ts) | Tune vibrance last. Check skin, cream thread, bright water and night shadows in both cameras. |
| Adjust the player silhouette and trim | [Character fabrics](../src/character/rig/characterTextures.ts) | Check the back of the hood at walking distance, then rotate through all facings in the smaller sprite view. |

The two renderers share the GLSL color function. To change the overhead filter, keep its area tied to the viewport and inherit the renderer resolution so high-density screens retain the fine cloth and tile edges. [PixiJS filter guide](https://pixijs.com/8.x/guides/components/filters)

## Next art experiments

1. **Give each district a recognizable skyline.** Start with one market block. Vary the roof heights, add a wind tower and step back the second row. Take the same approach shot and compare the silhouettes at thumbnail size.
2. **Keep surface detail the same size across structures.** The stone pattern stretches on long gate supports. Start with [the mesh batches](../src/free-roam/renderers/meshBatches.ts) and [art textures](../src/free-roam/renderers/artTextures.ts). Use world-scale UVs for masonry and wood, then add bevels to a few prominent edges where sunlight catches them.
3. **Animate the cloth already in the scene.** Pin the top of each pennant and move only the loose hem. Sample the existing wind direction in both views and hold the rest pose with reduced motion enabled.

## Review a change

Start the dev server with `npm run dev`. Use the same saved character and viewport for each pair of captures. Compare the West Spring terrace, the foot of the waterfall, Windscar's market at Noon and Night, and the Saltglass keeper. Check both views at 1280 × 800 and 390 × 844. The Windscar time preview changes the lighting while the HUD still reports simulation time.

Watch the WebGL console when switching cameras. A shader can fail to link while the game loop continues. The West Spring browser test checks for these messages. Use the [Windscar benchmark](windscar-environment-looks.md#reproduce-the-performance-checks) to measure road and ridge frame times on the same hardware before increasing shadow resolution or adding more full-screen passes. Keep local captures and measurements in `.evidence/graphics/`.
