import type { QuestBook } from './questTypes';

export type FirstDrawBranch = 'nursery' | 'growers';
type Gate = 'shut' | 'crack' | 'wide';
type Fault = 'shoal' | 'sediment' | 'overflow';
export type FirstDrawRun = {
  branch: FirstDrawBranch;
  gate: Gate;
  baffled: boolean;
  bypass: boolean;
  level: number;
  silt: number;
  disturbance: number;
  fault: Fault | null;
};

export type FirstDrawCommand = Gate | 'baffle' | 'bypass' | 'reset' | 'record';
type DrawChoice = { id: `first-draw:${FirstDrawCommand}`; label: string };

const minReading = 52;
const startingLevel = 18;
const faults: Record<Fault, string> = {
  shoal: 'The current drove the shoal out of the reeds. Dump the test draw and slow the next flow through a baffle.',
  sediment: 'Silt reached the starter trays. Dump the muddy draw, turn the outlet to waste and run it until the sample is clear.',
  overflow: 'The water overtopped the bed. Dump the test draw, then crack the gate for a smaller, steady feed.',
};

export function firstDrawBranch(book: QuestBook): FirstDrawBranch | undefined {
  return book.flags.marshNursery ? 'nursery' : book.flags.marshGrowers ? 'growers' : undefined;
}

function startingDraw(branch: FirstDrawBranch): FirstDrawRun {
  return { branch, gate: 'shut', baffled: false, bypass: false, level: startingLevel,
    silt: branch === 'growers' ? 100 : 0, disturbance: 0, fault: null };
}

export function firstDrawVerified(run: FirstDrawRun | null) {
  if (!run || run.fault || run.gate !== 'crack' || run.level < minReading || run.bypass) return false;
  return run.branch === 'nursery' ? run.baffled : run.silt === 0;
}

function fail(run: FirstDrawRun, fault: Fault): FirstDrawRun {
  return { ...run, fault, gate: 'shut' };
}

export function stepFirstDraw(run: FirstDrawRun): FirstDrawRun {
  if (run.fault || run.gate === 'shut') return run;
  const wide = run.gate === 'wide';
  if (run.branch === 'growers' && run.bypass) {
    const silt = Math.max(0, run.silt - (wide ? 2 : .55));
    return { ...run, silt, level: Math.max(startingLevel, run.level - 1.2), disturbance: 0 };
  }
  if (run.branch === 'nursery' && !run.baffled) {
    const disturbance = run.disturbance + (wide ? 3 : 2);
    const next = { ...run, disturbance, level: Math.min(100, run.level + (wide ? 2 : 1)) };
    return disturbance >= 64 ? fail(next, 'shoal') : next;
  }
  if (run.silt > 0) {
    const disturbance = run.disturbance + (wide ? 3.5 : 2.25);
    const next = { ...run, disturbance, level: Math.min(100, run.level + 1.15) };
    return disturbance >= 42 ? fail(next, 'sediment') : next;
  }
  const rate = wide ? 1.65 : .82;
  const ceiling = wide ? 100 : run.branch === 'nursery' ? 64 : 69;
  const level = Math.min(ceiling, run.level + rate);
  const next = { ...run, level, disturbance: 0 };
  return level > 84 ? fail(next, 'overflow') : next;
}

function choice(command: FirstDrawCommand, label: string): DrawChoice {
  return { id: `first-draw:${command}`, label };
}

const percent = (value: number) => `${Math.ceil(value)}%`;

function readSample(run: FirstDrawRun) {
  const depth = `Bed gauge ${percent(run.level)}. `;
  if (run.fault) return depth + faults[run.fault];
  if (run.branch === 'nursery') {
    if (firstDrawVerified(run)) return depth + 'The small draw holds a quiet edge. The shoal has settled behind the reed baffle.';
    if (!run.baffled) return depth + 'The inlet points straight into the shallows. Loose reeds beside the gate can break that current.';
    return depth + 'The fitted baffle breaks the current. The nursery needs the lower draw before the sample can be signed.';
  }
  const debris = `Silt in feeder ${percent(run.silt)}. `;
  if (firstDrawVerified(run)) return depth + debris + 'The sample is clear and the trays are taking a steady feed.';
  if (run.bypass) return debris + (run.silt ? 'The waste channel carries silt past the trays. A wider draw sweeps it out faster.'
    : 'The waste sample runs clear. Return the outlet to the trays with a small draw.');
  return depth + debris + (run.silt ? 'The brown sample would clog the starter trays. The waste channel can take the first wash.'
    : 'The feeder is clear. Crack the gate to wet the trays without overtopping them.');
}

export function firstDrawPanel(book: QuestBook, run: FirstDrawRun | null) {
  const branch = firstDrawBranch(book);
  if (!branch || !book.flags.marshResolved || book.progress['first-draw'] !== 'bench') return undefined;
  const state = run ?? startingDraw(branch);
  const title = branch === 'nursery' ? 'Reed nursery draw' : 'Orchard feeder draw';
  if (state.fault) return { title, detail: readSample(state), choices: [choice('reset', 'Dump the test draw and reset the gate')] };
  const choices = [
    branch === 'nursery' ? choice('baffle', state.baffled ? 'Lift the reed baffle' : 'Fit the reed baffle')
      : choice('bypass', state.bypass ? 'Return the outlet to the trays' : 'Divert to the waste channel'),
    ...(state.gate === 'crack' ? [] : [choice('crack', 'Crack the gate for a small draw')]),
    ...(state.gate === 'wide' ? [] : [choice('wide', 'Open the gate wide')]),
    ...(state.gate === 'shut' ? [] : [choice('shut', 'Shut the gate')]),
    ...(firstDrawVerified(state) ? [choice('record', branch === 'nursery' ? 'Commission the sheltered draw' : 'Commission the clear feeder')] : []),
  ];
  return { title, detail: readSample(state), choices };
}

export function chooseFirstDraw(book: QuestBook, run: FirstDrawRun | null, command: FirstDrawCommand) {
  const branch = firstDrawBranch(book);
  const panel = firstDrawPanel(book, run);
  if (!branch || command === 'record' || !panel?.choices.some(({ id }) => id === `first-draw:${command}`)) return { run, notice: '' };
  const state = run ?? startingDraw(branch);
  switch (command) {
    case 'baffle': return { run: { ...state, baffled: !state.baffled, disturbance: 0 }, notice: '' };
    case 'bypass': return { run: { ...state, bypass: !state.bypass, disturbance: 0 }, notice: '' };
    case 'reset': return { run: { ...state, level: startingLevel, disturbance: 0, gate: 'shut' as const, fault: null },
      notice: 'Yasra’s dump channel took the test water. The gate is shut for another draw.' };
    default: return { run: { ...state, gate: command }, notice: '' };
  }
}
