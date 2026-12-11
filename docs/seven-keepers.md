# The Seven Keepers

Each keeper guards a part of Windscar’s old water and freight network. The trial introduces the local element, the encounter changes at half health, and the reward lets Mukaeb carry that element into another fight.

## Play

Open **The Seven Keepers** on the title menu. The dungeon link starts at an overlook. The boss link takes you straight to the keeper’s hall. **Field guide & gear** shows the keeper’s story, moving portrait, pattern, route and reward. Switch to **Gear special** to watch Mukaeb use any reward before earning it.

Each route crosses three halls. Follow the gold markers to raise the next bridge. The first hall introduces the ritual, the second splits it across two locations, and the third puts three locations under pressure. In a split gallery, both edges of the shaft lead to the far balcony. A green dot on the map marks an optional spring where Mukaeb can recover all six hearts and read a local memory once per run. Look for it in Qutb’s first hall or the second hall of the other six routes.

| Keeper | Dungeon | Boss hall | Inherited power |
| --- | --- | --- | --- |
| Nimbo, cloud ram | Dash through wind bells on the Bellcloud Steps | A rushing storm gives way to thunderclaps | Cloud gloves echo the thunder in four beats |
| Tamm, kiln golem | Wake the drums in the Brass Foundry | Expanding ripples follow a heavy beat | Brass gauntlets interrupt a pattern with Quake vault |
| Suhail, star whale | Restore a constellation at the Starwell | Pools of starlight mark a falling shower | Star cannon calls Supernova from across the court |
| Rime, white lynx | Glide over the Glasswater Crypt mirrors | Lines of ice cross the floor | Frost claws slow the keeper and Glacier crown holds it still |
| Sila, flowering serpent | Stand beside the Root Archive buds | Vines take root and catch Mukaeb | Vine gloves slow the keeper and Briar spiral restores a heart |
| Aten, solar scarab | Light the Sundial Court in fourteen seconds | An eclipse shifts shelter between the center and rim | Sun seals grant a moment of immunity during Eclipse |
| Qutb, compass crab | Follow the glowing poles in Lodestone Quarry | Alternating polarity moves Mukaeb across the court | Magnet mitts pull the keeper closer and Flux storm breaks its rhythm |

Cross the final bridge to meet the keeper. At half health the keeper seals the room. Repeat the local ritual at the two glowing marks while avoiding the pressure waves. The second phase begins when both marks light up. Retry returns you to the current hall or boss entrance for this run.

Move with WASD, arrows or the touch pad. Forward follows the slope on a bridge. Drag to look around, toggle **2.5D** for an overhead view and use **Map** to hide or restore the chart. In the dungeons, J is the sword action, K uses the equipped hands, L spends a full charge on a special and Space dashes. The on-screen buttons do the same. Mixing moves builds charge faster. Evading a complete pattern creates a short opening.

The first win through either entrance unlocks and equips the keeper’s gear. A rematch preserves the current selection. Clearing the full dungeon awards a separate completion mark. Switch back to Round hands or another earned set in **Equipped hands**.

## Routes and saves

- `#/dungeons` opens the field guide. Append a keeper’s lowercase name to open their entry. Append `/dungeon` or `/arena` to that entry for a playable link, such as `#/dungeons/suhail/arena`.
- **Trial preview** (`/trial`) and **Fight preview** (`/preview`) open the original circular courts from a keeper’s guide. These practice sessions return to the guide and award no progress.
- `#/training/combos` opens Training grounds. The tabs cover Mukaeb, creatures, VFX, textures, hand gear, combat motion and combos.
- The [browser profile adapter](../src/profiles/browserKeepers.ts) saves the collection and equipment under `mukaeb-world:keepers:v1`. Characters on the same browser origin share this collection, including guests. It is separate from SpacetimeDB story saves. Unavailable browser storage produces a visible warning and a session-only collection.
- West Spring and Windscar Basin use the selected gear in both views. In Basin combat, J chains sword actions, K keeps the existing spell action and L adds a hand action.

## Editing and verification

The [catalog](../src/dungeons/catalog.ts) owns the guide text and links. Use the same ID in the [workshop](../src/workshop/catalog.ts), [keeper rigs](../src/dungeons/art/boss.ts), [trial](../src/dungeons/game/trial.ts), [encounter patterns](../src/dungeons/game/patterns.ts) and [gear effects](../src/dungeons/game/moves.ts). Preserve IDs across releases so collected items continue to load.

Keep timing and contact logic in the simulation. [Routes](../src/dungeons/depths/routes.ts) define the walkable slabs, ramp heights, altars and springs used by movement, the chart and the renderer. [Journey](../src/dungeons/depths/journey.ts) owns the checkpoints and traversal. [Sanctum rules](../src/dungeons/game/sanctumRules.ts) define the boss footprint and phase change. [Vista](../src/dungeons/depths/vista.ts) draws both camera views. The [original stage](../src/dungeons/game/stage.ts) draws practice sessions. The [hero](../src/dungeons/game/hero.ts) shares animation sampling with Combo Studio and the Workshop.

Keep the destination visible from an early overlook. Use a tight passage, split gallery or change in altitude to frame its reappearance before the reveal. Stormveil’s alternate paths and the ascent in Deep Stone Crypt informed this sequence. [Stormveil](https://en.bandainamcoent.eu/elden-ring/news/what-elden-ring-about) · [Deep Stone Crypt](https://www.bungie.net/7/en/News/article/50141)

Run the [route tests](../src/dungeons/depths/journey.test.ts), [simulation tests](../src/dungeons/game/world.test.ts), [browser checks](../tests/keepers.spec.ts) and `npm run check:lines` before handoff. Check bridges, side paths, the reveal and seal readability in both camera angles and both quality tiers. The [film workflow](../scripts/reels/README.md) uses the original preview courts.

## Dungeon panoramas

The built-in ImageGen tool generated the distant [rift](../src/dungeons/depths/rift.webp) and [underground vault](../src/dungeons/depths/vault.webp) from these prompts. FFmpeg encoded the production WebPs. The [atmosphere renderer](../src/dungeons/depths/light.ts) grades the sky behind the animated 3D landmarks, architecture and walkable surfaces.

### Rift

> Create a single extremely wide panoramic environment sky matte for a stylized fantasy 3D game. Wide landscape 2.65:1 aspect ratio, full bleed. A breathtaking enormous high-altitude rift at dawn. Distant vertical fluted basalt mountains disappear into an endless sea of luminous mist at the bottom, a labyrinth of incredibly distant ancient block-built aqueducts and towers with thin streams of water plunging through voids and clouds. Layered angular and cubic silhouettes, stepped stonework, a few hovering rock shards. A dark indigo upper sky fading to a vivid turquoise to pale luminous apricot horizon parting the clouds. Very fine star points. Broken shafts of light through a few immense squared-off painterly cloudbanks, NO sun or moon. The center has a broad open luminous space for an in-game 3D temple silhouette. Fortress cliff walls on far left and right only. Distant horizon at 60 percent height. This is ONLY a distant sky and distant landscape, all objects are miles away. No foreground, no floor, no platform, no hero, no markings, no text or framing. Graphic sophisticated adventure game skybox art, painterly pixel-textured color planes with crisp geometric shapes, depth and ethereal calm. Think colossal forgotten civilization, shimmering void and gigantic scale. Slightly desaturated blue to allow color grading per biome.

### Vault

> A single very wide cinematic panoramic skybox matte painting of a dark fantasy underground realm for a stylized 3D adventure game, about 2.65:1. The entire frame is filled by VAST DISTANT CAVERN ARCHITECTURE, lost monumental subterranean civilization, a thousand abandoned towers. High ceiling above ragged angular interlocking basalt formations, impossibly tall geometrical stepped pillars vanishing into misty turquoise depths, ancient colonnades and a few immense aqueducts hundreds of meters tall, giant block-cut arches, clusters of scattered warm tiny gold window lights and pinpoints of teal light in a dark blue indigo palette, extremely thin opal waterfalls dropping for miles. Luminous light pours through an opening in the cave roof at center left in hazy volumetric shafts. Deep atmospheric perspective, gold dust and indigo shadows, restrained gradients, angular blocky painterly voxel shapes, sophisticated hand painted matte. Empty glowing depth in center. Dark, rich, cinematic, with stunning contrast between abyss and light. No floor near camera or foreground objects, no text, no frames, no platform, no characters, no HUD, distant world panorama only.

## Skyline artwork

The built-in ImageGen tool created the [keeper skyline](../src/dungeons/keeper-skyline.webp) for the menu and field guide. The production asset is an optimized WebP. The portraits come from the in-game guardian rigs.

### ImageGen prompt

> A wide 16:9 cinematic environment painting for the chapter select screen of Mukaeb World, a premium cubic fantasy desert adventure game. A rich blue pre-dawn sky, a pale gold crescent moon and tiny shimmering stars, seven small sanctuary towers perched across a monumental stepped sandstone canyon of squared-off mesas, with a long ruined aqueduct and thin waterfalls dropping into a luminous emerald spring far below. At center-right is the biggest sanctuary, an ancient carved sandstone cube with a floating octagonal turquoise and brass sun ring and glowing jewel suspended above the roof. Palm groves and hanging woven rugs, little square windows glowing warm orange, a small wisp cloud over the ridge, a scattering of angular gold motes. Keep a strong focal silhouette on the upper-right third, restful open midnight teal sky at the left and dark foreground at the bottom for the game's UI. The feeling of an inviting, mysterious, lost civilization in the Arabian desert. Stylized graphic illustration, medium-scale hand-pixelled voxel shapes and stepped edges, subtle pixel-art painterly texture, sharp turquoise and amber rim light, deep layered silhouettes, glimmering atmospheric depth, high contrast shadows and simplified elegant shapes, sophisticated color grading. Full bleed art only. No characters. Absolutely no text, icons, labels, borders, game UI or lettering.
