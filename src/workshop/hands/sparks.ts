import type { Group } from 'three';
import { cyan, gem, gold, group, halo, ivory, ring, star, tau } from './forms';

const colors: Record<string, string> = {
  gloves: '#ffad58', gauntlets: cyan, frost: '#d0fbff', bloom: '#e2ff89', cannon: cyan, sun: '#ffe781', magnet: '#94f6ff',
};

export function sparks(parent: Group, id: string, low: boolean) {
  const accent = colors[id] ?? ivory;
  const portal = group(parent);
  const arc = ring(portal, [0, 0, 0], .566, .016, accent, tau * .723);
  const rim = ring(portal, [0, 0, .034], .634, .009, ivory, tau * .381);
  rim.rotation.z = Math.PI;
  for (const trail of [arc, rim]) {
    trail.material.transparent = true;
    trail.material.depthWrite = false;
  }
  const light = halo(portal, [0, 0, .421], .867, accent);
  const ambient = id === 'frost' || id === 'bloom' || id === 'sun';
  const fan = id === 'frost' || id === 'bloom';
  const arcs = id === 'sun' || id === 'gloves';
  const flares = Array.from({ length: low ? 5 : 9 }, (_, i) => {
    const paint = i % 2 === 0 ? accent : id === 'frost' ? ivory : gold;
    if (id === 'bloom') return gem(parent, [0, 0, 0], [1, 1, 1], i % 2 ? '#ff8057' : '#9dcb4c');
    if (id === 'frost') return gem(parent, [0, 0, 0], [1, 1, 1], paint, true);
    return star(parent, [0, 0, 0], 1, paint, i % 2 === 0 ? 4 : 5);
  });
  return (clock: number, power: number, burst: number, reveal: number, height: number) => {
    const size = Math.max(power, burst);
    const reach = Math.min(id === 'frost' ? .755 : 1, (height - .08) / (1.34 + .23 * size));
    portal.visible = size > .025;
    portal.scale.setScalar(.57 + .712 * size);
    portal.rotation.set(.52 * Math.cos(clock), .38 * Math.sin(clock), clock * 2);
    arc.material.opacity = rim.material.opacity = .83 * (arcs ? size : burst);
    arc.visible = rim.visible = arc.material.opacity > .01;
    light.material.opacity = .289 * size;
    flares.forEach((part, i) => {
      const phase = (i * .381966 + clock / tau + 1) % 1;
      const angle = fan ? (i / (flares.length - 1) - .5) * 2.72 : tau * i / flares.length + clock;
      const radius = (fan ? .67 : .48) + .421 * phase + .23 * size;
      const s = Math.sin(phase * Math.PI) * ((ambient ? .049 * reveal : 0) + size * .108);
      part.visible = s > .005;
      part.position.set(Math.sin(angle) * radius, Math.cos(angle) * radius + .22 * phase, .186 * Math.cos(i)).multiplyScalar(reach);
      part.rotation.set(.4 * Math.sin(angle), .36 * Math.cos(angle), id === 'frost' ? -angle : clock + i);
      part.scale.set(s * .725, s * (id === 'frost' ? 1.48 : 1.07), s * .727);
    });
  };
}
