import { useCallback, useEffect, useRef, useState } from 'react';
import { windscarFreight, type WindscarFreightAction, type WindscarFreightSnapshot } from '../../market/windscarFreight';
import type { RoamSnapshot } from '../sim/types';
import { districtDesign } from './designs';
import type { DistrictId } from './model';
import { districtStation, reachStation, stationPosition, workAt } from './simulation';

export type FreightTarget = { district: DistrictId; station: string };
type FreightStop = FreightTarget & { route: string; label: string };
type FreightGoal = {
  target?: FreightTarget;
  instruction: string;
  label?: string;
  command?: WindscarFreightAction;
};

const stops = {
  order: { district: 'court', station: 'court-board', route: 'Visit Hala’s order board on the forebay arcade at Caravan Court.',
    label: 'Accept salt shipment' },
  load: { district: 'flats', station: 'glass-dock', route: 'Park the wagon at the ready freight rack in Glasswind Flats. Dismount to load.',
    label: 'Load the salt crate' },
  scale: { district: 'east', station: 'east-scale', route: 'Follow the east perimeter wagon road to East Waystation. Stop on the lower weighbridge.',
    label: 'Weigh the wagon' },
  receive: { district: 'court', station: 'court-freight-receiving',
    route: 'Leave the scale by the open lane on its east side, loop south around the yard, then take the wagon road west. Park by the Court receiving rack and dismount.',
    label: 'Deliver the salt crate' },
} as const satisfies Record<string, FreightStop>;

function handoff(world: RoamSnapshot, stop: FreightStop, command: WindscarFreightAction, needsCart = false): FreightGoal {
  const station = districtStation(districtDesign(stop.district), stop.station);
  const position = stationPosition(station);
  const cart = world.vehicles.cart;
  const parked = !needsCart || (Math.hypot(cart.x - position.x, cart.z - position.z) <= 6
    && Math.abs(cart.y - position.y) <= .86 && Math.abs(cart.speed) < 1.25);
  const reached = reachStation(world, station) && parked && !world.dialogue && !world.district?.opened && !world.district?.discovery;
  return { target: { district: stop.district, station: stop.station },
    instruction: stop.route, label: stop.label, command: reached ? command : undefined };
}

export function districtFreightGoal(world: RoamSnapshot, ledger: WindscarFreightSnapshot | null): FreightGoal {
  const visit = world.district;
  if (visit?.scenario.id !== 'joined' || !ledger) return { instruction: '' };
  const shipment = ledger.shipment;
  if (!shipment || shipment.stage === 'received' || shipment.stage === 'cancelled') {
    return ledger.available > 0
      ? handoff(world, stops.order, { type: 'accept', after: shipment?.id })
      : { instruction: 'The provisioner has no funded shipments available.' };
  }
  if (shipment.stage === 'accepted') {
    const harvest = visit.runs.flats;
    const crates = harvest?.facts.crates;
    const lotReady = harvest?.completed && harvest.facts.item === 'salt-crate' && typeof crates === 'number' && crates >= 1;
    if (!lotReady) {
      const station = workAt(visit, 'flats')?.station.id ?? 'glass-order';
      return { target: { district: 'flats', station },
        instruction: 'Follow the outer wagon road southeast to Glasswind Flats. Complete Deema’s salt work through dispatch.' };
    }
    return handoff(world, stops.load, { type: 'pack', id: shipment.id }, true);
  }
  if (shipment.stage === 'packed') return handoff(world, stops.scale, { type: 'weigh', id: shipment.id });
  return handoff(world, stops.receive, { type: 'receive', id: shipment.id }, true);
}

type FreightOptions = {
  enabled?: boolean;
  onResume?: (stage: 'packed' | 'weighed') => void;
  onRepeat?: () => void;
};

export function useDistrictFreight(snapshot: RoamSnapshot, options: FreightOptions = {}) {
  const joined = snapshot.district?.scenario.id === 'joined';
  const [ledger, setLedger] = useState<WindscarFreightSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const didRead = useRef(false);
  const observed = useRef<WindscarFreightSnapshot | null>(null);
  const callbacks = useRef(options);
  callbacks.current = options;

  const request = useCallback(async (action: WindscarFreightAction) => {
    if (!joined || pending.current) return;
    const current = new AbortController();
    pending.current = current;
    setBusy(true);
    setError(null);
    try {
      const next = await windscarFreight(action, current.signal);
      if (current.signal.aborted) return;
      const previous = observed.current?.shipment;
      observed.current = next;
      setLedger(next);
      const shipment = next.shipment;
      if (action.type === 'status' && !didRead.current) {
        didRead.current = true;
        if (shipment?.stage === 'packed' || shipment?.stage === 'weighed') callbacks.current.onResume?.(shipment.stage);
      }
      if (previous?.stage === 'received' && shipment?.stage === 'accepted' && shipment.id !== previous.id) {
        callbacks.current.onRepeat?.();
      }
    } catch (failure) {
      if (!current.signal.aborted) setError(failure instanceof Error ? failure.message : 'The Practice market did not answer.');
    } finally {
      if (pending.current === current) {
        pending.current = null;
        setBusy(false);
      }
    }
  }, [joined]);

  useEffect(() => {
    if (joined) void request({ type: 'status' });
    return () => {
      pending.current?.abort();
      pending.current = null;
      didRead.current = false;
    };
  }, [joined, request]);

  const goal = districtFreightGoal(snapshot, ledger);
  const shipment = ledger?.shipment;
  const enabled = joined && options.enabled !== false && !busy;
  const canCancel = enabled && !error && !!shipment && shipment.stage !== 'received' && shipment.stage !== 'cancelled';
  return {
    joined, ledger, busy, error, target: goal.target, instruction: goal.instruction, label: goal.label,
    canAct: enabled && !error && !!goal.command, canCancel, canRefresh: enabled,
    cartLoaded: joined && (shipment?.stage === 'packed' || shipment?.stage === 'weighed'),
    act: () => { if (enabled && !error && goal.command) void request(goal.command); },
    cancel: () => { if (canCancel) void request({ type: 'cancel', id: shipment.id }); },
    refresh: () => { if (enabled) void request({ type: 'status' }); },
  };
}

export type DistrictFreightModel = ReturnType<typeof useDistrictFreight>;
