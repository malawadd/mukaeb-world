import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { MukaebAppearance } from '../../character/appearance';
import { disposeTree } from '../../character/rig/geometry';
import { group, shadows } from '../../workshop/hands/forms';
import { buildAccents } from './accents';
import { lightCourt, makeCourt } from './court';
import { createPartner, posePartner, type Partner } from './partners';
import { playerScale, sampleSequence } from './performance';
import { createPlayer } from './player';
import type { Sequence } from './sequence';

function discard(root: T.Object3D) {
  root.removeFromParent();
  root.traverse(node => {
    if (node instanceof T.Sprite) {
      node.material.map?.dispose();
      node.material.dispose();
    }
  });
  disposeTree(root);
}

export function createArena(host: HTMLElement, appearance: MukaebAppearance, low: boolean, onLost: () => void) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: !low, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(low ? 1 : 1.75, devicePixelRatio));
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const light = lightCourt(scene, low);
  const showLamps = makeCourt(scene);
  const player = createPlayer(appearance);
  scene.add(player.root);
  const shadow = shadows(group(scene));
  const underPlayer = shadow(0, 0, 3.21, 1.81, .49);
  const underPartner = shadow(0, 0, 3.16, 1.94, .49);
  const camera = new T.OrthographicCamera(-4, 4, 3, -3, .05, 65);
  const canvas = renderer.domElement;
  host.append(canvas);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = .24;
  controls.maxPolarAngle = Math.PI / 2 - .075;
  controls.minZoom = .68;
  controls.maxZoom = 2.4;
  let overhead = false;
  let partner: Partner;
  let opponent: ReturnType<typeof createPartner>;
  let accents: ReturnType<typeof buildAccents>;
  let track: Sequence;

  function draw() {
    showLamps(camera);
    renderer.render(scene, camera);
  }
  function resize() {
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const aspect = width / height;
    camera.top = Math.max(overhead ? 8.62 : 5.99, 8.85 / aspect) / 2;
    camera.bottom = -camera.top;
    camera.left = -camera.top * aspect;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }
  function reset(top = overhead) {
    overhead = top;
    controls.target.set(0, top ? .52 : 1.37, 0);
    camera.position.set(top ? 2.4 : 0, top ? 10 : 4.26, top ? 5.2 : 11);
    camera.zoom = 1;
    controls.update();
    resize();
  }
  function lost(event: Event) {
    event.preventDefault();
    onLost();
  }
  canvas.addEventListener('webglcontextlost', lost);
  controls.addEventListener('change', draw);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  reset();

  return {
    show(next: Sequence, target: Partner) {
      if (target !== partner) {
        if (opponent) discard(opponent.root);
        opponent = createPartner(target.id, appearance);
        scene.add(opponent.root);
      }
      if (next !== track || partner !== target) {
        if (accents) discard(accents.root);
        accents = buildAccents(next, target, low);
        scene.add(accents.root);
      }
      track = next;
      partner = target;
    },
    sample(time: number, effects: boolean) {
      const frame = sampleSequence(track, time, partner.height);
      player.apply(frame, time / (track.playback === 'once' ? 48 : track.frames));
      posePartner(opponent, partner, track, time);
      underPlayer.position.x = player.root.position.x;
      underPlayer.material.opacity = .51 - .27 * Math.max(0, frame.pose.body.position[1] * playerScale);
      underPartner.position.x = opponent.root.position.x;
      underPartner.material.opacity = partner.id === 'ridge-kite' ? .19 : .48;
      accents.root.visible = effects;
      if (effects) accents.apply(time);
      draw();
    },
    reset,
    rotate(side: number) {
      camera.position.sub(controls.target).applyAxisAngle(T.Object3D.DEFAULT_UP, side * Math.PI / 6).add(controls.target);
      controls.update();
    },
    destroy() {
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener('webglcontextlost', lost);
      discard(scene);
      light.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
