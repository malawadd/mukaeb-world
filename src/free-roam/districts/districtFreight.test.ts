import { expect, it } from 'vitest';
import type { WindscarFreightStage, WindscarFreightSnapshot } from '../../market/protocol';
import { attachRider } from '../sim/movement';
import type { RoamSnapshot } from '../sim/types';
import { createRoam } from '../sim/world';
import { districtDesign } from './designs';
import type { DistrictId } from './model';
import { districtStation, stationPosition } from './simulation';
import { districtFreightGoal } from './useDistrictFreight';

const shipmentId = 'salt-shipment';
const world = () => createRoam('settlement', { preview: { id: 'joined', variant: 0, changed: false } });
const ledger = (stage?: WindscarFreightStage): WindscarFreightSnapshot => ({
  shipment: stage ? { id: shipmentId, stage } : null,
  receipt: null, available: 8, stock: 3, wind: '40',
});

function at(world: RoamSnapshot, district: DistrictId, station: string, ride: 'foot' | 'driver' = 'foot') {
  const point = stationPosition(districtStation(districtDesign(district), station));
  const cart = { ...world.vehicles.cart, ...point, speed: 0 };
  return ride === 'driver' ? { ...world, player: attachRider(world.player, cart, ride), vehicles: { ...world.vehicles, cart } }
    : { ...world, player: { ...world.player, ...point, speed: 0, ride } };
}

function parked(world: RoamSnapshot) {
  const { x, y, z } = world.player;
  return { ...world, vehicles: { ...world.vehicles, cart: { ...world.vehicles.cart, x: x + 2, y, z, speed: 0 } } };
}

function harvest(world: RoamSnapshot) {
  const visit = world.district!;
  const flats = { ...visit.runs.flats!, completed: true, facts: { item: 'salt-crate', crates: 2 } };
  return { ...world, district: { ...visit, runs: { ...visit.runs, flats } } };
}

it('restricts the Practice order to the joined visit, funded demand and the Court board on foot', () => {
  const court = at(world(), 'court', 'court-board');
  expect(districtFreightGoal(court, ledger()).command).toEqual({ type: 'accept' });
  expect(districtFreightGoal(court, ledger('received')).command).toEqual({ type: 'accept', after: shipmentId });
  expect(districtFreightGoal(court, { ...ledger(), available: 0 }).command).toBeUndefined();
  expect(districtFreightGoal({ ...court, player: { ...court.player, ride: 'flight' } }, ledger()).command).toBeUndefined();
  const isolated = createRoam('settlement', { preview: { id: 'court', variant: 0, changed: false } });
  expect(districtFreightGoal(at(isolated, 'court', 'court-board'), ledger())).toEqual({ instruction: '' });
});

it('requires a completed salt lot and the parked wagon at the Glasswind rack', () => {
  const dock = at(world(), 'flats', 'glass-dock');
  expect(districtFreightGoal(parked(dock), ledger('accepted'))).toMatchObject({ target: { district: 'flats', station: 'glass-order' } });
  expect(districtFreightGoal(harvest(dock), ledger('accepted')).command).toBeUndefined();
  expect(districtFreightGoal(parked(harvest(dock)), ledger('accepted')).command).toEqual({ type: 'pack', id: shipmentId });
});

it('weighs only from the stopped cart on the East scale', () => {
  const onFoot = at(world(), 'east', 'east-scale');
  expect(districtFreightGoal(onFoot, ledger('packed')).command).toBeUndefined();
  const driving = at(world(), 'east', 'east-scale', 'driver');
  expect(districtFreightGoal(driving, ledger('packed')).command).toEqual({ type: 'weigh', id: shipmentId });
  const rolling = { ...driving, player: { ...driving.player, speed: 2 },
    vehicles: { ...driving.vehicles, cart: { ...driving.vehicles.cart, speed: 2 } } };
  expect(districtFreightGoal(rolling, ledger('packed')).command).toBeUndefined();
});

it('releases market stock only at the Court receiving rack once the wagon is weighed', () => {
  const dock = parked(at(world(), 'court', 'court-freight-receiving'));
  expect(districtFreightGoal(dock, ledger('packed')).command).toBeUndefined();
  expect(districtFreightGoal(dock, ledger('weighed')).command).toEqual({ type: 'receive', id: shipmentId });
  const aboard = { ...dock, player: attachRider(dock.player, dock.vehicles.cart, 'driver') };
  expect(districtFreightGoal(aboard, ledger('weighed')).command).toBeUndefined();
  expect(districtFreightGoal(dock, ledger('received')).command).toBeUndefined();
});
