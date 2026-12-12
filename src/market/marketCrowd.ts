import type { GroundPoint } from '../playground/world';
import type { GuildItem } from './guildProtocol';
import { sampleStreetFreight, type StreetFreight } from './marketCargo';
import { createGatherings, overhear, type SocialFrame, type StreetBook } from './marketGatherings';
import { commons, promenades, stopAt } from './marketPromenades';
import { clearSpot, gap, standing, steer, walker, type Walker } from './marketSteering';

export const cargos: GuildItem[] = ['copper-ore', 'rough-hide', 'glass-sand', 'salt-crate', 'storm-filter'];
type Porter = { actor: Walker; trip: string };
type Station = GroundPoint & { vacant?: boolean };
function homes() {
  return promenades.map(({ stops }, i) => {
    const [x, z] = stops[0];
    const [u, v] = i < commons.length * 2 ? promenades[i ^ 1].stops[0] : stops[1];
    return walker(x, z, Math.atan2(u - x, v - z));
  });
}

// A single simulation advances with gameplay. Both cameras sample the same people,
// including moments when the player is looking away, talking or changing views.
export function createMarketCrowd() {
  const residents = homes();
  const porters = new Map<GuildItem, Porter>();
  const schedules = residents.map(() => ({ next: 0, pause: 0, delayed: 0, visits: 0 }));
  let group = createGatherings();
  const meetings = residents.map((_, i) => i < commons.length * 2);
  let social: SocialFrame = { voices: [], deals: [], listeners: [], departures: [] };
  let line: SocialFrame['voices'][number] | undefined;
  let fixed: ReturnType<typeof standing>[] = [];
  let book: StreetBook | undefined;
  let freight: StreetFreight | undefined;
  let time = 0;
  let balance = 0;
  let player = standing({ x: 0, z: 0 });

  function tick(point: GroundPoint, dt: number, clock: number, reduced: boolean) {
    time += dt;
    const next = standing(point, 1.04);
    if (time > dt) {
      next.vx = (point.x - player.x) / dt;
      next.vz = (point.z - player.z) / dt;
    }
    player = next;
    if (reduced) {
      porters.clear();
      social = group.step(residents, meetings, dt, book);
      line = overhear(social.voices, point, line);
      return;
    }
    const incoming = freight ? sampleStreetFreight(freight, clock) : [];
    for (const [item, existing] of porters) if (!incoming.some(s => s.id === existing.trip)) porters.delete(item);
    const occupied = [player, ...fixed, ...residents, ...Array.from(porters.values(), p => p.actor)];

    for (const delivery of incoming) {
      const { item, x, z, id, yaw } = delivery;
      let body = porters.get(item)?.actor;
      if (!body) {
        // A crowded gateway delays entry. Once on the road a porter stays visible,
        // even in a queue, until the corresponding street leg has ended.
        if (!clearSpot(delivery, occupied)) continue;
        body = walker(x, z, yaw);
        porters.set(item, { actor: body, trip: id });
        occupied.push(body);
      }
      steer(body, { x, z, speed: Math.min(5.8, 2.7 + gap(body, delivery) * 2), face: yaw }, occupied, dt, player);
    }

    for (const [i, actor] of residents.entries()) {
      const { speed, stops } = promenades[i];
      const schedule = schedules[i];
      const stop = stops[schedule.next];
      const target = stopAt(stop);
      const meet = i < commons.length * 2 && !schedule.next;
      const partner = meet ? residents[i ^ 1] : undefined;
      const face = partner ? Math.atan2(partner.x - actor.x, partner.z - actor.z) : stop[3];
      const distance = gap(actor, target);
      const close = distance < .07 || (distance < .58 && (actor.blocked > .21 || meetings[i]));
      meetings[i] = meet && close && gap(actor, player) > 1.78;
      const wait = meet || schedule.pause < (stop[2] ?? 0);
      if (close && !meet) schedule.pause += dt;

      if (!meet && (close && !wait || schedule.delayed > 3.5 && distance < 2.2)) {
        schedule.next = (schedule.next + 1) % stops.length;
        schedule.pause = schedule.delayed = 0;
        schedule.visits++;
      }
      const goal = close && wait ? actor : target;
      steer(actor, { x: goal.x, z: goal.z, speed, face }, occupied, dt, player);
      if (!close) schedule.delayed = actor.blocked > .12 ? schedule.delayed + dt : schedule.delayed * .94;
    }

    social = group.step(residents, meetings, dt, book);
    line = overhear(social.voices, player, line);
    for (const i of social.departures) {
      schedules[i].next = 1;
      schedules[i].delayed = 0;
      meetings[i] = false;
    }
  }

  return {
    residents, porters, schedules,
    get social() { return social; },
    get line() { return line; },
    setStations(stations: readonly Station[]) { fixed = stations.filter(s => !s.vacant).map(s => standing(s)); },
    sync(ledger?: StreetBook, street?: StreetFreight) {
      if (book && Boolean(book.world) !== Boolean(ledger?.world)) {
        group = createGatherings();
        porters.clear();
        line = undefined;
        social = { voices: [], deals: [], listeners: [], departures: [] };
      }
      book = ledger;
      freight = street;
    },
    advance(point: GroundPoint, dt: number, clock = performance.now(), reduced = false) {
      balance += dt;
      if (balance < 1 / 30) return;
      tick(point, balance, clock, reduced);
      balance = 0;
    },
  };
}

export type MarketCrowd = ReturnType<typeof createMarketCrowd>;
