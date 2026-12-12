# Traders Guild art direction

## The Grand Court

From the bank, look east for the twin beacon towers and the high blue arch. The towers frame a clear line from the entrance lantern through the central compass to the water stair and woven crest. The archive dome rises beyond the far wall. The pointed entry and blue tilework draw on the [Registan ensemble in Samarkand](https://whc.unesco.org/document/10063#page=33). The separate pitch court and shaded bays borrow from the [courtyard plans of caravan inns](https://www.iranicaonline.org/articles/caravansary/).

The new footprint measures 14.8 by 19.6 world units, about three times the original area. Work bays face across a 10.1-unit span, with separate counters on the near and far sides of the compass. The eastern arch opens onto a cart lane behind the pitched stalls. From there, turn south and take the first paved aisle east to reach the front of all six shops. The south path from the bank still gives direct access to the same aisle.

The [shared layout](../src/market/guild/guildLayout.ts) sets the collision boundaries, desk positions and approach points. The [portal](../src/market/guild/guildPortal.ts) and gallery arches split at plinth height. Stepping inside lifts the foreground stonework out of view so players can follow the clerks’ gestures. The worktops, arch bases and [inlaid compass](../src/market/guild/guildPaving.ts) stay in place. The archive wall carries two silk banners above the cistern’s three water spouts.

## The working hall

The front portal opens onto an uncovered passage with sightlines into four shaded work bays. The east opening leads directly to the pitches, and the map routes players to the visitor side of each bench. Tabriz informed the arrangement of specialized spaces around one connected market. Isfahan’s Qaysariyya Bazaar informed the broad entry and marked crosswalk. The courts of Ganj Ali Khan and the earthen architecture of Yazd informed the warm masonry, clay and tile palette, and the use of shade. [Tabriz Historic Bazaar Complex](https://whc.unesco.org/en/list/1346/) · [Bazar-i Qaysariyyah](https://www.archnet.org/sites/2718) · [Ganj Ali Khan Caravanserai](https://next.archnet.org/sites/5541) · [Historic City of Yazd](https://whc.unesco.org/en/list/1544/)

- Ilyan works the seal, presses a deed, and marks it with wax.
- Saff checks the chart and traces waypoints across the parchment.
- Tavi raises the horn and calls out an available listing or funded bid. If the board has no available orders, Tavi calls a general notice. The game presents calls as subtitles within earshot.
- Nima counts coins into a stack, then records the tally beside the scales. Historical stamped weights and written caravan tallies informed the measuring and recording props. [The Met bronze stamped weight](https://www.metmuseum.org/art/collection/search/445366) · [The Met caravan tally](https://www.metmuseum.org/art/collection/search/325851)

Work uses the shared scene clock, staggered across the four clerks. A conversation interrupts the clerk at that desk. Closing it returns them to work, and changing renderers keeps the scene clock and open conversation. Reduced-motion mode holds a characteristic work pose. The wax, routes, and counted coins are world animation. Order announcements read from the market snapshot.

### Generated hall artwork

The game loads [woven-crest.webp](../assets/market/guild/woven-crest.webp) as a textured plane in both views. The two ImageGen concept illustrations and the original textile export sit in `.evidence/guild-at-work/concepts/`, which Git ignores along with screenshots from the gameplay checks.

<details>
<summary>ImageGen prompts for the hall, clerk studies, and textile</summary>

**Architectural cutaway**

> Create a production concept painting for Mukaeb World, an original cozy 3D desert-adventure game. Architectural cutaway at a steep three-quarter game camera. A walkable WIND CARAVAN TRADERS GUILD spread across a generous sandstone courtyard, entrance at bottom through a stone shade arch from the bazaar. Realistic inspiration of sheltered lanes, inward courtyard caravanserais and brick vaults in Tabriz and Yazd; original fantasy geometry. Central fountain and compass paving, four distinct open-faced working bays down the sides: saffron registrar with deed shelf and sealing station, teal cartographer at tilted map table under a round window, rust-red herald at a broad open platform with bell, plum-and-brass comptroller at a treasury counter. A few adorable small block-headed adventurer clerks. Generous clear lanes and meaningful sightlines. Adobe pink, lapis ceramic mosaics, bleached stone, warm directional sun, ochre shade cloth. Respectful material inspiration with no cultural pastiche, no letters or captions. Appealing stylized low-poly game geometry painted as a detailed high quality production illustration, widescreen.

**Four clerk studies**

> Generate a polished widescreen visual development painting for an original cozy adventure game called Mukaeb World. Four equally sized loosely bordered storyboard vignettes in a 2x2 arrangement for working desert market clerks, no letters. Clerks have cute chunky square heads like little dressed animated wooden blocks, distinct costume shapes, tiny feet and large expressive faces. Top left, brass-and-garnet Ilyan presses a broad wood seal onto a cream deed and stacks it with others. Top right, teal-and-copper Saff leans across a big parchment map and slides a ruler along a caravan route. Bottom left saffron-and-sienna Tavi stands at an open plaza rail, cups a call horn and raises their other arm to announce trades. Bottom right, plum-and-brass Nima tips a handful of coins into graduated piles and draws a tally in a ledger. Full arm and prop silhouettes obvious, charming original game character poses, warm sandstone, painted game concept art, intentional distinct staging, no text.

**Woven crest**

> A front-facing flat original textile artwork for an in-world game environment, wide landscape 3:1 aspect ratio. Entire picture is a flat woven guild banner surface from edge to edge, orthogonal with no perspective, no mounting hardware, no environment, no transparent parts. Dark muted indigo and petrol teal wool, ivory stepped loom border, small repeating copper and terracotta diamonds. Across the center four carefully spaced simple glyphs woven as high contrast pixel-like geometric icons: brass deed stamp, ivory compass rose, copper calling horn, ivory balance scales. Elegant clear pictogram silhouettes, sparse symmetrical geometric pattern. Handwoven subtle fiber texture. Palette compatible with sunlit sandstone courtyards and lapis tile. Readable from a distant camera. No writing or letters or digits.

</details>

## Clerk design

Each clerk pairs a recognizable outline with the tools of their trade. The in-world character and the conversation portrait share that cue so players can find the right desk in either view. Riot's discussion of silhouette hierarchy informed the shape choices. Media Molecule's early character work informed the use of simple geometry and tangible materials. [Clarity in League](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) · [From YellowHead to Sackboy](https://blog.playstation.com/archive/2010/11/08/from-yellowhead-to-sackboy/)

| Clerk | Character cue | Workstation |
| --- | --- | --- |
| Ilyan the Registrar | Stepped ochre cap, seal, and keys | A low deed counter with a seal press and rolls. The crest marks permission to trade. [The Met bronze stamp seal](https://www.metmuseum.org/art/collection/search/326417) |
| Saff the Wayfinder | Wide visor, folded scarf, and a route map | A chart and pigeonholes organize directions and shop listings. [Library of Congress portolan charts](https://guides.loc.gov/nautical-charts/portolan-charts) |
| Tavi the Crier | Offset saffron pennant and brass horn | A tall order board and sample lots show what traders want to buy and sell. [London Metal Exchange open-outcry trading](https://www.lme.com/Trading/Trading-venues/The-Ring) |
| Nima the Comptroller | Round copper spectacles and an abacus | A ledger dresser and equal-arm scales signal the record of completed trades. [The Met trade and commercial activity](https://www.metmuseum.org/essays/trade-and-commercial-activity-in-the-byzantine-and-early-islamic-middle-east) |

## Courtyard stalls and merchant clothes

The Glassworks has a glazed kiln, the Copper Weighyard has suspended weighing pans, and Loom Court has a working-height loom. The same stall geometry supplies both playground views and the Weaver’s pitch, Potter’s pitch and Lamplit pitch exhibits in Animation Preview. Use the exhibits’ 2.5D and 3D buttons to review the goods, apron, woven sash and porter’s pack at either graphics quality.

The perspective renderer dresses each public clerk from its saved shop outfit. The pitch number selects the clerk’s face and ribbon, so changing the outfit preserves those features. The overhead renderer reads the same looks from six WebP pages in the [market clerk asset folder](../assets/market/clerks/). Each 76 × 80 frame shows one of eight directions. Combining the poses into texture pages keeps the number of texture changes bounded during a busy market scene. [PixiJS performance guidance](https://pixijs.com/8.x/guides/production/performance-tips/)

After changing a clerk’s silhouette or colors, start Vite and run `node scripts/render-market-clerks.mjs`. Run `node scripts/render-workshop-catalog.mjs` to update the exhibit thumbnails. Both scripts accept `MUKAEB_TEST_ORIGIN` for a custom development origin. Commit the production sheets and thumbnails with the rig revision.

## Generated portraits

The built-in ImageGen tool generated four originals. The game loads 512-pixel WebP files from [`assets/market/guild/`](../assets/market/guild/). Conversation cards use these illustrations alongside the native animated characters.

Each portrait used the shared prompt plus the corresponding role prompt below.

> Use case: illustration-story. Asset type: square conversation portrait for Mukaeb World, an original low-poly desert market game. Single character centered, mid-torso 3/4 portrait, eye level. This creature is a Mukaeb, with a clearly visible large carved cuboid hood with hard planar faces, an inset arched cloth face panel, simple dark bean eyes with small highlights, very short stubby sleeves, a very short body, and the friendly geometry of a hand-painted wooden figurine. One outfit and tool give the job away at thumbnail size. Picture painted in a handmade storybook game style, matte block shapes, lightly worn wood and linen textures, kiln-baked sandstone light, limited color family, poised friendly expression, edge definition, uncluttered dark earth-color backdrop with soft indirect light. Present the character and characteristic wearable/tool within the middle 82% so it crops cleanly in a square. The cube head must be recognizably boxy. No humans, realistic skin, weapon, words, letterforms, card frame, watermark or existing franchise characters.

- `registrar.webp` — Ilyan, registrar: cornered tall ochre clay seal-cap with visibly stepped crown and a small round red wax-seal crest; rust-ochre hood, umber vest, diagonal red-orange sash over a cream tunic, dangling bronze keys. Deliberate, reassuring expression; official wax deed and chunky short bronze stamp held just below face. Palette burnt ochre, wax red, warm parchment and bronze. Olive-brown backdrop.
- `directory.webp` — Saff, directory wayfinder: low wide pale-teal brim and turquoise desert visor, dusky teal hood, asymmetrically tied long teal scarf, canvas chart case with pale rolled maps; raised wide folded parchment route map with a simple compass rose and paths, no words. Alert friendly expression. Palette jade, dark petrol, linen and parchment. Muted cool green backdrop.
- `crier.webp` — Tavi, guild market crier: an unmistakable pointed saffron pennant tucked high off one side of the broad plum hood, a golden brass messenger horn in one tiny hand, woven deep magenta shoulder wrap and saffron collar. Lively open expression and leaning to one side, with one tiny hand resting beside a pinned blank offer slip. Palette plum, mustard, dull brass and brown. Muted plum backdrop.
- `comptroller.webp` — Nima, guild comptroller: squat close-fitting indigo cap with copper top bands and temple trim; unmistakable pair of oversized warm-copper round spectacles across the dark inset face; neat navy vest, a small copper-framed abacus with a few clear pale beads and a slate-bound ledger tucked under one arm. Calm observant expression. Palette ink blue, oxidized copper, parchment and muted cream. Gray-blue backdrop.
