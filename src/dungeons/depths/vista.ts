import * as T from 'three';
import type { MukaebAppearance } from '../../character/appearance';
import { disposeTree } from '../../character/rig/geometry';
import { shadows } from '../../workshop/hands/forms';
import { makeBoss } from '../art/boss';
import { makeHero } from '../game/hero';
import { bossMax, distance } from '../game/model';
import { sanctumScale } from '../game/sanctum';
import { beat } from '../game/stage';
import { atmosphere, themes } from './light';
import { monuments } from './monuments';
import { temple } from './temple';
import { signals } from './signals';
import type { Trip } from './journey';

const { smoothstep, clamp, lerp } = T.MathUtils;

export function createVista(host: HTMLElement, initial: Trip, appearance: MukaebAppearance, low: boolean, lost: () => void) {
  const { id, gear } = initial.state;
  const renderer = new T.WebGLRenderer({ antialias: !low, powerPreference: low ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(low ? 1 : 1.55, devicePixelRatio));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = T.PCFShadowMap;
  const canvas = renderer.domElement;
  const scene = new T.Scene();
  const scenery = new T.Group();
  scene.add(scenery);
  const palette = themes[id];
  const weather = atmosphere(scene, id, low);
  const architecture = monuments(id, low, initial.route.sites);
  scene.add(architecture.root);
  const ground = temple(scenery, initial.route, id, palette, low);
  const keeper = makeBoss(id, low);
  const hero = makeHero(appearance, gear, low);
  scene.add(keeper.root, hero.root);
  const effects = signals(scenery, id, palette, low);
  const cast = shadows(scenery);
  const bossShadow = cast(0, 0, 4.24, 3.38, .56);
  const playerShadow = cast(0, 0, 2.82, 1.81, .65);
  const camera = new T.PerspectiveCamera(55, 1, .12, 295);
  const center = new T.Vector3(), eye = new T.Vector3(), target = new T.Vector3();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, prior = -1, above = false, roomLift = 0;
  let intro = initial.room === 0 ? 1 : 0;
  let drag: { x: number; y: number } | undefined;
  let turn = 0, tilt = 0, lastDrag = 0;
  function begin(event: PointerEvent) {
    if (above || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY };
  }
  function look(event: PointerEvent) {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    turn = clamp(turn - (event.clientX - drag.x) * .006, -1.23, 1.23);
    tilt = clamp(tilt + (event.clientY - drag.y) * .005, -.35, .42);
    drag = { x: event.clientX, y: event.clientY };
    lastDrag = performance.now();
  }
  function release() { drag = undefined; }
  function loss(event: Event) { event.preventDefault(); lost(); }
  canvas.addEventListener('webglcontextlost', loss);
  canvas.addEventListener('pointerdown', begin);
  canvas.addEventListener('pointermove', look);
  canvas.addEventListener('lostpointercapture', release);
  host.append(canvas);

  function render(trip: Trip, overhead: boolean) {
    const { state: s, route, altitude: y } = trip;
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    const mobile = clamp((1.26 - aspect) * 1.34, 0, 1);
    const dt = Math.max(0, Math.min(.1, s.time - prior));
    const snap = prior < 0 || above !== overhead || s.time < prior || reduce.matches;
    above = overhead;
    prior = s.time;
    const fight = Boolean(s.sanctum);
    const { x, z } = s.player;
    const site = route.sites[trip.room];
    center.set(x, y, z);
    if (!drag && (s.speed > 0 || performance.now() - lastDrag > 3300)) {
      turn *= Math.exp(-dt * 6);
      tilt *= Math.exp(-dt * 6);
    }
    const close = fight ? 1 - smoothstep(distance(s.player, s.boss), 6, 20) : 0;
    const reveal = reduce.matches || overhead ? 0 : smoothstep(trip.reveal, 0, 1.8);
    if (trip.room !== 0 || drag || reduce.matches || overhead) intro = 0;
    intro = Math.max(0, intro - dt * (s.speed > .2 ? .93 : .13));
    const entrance = smoothstep(intro, 0, 1);
    const side = fight ? Math.abs(s.boss.x - x) : 0;
    const behind = fight ? smoothstep(s.boss.z - z, -4, 10) : 0;
    const descent = trip.room < 4 ? Math.max(0, y - route.sites[trip.room + 1].y) : 0;
    const lift = trip.room > trip.unlocked ? 3.1 : descent * .37;
    roomLift = lerp(roomLift, lift, reduce.matches ? 1 : 1 - Math.exp(-dt * 3));
    const heightBoost = fight ? 3 + close * 4 + behind * 10 : roomLift;
    const extra = fight ? side * (.39 + mobile * .76) + mobile * 4.4 : 0;
    const focus = fight ? lerp(x, s.boss.x, .35) : x;
    const back = 9.45 + 2.5 * mobile + (fight ? 3.2 : 0) + extra + entrance * 5;
    const kick = reduce.matches ? 0 : s.shake * .23 * Math.sin(s.time * 79);
    const look = overhead ? 0 : turn + entrance * (route.sites[1].x < 0 ? .28 : -.28);
    const range = overhead ? 10 : back;
    const rise = overhead ? 24 + mobile * 13 : 4.7 + heightBoost + extra * .53 + mobile * 1.8 + entrance * 2.6;
    const pitch = overhead ? 1.24 : Math.atan2(rise - (fight ? 2.5 : 1.8), back + 6) + tilt;
    eye.set(focus + Math.sin(look) * range + kick, y + rise, z + Math.cos(look) * range);
    if (fight) {
      eye.x = clamp(eye.x, -17, 17);
      eye.z = Math.max(eye.z, -15);
      eye.y -= reveal * 3;
      eye.z -= reveal * 6;
    }
    target.set(focus - Math.sin(look) * 7, eye.y - Math.tan(pitch) * (range + 7) + kick,
      z - Math.cos(look) * 7);
    if (overhead && fight) {
      // Frame the whole hall in landscape. On tall screens follow the pair
      // across its width, pulling back when the keeper and player separate.
      const mid = (x + s.boss.x) * .5 * clamp((1.1 - aspect) * 3, 0, 1);
      const altitude = Math.max(46 + 26 * mobile, (side + 11) / (.92 * aspect));
      eye.set(mid, altitude, 9);
      target.set(mid, 0, 0);
    } else if (overhead) target.set(x, y, z - 4);
    else if (fight) {
      target.y += 1.45 + reveal * 3.2;
      target.z += behind * 9;
    }
    camera.position.lerp(eye, snap ? 1 : 1 - Math.exp(-dt * 16));
    camera.lookAt(target);
    const fov = overhead ? 55 : 61 + mobile * 13;
    if (camera.aspect !== aspect || camera.fov !== fov) {
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const cave = site.shape === 'aisle' ? 1 - smoothstep(Math.abs(site.z - z), 6, 15) : 0;
    weather.sample(s.time, center, aspect, look, pitch, cave);
    architecture.sample(s.time, overhead, z);
    ground(trip, overhead);
    const show = fight || trip.room === 3 && trip.unlocked === 3;
    keeper.root.visible = bossShadow.visible = show;
    if (show) {
      const actor = fight ? s.boss : { x: 0, z: -7 };
      const { wind, strike } = beat(s);
      const fall = s.mode === 'won' ? smoothstep(s.resultTime, 0, 1.42) : 0;
      const scale = fight ? sanctumScale(s) : 2.75;
      keeper.root.position.set(actor.x, 0, actor.z);
      keeper.root.rotation.y = fight ? s.bossFacing : 0;
      keeper.root.scale.setScalar(scale);
      keeper.sample(s.time, Math.max(wind, reveal), strike, Math.max(s.recoil / .3, s.stagger > 0 ? .31 : 0),
        s.bossHp <= bossMax / 2, fall);
      bossShadow.scale.setScalar(scale);
      bossShadow.position.set(actor.x, .155, actor.z);
      bossShadow.material.opacity = .57 * (1 - fall);
    }
    hero.sample(s);
    hero.root.position.y = y;
    playerShadow.position.set(x, y + (fight ? .155 : .095), z);
    effects(trip);
    renderer.render(scene, camera);
  }

  return {
    render,
    destroy() {
      canvas.removeEventListener('webglcontextlost', loss);
      canvas.removeEventListener('pointerdown', begin);
      canvas.removeEventListener('pointermove', look);
      canvas.removeEventListener('lostpointercapture', release);
      scene.traverse(node => {
        if (node instanceof T.DirectionalLight) node.shadow.dispose();
        if (node instanceof T.InstancedMesh) node.dispose();
        if (node instanceof T.Sprite) {
          node.material.map?.dispose();
          node.material.dispose();
        }
      });
      weather.dispose();
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
