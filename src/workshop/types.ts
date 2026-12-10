import type { Group, Texture } from 'three';

export type StudioKit = {
  root: Group;
  texture: (id: string) => Texture;
  low: boolean;
};

export type Study = {
  sample: (phase: number) => void;
  setTile?: (aspect: number, repeat: number) => void;
  destroy?: () => void;
};
