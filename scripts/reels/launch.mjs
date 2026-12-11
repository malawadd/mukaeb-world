import { montage as duel } from './keepers.mjs';
import { studio } from './workshop.mjs';
import { list } from './list.mjs';
import { hands } from '/src/workshop/catalog.ts';
import { bossFor } from '/src/dungeons/catalog.ts';

const opening = ['gloves','frost','sun','bloom'];
const bosses = list.filter(reel => reel.kind === 'boss');

export function montage(reel, output) {
  let active, stage;
  function frame(t) {
    const index = t < 2 ? Math.floor(t * 2) : Math.floor((t - 2) / 4);
    const id = t < 2 ? opening[index] : bosses[index].id;
    const key = (t < 2 ? 'hand-' : 'room-') + id;
    if (key !== active) {
      stage?.destroy();
      stage = t < 2 ? studio({ id }, output) : duel({ id }, output);
      active = key;
    }
    if (t < 2) {
      stage.frame(8.23 + (t % .5) * 1.25);
      return { title: 'Seven keepers', overline: 'Seven dungeons. Seven rewards.',
        label: 'Which gear would you wear?', detail: 'Across Windscar', age: t, progress: t / 2 };
    }
    const keeper = bossFor(id);
    const gear = hands.find(item => item.id === id);
    const cut = (t - 2) % 4;
    const timeline = { parts: 7, part: index, progress: cut / 4, title: keeper.name, overline: keeper.dungeon };
    if (cut < 1) {
      stage.frame(.33 + cut * 1.44);
      return { ...timeline, detail: 'Keeper 0' + (index + 1), label: keeper.title, age: cut };
    }
    if (cut < 2.5) {
      const sampler = stage.frame(3.76 + (cut - 1) * 1.18);
      return { ...timeline, detail: sampler.detail, label: sampler.label, age: cut - 1 };
    }
    stage.frame(14.05 + (cut - 2.5) * 1.18);
    return { ...timeline, title: gear.label, overline: 'A reward from ' + keeper.name,
      detail: 'Signature', label: gear.special, age: cut - 2.5 };
  }
  return { frame, destroy() { stage?.destroy(); } };
}
