import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { usePlazaScene } from '../integration-lab/useLabScene';
import type { WorldInput } from '../playground/world';
import { courtOfWard } from './marketDistricts';
import { projectMarketArt } from './marketArt';
import { createMarketCrowd } from './marketCrowd';
import { syncStreetFreight, type StreetFreight } from './marketCargo';
import { guildOpenWards, guildWardOf } from './guildPitches';
import type { GuildSnapshot } from './guildProtocol';
import { createMarketWorld, projectMarketPlaces, stepMarketWithTargets, type MarketWaypoint,
  type MarketWorld, type VisualShop } from './marketWorld';

const emptyShops: GuildSnapshot['shops'] = [];
const firstWards = [1, 2, 3, 4];
export function useMarketNeighborhood(appearance: MukaebAppearance, conversation: boolean, guild: GuildSnapshot | undefined,
  mark: (destination: MarketWaypoint | null) => void) {
  const [selectedWards, selectWards] = useState(firstWards);
  const [crowd] = useState(createMarketCrowd);
  const [preference] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'));
  const freight = useRef<StreetFreight | undefined>(undefined);
  const routes = guild?.world;
  useLayoutEffect(() => {
    freight.current = syncStreetFreight(routes, freight.current);
    crowd.sync(guild, freight.current);
  }, [crowd, guild, routes]);
  const shops = guild?.shops ?? emptyShops;
  const openWardIds = useMemo(() => guildOpenWards(shops), [shops]);
  const visitable = useMemo(() => new Set([...openWardIds, ...shops.flatMap((s) =>
    s.pitch && s.packed ? [guildWardOf(s.pitch)] : [])]), [openWardIds, shops]);
  const selection = selectedWards.map((ward, i) => visitable.has(ward) ? ward : firstWards[i]).join(',');
  const wards = useMemo(() => selection.split(',').map(Number), [selection]);
  // Polls also change balances and orders. Only visible address, sign and wardrobe changes require rebuilding scene assets.
  const signs = useMemo(() => JSON.stringify(shops.filter(({ pitch }) => pitch !== null && wards.includes(guildWardOf(pitch)))
    .map(({ pitch, name, agent, appearance: clothes, status, packed }) => ({ pitch, name, agent, appearance: clothes, status, packed }))
    .sort((a, b) => a.pitch! - b.pitch!)), [shops, wards]);
  const places = useMemo(() => projectMarketPlaces(wards, JSON.parse(signs) as VisualShop[]), [signs, wards]);
  useLayoutEffect(() => { crowd.setStations(places); }, [crowd, places]);
  const model = useMemo(() => ({
    create: createMarketWorld, attributes: 'market' as const, art: projectMarketArt(places, crowd),
    step(world: MarketWorld, input: WorldInput, dt: number) {
      const next = stepMarketWithTargets(world, input, dt, places);
      crowd.advance(next.player, dt, performance.now(), preference.matches);
      return next;
    },
  }), [places, crowd, preference]);
  const scene = usePlazaScene(appearance, model, { firstPersonConversation: conversation });
  const { update } = scene;
  useLayoutEffect(() => {
    update((world) => {
      const open = world.open && places.some((p) => p.id === world.open) ? world.open : null;
      if (open) return world;
      // Refresh the interaction prompt even when a page changes under a stationary player.
      return model.step({ ...world, open: null, player: { ...world.player, walking: true } },
        { x: 0, z: 0, interact: false }, 0);
    });
  }, [model, places, update]);
  const setDestination = useCallback((destination: MarketWaypoint | null) => {
    const ward = destination?.ward;
    if (ward) {
      const index = courtOfWard(ward);
      selectWards((prior) => prior[index] === ward ? prior : prior.map((value, i) => i === index ? ward : value));
    }
    mark(destination);
  }, [mark]);
  return { scene, places, wards, openWardIds, setDestination };
}
