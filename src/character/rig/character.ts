import * as THREE from 'three';
import { poseReaction, type CharacterPose } from '../pose';
import { box, material, texture } from './geometry';
import { colors, drawFace } from './characterTextures';
import { appearanceKey, costumeColors, defaultAppearance, type MukaebAppearance } from '../appearance';
import { createCharacterCostume } from './characterCostume';
import type { FaceReaction } from '../faceDrawing';

// Adapted from the supplied character-playground: rigid cube, floating extremities, canvas face.
export function createMukaeb(initialAppearance: MukaebAppearance = defaultAppearance) {
  const root = new THREE.Group(); root.name = 'mukaeb';
  const core = new THREE.Group(); core.position.y = 1.36; root.add(core);
  const face = texture((ctx) => drawFace(ctx, initialAppearance));
  const mapped = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 1 });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.65, 1.65), [
    material(colors.blue), material(colors.blue),
    material(colors.light), material(colors.ink), mapped(face.map), material(colors.blue),
  ]);
  cube.position.y = .825; cube.name = 'rigid-cube'; core.add(cube);
  const torso = box(core, [.64, .72, .62], [0, -.42, .16], colors.red);
  torso.name = 'tiny-torso';
  const panels: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * .63, -.04, 0); core.add(pivot);
    pivot.name = side < 0 ? 'left-coat' : 'right-coat';
    const shape = new THREE.Shape();
    shape.moveTo(-.15, 0); shape.lineTo(.15, 0); shape.lineTo(.24, -.88); shape.lineTo(-.21, -.88);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .09, bevelEnabled: false }), material(colors.light));
    mesh.rotation.y = side * -.24; mesh.position.z = .4; pivot.add(mesh); panels.push(pivot);
  }
  const back = box(core, [1.68, .83, .06], [0, -.44, -.73], colors.blue);
  const hands: THREE.Group[] = [];
  const feet: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const hand = new THREE.Group(); hand.name = side < 0 ? 'left-hand' : 'right-hand'; root.add(hand);
    const palm = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .13, 12), material(colors.skin));
    palm.rotation.x = Math.PI / 2; palm.name = 'palm';
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.151, .03, 5, 16), material(colors.ink)); rim.position.z = .074;
    hand.add(palm, rim); hand.position.set(side * 1.15, .95, .33); hands.push(hand);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), material(colors.ink));
    foot.name = side < 0 ? 'left-foot' : 'right-foot'; foot.scale.set(.21, .14, .30);
    foot.position.set(side * .32, .16, .14); root.add(foot); feet.push(foot);
  }
  root.traverse((object) => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
  let stamp = '';
  let appearance = initialAppearance;
  let appearanceStamp = '';
  const applyCostume = createCharacterCostume({ core, cube, torso, panels, back });
  function applyAppearance(next: MukaebAppearance) {
    if (appearanceKey(next) === appearanceStamp) return;
    appearanceStamp = appearanceKey(next); appearance = next; stamp = ''; applyCostume(next);
    for (const hand of hands) ((hand.getObjectByName('palm') as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(costumeColors(next).skin);
    drawFace(face.ctx, next); face.map.needsUpdate = true;
  }
  applyAppearance(initialAppearance);
  const target = new THREE.Vector3();
  function setFaceReaction(id: string, reaction: FaceReaction) {
    if (stamp === id) return;
    stamp = id;
    drawFace(face.ctx, appearance, reaction);
    face.map.needsUpdate = true;
  }
  return {
    root, applyAppearance, setFaceReaction,
    update(pose: CharacterPose, time: number, dt: number, reduced: boolean, deskLesson = false) {
      const wave = reduced ? .35 : Math.sin(time * 4.5);
      const breath = reduced ? 0 : Math.sin(time * 1.8) * .018;
      const alpha = reduced ? 1 : 1 - Math.exp(-7 * dt);
      const reading = pose === 'reading', greeting = pose === 'greeting', celebrate = pose === 'celebrating', questioning = pose === 'questioning';
      core.position.y = THREE.MathUtils.lerp(core.position.y, 1.36 + breath + (celebrate ? Math.abs(wave) * .09 : 0), alpha);
      core.rotation.x = THREE.MathUtils.lerp(core.rotation.x, reading ? .15 : pose === 'thinking' ? -.03 : .015, alpha);
      core.rotation.z = THREE.MathUtils.lerp(core.rotation.z, questioning ? -.15 : pose === 'thinking' ? -.08 : greeting ? .045 : 0, alpha);
      hands.forEach((hand, i) => {
        const side = i === 0 ? -1 : 1;
        let x = side * 1.15, y = .98 + breath, z = .4;
        if (reading) { x = side * .85; y = 1.48; z = 1.1; }
        if (greeting && i === 1) { x = 1.32; y = 2.12 + wave * .12; z = .6; }
        if (pose === 'pointing' && i === 0) { x = -1.4; y = 1.65; z = .8; }
        if (pose === 'thinking' && i === 0) { x = -.72; y = 1.65; z = 1; }
        if (questioning) { x = i === 0 ? -.72 : 1.32; y = i === 0 ? 1.8 : 1.5; z = i === 0 ? 1.03 : .6; }
        if (celebrate) { x = side * 1.28; y = 2.1 + wave * .08; z = .5; }
        if (deskLesson && i === 0 && pose === 'pointing') { x = -1.15; y = 2.7; z = .25; }
        if (deskLesson && i === 0 && (pose === 'thinking' || questioning)) { x = -.45; y = 2.8; z = .3; }
        if (deskLesson && celebrate) y = 3.55 + wave * .08;
        target.set(x, y, z); hand.position.lerp(target, alpha);
        hand.rotation.z = greeting && i === 1 ? -.35 + wave * .23 : -side * .08;
      });
      feet.forEach((foot, i) => { foot.rotation.x = reading ? -.25 : 0; foot.position.z = reading ? .52 : .14; foot.position.y = .16 + (celebrate ? Math.abs(wave) * .04 : 0); foot.rotation.z = i === 0 ? -.08 : .08; });
      panels.forEach((panel, i) => { panel.rotation.z = (i === 0 ? -1 : 1) * (.03 + breath); });
      const phase = reduced ? 0 : time % 4.6;
      const blink = phase > 4.35 ? Math.sin((phase - 4.35) / .25 * Math.PI) : 0;
      const next = `${Math.round(blink * 8)}-${pose}`;
      setFaceReaction(next, { blink, ...poseReaction(pose) });
    },
  };
}
