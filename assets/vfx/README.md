# Mukaeb combat and adventure VFX

Start the development app with `npm run dev`, then open **Animation Preview → VFX** from the title menu or go to `#/animations/vfx`. Choose a study and an outcome, then play it or jump to a cue. Switch between 2.5D and 3D at the same frame. **Effects only** hides the actors and props while retaining their attachment points. Choose **Bright sand** or **Dark cistern** to judge contrast, and enable **Enemy warning overlay** to check how overlapping effects read.

## Effect library

The preview opens in the sunlit courtyard. The 3D camera sits lower than the overhead sprite camera. The playhead, outcome and facing carry across camera changes. Use **Loop** for repeated review and **0.25×** to inspect a short effect frame by frame. Low graphics uses reduced effects. The [texture and VFX guide](../../docs/texture-and-vfx-guide.md) explains how to add materials, author motion and review new effects.

The local [VFX index](index.json) organizes 54 studies into seven groups. Run the export command below to generate it in a fresh checkout. Study manifests link the outcome pages. **Playable reference** follows an action already available in Windscar. **Animation study** stages an authored move from the animation library. **Adventure study** covers feedback such as a splash, discovery, or puzzle cue.

| Group | Visual language |
|---|---|
| Playable spells | Pointed ember trail, faceted frost wedge, heavy terracotta arc, forked lightning, stepped fault boundary, narrow amber beam |
| Magic utility | Gathering and fizzle, protective shell, restorative pulse, blade enchantment, summon ring, and blink departure and arrival |
| Player attacks | Trails measured from moving sword anchors, shield and fist contacts, and different shapes for slashes, thrusts, and heavy cuts |
| Enemies and wildlife | A Warden sweep, hound lunge, Shardback charge, and localized warnings for the skitter, lizard, hare, and kite |
| Combat and materials | Distinct guard, block, parry, hit, knockdown, frost slow, defeat, recovery, and fragments for fired clay, wood, and stone |
| Adventure | Footfall and landing dust, flight wash, water splash, discovery, puzzle response, gate opening, and portal transit |

## Use the sprite sheets

- PNG pages contain only effects on alpha. Each 256 × 256 cell is one sample at one facing. Directional studies have eight facing columns. A view-independent study has one. There are up to eight sample rows per page.
- Each outcome’s `clip.json` gives the per-column yaw, ground pivot, local stage center, world units per pixel, and contact anchors. The pivot uses pixels measured from the cell’s top left. World positions use +Y for up and +Z for forward.
- `sampleFrames` maps rows to the 24 fps study clock. A page’s `firstSample` is a zero-based index into the list. Select the last sample at or before the playhead. Empty lead or tail samples retain the complete timing. A cue’s optional `sourceTick` records its 60 Hz timing for playable actions.
- Browser effects are authored in world space. To use them with different trajectory lengths or actor placement, use the study recipe and attachment points. The baked sheets depict the specific preview outcome and placement.
- Regenerate the local pages with `npm run export:vfx`. The exporter validates PNG dimensions, alpha, and padding before publishing to the ignored `assets/vfx/studies/` directory and `assets/vfx/index.json`. The browser preview renders from the source recipes. Local review screenshots are kept under the ignored `.evidence/vfx/` directory.

## Design references

Nintendo’s spell and sword examples informed the distinction between protection, relocation, and a charged sweep. Pearl Abyss’s notes on charge stages, parries, dodges, and elemental abilities informed separate tells and contact cues. [Ocarina of Time instruction booklet](https://m1.nintendo.net/docvc/NUS/USA/CZLE/CZLE_E.pdf) · [Crimson Desert combat notes](https://crimsondesert.pearlabyss.com/en-US/News/Notice/Detail?_boardNo=84)

Warning geometry takes precedence over decoration. High-contrast accents peak at a cue and decay, while shape and line pattern carry meaning alongside color. Reduced effects preserves the phase timing and primary silhouette. [Riot’s combat clarity guide](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) · [Xbox cue accessibility](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) · [Xbox photosensitivity guidance](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/118)
