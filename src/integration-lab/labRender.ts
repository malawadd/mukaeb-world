import { Container, Text } from 'pixi.js';
import type { RendererCallbacks, RenderFrame } from '../playground/renderers/types';
import type { MukaebAppearance } from '../character/appearance';
import { stations, type LabState, type Target } from './labWorld';

export type LabFrame = RenderFrame & { speech?: { text: string; seconds: number } };
export type LabRenderer = { draw: (state: LabState, frame: LabFrame) => void; destroy: () => void };
export type MountLabView = (host: HTMLElement, appearance: MukaebAppearance, callbacks: RendererCallbacks) => Promise<LabRenderer>;

export function createStationLabels() {
  const root = new Container();
  const labels = stations.map((station) => new Text({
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

export function stationFocused(state: LabState, id: Target) {
  return state.open === id || state.nearby === id;
}
