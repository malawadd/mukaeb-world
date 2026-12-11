import { defaultAppearance } from '/src/character/appearance.ts';
import { createArena } from '/src/combat-motion/combos/stage.ts';
import { activeStep, presets, sequence } from '/src/combat-motion/combos/sequence.ts';
import { partners } from '/src/combat-motion/combos/partners.ts';
import { getCombatMotion } from '/src/combat-motion/motions.ts';
import { createSoloSampler } from '/src/combat-motion/soloSampler.ts';
import { mount } from '/src/creatures/preview/meshStage.ts';
import { getStudy } from '/src/vfx/catalog.ts';
import { createStudySampler, studyStage } from '/src/vfx/sampler.ts';
import { ease, host, shot, between } from './design.mjs';

const lost = () => { throw new Error('Lost the combat stage'); };
const partnersByPreset = ['silt-hound', 'indigo', 'warden', 'shardback', 'ridge-kite'];
const styles = [
  ['sword-spin', 'Spin cut', 'Footwork', 7.04],
  ['guard-parry', 'Parry', 'Defense', 5.45],
  ['sword-aerial-cut', 'Aerial cut', 'Airborne', 5.25],
  ['dodge-forward-roll', 'Forward roll', 'Evasion', 5.1],
  ['punch', 'One clean hit', 'Round hands', 4.85],
  ['sword-combo-finisher', 'Finisher', 'Final flourish', 5.25],
];
const spells = ['ember-bolt', 'frost-shard', 'clay-orb', 'fault-ring', 'ridge-lightning', 'sunthread-beam'];
const effects = ['Fire', 'Ice', 'Earth', 'Stone', 'Storm', 'Light'];

function combos(output) {
  const stage = host(1200, 1080);
  const arena = createArena(stage, defaultAppearance, false, lost);
  let previous = -1, track, partner;
  function frame(t) {
    const part = Math.floor(t / 4), progress = t / 4 - part;
    if (part !== previous) {
      track = sequence(presets[part].chain, false);
      partner = partners.find(item => item.id === partnersByPreset[part]);
      arena.show(track, partner);
      arena.reset(part === 3);
      previous = part;
    }
    const time = progress * (track.frames - 5);
    arena.sample(time, true);
    const step = activeStep(track, time);
    const hit = Math.min(...track.beats.map(beat => Math.abs(time - beat.frame)));
    const rush = Math.exp(-((hit ** 2) / 9));
    const zoom = (part === 3 ? 1.04 : 1.19) + .075 * ease(progress) + .065 * rush;
    shot(output.ctx, stage.firstElementChild, zoom, 932);
    return { title: presets[part].name, overline: 'Mukaeb vs. ' + partner.name,
      age: (time - step.start) / 24, detail: 'Move ' + (1 + step.index) + ' of ' + track.steps.length,
      label: step.move.label, progress: (time - step.start) / step.move.length, part: step.index,
      parts: track.steps.length, flash: rush * .42 };
  }
  return { frame, destroy() { arena.destroy(); stage.remove(); } };
}

function preview(index, isMagic) {
  const [id, label, detail, width] = styles[index];
  if (!isMagic) {
    const motion = getCombatMotion(id);
    const solo = createSoloSampler(motion, 'elastic', '', '');
    return {
      label, detail,
      draw(u) {
        const direction = index === 3 ? 1.6 : between(.32, 1.07, ease(u));
        const stage = solo.sample(motion.clip.frames * u, direction, { effects: true, overlay: false, reduced: false });
        stage.view = { width: width + .21 * Math.sin(Math.PI * u), height: 5.8, targetY: index === 2 ? 1.78 : 1.37, elevation: .21 };
        return stage;
      },
      destroy: solo.destroy,
    };
  }
  const spell = getStudy(spells[index]);
  const sampler = createStudySampler(spell, spell.variants.find(v => v.id === 'hit') ?? spell.variants[0]);
  const distance = sampler.target[2];
  const impact = sampler.timeline.cues.find(c => c.phase === 'impact')?.frame ?? 18;
  const end = Math.min(sampler.timeline.frames, impact + (index === 5 ? 30 : 10));
  return {
    label: spell.label, detail: effects[index],
    draw(u) {
      const direction = index === 3 ? .575 : .7 - .14 * ease(u);
      const view = { center: [0, distance / 2], worldHeight: 7.8, targetY: 1.34 };
      const stage = studyStage(sampler, view, Math.max(0, impact - 25) * (1-u) + end*u, direction,
        { reduced: false, onlyEffects: false, phase: 'all' });
      stage.view = { width: index === 3 ? 7.52 : 3.95 + distance * .47,
        height: 6.7 + (distance > 8 ? 1.72 : .22), targetY: 1.4, elevation: index === 3 ? .65 : .413 };
      return stage;
    },
    destroy: sampler.destroy,
  };
}

export async function montage(reel, output) {
  if (reel.kind === 'combos') return combos(output);
  const stage = host(1080, 1480);
  const court = new Image();
  court.src = '/src/vfx/practice-court.png';
  const [canvas] = await Promise.all([mount(stage, defaultAppearance, lost), court.decode()]);
  const magic = reel.kind === 'vfx';
  let previous = -1, take;
  function frame(t) {
    const part = Math.floor(t / 2), progress = t / 2 - part;
    if (previous !== part) {
      take?.destroy();
      take = preview(part, magic);
      previous = part;
    }
    const state = take.draw(progress);
    state.courtyard = true;
    const pan = Math.sin((part + .24 * progress) * 2.46);
    output.ctx.drawImage(court, -565 + pan * 535, 0, 2210, 1920);
    output.ctx.fillStyle = '#381b2629';
    output.ctx.fillRect(0, 0, 1080, 1920);
    canvas.draw(state);
    shot(output.ctx, stage.firstElementChild, 1, magic ? 920 : 935);
    return { title: magic ? 'Basin magic' : 'Combat motion',
      overline: magic ? 'Six spells from Windscar' : 'Inside the practice court',
      age: progress * 2, label: take.label, detail: take.detail, part, progress, parts: 6 };
  }
  return { frame, destroy() { take?.destroy(); canvas.destroy(); stage.remove(); } };
}
