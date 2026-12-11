import type { Group } from 'three';
import { group } from '../forms';
import { hands, type Fx, type Tick } from './flow';
import { hook, palmPop, quake } from './kinetic';
import { festival, solar } from './celestial';
import { briar, flux, winter } from './wild';

const designs: Record<string, (fx: Fx) => void> = {
  gloves: hook, gauntlets: quake, cannon: festival, frost: winter,
  bloom: briar, sun: solar, magnet: flux, bare: palmPop,
};

export function makeMoveEffects(actor: Group, id: string, motion: 'attack' | 'special', low: boolean): Tick {
  const root = group(actor);
  root.name = 'move-effects';
  root.visible = false;
  const special = motion === 'special';
  const samples: Tick[] = [];
  designs[id]({
    root, special, low, peak: special ? .63 : .42, hands: hands(actor, id, motion),
    add(sample) { samples.push(sample); },
  });
  return t => {
    root.visible = t > 0 && t < 1;
    if (root.visible) for (let i = 0; i < samples.length; i++) samples[i](t);
  };
}
