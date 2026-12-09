# Story Mode

**Play Game** opens three private slots. Pick an empty slot to create a Mukaeb and watch *A Light in the Court*. Sign the birth certificate to continue the family embrace. After the opening ends at the doorway, control returns to your grown Mukaeb at the family homestead. Speak with Dad for sword training, then find Mom for magic training. Each completed lesson saves to the selected slot. Returning during a lesson starts from the beginning of that lesson.

If you already have a single character save, its appearance and last checkpoint are copied into Slot 1 the first time you enter Story Mode. A migrated character who has already seen the birth scene signs from the slot and returns to their saved checkpoint.

After Mom’s final lesson, **Continue to market** opens Caravan Exchange. Follow the route to the three vendors and choose **Explore Windscar Basin** to unlock the open world. The **Caravan Exchange** sign near the Caravan Court spawn marks the way back. Market visits pause the current basin visit, which resumes at Caravan Court with discoveries and camera state intact. Leaving the slot or reloading starts a new basin visit. The unlocked chapter stays saved.

The story manifest in `src/story/model.ts` defines stable steps and the allowed transitions. The cinematic writes the certificate checkpoint before it opens the form. Signing reserves the address, stores the versioned signature, and creates the publication job in the same save. Signing advances a new character to **Years Later**. ENS publication continues in the background and a conflict can be resolved from the affected slot.

Story testing uses Sepolia. Set `VITE_PROFILE_MODE=spacetime` in Vite development and point `VITE_SPACETIME_HOST` and `VITE_SPACETIME_DATABASE` at the configured test database. Production builds always use SpacetimeDB. Signing requires a deployed certificate policy and a funded publisher. Deploy approved Terms for a public release. The browser adapter offers local appearance and story saves, with certificate fixtures enabled only during automation.

For the module settings and issuer command, see [Sepolia deployment](../server/story/README.md#sepolia-deployment).

The public Sepolia preview uses `VITE_SPACETIME_PUBLIC_ORIGIN=https://world-eth.mukaeb.com` at build time. The browser connects through that origin when it opens the public site. The preview server on port 5252 forwards the game's WebSocket and guest token exchange to the local story database. The local production tab and development server use their configured loopback database endpoints.

On the development server at `http://127.0.0.1:5220`, open **Sword Tutorial** or **Magic Tutorial** from the title menu to try either lesson on its own. Both previews can open with the default Mukaeb and leave story slots untouched.

**Seal Interaction Preview** is available in development. Choose **Create preview character** to customize and sign directly on Sepolia. Preview characters have their own persistent list with no story slot limit. Try the first seal at the Caravan Court Registry, then add a contact to test greetings and inspection. **Presented seal** lets you try another character's actual seal against the selected presenter. A successful match updates once the publisher verifies the ENS record.

The story module requires `MUKAEB_STORY_DB_SEAL_PREVIEW=1` alongside its Sepolia policy. For the existing dev launcher, create a Git-ignored `.env.seal-preview.local` with `MUKAEB_SEAL_PREVIEW_PORT`, `MUKAEB_SEAL_PREVIEW_HOST`, and `MUKAEB_SEAL_PREVIEW_DATABASE`. Vite applies the override to the matching dev port. Browser builds for production still use the standard SpacetimeDB connection settings.

## Verification

- `npm test` runs the shared game and story tests.
- `npm run test:browser` runs the development browser suite. To exercise `tests/story-production.spec.ts`, run the production preview and set `MUKAEB_TEST_ORIGIN` to its URL.
- `tests/story-sepolia.spec.ts` signs a real test certificate and waits for ENS confirmation. Set `MUKAEB_TEST_SEPOLIA_PARENT` to the configured parent and `MUKAEB_TEST_ORIGIN` to the Sepolia-backed build when explicitly running this test. The test reserves a fresh public name and uses the test publisher's gas budget.
- `tests/seal-preview-sepolia.spec.ts` signs two real preview seals, verifies a greeting and a mismatched presentation, and checks that the story slots are empty. The test also requires `MUKAEB_TEST_SEAL_PREVIEW_SEPOLIA=1` and a loopback preview on port 5220.
- `npm run test:db` runs the profile and story tests against the local SpacetimeDB test database.
- `npm run check:lines` verifies the 300-line limit for handwritten runnable files.

Local captures and logs go in `.evidence/story-mode/`.
