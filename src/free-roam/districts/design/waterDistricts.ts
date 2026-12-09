import { spillwayLookout, westSpringBounds } from '../../sim/westSpringRoutes';
import type { DistrictDesign, DistrictVariant } from '../model';

const canyonSurface: DistrictVariant = {
  label: 'Two water routes',
  stages: [
    {
      id: 'read-inlet', station: 'water-counter', goal: 'Put the aqueduct back into service',
      read: ({ changed }) => changed
        ? 'Amber float. The head is high. The bypass can feed the public trough, or bleed the upper valve before restoring workshop pressure.'
        : 'Teal float. The head is steady. The public bypass is the shortest round, while the upper valve can supply the workshops.',
      choices: [
        { id: 'take-bypass', label: 'Take the lower service walk', outcome: () => ({
          next: 'open-bypass', message: 'Follow the shallow channel under the bridge to the low intake.', facts: { allocation: 'trough' },
        }) },
        { id: 'take-bridge', label: 'Take the upper service bridge', outcome: () => ({
          next: 'balance-valve', message: 'Follow the road east to the broad service ramp. Read the float again on the terrace.', facts: { allocation: 'workshops' },
        }) },
      ],
    },
    {
      id: 'open-bypass', station: 'low-bypass', goal: 'Route water to the public trough',
      read: ({ changed }) => changed
        ? 'The pond is backing up. The narrow screen strains at high head. Open the wider gate and send the surge to the trough.'
        : 'The pond sits below the brass line. The narrow screen will hold the steady flow and keep the sand out.',
      choices: [
        { id: 'wide-gate', label: 'Open the wide bypass', outcome: ({ changed }) => changed
          ? { next: 'dispatch-water', message: 'The overflow rushes into the public trough.', facts: { flow: 'bypass', grade: 'regular', units: 2 } }
          : { next: 'open-bypass', message: 'You hear sand scrape the pipe. Close the wide gate and use the narrow screen.', mistake: true } },
        { id: 'narrow-gate', label: 'Open the narrow screen', outcome: ({ changed }) => changed
          ? { next: 'open-bypass', message: 'The screen shudders against the high head. Close it and open the wider gate.', mistake: true }
          : { next: 'dispatch-water', message: 'Clear water reaches the public trough.', facts: { flow: 'bypass', grade: 'regular', units: 3 } } },
      ],
    },
    {
      id: 'balance-valve', station: 'upper-valve', goal: 'Hold workshop pressure at the upper turnout',
      read: ({ changed }) => changed ? 'The float is on the amber line. Bleed before opening the main valve.'
        : 'The float is on the teal line. Opening the main valve will hold workshop pressure.',
      choices: [
        { id: 'bleed-first', label: 'Bleed the upper valve', outcome: ({ changed }) => changed
          ? { message: 'The float drops to teal. The upper branch can feed the workshops.', facts: { flow: 'full', grade: 'refined', units: 3 } }
          : { next: 'balance-valve', message: 'The head drops below the marked line. Close the bleed and use the main valve.', mistake: true } },
        { id: 'set-main', label: 'Open the main valve', outcome: ({ changed }) => changed
          ? { next: 'balance-valve', message: 'The upper pipe rattles. Close the main line and bleed off the surge.', mistake: true }
          : { message: 'The upper branch holds steady workshop pressure.', facts: { flow: 'full', grade: 'refined', units: 2 } } },
      ],
    },
    {
      id: 'dispatch-water', station: 'dispatch-rack', goal: 'Record the water delivery',
      read: ({ facts }) => facts.flow === 'full' ? 'The high branch is running. Workshop seals are ready at the rack.'
        : 'The public trough is running. The porters are counting the domestic allotments.',
      choices: [{ id: 'seal-water-run', label: 'Seal the water manifest', outcome: () => ({
        finish: true, message: 'The water allotment is reserved for the market.', facts: { good: 'cistern-water' },
      }) }],
    },
  ],
};

const canyonUnderground: DistrictVariant = {
  label: 'Relief or restoration',
  stages: [
    {
      id: 'read-outfall', station: 'water-counter', goal: 'Decide how to restore supply',
      read: ({ changed }) => changed
        ? 'Fresh grit is reaching the lower chamber. The relief gate will supply one allotment. Behind the brittle gate, the headworks can still send a refined load.'
        : 'The lower chamber has settled. The relief gate can send two allotments. Recovering the trapped pressure behind the brittle gate will supply the workshops.',
      choices: [
        { id: 'serve-trough', label: 'Restore the public trough from outside', outcome: () => ({
          next: 'open-relief', message: 'Stay on the ground level and follow the channel marks to the bypass.', facts: { allocation: 'trough' },
        }) },
        { id: 'clear-vault', label: 'Clear the cistern for the workshops', outcome: () => ({
          next: 'restore-sump', message: 'Follow the road to Amber Cistern. Use your sword on the brittle gate, then inspect the inner sump.', facts: { allocation: 'workshops' },
        }) },
      ],
    },
    {
      id: 'open-relief', station: 'low-bypass', goal: 'Set the independent relief gate',
      read: 'The public channel is separate from the workshop return. Opening it keeps the works supplied while the vault is closed.',
      choices: [{ id: 'set-relief', label: 'Open the public relief channel', outcome: ({ changed }) => ({
        next: 'log-outfall', message: 'The public channel starts running.', facts: { flow: 'bypass', grade: 'regular', units: changed ? 1 : 2 },
      }) }],
    },
    {
      id: 'restore-sump', station: 'inner-sump', goal: 'Restore the pressure behind the cistern gate', requires: 'cistern-barrier',
      read: ({ changed }) => changed ? 'Fresh grit rides on the upper drain. Flush the silt out before sending water uphill.'
        : 'The grit has settled into the sump. Close the purge and prime the high return to keep the pressure.',
      choices: [
        { id: 'purge-silt', label: 'Flush the silt into the sump', outcome: ({ changed }) => changed
          ? { message: 'The upper drain clears and the workshop return picks up.', facts: { flow: 'full', grade: 'refined', units: 2 } }
          : { next: 'restore-sump', message: 'The flow weakens as you dump the settled chamber. Close the purge and prime the return.', mistake: true } },
        { id: 'prime-return', label: 'Prime the high return', outcome: ({ changed }) => changed
          ? { next: 'restore-sump', message: 'Grit blocks the return. Open the purge before trying the pump again.', mistake: true }
          : { message: 'The pump holds the settled water at full head.', facts: { flow: 'full', grade: 'refined', units: 3 } } },
      ],
    },
    {
      id: 'log-outfall', station: 'dispatch-rack', goal: 'Record the restored water service',
      read: 'The dispatch clerk can release the allotment after you log the restored channel.',
      choices: [{ id: 'record-outfall', label: 'Log the restored service', outcome: () => ({
        finish: true, message: 'Iris stamps the water manifest for the market.', facts: { good: 'cistern-water' },
      }) }],
    },
  ],
};

const springAllocation: DistrictVariant = {
  label: 'The next water share',
  stages: [
    {
      id: 'choose-beds', station: 'share-board', goal: 'Pick a crop for the next market crate',
      read: ({ changed }) => changed
        ? 'Dry shift. Kitchen beds tolerate a short draw. The orchard earns a finer grade, but the fruit must be kept damp during picking.'
        : 'Wet shift. The kitchen beds yield several bunches. Orchard fruit is slower to pick and sells as a finer grade.',
      choices: [
        { id: 'kitchen-share', label: 'Water the kitchen beds', outcome: () => ({
          next: 'water-kitchen', message: 'Follow the teal-edged path to the right of the ramp. The kitchen gate sits beside the dry stone channel.', facts: { allocation: 'kitchen' },
        }) },
        { id: 'orchard-share', label: 'Water the upper orchard', outcome: () => ({
          next: 'water-orchard', message: 'Follow the wide stone lane up the red ramp. The orchard headgate is at the top beside the upper channel.', facts: { allocation: 'orchard' },
        }) },
      ],
    },
    {
      id: 'water-kitchen', station: 'kitchen-gate', goal: 'Send a measured draw to the kitchen beds',
      read: ({ changed }) => changed ? 'The reed screen is exposed. A short draw wets the roots without draining the pond.'
        : 'Water covers the reed screen. A longer draw can fill the full row.',
      choices: [
        { id: 'short-draw', label: 'Open for a short draw', outcome: ({ changed }) => changed
          ? { next: 'pack-harvest', message: 'A neat trickle reaches the roots. Two bunches are ready.', facts: { flow: 'kitchen', grade: 'regular', units: 2 } }
          : { next: 'water-kitchen', message: 'Only the first row is wet. Finish with a longer draw for this shift.', mistake: true } },
        { id: 'long-draw', label: 'Open for a full draw', outcome: ({ changed }) => changed
          ? { next: 'water-kitchen', message: 'The pond level falls under the screen. Reset and use a short draw.', mistake: true }
          : { next: 'pack-harvest', message: 'The full row brightens. Four bunches are ready.', facts: { flow: 'kitchen', grade: 'regular', units: 4 } } },
      ],
    },
    {
      id: 'water-orchard', station: 'head-gate', goal: 'Open the orchard line',
      read: 'The headgate spills into the terraced fruit beds. Close it after the basin fills, then stand at the picking bench.',
      choices: [{ id: 'prime-orchard', label: 'Open the orchard supply', outcome: () => ({
        next: 'pick-orchard', message: 'Water reaches the fruit rows.', facts: { flow: 'orchard' },
      }) }],
    },
    {
      id: 'pick-orchard', station: 'orchard-bench', goal: 'Pick the orchard fruit',
      read: ({ changed }) => changed ? 'The cloth is dry and the fruit skins are warm. Dampen the crate lining before picking.'
        : 'The lining is damp and the fruit is cool. The crates are ready for picking.',
      choices: [
        { id: 'dampen-lining', label: 'Dampen the crate lining and pick', outcome: ({ changed }) => changed
          ? { message: 'The cool crate holds one fine harvest.', facts: { grade: 'refined', units: 1 } }
          : { next: 'pick-orchard', message: 'The lining is already damp. Extra water bruises the skins, so pick straight into it.', mistake: true } },
        { id: 'pick-fruit', label: 'Pick into the waiting crate', outcome: ({ changed }) => changed
          ? { next: 'pick-orchard', message: 'The first fruit wilts in the warm crate. Dampen the lining before trying again.', mistake: true }
          : { message: 'Two fine orchard bundles are ready.', facts: { grade: 'refined', units: 2 } } },
      ],
    },
    {
      id: 'pack-harvest', station: 'produce-rack', goal: 'Pack the harvest for market',
      read: ({ facts }) => facts.allocation === 'orchard' ? 'Use the padded crate for orchard fruit.' : 'Tie the kitchen bundles at the packing rack.',
      choices: [{ id: 'pack-case', label: 'Pack and mark the crate', outcome: () => ({
        finish: true, message: 'The grower reserves the crate for the market.', facts: { good: 'spring-produce' },
      }) }],
    },
  ],
};

const springRotation: DistrictVariant = {
  label: 'The growers’ rotation',
  stages: [
    {
      id: 'read-rotation', station: 'share-board', goal: 'Set a water rotation for the growers',
      read: ({ changed }) => changed
        ? 'The kitchen plants are thirsty and the fruit is underripe. Split the shift to give both beds some water, or concentrate on mature fruit at the upper roots.'
        : 'Both beds are ready. A split shift gives mixed crates. Concentrating on the orchard gives a finer, smaller harvest.',
      choices: [
        { id: 'share-shift', label: 'Split the water between both terraces', outcome: () => ({
          next: 'start-share', message: 'Start at the lower gate, then use the ramp to release the reserved water upstairs.', facts: { allocation: 'shared' },
        }) },
        { id: 'orchard-shift', label: 'Concentrate water on the orchard', outcome: () => ({
          next: 'hold-orchard', message: 'Use the high ramp and choose which orchard line to prime.', facts: { allocation: 'orchard' },
        }) },
      ],
    },
    {
      id: 'start-share', station: 'kitchen-gate', goal: 'Water the first row and reserve the second share',
      read: 'Water on this side reaches the kitchen roots first. A half-open gate reserves the orchard share.',
      choices: [{ id: 'reserve-half', label: 'Open halfway and reserve the second share', outcome: () => ({
        message: 'The kitchen row drinks. Bring the second share up to the orchard.', facts: { flow: 'kitchen' },
      }) }],
    },
    {
      id: 'finish-share', station: 'head-gate', goal: 'Release the orchard share',
      read: 'The orchard line is ready for the half share from the lower basin.',
      choices: [{ id: 'release-half', label: 'Release the reserved water', outcome: ({ changed }) => ({
        next: 'stamp-crate', message: 'Both terraces are watered. The grower sets out mixed crates.', facts: { flow: 'shared', grade: 'regular', units: changed ? 2 : 4 },
      }) }],
    },
    {
      id: 'hold-orchard', station: 'head-gate', goal: 'Prime the orchard line',
      read: ({ changed }) => changed ? 'Only the deep-rooted trees at the far end have mature fruit. Open the dark-root pipe.'
        : 'The whole orchard is ripe and the trunk line can handle the full draw.',
      choices: [
        { id: 'deep-roots', label: 'Open the dark-root pipe', outcome: ({ changed }) => changed
          ? { message: 'Only the finest ripe row drinks.', facts: { flow: 'orchard', grade: 'refined', units: 1 } }
          : { next: 'hold-orchard', message: 'The other trees are ripe as well. The trunk can carry the whole shift.', mistake: true } },
        { id: 'trunk-line', label: 'Open the trunk line', outcome: ({ changed }) => changed
          ? { next: 'hold-orchard', message: 'Water spills into the unripe rows. Use the dark-root pipe for this shift.', mistake: true }
          : { message: 'The full orchard drinks while the fruit is ripe.', facts: { flow: 'orchard', grade: 'refined', units: 3 } } },
      ],
    },
    {
      id: 'stamp-crate', station: 'produce-rack', goal: 'Finish the rotation and dispatch the crop',
      read: ({ facts }) => facts.allocation === 'shared' ? 'Both crops went into the mixed crate.' : 'The finer orchard crate is padded and sealed.',
      choices: [{ id: 'stamp-harvest', label: 'Stamp the grower’s crate', outcome: () => ({
        finish: true, message: 'The growers’ rotation is on the ledger. The crop is reserved for the market.', facts: { good: 'spring-produce' },
      }) }],
    },
  ],
};

export const waterDistricts: readonly DistrictDesign[] = [
  {
    id: 'canyon', title: 'Canyon Crossing & Amber Cistern',
    brief: 'Follow the low channel under the arches or climb above it to return water to the workshops.',
    contribution: 'Supplies domestic water and workshop allotments.',
    start: { x: 32, z: -30, yaw: -1.95 }, bounds: { west: 9, east: 59, north: -58, south: -20 },
    route: [{ x: 32, z: -30 }, { x: 27.2, z: -32 }, { x: 25.8, z: -35.7 },
      { x: 26.3, z: -37.9 }, { x: 28, z: -39 }, { x: 35, z: -46 }, { x: 43, z: -47.5 }],
    variants: [canyonSurface, canyonUnderground],
    stations: [
      { id: 'water-counter', label: 'Water share counter', x: 27.2, z: -32, visual: 'desk' },
      { id: 'low-bypass', label: 'Lower relief channel', x: 25.8, z: -35.7, visual: 'gauge',
        approach: 'Look for the blue trough on the south side of the bridge. Reach the gate from the water counter side.' },
      { id: 'upper-valve', label: 'Upper workshop turnout', x: 34.5, z: -35.7, y: 10.8, visual: 'gauge' },
      { id: 'inner-sump', label: 'Amber Cistern sump', x: -2.8, z: -6.3, y: 0, zone: 'cistern', visual: 'gauge' },
      { id: 'dispatch-rack', label: 'Water dispatch rack', x: 35.6, z: -31.7, visual: 'rack',
        approach: 'Return to the water counter’s road, then head east to the sheltered jars.' },
      { id: 'arch-mark', label: 'Keystone trail mark', x: 26.3, z: -37.9, visual: 'beacon' },
      { id: 'old-aqueduct', label: 'Old aqueduct tally', x: 23, z: -35.7, y: 10.8, visual: 'desk' },
    ],
    crew: [
      { id: 'canyon-hana', name: 'Hana', station: 'water-counter', alternate: 'dispatch-rack', trade: 'records the head and seals dispatch allotments' },
      { id: 'canyon-farah', name: 'Farah', station: 'low-bypass', alternate: 'arch-mark', trade: 'maintains the relief gate and scrapes grit from the screen' },
      { id: 'canyon-yamin', name: 'Yamin', station: 'upper-valve', alternate: 'old-aqueduct', trade: 'keeps the turnout steady and updates the bridge tally' },
    ],
    discoveries: [
      { id: 'canyon-keystone-mark', station: 'arch-mark', label: 'A road underneath the bridge', text: 'The chipped tally points toward the cistern door. The service trail runs beneath the working arches.' },
      { id: 'canyon-old-tally', station: 'old-aqueduct', label: 'A bridge made for more than walking', text: 'Two tally grooves counted the public share and the pressure needed at the workshops.' },
    ],
  },
  {
    id: 'spring', title: 'West Spring', brief: 'Follow the hillside waterworks from the growers’ yard to the kitchen beds or the upper orchard. Open a channel and pack the crop it waters.',
    contribution: 'Supplies kitchen bunches and padded crates of orchard fruit.',
    start: { x: -128, z: 111, yaw: Math.PI }, bounds: westSpringBounds,
    route: [{ x: -128, z: 111 }, { x: -128, z: 107 }, { x: -125.5, z: 105.2 },
      { x: -125.4, z: 101.9 }, { x: -125, z: 98 }, { x: -125, z: 96 }],
    variants: [springAllocation, springRotation],
    stations: [
      { id: 'share-board', label: 'Growers’ water board', x: -128, z: 108.8, visual: 'desk' },
      { id: 'kitchen-gate', label: 'Kitchen bed intake', x: -125, z: 96, visual: 'bed' },
      { id: 'head-gate', label: 'Terrace headgate', x: -128, z: 91, y: 27.2, visual: 'gauge' },
      { id: 'orchard-bench', label: 'Orchard picking bench', x: -129.8, z: 92.7, y: 27.2, visual: 'bed' },
      { id: 'produce-rack', label: 'Growers’ packing rack', x: -126.35, z: 109.4, visual: 'rack' },
      { id: 'seed-record', label: 'Rain keeper’s seed note', x: -126.5, z: 89.5, y: 27.2, visual: 'desk' },
      { id: 'switchback-marker', label: 'Old pack road milestone', x: -137, z: 113, visual: 'beacon' },
      { id: 'spillway-overlook', label: 'Spillway lookout', ...spillwayLookout, visual: 'vane' },
    ],
    crew: [
      { id: 'spring-salma', name: 'Salma', station: 'share-board', alternate: 'produce-rack', trade: 'records spring water shares and stamps harvest crates' },
      { id: 'spring-aman', name: 'Aman', station: 'kitchen-gate', alternate: 'produce-rack', trade: 'clears the reed catch and bundles kitchen produce' },
      { id: 'spring-dima', name: 'Dima', station: 'orchard-bench', alternate: 'seed-record', trade: 'picks fruit and keeps the seed record' },
    ],
    discoveries: [
      { id: 'spring-seed-note', station: 'seed-record', label: 'Seeds saved during the drought', text: 'The grower tied seeds in shade cloth and kept a damp bowl underneath them when the upper spring ran dry.' },
      { id: 'spring-road-mark', station: 'switchback-marker', label: 'A milestone cut at pack height', text: 'The scratch leads around the slope and down toward the basin. Bundled harvests used this sheltered curve.' },
      { id: 'spring-valley-marker', station: 'spillway-overlook', label: 'Read the spillway marker', text: 'The high path stays with the growers. Follow the switchbacks down to the wagon road and the public oasis.' },
    ],
  },
];
