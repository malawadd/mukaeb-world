import { useEffect, useState } from 'react';
import type { GroundPoint } from '../playground/world';
import type { MarketWaypoint } from './guild/guildLayout';
import { advanceMarketRoute, findMarketRoute, marketRouteGuide, type MarketRoute } from './marketRoute';

export function useMarketRoute(destination: MarketWaypoint | null, samplePlayer: () => GroundPoint,
  showGuide: (guide: MarketWaypoint | null) => void) {
  const [current, setCurrent] = useState<{ destination: MarketWaypoint; route: MarketRoute | null }>();
  useEffect(() => {
    if (!destination) { showGuide(null); return; }
    let previous: GroundPoint | null = null;
    let route: MarketRoute | null = null;
    function update() {
      if (!destination || document.hidden) return;
      const point = samplePlayer();
      if (previous && Math.hypot(point.x - previous.x, point.z - previous.z) < .38) return;
      previous = point;
      route = (route && advanceMarketRoute(route, point)) ?? findMarketRoute(point, destination);
      const guide = route && marketRouteGuide(route);
      showGuide(guide && { ...guide, label: destination.label });
      setCurrent({ destination, route });
    }
    update();
    const timer = window.setInterval(update, 160);
    return () => window.clearInterval(timer);
  }, [destination, samplePlayer, showGuide]);
  return current?.destination === destination ? current.route : destination ? undefined : null;
}
