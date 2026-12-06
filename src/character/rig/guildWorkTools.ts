import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, TorusGeometry, TubeGeometry, Vector3, type Object3D } from 'three';
import type { GuildCostume } from './guildCostume';
import { box, cylinder, disposeTree, material } from './geometry';

function stamp(parent: Group) {
  cylinder(parent, .073, .17, [0, .031, .029], '#70402c', 9);
  cylinder(parent, .105, .052, [0, .127, .029], '#9a5834', 10);
  cylinder(parent, .085, .029, [0, -.062, .029], '#c69b60', 10);
  box(parent, [.256, .078, .221], [0, -.109, .029], '#8a4c32');
  box(parent, [.244, .026, .206], [0, -.151, .025], '#ad534c');
}

function routePen(parent: Group) {
  cylinder(parent, .022, .349, [.014, .016, .051], '#574539', 8);
  cylinder(parent, .032, .064, [.014, -.053, .051], '#d8ae69', 8);
  const tip = new Mesh(new CylinderGeometry(.016, .002, .07, 7), material('#2d504d'));
  tip.position.set(.014, -.142, .051);
  parent.add(tip);
  const plume = box(parent, [.099, .245, .018], [-.028, .201, .049], '#e1cea2');
  plume.rotation.z = .305;
  const ridge = box(parent, [.036, .19, .024], [-.063, .207, .059], '#b99d76');
  ridge.rotation.z = .305;
}

function heraldHorn(parent: Group) {
  const curve = new CatmullRomCurve3([
    new Vector3(-.029, .018, -.135), new Vector3(.01, -.016, .103),
    new Vector3(.112, -.028, .271), new Vector3(.277, .023, .389),
  ]);
  parent.add(new Mesh(new TubeGeometry(curve, 12, .068, 8, false), material('#c48242')));
  const direction = new Vector3(.54, .18, .74).normalize();
  const bell = new Mesh(new CylinderGeometry(.206, .068, .284, 12, 1, true), material('#dca55e'));
  bell.position.set(.335, .041, .457);
  bell.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
  parent.add(bell);
  const rim = new Mesh(new TorusGeometry(.205, .027, 7, 16), material('#ffce71'));
  rim.position.copy(bell.position).addScaledVector(direction, .144);
  rim.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), direction);
  parent.add(rim);
}

function coin(parent: Group) {
  const rim = cylinder(parent, .119, .041, [.022, -.101, .096], '#e6ae57', 12);
  rim.rotation.x = -.33;
  const center = cylinder(parent, .075, .046, [.022, -.101, .096], '#f6d384', 12);
  center.rotation.x = -.33;
}

const tools = { registrar: stamp, directory: routePen, crier: heraldHorn, comptroller: coin };

export function attachGuildWorkTool(rig: Object3D, role: GuildCostume) {
  const hand = rig.getObjectByName('right-hand')!;
  const previous = hand.getObjectByName('guild-held-tool');
  if (previous) {
    previous.removeFromParent();
    disposeTree(previous);
  }
  const prop = new Group();
  prop.name = 'guild-held-tool';
  prop.visible = false;
  tools[role](prop);
  hand.add(prop);
}
