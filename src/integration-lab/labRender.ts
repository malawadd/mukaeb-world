import { Container, Text } from 'pixi.js';
import type { RendererCallbacks, RenderFrame } from '../playground/renderers/types';
import type { MukaebAppearance } from '../character/appearance';
import type { Stone } from '../playground/renderers/landscape';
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
};
export type PlazaWorld = Pick<LabState, 'player'> & {
  nearby: string | null;
  open: string | null;
  route?: LabState['route'];
  seals?: LabState['seals'];
};
export type PlazaArt = {
  stations: readonly PlazaStation[];
  backdrop: number;
  floor: Stone;
  scenery: readonly Stone[];
  cargo?: readonly Stone[];
  courier?: boolean;
  dialogueSpace?: boolean;
};

export const labArt: PlazaArt = {
  stations, backdrop: sky, floor: labFloor, scenery: [...fixedPieces, ...sealPillars], courier: true,
};

export type LabFrame = RenderFrame & { speech?: { text: string; seconds: number }; cargo?: boolean };
export type LabRenderer = { draw: (state: PlazaWorld, frame: LabFrame) => void; destroy: () => void };
export type MountLabView = (host: HTMLElement, appearance: MukaebAppearance, callbacks: RendererCallbacks, art?: PlazaArt) => Promise<LabRenderer>;

export function createStationLabels(places: readonly PlazaStation[] = stations) {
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
  root.addChild(...labels);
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
