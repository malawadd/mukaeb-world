import type { CSSProperties } from 'react';
import type { Point } from '../game/model';
import { sanctumFloor } from '../game/sanctum';
import { direction, markedHall, type Trip } from './journey';
import { bridge, bridgePoint } from './routes';
import ui from './depths.module.css';

function polygon(points: Point[], cx: number, cz: number, span: number) {
  const corners = points.map(p => (50 + (p.x - cx) * 100 / span) + '% ' + (50 + (p.z - cz) * 100 / span) + '%');
  return { clipPath: 'polygon(' + corners.join(',') + ')' };
}

export function Chart({ trip }: { trip: Trip }) {
  const { room, state: s, route } = trip;
  const { player, sanctum } = s;
  const cx = sanctum ? 0 : (player.x + route.sites[room].x) * .5;
  const cz = sanctum ? 0 : player.z - 8;
  const span = sanctum ? 43 : 52;
  const target = direction(trip);
  const at = (p: Point): CSSProperties => ({
    left: (50 + (p.x - cx) * 100 / span) + '%', top: (50 + (p.z - cz) * 100 / span) + '%',
  });
  const extent = (distance: number) => distance * 100 / span + '%';
  const altars = sanctum ? (sanctum.objective === 'active' ? sanctum.seals : []) : trip.nodes[markedHall(trip)];
  return <div className={ui.map} role="img" aria-label={'Map of ' + route.sites[room].name}>
    {sanctum ? <i style={polygon(sanctumFloor, cx, cz, span)} /> :
      route.platforms.map((slabs, index) => {
        if (Math.abs(route.sites[index].z - cz) > 58) return null;
        return slabs.map((slab, piece) =>
          <i key={piece} style={{ ...at(slab), width: extent(slab.w), height: extent(slab.d), transform: 'translate(-50%, -50%)' }} />);
      })}
    {!sanctum && route.widths.map((w, i) => {
      const { start, end } = bridge(route, i);
      const a = bridgePoint(route, i, start), b = bridgePoint(route, i, end);
      const edge = (p: Point, d: number) => ({ x: p.x + d * w / 2, z: p.z });
      return <i key={i} className={i > trip.unlocked ? ui.closed : ''}
        style={polygon([edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)], cx, cz, span)} />;
    })}
    {altars.map((m, i) => <b key={i} style={at(m)} data-lit={m.value === 1} />)}
    {!sanctum && !trip.remembered && <span className={ui.spring} data-marker="spring" style={at(route.spring)} />}
    {sanctum && <span className={ui.enemy} data-marker="keeper" style={at(s.boss)} />}
    {target && target !== s.boss && <span className={ui.focus} data-marker="objective" style={at(target)} />}
    <span className={ui.you} data-marker="player" style={{ ...at(player), transform: 'translate(-50%,-50%) rotate(' + -s.facing + 'rad)' }} />
  </div>;
}
