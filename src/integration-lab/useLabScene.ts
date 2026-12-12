import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { useWorldGraphics } from '../graphics/quality';
import type { GameControls } from '../playground/controls';
import { WORLD_STEP, type WorldInput } from '../playground/world';
import { reportGuildWork } from './labGuildWork';
import type { LabFrame, PlazaArt, PlazaWorld } from './labRender';
import { createPlazaCameras, type CameraStatus, type LabView } from './plazaCameras';
import { createLabWorld, stepLab, type CourierRoute, type LabState, type WaymarkId } from './labWorld';

const views = {
  overhead: () => import('./labOverhead'),
  perspective: () => import('./labPerspective'),
};

export type { LabView };

function hud<World extends PlazaWorld>({ nearby, open, route, seals }: World): Pick<World, 'nearby' | 'open' | 'route' | 'seals'> {
  return { nearby, open, route, seals };
}

type PlazaModel<World extends PlazaWorld> = {
  create: () => World;
  step: (world: World, input: WorldInput, dt: number) => World;
  art?: PlazaArt;
  attributes: 'lab' | 'market';
};

export function usePlazaScene<World extends PlazaWorld>(
  appearance: MukaebAppearance,
  model: PlazaModel<World>,
  { firstPersonConversation = false, initialView = 'overhead' }: { firstPersonConversation?: boolean; initialView?: LabView } = {},
) {
  const [initial] = useState(model.create);
  const current = useRef(initial);
  const cameras = useRef<ReturnType<typeof createPlazaCameras> | null>(null);
  const timestamp = useRef(0);
  const advice = useRef<{ station: World['open']; key: string; text: string; startedAt: number } | null>(null);
  const cargo = useRef(false);
  const shopWorkspace = useRef(false);
  const map = useRef<HTMLDivElement>(null);
  const input = useRef<GameControls | null>(null);
  const worldQuality = useWorldGraphics();
  const look = appearanceKey(appearance);
  const player = useMemo(() => appearance, [look]);
  const [nearby, setNearby] = useState(() => hud<World>(current.current));
  const [guildCall, setGuildCall] = useState<number | null>(null);
  const lastCall = useRef<number | null>(null);
  const [view, setView] = useState(initialView);
  const [conversationUnavailable, setConversationUnavailable] = useState(false);
  const conversationRequested = firstPersonConversation && Boolean(nearby.open)
    && !model.art?.stations.find((station) => station.id === nearby.open)?.vacant;
  const conversationView = conversationRequested && !conversationUnavailable;
  const renderView = conversationView ? 'perspective' : conversationRequested && conversationUnavailable ? 'overhead' : view;
  const currentConversation = useRef(conversationView);
  const [request, setRequest] = useState(0);
  const [graphics, setGraphics] = useState<CameraStatus>({
    view: initialView, status: 'loading',
  });
  const status = graphics.view === renderView ? graphics.status : 'loading';

  useLayoutEffect(() => { currentConversation.current = conversationView; }, [conversationView]);

  const apply = useCallback((next: World) => {
    const previous = current.current;
    current.current = next;
    if (previous.open !== next.open) setConversationUnavailable(false);
    if (previous.nearby !== next.nearby || previous.open !== next.open || previous.seals !== next.seals || previous.route !== next.route) {
      setNearby(hud<World>(next));
    }
  }, []);
  const update = useCallback((change: (world: World) => World) => apply(change(current.current)), [apply]);
  const setDialogue = useCallback((station: World['open'] | undefined, key: string | undefined, text: string | undefined) => {
    if (!station || !key || !text) advice.current = null;
    else if (advice.current?.key !== key) advice.current = { station, key, text, startedAt: timestamp.current };
  }, []);
  const setCargo = useCallback((visible: boolean) => { cargo.current = visible; }, []);
  const setShopWorkspace = useCallback((active: boolean) => { shopWorkspace.current = active; }, []);
  const samplePlayer = useCallback(() => current.current.player, []);

  useLayoutEffect(() => {
    const host = map.current!;
    const target = document.createElement('div');
    target.className = 'game-canvas';
    host.append(target);
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, balance = 0;
    let previous: number | undefined;
    let lastX: number | undefined, lastZ: number | undefined;
    function drawing(): LabFrame {
      const line = advice.current;
      const speech = line && line.station === current.current.open
        ? { text: line.text, seconds: timestamp.current - line.startedAt } : undefined;
      return {
        elapsed: timestamp.current, reducedMotion: preference.matches, speech, cargo: cargo.current,
        firstPersonConversation: currentConversation.current, shopWorkspace: shopWorkspace.current,
      };
    }

    function updateHud() {
      const { x, z } = current.current.player;
      if (lastX !== x || lastZ !== z) {
        target.setAttribute(`data-${model.attributes}-x`, String(x));
        target.setAttribute(`data-${model.attributes}-z`, String(z));
        lastX = x;
        lastZ = z;
      }
      if (model.art?.guildWorkArea) {
        const call = reportGuildWork(target, model.art, current.current, drawing());
        if (lastCall.current !== call) {
          lastCall.current = call;
          setGuildCall(call);
        }
      }
    }

    function tick(now: number) {
      if (!document.hidden) {
        if (previous !== undefined) balance += Math.min(.2, (now - previous) / 1000);
        previous = now;
        while (balance >= WORLD_STEP) {
          const movement = input.current?.read() ?? { x: 0, z: 0, interact: false };
          apply(model.step(current.current, movement, WORLD_STEP));
          timestamp.current += WORLD_STEP;
          balance -= WORLD_STEP;
        }
        updateHud();
        pair.draw();
      } else previous = undefined;
      if (pair.ready()) frame = requestAnimationFrame(tick);
    }

    const pair = createPlazaCameras({
      target, player, art: model.art, load: views,
      world: () => current.current, frame: drawing,
      status(next) {
        cancelAnimationFrame(frame);
        previous = undefined;
        if (next.status === 'ready') {
          updateHud();
          frame = requestAnimationFrame(tick);
        } else input.current?.clear();
        if (next.status === 'unavailable' && next.view === 'perspective' && currentConversation.current) {
          setConversationUnavailable(true);
        } else setGraphics(next);
      },
    });
    cameras.current = pair;
    return () => {
      cameras.current = null;
      cancelAnimationFrame(frame);
      pair.destroy();
      target.remove();
    };
  }, [apply, model, player, worldQuality]);

  useLayoutEffect(() => {
    input.current?.clear();
    cameras.current?.select(renderView);
  }, [model, player, renderView, request, worldQuality]);

  return {
    map, input, status, view, renderView, conversationView, ...nearby,
    switchView(next: LabView) { input.current?.clear(); setView(next); },
    retry() { setRequest((attempt) => attempt + 1); },
    close() { input.current?.clear(); apply({ ...current.current, open: null }); },
    update, setDialogue, setCargo, setShopWorkspace, samplePlayer, guildCall,
  };
}

const labModel = { create: createLabWorld, step: stepLab, attributes: 'lab' } as const;
const emptySeals: readonly WaymarkId[] = [];

export function useLabScene(appearance: MukaebAppearance) {
  const scene = usePlazaScene<LabState>(appearance, labModel);
  const { update } = scene;
  const setRoute = useCallback((route: CourierRoute) => update((world) => ({ ...world, route, seals: [] })), [update]);
  return { ...scene, route: scene.route ?? null, seals: scene.seals ?? emptySeals, setRoute };
}
