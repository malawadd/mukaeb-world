import * as THREE from 'three';
import { costumeKey, costumeColors, type MukaebAppearance } from '../appearance';
import { disposeTree } from './geometry';
import { cloth } from './characterTextures';
import { createTravelerDetails } from './travelerCostume';

type CostumeParts = { core: THREE.Group; cube: THREE.Mesh; torso: THREE.Mesh; back: THREE.Mesh; panels: THREE.Group[] };
export function createCharacterCostume(parts: CostumeParts) {
  let key = '', accessories: THREE.Group | undefined;
  function fabric(mesh: THREE.Mesh, index: number | null, color: string, side: string, appearance: MukaebAppearance) {
    const palette = costumeColors(appearance), traveler = appearance.outfitId === 'traveler';
    const previous = (index === null ? mesh.material : (mesh.material as THREE.Material[])[index]) as THREE.MeshStandardMaterial;
    const next = new THREE.MeshStandardMaterial({ map: cloth(color, side, palette, traveler), roughness: 1 });
    previous.map?.dispose(); previous.dispose();
    if (index === null) mesh.material = next; else (mesh.material as THREE.Material[])[index] = next;
  }
  return (appearance: MukaebAppearance) => {
    if (costumeKey(appearance) === key) return;
    key = costumeKey(appearance);
    const palette = costumeColors(appearance), traveler = appearance.outfitId === 'traveler';
    for (const index of [0, 1, 2, 5]) fabric(parts.cube, index, index === 2 && !traveler ? palette.light : palette.blue, index === 2 ? 'top' : index === 5 ? 'back' : 'side', appearance);
    for (const panel of parts.panels) fabric(panel.children[0] as THREE.Mesh, null, traveler ? palette.blue : palette.light, 'coat', appearance);
    (parts.torso.material as THREE.MeshStandardMaterial).color.set(palette.red);
    (parts.back.material as THREE.MeshStandardMaterial).color.set(palette.blue);
    if (accessories) { accessories.removeFromParent(); disposeTree(accessories); accessories = undefined; }
    if (traveler) accessories = createTravelerDetails(parts.core, palette);
  };
}
