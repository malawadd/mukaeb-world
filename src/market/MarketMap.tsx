import { useEffect, useRef } from 'react';
import type { MarketWaypoint } from './guild/guildLayout';
import { drawMarketMapBase, drawMarketMapOverlay, mapSizes, type MapPlayer, type MapVariant } from './marketMapDrawing';
import type { MarketRoute } from './marketRoute';
import { marketPlace } from './marketWorld';
import type { MarketStation } from './protocol';
import styles from './marketHud.module.css';

type MapProps = {
  samplePlayer: () => MapPlayer;
  variant?: MapVariant;
  target?: MarketStation | null;
  waypoint: MarketWaypoint | null;
  route: MarketRoute | null;
};

export function MarketMap({ samplePlayer, variant = 'compass', target, waypoint, route }: MapProps) {
  const map = useRef<HTMLCanvasElement>(null);
  const overlay = useRef({ target, waypoint, route });
  useEffect(() => { overlay.current = { target, waypoint, route }; }, [target, waypoint, route]);
  useEffect(() => {
    const element = map.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const { width, height } = mapSizes[variant];
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const base = document.createElement('canvas');
    base.width = element.width = Math.round(width * pixelRatio);
    base.height = element.height = Math.round(height * pixelRatio);
    const staticContext = base.getContext('2d');
    if (!staticContext) return;
    staticContext.scale(pixelRatio, pixelRatio);
    drawMarketMapBase(staticContext, variant);
    context.scale(pixelRatio, pixelRatio);
    const paint = () => {
      if (document.hidden) return;
      const { target, waypoint, route } = overlay.current;
      context.drawImage(base, 0, 0, width, height);
      drawMarketMapOverlay(context, variant, samplePlayer(), waypoint, route, marketPlace(target ?? null) ?? null);
    };
    paint();
    const timer = window.setInterval(paint, variant === 'compass' ? 75 : 130);
    return () => window.clearInterval(timer);
  }, [samplePlayer, variant]);
  if (variant === 'chart') return <canvas ref={map} width={mapSizes.chart.width}
    height={mapSizes.chart.height} aria-hidden="true" />;
  return <div className={styles.map} aria-label={waypoint ? `Market compass, waypoint ${waypoint.label}` : 'Market compass'}
    data-route-status={route ? (route.distance < 1.05 ? 'arrived' : 'active') : 'none'} role="img">
    <canvas ref={map} aria-hidden="true" />
    <span aria-hidden="true" className={styles.north}>N</span>
    <span aria-hidden="true" className={styles.south}>S</span>
    <span aria-hidden="true" className={styles.east}>E</span>
    <span aria-hidden="true" className={styles.west}>W</span>
  </div>;
}
