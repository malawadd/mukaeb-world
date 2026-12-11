# Mukaeb World

- Keep every handwritten runnable application, server, test, tool, and style file at 300 lines or fewer. Split growing files by responsibility. Generated bindings, lockfiles, dependencies, and build output are exempt.
- Run `npm run check:lines` before handing off changes.
- Keep gameplay rules and quest progress independent of either Pixi renderer. Both playground views must support the same actions with the same saved character.
- For textures, shaders, gear motion and visual effects, follow the [Mukaeb texture and VFX guide](docs/texture-and-vfx-guide.md). Check new designs in Animation Preview at both quality levels and camera angles.
- Use the local or SpacetimeDB profile adapter for saves. Validate SpacetimeDB writes in the module and derive ownership from the caller identity.
- Save local development evidence in `.evidence/<feature>/`. Git-ignore screenshots, recordings, benchmark output, concept art, and review-only exports unless the user explicitly asks to version them. Add a scoped `.gitignore` rule when a tool writes evidence elsewhere.
- Track game assets, test fixtures, and maintained project documentation. When promoting concept art into the game, put the production file in a tracked asset directory. Before handoff, verify the evidence generated for the task is ignored.
- Save social media deliverables in `.social-exports/`. Skip this folder during routine searches, reviews, and checks. Inspect it only when the user explicitly directs you there.
- Deliver files individually and keep them unzipped.
