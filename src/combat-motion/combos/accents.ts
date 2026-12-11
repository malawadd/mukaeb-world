import { Group, MathUtils, Vector3 } from 'three';
import { group, halo, ring, star, tau } from '../../workshop/hands/forms';
import { pulse, ribbon, spray, type Tick } from '../../workshop/hands/effects/flow';
import { sampleCombatSockets } from '../sockets';
import { braced, type Partner } from './partners';
import { playerAngle, playerScale, sampleSequence } from './performance';
import { playerX } from './player';
import type { Sequence } from './sequence';

const warm = ['#ff8238', '#ffdd66', '#fff7dc'];
const mint = ['#06c4ad', '#8fffcf', '#fffddd'];
const ice = ['#418aff', '#5ff5ff', '#f5ffff'];

export function buildAccents(sequence: Sequence, partner: Partner, low: boolean) {
  const root = new Group();
  const layers = sequence.beats.map(({ frame, step, left }) => {
    const layer = group(root);
    const samples: Tick[] = [];
    const fx = { root: layer, low, add: (update: Tick) => samples.push(update) };
    const { id, move } = step;
    const heavy = id === 'hammer';
    const colors = heavy || braced(partner.id) ? mint : id === 'frost' || left ? ice : warm;
    const radius = id === 'finish' || heavy ? 1.21 : id === 'comet' ? .63 : .86;
    const paths = Array.from({ length: 37 }, (_, i) => {
      const action = sampleSequence(sequence, Math.max(0, frame - 10 + i * .5), partner.height);
      const anchor = sampleCombatSockets(action.pose, {
        position: [playerX(action.advance), 0, -.16], yaw: playerAngle, scale: playerScale,
      });
      return new Vector3(...(move.clip ? anchor.tip : left ? anchor.offHand : anchor.hand));
    });
    const point = paths[20];
    const contact = new Vector3(MathUtils.clamp(point.x, .83, 1.12),
      heavy ? .24 : MathUtils.lerp(partner.height, point.y, .61), Math.max(.28, point.z));
    const path = (out: Vector3, t: number, u: number) => {
      const elapsed = t * 48 - (1 - u) * (move.clip ? 5 : 3.8);
      const at = MathUtils.clamp((elapsed + 10) * 2, 0, paths.length - 1);
      const i = Math.min(Math.floor(at), paths.length - 2);
      out.copy(paths[i]).lerp(paths[i + 1], at - i);
      out.y += Math.sin(u * Math.PI) * (left ? -.15 : .15);
    };
    ribbon(fx, colors[0], colors[2], move.clip ? .245 : .19, t => pulse(t, -.112, .009, .137), path);
    if (!low) ribbon(fx, colors[1], colors[2], .046, t => pulse(t, -.117, 0, .165), (out, t, u) => {
      path(out, t - .008, u);
      out.y += .158;
    });
    spray(fx, contact, 0, radius, colors, 13, true);
    const flash = star(layer, [contact.x, contact.y, contact.z + .46], .48, colors[2], 4);
    const light = halo(layer, [contact.x, contact.y, contact.z + .48], .83, colors[0]);
    const wave = ring(layer, [contact.x, heavy ? .026 : contact.y, contact.z], 1, .028, colors[1], tau * .87);
    wave.material.transparent = true;
    wave.material.depthWrite = false;
    wave.rotation.set(heavy ? -Math.PI / 2 : 0, heavy ? 0 : 1.04, 0);
    fx.add(t => {
      const spark = pulse(t, -.023, .012, .102);
      flash.rotation.z = .39 + t * 4;
      flash.scale.setScalar(radius * spark);
      light.material.opacity = .69 * spark;
      const age = MathUtils.smoothstep(t, -.012, .188);
      wave.material.opacity = (1 - age) * MathUtils.smoothstep(t, -.02, .014);
      wave.rotation.z = .32 + age;
      wave.scale.setScalar(.24 + (heavy ? 1.84 : .69) * age);
    });
    return (time: number) => {
      const age = (time - frame) / 48;
      layer.visible = age >= -.13 && age < .26;
      if (layer.visible) for (const update of samples) update(age);
    };
  });
  return { root, apply(time: number) { for (const layer of layers) layer(time); } };
}
