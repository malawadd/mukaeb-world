# Mukaeb World

- Keep every handwritten runnable application, server, test, tool, and style file at 300 lines or fewer. Split growing files by responsibility. Generated bindings, lockfiles, dependencies, and build output are exempt.
- Run `npm run check:lines` before handing off changes.
- Keep gameplay rules and quest progress independent of either Pixi renderer. Both playground views must support the same actions with the same saved character.
- Use the local or SpacetimeDB profile adapter for saves. Validate SpacetimeDB writes in the module and derive ownership from the caller identity.
- Save social media deliverables in `.social-exports/`. Skip this folder during routine searches, reviews, and checks. Inspect it only when the user explicitly directs you there.
- Deliver files individually and keep them unzipped.
