import type { DistrictDesign, DistrictRun, Outcome } from '../model';

const rush = ({ changed }: DistrictRun) => changed ? 'crosswind' : 'courtyard rush';
const fineOrder = ({ changed }: DistrictRun) => changed ? 'clear crystals' : 'coarse curing salt';
const clothRoute = ({ facts }: DistrictRun) => facts.path === 'roof' ? 'court-roof-receiving' : 'court-arcade';
const saltBed = ({ facts }: DistrictRun) => facts.grade === 'fine' ? 'glass-clear-bed' : 'glass-coarse-bed';

const court: DistrictDesign = {
  id: 'court',
  title: 'Caravan Court',
  brief: 'Follow the forebay arcade to Hala’s order board. Reach the roof looms by the marked west ramp.',
  contribution: 'Shade cloth for porters and reinforced covers for outgoing freight.',
  start: { x: -37.1, z: 18.9, yaw: 1.95 },
  bounds: { west: -54, east: 13, north: -10, south: 35 },
  route: [{ x: -37.1, z: 18.9 }, { x: -34.3, z: 17.4 }, { x: -37.1, z: 20.1 }, { x: -39.8, z: 20.1 },
    { x: -39.8, z: 19.2 }, { x: -40, z: 3 }, { x: -24, z: 3 }],
  stations: [
    { id: 'court-board', label: 'Hala’s cloth orders', x: -34.3, z: 17.4, visual: 'desk' },
    { id: 'court-swatch', label: 'Forebay swatch rail', x: -37.5, z: 11.6, visual: 'rack',
      approach: 'Follow the pale stones beside the pool on the ground. Look for four hanging swatches.' },
    { id: 'court-loom', label: 'West roof loom', x: -41, z: 3, y: 5.4, visual: 'rack' },
    { id: 'court-roof-receiving', label: 'East roof canopy frame', x: -24, z: 3, y: 5.4, visual: 'rack' },
    { id: 'court-arcade', label: 'Shaded arcade counter', x: -26.6, z: 10.4, visual: 'desk' },
    { id: 'court-freight-receiving', label: 'Lower freight receiving rack', x: -7.9, z: 33.3, visual: 'rack' },
    { id: 'court-order-shelf', label: 'Order shelves', x: -32.2, z: 17.8, visual: 'rack' },
    { id: 'court-loom-rails', label: 'Roof cloth rail', x: -38.3, z: 3.4, y: 5.4, visual: 'rack' },
    { id: 'court-arcade-stack', label: 'Arcade delivery stack', x: -25.3, z: 12, visual: 'rack' },
  ],
  crew: [
    { id: 'court-cloth-dyer', name: 'Hala · Dyer', station: 'court-board', alternate: 'court-order-shelf', trade: 'Sorting swatches for the next cloth order' },
    { id: 'court-loom-tender', name: 'Layla · Roof tender', station: 'court-loom', alternate: 'court-loom-rails', trade: 'Checking loom tension and knots on the canopy' },
    { id: 'court-arcade-porter', name: 'Sami · Porter', station: 'court-arcade', alternate: 'court-arcade-stack', trade: 'Moving covered orders between the forebay and plaza' },
  ],
  discoveries: [
    { id: 'court-spliced-hem', station: 'court-swatch', label: 'Inspect the patched hem', text: 'The double seam came from a wagon cover. It weighs twice as much as the forebay cloth but takes the wind better.' },
    { id: 'court-colored-lines', station: 'court-loom', label: 'Read the loom marks', text: 'A blue knot sends cloth across the roof bridge. An ochre knot sends the bundle down through the arcade.' },
  ],
  variants: [
    { label: 'Loom order', stages: [
      { id: 'order', station: 'court-board', goal: 'Read Hala’s current work order',
        read: (run) => `The job board calls for cloth during a ${rush(run)}. Open weave uses one skein. A doubled hem uses two but can cross the exposed bridge.`,
        choices: [{ id: 'read', label: 'Take the order', outcome: () => ({ message: 'Choose the cloth and delivery route at the swatch rail.' }) }] },
      { id: 'cloth', station: 'court-swatch', goal: 'Choose a fabric to cut',
        read: 'The loose weave is quick to cut. The heavy hem takes extra yarn and has to go through Layla’s roof loom.',
        choices: [
          { id: 'open', label: 'Cut open weave · 1 skein', outcome: () => ({ next: 'route', facts: { cloth: 'open', yarn: 1 }, message: 'One skein cut. You can carry the light roll straight to the route board.' }) },
          { id: 'doubled', label: 'Cut double hem · 2 skeins', outcome: () => ({ facts: { cloth: 'doubled', yarn: 2 }, message: 'Take both skeins to Layla by the west ramp. The double hem needs the roof loom.' }) },
        ] },
      { id: 'weave', station: 'court-loom', goal: 'Finish the double hem at the roof loom', read: 'Turn the loom twice and bind the windward edge.',
        choices: [{ id: 'weave', label: 'Bind the hem', outcome: () => ({ facts: { hemmed: 1 }, message: 'The reinforced roll is ready. Tag its delivery route at the loom rail.' }) }] },
      { id: 'route', station: ({ facts }) => facts.cloth === 'doubled' ? 'court-loom' : 'court-swatch', goal: 'Pick the route for this roll',
        read: ({ changed }) => changed ? 'A crosswind is lifting loose fabric above the forebay. The arcade is sheltered.' : 'The bridge is calm. The arcade downstairs reaches the busy market counter.',
        choices: [
          { id: 'roof', label: 'Tie a blue tag · roof bridge', outcome: ({ changed, facts }) => changed && facts.cloth === 'open'
            ? { next: 'route', mistake: true, message: 'The loose weave billows at the rail. Retag it for the shaded arcade without cutting a new roll.' }
            : { facts: { path: 'roof' }, message: 'Follow the west ramp and cross the roof bridge to the east frame.' } },
          { id: 'arcade', label: 'Tie an ochre tag · covered arcade', outcome: () => ({ facts: { path: 'arcade' }, message: 'Use the forebay walk for the covered counter.' }) },
        ] },
      { id: 'hang', station: clothRoute, goal: 'Fit the cloth at its receiving frame', read: 'Unroll the fabric and secure the corners to the frame.',
        choices: [{ id: 'hang', label: 'Raise the finished shade', outcome: ({ facts }) => ({ finish: true,
          facts: { awning: facts.cloth === 'doubled' ? 'storm-cover' : 'market-shade', delivered: 1 },
          message: facts.path === 'roof' ? 'The blue roof canopy is open over the crossing.' : 'The ochre awning shades the forebay counter.' }) }] },
    ] },
    { label: 'Awning exchange', stages: [
      { id: 'read', station: 'court-board', goal: 'Read the request from the crews',
        read: ({ changed }) => changed ? 'Wind is spilling over the roof parapet. The upper crew needs a sheltered furling point.' : 'The forecast is mild and the food queue needs shade on the arcade.',
        choices: [{ id: 'accept', label: 'Inspect the rigging', outcome: () => ({ message: 'The swatch rail shows both fittings.' }) }] },
      { id: 'rig', station: 'court-swatch', goal: 'Select the fitting for the request',
        read: 'Two short ties fit the forebay awning. One reefing strap lets the roof crew reduce the exposed cloth in a gust.',
        choices: [
          { id: 'ties', label: 'Tie a forebay runner · 2 ties', outcome: ({ changed }) => changed
            ? { next: 'rig', mistake: true, message: 'The note asks for a roof fitting. Undo the runner and try the reefing strap.' }
            : { facts: { path: 'arcade', rig: 'runner', ties: 2 }, message: 'The runner is ready to fit downstairs.' } },
          { id: 'strap', label: 'Prepare a roof strap · 1 strap', outcome: () => ({ facts: { path: 'roof', rig: 'reefing', straps: 1 }, message: 'Bring the high-wind fitting to the east roof by the bridge.' }) },
        ] },
      { id: 'install', station: clothRoute, goal: 'Install the fitting and test it', read: 'Pull the new fitting once to show the receiving crew how it works.',
        choices: [{ id: 'fit', label: 'Demonstrate the fitting', outcome: ({ facts, changed }) => ({ finish: true,
          facts: { awning: facts.rig === 'runner' ? 'market-shade' : 'storm-cover', fulfilled: facts.rig === 'runner' || changed ? 1 : 0 },
          message: facts.rig === 'runner' ? 'The runner extends shade over the queue.' : 'The roof crew can now furl its sail. The ground queue still needs shade when it is calm.' }) }] },
    ] },
  ],
};

const glasswind: DistrictDesign = {
  id: 'flats',
  title: 'Glasswind Flats',
  brief: 'Follow the pale raised causeway between wet, drying, and ready pans. The east ramp reaches the packing roof.',
  contribution: 'Grade and seal salt crates for East Waystation and Caravan Exchange.',
  start: { x: 69.1, z: 128.8, yaw: 2.6 },
  cart: { x: 76.8, z: 134.3, yaw: 0 },
  bounds: { west: 48, east: 99, north: 104, south: 147 },
  route: [{ x: 69.1, z: 128.8 }, { x: 71, z: 125.6 }, { x: 69.9, z: 119.7 }, { x: 67.4, z: 124.6 },
    { x: 74, z: 131.5 }, { x: 91.6, z: 130.8 }, { x: 91.5, z: 127 }, { x: 77, z: 127 }, { x: 77, z: 126 }],
  stations: [
    { id: 'glass-order', label: 'Deema’s salt board', x: 71, z: 125.6, visual: 'desk' },
    { id: 'glass-coarse-bed', label: 'Coarse crust pan', x: 59.3, z: 123.8, visual: 'bed' },
    { id: 'glass-clear-bed', label: 'Clear crystal pan', x: 63.78, z: 124.4, visual: 'bed' },
    { id: 'glass-sluice', label: 'Bed drain', x: 69.9, z: 119.7, visual: 'gauge' },
    { id: 'glass-sort', label: 'Sorting trays', x: 67.4, z: 124.6, visual: 'rack' },
    { id: 'glass-pack', label: 'Packing terrace', x: 77, z: 126, y: 4.8, visual: 'rack',
      approach: 'Follow the raised pavers east to the foot of the ramp.' },
    { id: 'glass-pack-tags', label: 'Crate marking rail', x: 78.85, z: 125.1, y: 4.8, visual: 'rack' },
    { id: 'glass-dock', label: 'Ready freight rack', x: 79.8, z: 135.8, visual: 'rack' },
  ],
  crew: [
    { id: 'glass-dryer', name: 'Deema · Salt gatherer', station: 'glass-clear-bed', alternate: 'glass-coarse-bed', trade: 'Checking which salt crusts are ready to scrape' },
    { id: 'glass-grader', name: 'Anwar · Grader', station: 'glass-sort', alternate: 'glass-order', trade: 'Matching samples to curing and crystal orders' },
    { id: 'glass-packer', name: 'Sada · Packer', station: 'glass-pack', alternate: 'glass-pack-tags', trade: 'Reading batch marks and tying crate lids' },
  ],
  discoveries: [
    { id: 'glass-reed-prints', station: 'glass-coarse-bed', label: 'Inspect the reed print', text: 'The brittle coarse crust preserves the shape of the reeds that shaded the pan.' },
    { id: 'glass-waterline', station: 'glass-sluice', label: 'Read the drain line', text: 'The dark wet band rises after the brine turn. Scraping at that height would spoil a clear lot.' },
  ],
  variants: [
    { label: 'Sort and seal', stages: [
      { id: 'order', station: 'glass-order', goal: 'Check the freight order and select a pan', read: (run) => `Next freight wants ${fineOrder(run)}. Coarse crust yields two crates. The clear bed yields one premium crate and needs drainage after a brine turn.`,
        choices: [
          { id: 'coarse', label: 'Take a coarse crust sample · 2 crates', outcome: () => ({ facts: { grade: 'coarse', crates: 2 }, message: 'Follow the inner causeway to the coarse pan.' }) },
          { id: 'fine', label: 'Take a clear crystal sample · 1 crate', outcome: () => ({ facts: { grade: 'fine', crates: 1 }, message: 'Find the clear pan lower on the causeway.' }) },
        ] },
      { id: 'sample', station: saltBed, goal: 'Check the sample at the selected pan',
        read: ({ changed, facts }) => changed && facts.grade === 'fine' && facts.drained !== 1 ? 'The clear pan still has a film of brine. Drain it before scraping.' : 'The crust snaps cleanly. Check its grain in the sorting tray.',
        choices: [
          { id: 'sample', label: 'Scrape a sample', outcome: ({ changed, facts }) => changed && facts.grade === 'fine' && facts.drained !== 1
            ? { next: 'drain', mistake: true, message: 'The scrape leaves a wet streak. Open the bed drain before packing.' }
            : { next: 'sort', message: 'The sample is dry. Take it to the sorting trays.' } },
          { id: 'drain', label: 'Check the bed drain first', outcome: () => ({ next: 'drain', message: 'Read the water line from the drain wheel.' }) },
        ] },
      { id: 'drain', station: 'glass-sluice', goal: 'Drain the clear bed before harvesting', read: 'A brief release drops the brine below the crystal lip.',
        choices: [{ id: 'release', label: 'Open the bed drain', outcome: () => ({ next: 'sample', facts: { drained: 1 }, message: 'The water line drops. Return to the pan for a dry sample.' }) }] },
      { id: 'sort', station: 'glass-sort', goal: 'Match the sample to its labeled tray', read: ({ facts }) => facts.grade === 'fine' ? 'Hard translucent tips stay intact in your hand.' : 'The broad, dull flakes crumble with gentle pressure.',
        choices: [
          { id: 'coarse', label: 'Coarse curing tray', outcome: ({ facts }) => facts.grade === 'coarse' ? { message: 'Coarse lot accepted at the tray.' } : { next: 'sort', mistake: true, message: 'Those sharp points belong in the clear crystal tray. Pick the sample up and try again.' } },
          { id: 'fine', label: 'Clear crystal tray', outcome: ({ facts }) => facts.grade === 'fine' ? { message: 'Premium sample accepted at the tray.' } : { next: 'sort', mistake: true, message: 'These soft flakes are curing salt. Move them to the coarse tray.' } },
        ] },
      { id: 'pack', station: 'glass-pack', goal: 'Tie the graded lot at the packing roof', read: 'Reach the roof by the ramp at the east end. Tie the grade marker to the lid.',
        choices: [{ id: 'seal', label: 'Seal the lot', outcome: () => ({ facts: { sealed: 1 }, message: 'The crate is sealed. Follow the road down to the marked freight rack.' }) }] },
      { id: 'dispatch', station: 'glass-dock', goal: 'Put the salt on the outgoing rack', read: 'The dock marker lists the next trip through East Waystation.',
        choices: [{ id: 'dispatch', label: 'Mark the lot ready', outcome: ({ changed, facts }) => ({ finish: true, facts: { item: 'salt-crate',
          fulfilled: (facts.grade === 'fine') === changed ? 1 : 0 }, message: (facts.grade === 'fine') === changed
          ? 'The marked lot fills today’s freight order.' : 'The lot is ready for spot freight. Today’s buyer still needs the other grade.' }) }] },
    ] },
    { label: 'Pan rotation', stages: [
      { id: 'read', station: 'glass-order', goal: 'Read which pans have already taken brine',
        read: ({ changed }) => changed ? 'Yesterday’s release filled the clear pan last. Its crystals are still wet.' : 'The clear pan has dried and the coarse bed needs its next brine turn.',
        choices: [{ id: 'take', label: 'Take the sluice tally', outcome: () => ({ message: 'Check both outlets at the sluice.' }) }] },
      { id: 'gate', station: 'glass-sluice', goal: 'Direct the next water turn',
        read: 'Coarse crust forms after a fresh turn. The clear bed takes the remainder only after the standing brine drains.',
        choices: [
          { id: 'feed', label: 'Run brine into the coarse pan', outcome: () => ({ facts: { grade: 'coarse', crates: 2, turn: 'filled' }, message: 'The coarse pan fills. Mark a two-crate curing lot at the dock.' }) },
          { id: 'drain', label: 'Drain the crystal reservoir', outcome: ({ changed }): Outcome => changed
            ? { next: 'gate', facts: { waterSettled: 1 }, message: 'The first release clears standing brine. Open the lower crystal gate to bring the bed below the dry line.' }
            : { facts: { grade: 'fine', crates: 1, turn: 'drained' }, message: 'The clear bed is ready for one premium lot.' } },
          { id: 'finish-drain', label: 'Open the lower crystal gate', outcome: ({ facts }) => facts.waterSettled === 1
            ? { facts: { grade: 'fine', crates: 1, turn: 'drained' }, message: 'The lower gate opens and the crystal bed dries.' }
            : { next: 'gate', mistake: true, message: 'Start at the upper crystal release before touching the low gate.' } },
        ] },
      { id: 'record', station: 'glass-dock', goal: 'Record the next output on the dock board', read: 'The tally tells the next crew which lot to load.',
        choices: [{ id: 'record', label: 'Post the pan tally', outcome: ({ facts }) => ({ finish: true, facts: { item: 'salt-crate' },
          message: facts.grade === 'fine' ? 'The dock now lists one premium crystal crate.' : 'The dock now lists two curing-salt crates.' }) }] },
    ] },
  ],
};

const east: DistrictDesign = {
  id: 'east',
  title: 'East Waystation',
  brief: 'Use the signed public lane inside the freight apron. The wagon lane ends at the scale and the north ramp reaches the hoist.',
  contribution: 'Weigh, balance and authorize sealed consignments for the road to Caravan Exchange.',
  start: { x: 68.3, z: 30.6, yaw: 2.48 },
  cart: { x: 76, z: 31.6, yaw: Math.PI },
  bounds: { west: 58, east: 103, north: -4, south: 49 },
  route: [{ x: 68.3, z: 30.6 }, { x: 73, z: 25.5 }, { x: 78, z: 32 }, { x: 76, z: 25 }, { x: 78.2, z: 23 },
    { x: 78.2, z: -.5 }, { x: 75.5, z: -.5 }, { x: 75.5, z: 17 }, { x: 76, z: 18 }],
  stations: [
    { id: 'east-order', label: 'Rima’s freight ledger', x: 73, z: 25.5, visual: 'desk' },
    { id: 'east-loading', label: 'Wagon loading plan', x: 78, z: 32, visual: 'rack' },
    { id: 'east-scale', label: 'Lower weighbridge', x: 76, z: 25, visual: 'scale', ride: 'driver', near: 2.5 },
    { id: 'east-scale-log', label: 'Scale log counter', x: 77.3, z: 26.8, visual: 'desk' },
    { id: 'east-dispatch-office', label: 'Dispatch office apron', x: 73.5, z: 27.4, visual: 'rack' },
    { id: 'east-axle-work', label: 'Axle check bench', x: 79.3, z: 29, visual: 'rack' },
    { id: 'east-hold', label: 'Freight hold rack', x: 79.2, z: 35.8, visual: 'rack' },
    { id: 'east-fast', label: 'Express dispatch post', x: 71.4, z: 32.1, visual: 'desk' },
    { id: 'east-hoist', label: 'Upper hoist manifest', x: 76, z: 18, y: 7.2, visual: 'gauge',
      approach: 'Stay to the right of the upper deck, walk north to the gold flags, then turn back up the ramp.' },
  ],
  crew: [
    { id: 'east-loader', name: 'Rima · Freight loader', station: 'east-loading', alternate: 'east-axle-work', trade: 'Counting axle loads and checking axle limits' },
    { id: 'east-harness-worker', name: 'Omar · Harness mender', station: 'east-hold', alternate: 'east-loading', trade: 'Checking bundles and replacing worn wagon ties' },
    { id: 'east-dispatcher', name: 'Salma · Dispatch clerk', station: 'east-dispatch-office', alternate: 'east-scale-log', trade: 'Matching incoming marks against the signed ledger' },
  ],
  discoveries: [
    { id: 'east-axle-mark', station: 'east-scale-log', label: 'Read the worn scale plate', text: 'The inner notch marks a four-load day. After a rough crossing alert the needle must stay below the three-load scratch.' },
    { id: 'east-rope-tag', station: 'east-hold', label: 'Inspect the spare haul rope', text: 'A knotted loop means the cargo waits under cover for the next scheduled wagon.' },
  ],
  variants: [
    { label: 'Balance the load', stages: [
      { id: 'orders', station: 'east-order', goal: 'Check the road’s weight limit', read: ({ changed }) => changed ? 'Rough stones make today’s safe load 3. Each salt crate weighs 2 and an oil jar weighs 1.' : 'The road takes a load of 4 today. Each salt crate weighs 2 and an oil jar weighs 1.',
        choices: [{ id: 'read', label: 'Take the load slip', outcome: () => ({ message: 'Inspect the loading plan beside the yard.' }) }] },
      { id: 'load', station: 'east-loading', goal: 'Select the cargo and place it in balanced slots', read: 'Two salt crates can share the axle. One salt crate and one oil jar balance with the salt forward. Putting both against the back is unsafe.',
        choices: [
          { id: 'salt', label: 'Stack two salt crates over the axle · weight 4', outcome: () => ({ facts: { freight: 'salt', weight: 4, balanced: 1, crates: 2 }, message: 'Both crates straddle the axle.' }) },
          { id: 'mixed', label: 'Put salt forward and the oil behind · weight 3', outcome: () => ({ facts: { freight: 'mixed', weight: 3, balanced: 1, crates: 1 }, message: 'Mixed freight is supported by both sets of ties.' }) },
          { id: 'rear', label: 'Put both loads against the back · weight 3', outcome: () => ({ facts: { freight: 'mixed', weight: 3, balanced: 0, crates: 1 }, message: 'The rear spring dips. Check it on the scale before dispatch.' }) },
        ] },
      { id: 'weigh', station: 'east-scale', goal: 'Drive the yard cart onto the lower scale and stop', read: ({ facts, changed }) => `Scale reading ${facts.weight}. Safe limit ${changed ? 3 : 4}. ${facts.balanced === 1 ? 'Both ends are level.' : 'The back axle is tipped.'}`,
        choices: [{ id: 'weigh', label: 'Verify the load', outcome: ({ facts, changed }) => facts.balanced !== 1 || Number(facts.weight) > (changed ? 3 : 4)
          ? { next: 'load', mistake: true, message: 'The scale refuses this load. Change the cargo or its position at the plan. The yard holds both crates.' }
          : { facts: { weighed: 1 }, message: 'The axle is clear. Take the load slip up the north ramp for the manifest.' } }] },
      { id: 'seal', station: 'east-hoist', goal: 'Seal the manifest at the upper hoist', read: 'The matching seal lets the crew transfer only the verified load.',
        choices: [{ id: 'seal', label: 'Authorize the verified load', outcome: () => ({ finish: true, facts: { item: 'salt-crate', dispatched: 1 }, message: 'The upper pennant signals a verified load to the Exchange.' }) }] },
    ] },
    { label: 'Dispatch slots', stages: [
      { id: 'read', station: 'east-order', goal: 'Read the current dispatch windows', read: ({ changed }) => changed ? 'The express wagon has space for one crate. The covered evening wagon has space for two.' : 'The express wagon can take two crates now. The covered evening wagon can also take two.',
        choices: [{ id: 'read', label: 'Copy the capacity tally', outcome: () => ({ message: 'Choose the dispatch at the yard rack.' }) }] },
      { id: 'reserve', station: 'east-loading', goal: 'Choose speed or coverage for the lot', read: 'The express run leaves first. The evening wagon takes both crates under cover and records the lot at the hold rack.',
        choices: [
          { id: 'express-small', label: 'Send 1 crate express', outcome: () => ({ facts: { lane: 'express', crates: 1, held: 1 }, message: 'A single slot is reserved. Confirm it at the express post.' }) },
          { id: 'express-both', label: 'Send both crates express', outcome: ({ changed }) => changed ? { next: 'reserve', mistake: true, message: 'There is one open space. Split the lot or book the evening wagon.' }
            : { facts: { lane: 'express', crates: 2 }, message: 'Both express slots are reserved. Confirm at the outgoing post.' } },
          { id: 'covered', label: 'Send both crates under cover', outcome: () => ({ facts: { lane: 'covered', crates: 2 }, message: 'Two covered places are reserved. Confirm at the hold rack.' }) },
        ] },
      { id: 'dispatch', station: ({ facts }) => facts.lane === 'express' ? 'east-fast' : 'east-hold', goal: 'Record the dispatch booking', read: 'Match the lot number to the post before tying its wagon tag.',
        choices: [{ id: 'stamp', label: 'Stamp the booking', outcome: ({ facts }) => ({ finish: true, facts: { item: 'salt-crate', dispatched: 1 },
          message: facts.lane === 'express' ? 'The first wagon takes the reserved amount. Any spare stays at the hold.' : 'Both crates go under cover on the evening run.' }) }] },
    ] },
  ],
};

export const marketDistricts: readonly DistrictDesign[] = [court, glasswind, east];
