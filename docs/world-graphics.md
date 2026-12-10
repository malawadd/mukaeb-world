# Mukaeb World graphics

The playable worlds use PixiJS. Perspective scenes use `@pixi/3d`. West Spring, Windscar and Saltglass use projected artwork and baked character sprites for their overhead views. The homestead uses an orthographic 3D camera overhead. Three.js supplies the character rig, the preview and the source for sprite baking. A change to the preview lights affects only that preview.

## Graphics quality

Choose **Graphics quality** on the title menu, in West Spring’s **Controls & settings**, in Windscar’s **View & sound**, or next to **Restart** in Saltglass. The choice applies to both cameras. The browser saves it locally for every character on that device.

- **Auto** starts on Low when the browser reports up to four logical processors or up to 4 GiB of memory. Otherwise it starts on High. The menu shows the active level in parentheses.
- **Low** caps the game canvas at one render pixel per CSS pixel and keeps the updated artwork and palette. It skips antialiasing, full-screen effects, shadow maps, projected scenery shadows and custom sand, stone and water shaders.
- **High** enables the enhanced effects and caps the game canvas at 1.5×. Both manual levels stay fixed.

During gameplay, Auto allows two seconds for warm-up and then checks average frame rate in three-second windows. Two consecutive windows below 26 fps switch the game to Low for the rest of the page session. A reload or switching back to Auto starts a new assessment. Loading screens and Windscar comparison runs are excluded. The [quality settings and frame monitor](../src/graphics/quality.ts) control these thresholds. Choose a fixed level for repeatable benchmarks.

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
