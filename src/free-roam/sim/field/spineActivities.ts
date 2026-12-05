import { surfaceHeight } from '../spineSurfaces';
import type { RoamSnapshot } from '../types';
import { fieldPlace } from './places';
import type { FieldActivity, FieldCheckpoint, FieldSite, FieldSiteStyle, FieldStation } from './types';

export type SpineActivityId = 'court-roof-dispatch' | 'canyon-spillway-check' | 'ridge-sky-beacon'
  | 'northwatch-signal-round' | 'east-hoist-manifest' | 'glasswind-salt-load' | 'west-spring-gate';

function site(id: SpineActivityId, name: string, x: number, z: number, style: FieldSiteStyle, summary: string): FieldSite {
  return { id, name, ...fieldPlace(x, z), style, summary };
}

function heightOn(support: string, x: number, z: number) {
  const height = surfaceHeight(support, x, z);
  if (height === undefined) throw new Error(`Field activity lies outside its support: ${support}`);
  return height;
}

function station(x: number, z: number, label: string, hint: string, confirmation: string, support?: string): FieldStation {
  const point = fieldPlace(x, z);
  return { ...point, y: support ? heightOn(support, x, z) : point.y, label, hint, confirmation };
}

function landing(support: string, x: number, z: number, radius: number): FieldCheckpoint {
  return { x, z, y: heightOn(support, x, z), radius, landing: true };
}

function route(id: SpineActivityId, name: string, instructions: string, completion: string,
  stations: readonly FieldStation[]): FieldActivity {
  return { id, siteId: id, name, mode: 'route', limit: null, instructions, completion, stations };
}

export const SPINE_SITES: readonly FieldSite[] = [
  site('court-roof-dispatch', 'Roof Dispatch Desk', -27, 10, 'yard', 'Ribbon spools carry market orders to the two roof crews.'),
  site('canyon-spillway-check', 'Spillway Inspection Post', 27.2, -32, 'well', 'The gauges keep Amber Cistern’s workers told where the water is going.'),
  site('ridge-sky-beacon', 'Sky Beacon Board', 106, -129, 'vane', 'Two rocky perches carry the sky route between the ridge’s brass weather rings.'),
  site('northwatch-signal-round', 'Northwatch Relay Desk', -124, -89, 'lamp', 'A keeper’s instructions connect the low flag, the high shelf, and the signal lamp.'),
  site('east-hoist-manifest', 'East Freight Ledger', 73, 25.5, 'cart', 'A hoist crew weighs cargo before joining the wagon route at the waystation.'),
  site('glasswind-salt-load', 'Glasswind Loading Desk', 71, 125.6, 'salt', 'The salt works pack the dry squares separately from the wet pans.'),
  site('west-spring-gate', 'West Spring Intake', -124, 98, 'spring', 'Ordered gates keep spring water flowing to the raised seed beds.'),
];

export const SPINE_ACTIVITIES: readonly FieldActivity[] = [
  route('court-roof-dispatch', 'Roof Dispatch', 'Bring the ribbon spool from the lane to the east roof, check the wind, then cross to the cloth loft.',
    'The west roof unfurls its dispatch banners. The cloth crew has a wind report.', [
      station(-24, 10, 'Take the ribbon spool', 'Collect the ribbon spool by the lane foot', 'The colors on the spool ask for a wind reading from the east roof.'),
      station(-24, 3, 'Read the east windsock', 'Use the west stair and roof bridge, or land on the east roof', 'The wind is steady. Take the report across the roof bridge.', 'court-roof-east'),
      station(-40, 3, 'Hang the roof dispatch', 'Cross the roof bridge to the west dispatch rail', 'The report is posted.', 'court-roof-west'),
    ]),
  route('canyon-spillway-check', 'Spillway Check', 'Bring the matching seal from the lower gauge to the bridge wheel, then open the upper turnout.',
    'The spillway gate opens. Water tumbles beneath the bridge toward Amber Cistern.', [
      station(25.8, -35.7, 'Take the water seal from the gauge', 'Look under the skybridge for the seal at the lower gauge', 'The intake is full. Bring the seal to the wheel above the channel.'),
      station(23, -35.7, 'Fit the seal to the upper wheel', 'Reach the wheel on the skybridge', 'The seal matches. Inspect the turnout on the east terrace.', 'canyon-skybridge'),
      station(34.5, -35.7, 'Open the cistern turnout', 'Follow the skybridge east to the cistern turnout', 'The water is moving.', 'canyon-upper'),
    ]),
  {
    id: 'ridge-sky-beacon', siteId: 'ridge-sky-beacon', name: 'Sky Beacon Run', mode: 'flight', limit: 64,
    instructions: 'Fly through the brass rings, land briefly on the midway roost, then finish on the high perch.',
    completion: 'The high beacon is lit. Both cliff roosts now mark the sky route.',
    gates: [
      { x: 104, y: 46, z: -133, radius: 3.6 }, { x: 101, y: 53, z: -141, radius: 3.4 },
      landing('ridge-mid-roost', 99, -146, 2.3),
      { x: 112, y: 57.5, z: -147, radius: 4.3 }, { x: 125, y: 63, z: -154, radius: 4.6 },
      landing('ridge-high-roost', 140, -148, 2.8),
    ],
  },
  route('northwatch-signal-round', 'Northwatch Signal Round', 'Look for the lee path from Northwatch Tracks, match the flag to the shelf bearing, then raise the signal.',
    'A bright signal shines from Northwatch. Crews can find the pass after dusk.', [
      station(-122.5, -92, 'Read the low relay flag', 'Find the low flag below the Northwatch shelf', 'The hare tracks favor the same lee-side path as the low flag.'),
      station(-128, -97, 'Sight the north bearing', 'Reach the looking frame on the Northwatch shelf', 'The shelf and low flag now point together.', 'northwatch-shelf'),
      station(-130.2, -95.5, 'Raise the Northwatch signal', 'Follow the rail to the signal at the far end of the shelf', 'The pass has its signal.', 'northwatch-shelf'),
    ]),
  route('east-hoist-manifest', 'Hoist Manifest', 'Park your cart beside the lower scale. Weigh it, set the hoist, and stamp the upper manifest.',
    'The hoist is cleared for freight. The upper pennant tells crews where to unload.', [
      { ...station(76, 25, 'Weigh the east freight', 'Leave your cart beside the scale in the lower yard', 'The cart is within the hoist’s limit.'), requiresCart: true },
      station(76, 18, 'Set the hoist stop', 'Use the loading approach to the upper hoist wheels', 'The lower and upper scale readings agree.', 'east-hoist'),
      station(78, 20, 'Stamp the hoist manifest', 'Take the reading to the upper manifest desk', 'The crate is cleared.', 'east-hoist'),
    ]),
  route('glasswind-salt-load', 'Glasswind Salt Load', 'Sample a dry bed, seal a crate on the terrace, and flag the next freight load.',
    'The loading flag is up. Glasswind’s freight crew can see the dry salt batch is ready.', [
      station(73, 123, 'Test the dry salt', 'Look for the dry bed on the west edge of the packing terrace', 'The grains are dry enough to pack.'),
      station(77, 126, 'Seal the dry salt crate', 'Follow the terrace approach to the packing table', 'The lid is tied. Mark the batch for the next freight trip.', 'glasswind-terrace'),
      station(79, 127.8, 'Raise the salt loading flag', 'Mark the load at the south edge of the upper terrace', 'The dry batch is marked.', 'glasswind-terrace'),
    ]),
  route('west-spring-gate', 'West Spring Gate', 'Clear the reed catch, then open the head gate and send water to the raised beds.',
    'The spring runs into the seed beds. The upper garden has water again.', [
      station(-125, 96, 'Clear the reed catch', 'Find the intake screen below the garden', 'The screen is clear. Reach the head gate on the spring deck.'),
      station(-128, 91, 'Open the spring head gate', 'Climb the spring approach or land on the upper deck', 'Water has reached the upper channels.', 'west-spring-deck'),
      station(-129.8, 92.7, 'Release water to the beds', 'Follow the wet channel to the seed-bed turnout', 'The seedlings have water.', 'west-spring-deck'),
    ]),
];

export function spineCompleted(world: Pick<RoamSnapshot, 'field'>, id: SpineActivityId) {
  return world.field.bestTimes[id] !== undefined;
}

export function spineCarriedToken(world: Pick<RoamSnapshot, 'field'>) {
  const trial = world.field.activeTrial;
  if (!trial || trial.nextGate === 0) return null;
  if (trial.id === 'court-roof-dispatch') return 'ribbon-spool';
  if (trial.id === 'canyon-spillway-check' && trial.nextGate === 1) return 'water-seal';
  return null;
}
