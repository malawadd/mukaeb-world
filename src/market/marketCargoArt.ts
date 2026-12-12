import { box, palette, placeBoxes, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import type { CitizenPose, PlazaCitizen } from '../integration-lab/labRender';
import type { MarketCrowd } from './marketCrowd';
import type { Handoff } from './marketGatherings';
import type { GuildItem } from './guildProtocol';

const { timber, amber, flame, ink, jade, salt } = palette;
const porters: Record<GuildItem, { coat: number; face: number; trim: number; cargo: CubeArt[] }> = {
  'glass-sand': { coat: 0x317c7c, face: 0xa47358, trim: 0xa0dfcd, cargo: [
    box(0, .91, .83, .75, .21, .54, 0xb0d8c8), box(0, 1.12, .85, .49, .09, .33, 0xebe2b6),
  ] },
  'copper-ore': { coat: 0x8c473b, face: 0xcda178, trim: 0xfca665, cargo: [
    box(-.18, .9, .81, .33, .24, .54, 0xa85737, -.15), box(.16, .915, .85, .35, .22, .46, 0xc57548, .09),
    box(.06, 1.1, .83, .46, .12, .31, 0xef9054, .18),
  ] },
  'rough-hide': { coat: 0x665183, face: 0x94644b, trim: 0xe5b4ce, cargo: [
    box(0, .89, .83, .91, .13, .62, 0x925230), box(.05, 1.02, .81, .92, .13, .65, 0xc28556),
    box(.05, .88, .8, .11, .30, .73, ink),
  ] },
  'salt-crate': { coat: 0x476588, face: 0xc98967, trim: 0xf3e0b3, cargo: [
    box(-.23, .91, .8, .24, .26, .35, salt), box(.11, .91, .85, .35, .31, .41, 0xffedce),
    box(.31, .90, .76, .16, .22, .32, salt),
  ] },
  'storm-filter': { coat: 0x356042, face: 0xb28c71, trim: amber, cargo: [
    box(0, .89, .82, .87, .27, .51, jade), box(0, .95, .82, .88, .11, .53, ink),
    ...[-1, 1].map((side) => box(side * .33, .88, .82, .09, .30, .54, flame)),
  ] },
};

function paintPorter(parts: CubeArt[], actor: CitizenPose, item: GuildItem, reduced: boolean) {
  const { coat, trim, face, cargo } = porters[item];
  const { x, z, yaw } = actor;
  const stride = Number(actor.walking && !reduced) * Math.sin(actor.distance * 3.8) * .72;
  paintCitizen(parts, { x, z, yaw, y: 0 }, coat, face, { stride, wave: 0, carrying: true });
  placeBoxes(parts, { x, z, yaw, y: Math.abs(stride) * .055 }, [
    box(0, 2.1, .04, 1.56, .11, 1.36, trim), box(0, 2.21, -.06, 1.11, .23, .99, shade(coat, .79)),
    box(0, 2.35, -.06, 1.14, .10, 1.02, trim), box(0, 2.45, 0, .22, .09, .22, amber),
    box(0, .51, .79, .79, .36, .69, timber), box(0, .69, .79, .82, .1, .71, coat),
    box(0, .85, .8, .84, .08, .74, trim), ...cargo,
  ]);
}

export function dispatchPorter(crowd: MarketCrowd, item: GuildItem): PlazaCitizen {
  return {
    read: () => crowd.porters.get(item)?.actor,
    paint: (parts, pose, reduced) => paintPorter(parts, pose, item, reduced),
  };
}

function transfer(t: number) {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
}

export function deliverGoods(parts: CubeArt[], { fill, progress, seller, buyer }: Handoff) {
  const { coat, trim, cargo } = porters[fill.item];
  const center = (seller.x + buyer.x) / 2;
  const z = (seller.z + buyer.z) / 2;
  const send = transfer((progress - .57) * 3.14);
  const pay = transfer((progress - .34) * 3.3);
  const x = center + (send - .5) * 1.45;
  const h = .69 + Math.sin(Math.PI * send) * .22;
  placeBoxes(parts, { x, y: h, z, yaw: 0 }, [
    box(0, 0, 0, .68, .17, .48, coat), box(0, .17, 0, .74, .065, .53, trim),
    ...cargo.map(b => ({ ...b, z: b.z - .81, y: b.y - .64 })),
  ]);
  if (progress < .24) return;
  const coinX = center + (.5 - pay) * 1.42;
  const color = fill.coin === 'GLASS' ? 0x66dfd7 : 0xffc448;
  for (let i = 0; i < Math.min(4, fill.price * fill.quantity); i++) {
    parts.push(box(coinX, .73 + Math.sin(Math.PI * pay) * .25 + i * .072, z + .47, .22, .062, .22, color, i * .34));
  }
}
