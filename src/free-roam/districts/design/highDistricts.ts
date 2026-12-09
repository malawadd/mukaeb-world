import type { DistrictDesign, DistrictStation, DistrictVariant, Outcome, Stage } from '../model';

const station = (id: string, label: string, x: number, z: number, y: number | undefined,
  visual: DistrictStation['visual']): DistrictStation => ({ id, label, x, z, y, visual });

const winds = [
  station('forecast', 'Weather station', 111, -130, 43, 'vane'),
  station('lee-pad', 'Sheltered middle roost', 99, -146, 50, 'vane'),
  station('summit', 'Summit beacon', 140, -148, 58, 'beacon'),
  station('relay', 'Station return board', 108.5, -129.5, 43, 'desk'),
  station('ramp', 'Switchback rest', 112, -109, undefined, 'rack'),
  station('crest', 'Vane fragments', 106, -132, undefined, 'rack'),
];

function ridgeVariant(landingFirst: boolean): DistrictVariant {
  const inspect: Stage = {
    id: 'read', station: 'forecast', goal: 'Read the weather and choose a line to the summit.',
    read: (run) => run.changed
      ? 'The low vane points steadily toward the lee roost. The summit pennant snaps sideways in crosswinds.'
      : 'Both vanes have settled. The summit line is open for a direct crossing.',
    choices: [
      { id: 'lee', label: 'Follow the sheltered roost', outcome: () => ({
        next: 'middle', facts: { line: 'lee', strips: 2 },
        message: 'Use the blue middle shelf to record a sheltered reading. Then fly east to the summit.',
      }) },
      { id: 'direct', label: 'Take the exposed line', outcome: (run) => ({
        next: 'summit', facts: { line: 'exposed', strips: landingFirst && !run.changed ? 2 : 1 },
        message: run.changed ? 'Keep the lee shelf in sight as a recovery landing.' : 'The clear air saves a landing. Head east to the summit.',
      }) },
    ],
  };
  const middle: Stage = {
    id: 'middle', station: 'lee-pad', goal: 'Land on the middle shelf and record the sheltered reading.',
    read: 'The brass ends stop rattling here. This reading is usable even when the exposed line is gusting.',
    choices: [{ id: 'record', label: 'Record the lee reading', outcome: () => ({
      message: 'Lee reading secured. Launch for the upper lantern and land inside the marked square.',
    }) }],
  };
  const summit: Stage = {
    id: 'summit', station: 'summit', goal: 'Land at the summit and check whether the reading held.',
    read: (run) => run.facts.line === 'exposed' && run.changed
      ? 'The vane swung across the exposed line. The slip is smudged. A reading taken at the lower shelf will survive.'
      : 'The upper and lower bearings agree. The courier board can use this report.',
    choices: [{ id: 'post', label: 'Seal the summit reading', outcome: (run) =>
      run.facts.line === 'exposed' && run.changed
        ? { next: 'middle', mistake: true, facts: { line: 'lee', strips: 2 },
          message: 'Recover at the blue middle shelf and take the sheltered reading before coming back.' }
        : { message: 'Reading sealed. Return to the Station return board on the west side of the lower weather shelf.' } }],
  };
  const relay: Stage = {
    id: 'return', station: 'relay', goal: 'Post the courier advisory at the west-side return board.',
    read: (run) => run.facts.line === 'lee' ? 'The ledge route can open safely under the vane lee.' : 'Couriers are ready for the shorter high crossing.',
    choices: [{ id: 'signal', label: 'Raise the appropriate signal', outcome: (run) => ({
      finish: true, facts: { advisory: run.facts.line === 'lee' ? 'sheltered' : 'open', airRoute: 1 },
      message: 'The beacon and the departure board now show your route.',
    }) }],
  };
  return { label: landingFirst ? 'Vane window' : 'Shelter and recovery', stages: [inspect, middle, summit, relay] };
}

const watch = [
  station('refuge', 'Watch refuge', -126.4, -76.7, undefined, 'desk'),
  station('tracks', 'Low trail prints', -124, -89, undefined, 'rack'),
  station('detour', 'Lee-side marker', -122.5, -92, undefined, 'beacon'),
  station('watch', 'High signal shelf', -128, -97, 35.8, 'beacon'),
  station('sight', 'The old sightline', -130.2, -95.5, 35.8, 'vane'),
  station('shelter-cache', 'Cistern runner’s cache', -125.4, -76.7, undefined, 'rack'),
];

function northVariant(tracksFirst: boolean): DistrictVariant {
  const route: Stage = {
    id: 'read', station: 'refuge', goal: 'Find a way for the evening courier to get through the pass.',
    read: (run) => run.changed
      ? 'Fresh silt hound prints cross the high cleft. The refuge keeper has left a shielded lamp for the lee path.'
      : 'The watch nearly has line of sight again. The clear upper ramp is faster than carrying the lamp around the side.',
    choices: [{ id: 'survey', label: 'Take the reflector and check the tracks', outcome: () => ({
      next: tracksFirst ? 'tracks' : 'choose', facts: { reflector: 1 },
      message: 'Scan the upper track and the path below the watcher before placing the signal.',
    }) }],
  };
  const tracks: Stage = {
    id: 'tracks', station: 'tracks', goal: 'Look for fresh prints at the foot of the pass.',
    read: (run) => run.changed ? 'Sharp prints in soft sand. Something is using the high path now.' : 'Blunted prints blown in by yesterday’s wind. The high path has cleared.',
    choices: [{ id: 'check', label: 'Mark the track age', outcome: (run) => ({
      facts: { tracks: run.changed ? 'fresh' : 'old' }, message: 'Your track note is on this board. Choose a signal here before leaving.',
    }) }],
  };
  const choose: Stage = {
    id: 'choose', station: tracksFirst ? 'tracks' : 'refuge', goal: 'Choose where to place the evening signal.',
    read: (run) => run.changed ? 'The high crossing is occupied. The wide lee trail is longer and stays in cover.' : 'The high shelf can show a signal over the entire pass.',
    choices: [
      { id: 'low', label: 'Light the lee detour', outcome: () => ({
        next: 'detour', facts: { route: 'detour' }, message: 'Carry the reflector to the lower marker beyond the tracks.',
      }) },
      { id: 'high', label: 'Reopen the high trail', outcome: () => ({
        next: 'high', facts: { route: 'high' }, message: 'Climb the signed ramp to the watch shelf.',
      }) },
    ],
  };
  const detour: Stage = {
    id: 'detour', station: 'detour', goal: 'Raise the sheltered route signal.',
    read: 'The refuge and the lower wash are both visible from the lee marker.',
    choices: [{ id: 'light', label: 'Shield the lamp and face it toward the road', outcome: () => ({
      next: 'dispatch', facts: { signal: 'lee', courier: 1 }, message: 'The lee trail is marked. Report back to the refuge.',
    }) }],
  };
  const high: Stage = {
    id: 'high', station: 'watch', goal: 'Aim the high reflector down the pass.',
    read: (run) => run.changed
      ? 'The keeper will only send a courier past these fresh tracks with a second signal on the safe trail.'
      : 'The quarry and the refuge both catch the glint from the high shelf.',
    choices: [{ id: 'light', label: 'Align the high reflector', outcome: (run): Outcome => run.changed
      ? { next: 'detour', mistake: true, facts: { route: 'detour' }, message: 'Place the lower lamp before the courier leaves. The high ramp is clear for your return.' }
      : { next: 'dispatch', facts: { signal: 'high', courier: 2 }, message: 'The shortcut has its signal. Report back to the refuge.' } }],
  };
  const dispatch: Stage = {
    id: 'dispatch', station: 'refuge', goal: 'Tell the courier which trail is marked.',
    read: (run) => run.facts.signal === 'high' ? 'The rider will take the shorter high path.' : 'The rider will wait under the lee lamp.',
    choices: [{ id: 'send', label: 'Dispatch the evening courier', outcome: () => ({ finish: true, message: 'Northwatch is sending couriers along your marked trail.' }) }],
  };
  return { label: tracksFirst ? 'Read the trail' : 'Refuge dispatch', stages: [route, tracks, choose, detour, high, dispatch] };
}

export const highDistricts: readonly DistrictDesign[] = [
  {
    id: 'ridge', title: 'Windscar Ridge', brief: 'Compare the vanes, commit to a flight line, and post a report for the couriers.',
    contribution: 'A wind advisory chooses the exposed courier line or the sheltered connection.',
    start: { x: 111, y: 43, z: -128, yaw: Math.PI }, bounds: { west: 67, east: 172, north: -173, south: -87 },
    route: [{ x: 112, z: -109 }, { x: 112, z: -127 }, { x: 111, z: -130 }, { x: 99, z: -146 }, { x: 140, z: -148 }],
    stations: winds, variants: [ridgeVariant(false), ridgeVariant(true)],
    crew: [
      { id: 'mira', name: 'Mira', trade: 'reads the ridge vanes', station: 'forecast', alternate: 'relay' },
      { id: 'oren', name: 'Oren', trade: 'services the beacon', station: 'summit', alternate: 'summit' },
      { id: 'sela', name: 'Sela', trade: 'checks landing cloth', station: 'lee-pad', alternate: 'lee-pad' },
    ],
    discoveries: [
      { id: 'wind-break', station: 'ramp', label: 'Read the switchback carving', text: 'The faded arrows chart where crews sheltered in a southerly gust.' },
      { id: 'lost-brass', station: 'crest', label: 'Examine the vane fragments', text: 'Two bent fins point into the sheltered notch.' },
    ],
  },
  {
    id: 'northwatch', title: 'Northwatch', brief: 'Read the signs and choose a safe line through the old watch pass.',
    contribution: 'Couriers depart by the signaled trail.',
    start: { x: -126.4, z: -74.2, yaw: Math.PI }, bounds: { west: -166, east: -96, north: -120, south: -46 },
    route: [{ x: -116.5, z: -53 }, { x: -112, z: -59 }, { x: -114, z: -67 }, { x: -119, z: -72 },
      { x: -122, z: -72 }, { x: -125, z: -73 }, { x: -128, z: -75 }, { x: -126.4, z: -76.7 },
      { x: -125.8, z: -77.4 }, { x: -124, z: -80 }, { x: -124, z: -87 }, { x: -124, z: -89 }, { x: -122.5, z: -92 }],
    stations: watch, variants: [northVariant(true), northVariant(false)],
    crew: [
      { id: 'halim', name: 'Halim', trade: 'sorts courier tags', station: 'refuge', alternate: 'shelter-cache' },
      { id: 'nura', name: 'Nura', trade: 'scouts the lee trail', station: 'tracks', alternate: 'detour' },
      { id: 'tari', name: 'Tari', trade: 'tends and aligns the signal', station: 'watch', alternate: 'sight' },
    ],
    discoveries: [
      { id: 'runner-pocket', station: 'shelter-cache', label: 'Open the runner’s cache', text: 'A waxed letter promises a dry seat and a lantern for the next crew.' },
      { id: 'sight-mark', station: 'sight', label: 'Read the sightline tally', text: 'The cut marks line up with the outer road and the old water tower.' },
    ],
  },
];
