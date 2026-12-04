# Mukaeb World

Create a Mukaeb and explore Saltglass Gate, a short adventure in a cube-built desert courtyard. Use the same saved character in the overhead 2.5D view and the full 3D view. Switch views during play to keep your place and compare the two implementations side by side.

## Run locally

With Node 22.12 or later installed, run the browser-save edition.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. After creating a character, use **WASD** or **arrow keys** to move and **E** to interact. Touch devices have a directional pad and an interaction button. **Restart** resets the courtyard and keeps the saved look.

### SpacetimeDB saves

Install [SpacetimeDB CLI 2.17.0](https://spacetimedb.com/install), then run:

```sh
npm run dev:db
```

The launcher starts a loopback database at `127.0.0.1:3000`, publishes the local TypeScript module, and starts Vite. If the CLI lives outside `PATH`, set `SPACETIME_CLI` to its executable. To use a running local instance, start Vite with `npm run dev -- --mode db`. Run `spacetime generate --yes` from the repo after changing the module interface to refresh the checked-in bindings.

Browser mode saves to local storage, with a session-only save when storage is blocked. DB mode retains a guest token on the browser and stores one appearance per guest in SpacetimeDB. If a save fails, the creator keeps the draft. Guest saves are scoped to the browser origin and database configuration.

## Verify

```sh
npm run check:lines
npm test
npm run build
npm run test:browser
```

The browser suite uses an installed Chrome by default. Set `MUKAEB_TEST_BROWSER=msedge` to use Edge, or `MUKAEB_TEST_ORIGIN` to test an existing build. With the database running, `npm run test:db` checks owner isolation, input validation, and guest reconnects.

## Renderer comparison

Three production-preview runs on Windows with Chrome 158, an RTX 2080 SUPER, a 1280 × 800 viewport, and a customized Traveler. Ready time runs from the menu or view-switch click to the first rendered frames. Frame intervals were sampled during the same 1.45-second walk in each view.

| View | Median ready time | Median frame interval | 95th-percentile frame interval |
| --- | ---: | ---: | ---: |
| 2.5D first entry | 1.34 s | 16.7 ms | 16.8 ms |
| 3D first switch | 0.36 s | 16.7 ms | 16.8 ms |
| 2.5D return with cached sprites | 0.16 s |  |  |

The 2.5D view spends time baking directional sprites on first entry. The first 3D switch reuses code loaded by the title and 2.5D view. The camera makes the courtyard easier to survey in 2.5D, while full 3D shows the avatar and sandstone structures at a closer perspective with real depth. These timings describe one small scene on one desktop GPU.

## Design and future systems

The Academy's procedural Three.js rig drives the live creator. The 2.5D trial bakes the same rig into directional Pixi sprites. The 3D trial uses native `@pixi/3d` beta meshes and mirrors the rig's geometry, transformations, and canvas textures. Both views read the same simulation, which commits pickups and placement independently of rendering. Both playground views use WebGL 2. The creator has an appearance-aware fallback when WebGL is unavailable.

The playground currently runs one local quest with scripted dialogue. A multiplayer module can move world commands and state transitions into authoritative reducers, sharing nearby world state through region-scoped subscriptions. AI agents can propose dialogue and game intents through a separate service. Server rules should validate those intents and own any inventory, currency, or settlement changes.

## Animation pack

Open **Animation Preview** from the title menu to explore 81 sword, spell, traversal, and interaction animations with your saved character in either view. The [animation pack guide](assets/mukaeb-animations/README.md) links the sprite sheets and illustrated movement boards and explains how to regenerate and use them.

## Integration Lab

Run `npm run dev:lab`, create or load a Mukaeb, and open **Integration Lab**. Walk with the usual controls and press **E** to open each station. Switch between **2.5D** and **3D Beta** without resetting an interaction. The default fixture mode works without wallets or network credentials. [Integration Lab setup](docs/integration-lab.md)
