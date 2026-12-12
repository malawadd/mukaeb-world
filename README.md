# Mukaeb World

Create a Mukaeb and explore Saltglass Gate, a short adventure in a cube-built desert courtyard. Use the same saved character in the overhead 2.5D view and the full 3D view. Switch views during play to keep your place and compare the two implementations side by side.

## Windscar Basin

Choose **Free Roam** after saving a Mukaeb. Ride the horse, drive the wagon, or board the passenger cart at a stop. Head northeast through Canyon Crossing for Amber Cistern, or take the switchbacks toward Windscar Ridge. Move with **WASD** or the arrows, hold **Shift** to run or gallop, and press **E** to interact. Use **F** to deploy the windframe, **Space** to ascend, and **C** to descend. Press **J** to swing the sword in the cistern. Touch controls follow your current mode.

Drag to orbit in 3D, scroll or pinch to zoom in either view, and press **Home** to recenter. **Q/R**, **Page Up/Page Down**, and **+/-** give you keyboard camera controls. Open **View & sound** to mute the basin, reduce motion, or try a longer detail range under **Experimental**.

Watch Nima load Bram's shuttle near the court, or carry the spare supply crate to the loading rack yourself. The shuttle carries it to Canyon Crossing, where a porter takes it to Iris at Amber Cistern. Work and lighting follow the eight-minute basin day.

Follow roadside fires, pennants and tracks to find wildlife, short stories and activities. Open **Field Journal** to review what you have found this visit. Use **1–6** to choose an offensive spell and **K** to cast. The spell selector and **Cast** button are also available on touch. Try all six at Spellcraft Yard west of the court. [Fieldwork notes and measurements](docs/windscar-fieldwork.md)

Open **Performance** to select a seeded load and measure both views while keeping your free-roam position. The [environment build notes](docs/windscar-environment.md) include the concepts, before-and-after captures, and hardware results.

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

The browser suite uses an installed Chrome by default. Set `MUKAEB_TEST_BROWSER=msedge` to use Edge, `MUKAEB_TEST_ORIGIN` to test an existing build, or `MUKAEB_TEST_HARDWARE=1` to use the browser's hardware rendering configuration. With the database running, `npm run test:db` checks owner isolation, input validation, and guest reconnects.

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

Saltglass Gate and Windscar Basin run local simulations with scripted dialogue. A multiplayer module can move world commands and state transitions into authoritative reducers, sharing nearby world state through region-scoped subscriptions. AI agents can propose dialogue and game intents through a separate service. Server rules should validate those intents and own any inventory, currency, or settlement changes.

## Animation pack

Open **Animation Preview** from the title menu to explore 81 sword, spell, traversal, and interaction animations with your saved character in either view. The [animation pack guide](assets/mukaeb-animations/README.md) links the sprite sheets and illustrated movement boards and explains how to regenerate and use them.

The **VFX** tab adds 54 spell, attack, and adventure effect studies with outcomes and frame cues. See the [VFX guide](assets/vfx/README.md) for the transparent sprite sheets and export workflow.

**Textures** opens 20 animated dioramas with a repeatable material tile for each. **Hand Gear** shows the saved character wearing seven designs alongside the original round hands. Choose **Attack** or **Special**, then switch designs to compare the same kind of move. Try **Star cannon → Supernova** at quarter speed. See the [preview controls](docs/world-graphics.md#previewing-materials-and-hand-gear) and [texture and VFX authoring guide](docs/texture-and-vfx-guide.md).

The **Combat Motion** tab compares four reach styles across 60 solo moves and nine staged encounters. See the [combat motion guide](docs/combat-motion.md) for the controls, research, and pose breakdowns.

## Integration Lab

Run `npm run dev:lab`, create or load a Mukaeb, and open **Integration Lab**. Walk with the usual controls and press **E** to open each station. Switch between **2.5D** and **3D Beta** without resetting an interaction. The default fixture mode works without wallets or network credentials. [Integration Lab setup](docs/integration-lab.md)

## Caravan Exchange

Press **G** for **Market movements**. In Practice the towns mine, ship, buy and craft while the server runs, even when nobody is playing. Follow a shipment under **Supply routes**, visit its source, or compete for a delivery at your own stall. [Windscar supply chains and price changes](docs/world-economy.md)

Explore four trading courts, hire and dress a stall clerk, and use **Market** in the HUD to follow goods from seller to buyer. The registrar opens additional six-pitch wards as demand grows. [Player guide, market rules and design references](docs/exchange-wards-and-trade.md)

At your stall, open **Treasury**, fund the vault, use shelf prices and review your limits. Then hire a clerk and choose **Restock everything**, **Buy useful goods** or **Maximize profit**. Confirm with **Start goal**. [Trading rules and clerk decisions](docs/clerk-strategies.md) · [Street art and the fittings preview](docs/windscar-market-art.md)

On the `npm run dev:lab` title screen (port 5220 by default), choose **Caravan Exchange** beside **Play Game**. Your saved Mukaeb comes with you. First-time visitors get the default Mukaeb. Visit the **Traders Guild** beside the Town Bank to license a stall, give its clerk a mandate, and check stock, funded demand, or recent trades. Practice is playable without a wallet. Testnet uses wallet-signed settlements on Sepolia, a Hedera procurement worker on SaucerSwap, and a separate Base Sepolia budget for paid freight quotes. [Caravan Exchange setup](docs/caravan-exchange.md) · [Traders Guild walkthrough and operator setup](docs/traders-guild.md)
