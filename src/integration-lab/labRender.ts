import { Container, Text } from 'pixi.js';
import type { RendererCallbacks, RenderFrame } from '../playground/renderers/types';
import type { MukaebAppearance } from '../character/appearance';
import type { ConversationStyle } from '../character/animations/conversation';
import type { GuildCostume } from '../character/rig/guildCostume';
import type { CubeArt } from '../free-roam/renderers/cubeArt';
import type { Stone } from '../playground/renderers/landscape';
import type { GroundPoint } from '../playground/world';
import { fixedPieces, labFloor, sealPillars, sky } from './labScenery';
import { stations, type LabState } from './labWorld';

export type PlazaStation = {
  id: string;
  name: string;
  service: string;
  x: number;
  z: number;
  color: number;
  tint?: number;
  palette?: MukaebAppearance['paletteId'];
  guildCostume?: GuildCostume;
  conversationStyle?: ConversationStyle;
  portraitYaw?: number;
  yaw?: number;
};
export type PlazaCitizen = {
  route: readonly (readonly [x: number, z: number, pause?: number])[];
  start: number;
  speed: number;
  scale: number;
  tint: number;
  palette: MukaebAppearance['paletteId'];
  carry?: boolean;
};
export type PlazaScenery = GroundPoint & {
  boxes: readonly CubeArt[]; cameraCutout?: boolean; cutaway?: GroundPoint & { w: number; d: number };
};
type PlazaNeighborhood = {
  land: readonly CubeArt[];
  structures: readonly PlazaScenery[];
  citizens: readonly PlazaCitizen[];
  motion: (seconds: number) => readonly CubeArt[];
  work?: (state: PlazaWorld, frame: LabFrame) => readonly CubeArt[];
};
export type PlazaWallArt = GroundPoint & { y: number; width: number; height: number; image: string };
type PlazaLandmark = GroundPoint & { service: string; height: number; approachZ?: number };
export type PlazaWorld = Pick<LabState, 'player'> & {
  nearby: string | null;
  open: string | null;
  waypoint?: GroundPoint | null;
  route?: LabState['route'];
  seals?: LabState['seals'];
};
export type PlazaArt = {
  stations: readonly PlazaStation[];
  landmarks?: readonly PlazaLandmark[];
  backdrop: number;
  floor: Stone;
  scenery: readonly Stone[];
  cargo?: readonly (CubeArt & { glow?: boolean })[];
  courier?: boolean;
  dialogueSpace?: boolean;
  wallArt?: PlazaWallArt;
  guildWorkArea?: GroundPoint & { w: number; d: number };
  neighborhood?: PlazaNeighborhood;
};

export const labArt: PlazaArt = {
  stations, backdrop: sky, floor: labFloor, scenery: [...fixedPieces, ...sealPillars], courier: true,
};

export type LabFrame = RenderFrame & {
  speech?: { text: string; seconds: number };
  cargo?: boolean;
  firstPersonConversation?: boolean;
  shopWorkspace?: boolean;
};
export type LabRenderer = { draw: (state: PlazaWorld, frame: LabFrame) => void; destroy: () => void };
export type MountLabView = (host: HTMLElement, appearance: MukaebAppearance, callbacks: RendererCallbacks, art?: PlazaArt) => Promise<LabRenderer>;

export function createStationLabels(places: readonly { service: string }[] = stations) {
  const root = new Container();
  const labels = places.map((station) => new Text({
    text: station.service,
    anchor: .5,
    style: {
      fill: 0xfff2d3,
      stroke: { color: 0x1b2825, width: 4, join: 'round' },
      fontFamily: 'Arial', fontSize: 13, fontWeight: 'bold', letterSpacing: .45,
    },
  }));
  for (const label of labels) root.addChild(label);
  return {
    root,
    place(index: number, point?: { x: number; y: number } | null) {
      const label = labels[index];
      label.visible = Boolean(point);
      if (point) label.position.copyFrom(point);
    },
  };
}

export function stationFocused(state: PlazaWorld, id: string) {
  return state.open === id || state.nearby === id;
}

export function showLandmark(site: PlazaLandmark, world: PlazaWorld) {
  const { player } = world;
  return !world.open && player.z > (site.approachZ ?? site.z - 1.35) && Math.hypot(player.x - site.x, player.z - site.z) < 19;
}

export function showDeskSign(station: PlazaStation, world: PlazaWorld) {
  return Boolean(station.guildCostume && !world.open && world.nearby === station.id);
}

export function insideCutaway(cutaway: PlazaScenery['cutaway'], player: GroundPoint) {
  return cutaway !== undefined && Math.abs(cutaway.x - player.x) < cutaway.w / 2 && Math.abs(cutaway.z - player.z) < cutaway.d / 2;
}

export function citizenPatrol(citizen: PlazaCitizen) {
  const legs = citizen.route.map(([x, z, pause = 0], index) => {
    const [nextX, nextZ] = citizen.route[(index + 1) % citizen.route.length];
    const yaw = Math.atan2(nextX - x, nextZ - z);
    return { x, z, nextX, nextZ, yaw, pause, time: Math.hypot(nextX - x, nextZ - z) / citizen.speed };
  });
  const duration = legs.reduce((sum, leg) => sum + leg.pause + leg.time, 0);
  return (seconds: number) => {
    let time = (seconds + citizen.start) % duration;
    for (const leg of legs) {
      if (time <= leg.pause + leg.time) {
        const t = Math.max(0, time - leg.pause) / leg.time;
        return { x: leg.x + (leg.nextX - leg.x) * t, z: leg.z + (leg.nextZ - leg.z) * t, yaw: leg.yaw, walking: t > 0 };
      }
      time -= leg.pause + leg.time;
    }
    return { ...legs[0], walking: false };
  };
}
