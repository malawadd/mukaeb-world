import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { blocksPortrait, conversationCamera, shopPanelWidth } from './labConversationCamera';
import { guildDesks, guildHall, guildRoads } from '../market/guild/guildLayout';
import { marketSegmentWalkable, withinMarketArea } from '../market/marketCollision';

const station = { id: 'merchant', name: 'Merchant', service: 'Counter', x: 0, z: 0, yaw: 0, color: 0x123456 };

function framePortrait(width: number, height: number, enteringFromBack = false, shopWorkspace = false) {
  const shot = conversationCamera({ x: 0, z: enteringFromBack ? -1 : 1 }, station, { width, height }, shopWorkspace);
  const camera = new PerspectiveCamera(shot.fov, width / height, .12, 96);
  camera.position.copy(new Vector3(shot.eye.x, shot.eye.y, shot.eye.z));
  camera.lookAt(shot.aim.x, shot.aim.y, shot.aim.z);
  camera.updateMatrixWorld();
  const face = new Vector3(Math.sin(shot.yaw) * .675, 1.79, Math.cos(shot.yaw) * .675).project(camera);
  return { shot, screenX: (face.x + 1) * width / 2, screenY: (1 - face.y) * height / 2 };
}

describe('first-person market framing', () => {
  it.each([700, 1000, 1920])('faces the merchant to the left of the counter at %ipx', (width) => {
    const { shot, screenX, screenY } = framePortrait(width, 720);
    expect(shot.eye.y).toBeCloseTo(1.84);
    expect(screenX).toBeGreaterThan(width * .17);
    expect(screenX).toBeLessThan(width - Math.min(412, width * .48) - 32);
    expect(screenY / 720).toBeCloseTo(.51, 2);
  });

  it('leaves faces clear above the small-screen counter', () => {
    const { screenX, screenY } = framePortrait(390, 844);
    expect(screenX).toBeCloseTo(195);
    expect(screenY).toBeGreaterThan(844 * .22);
    expect(screenY).toBeLessThan(844 * .32);
  });

  it.each([850, 1280, 1800])('leaves the clerk visible to the left of the expanded shop at %ipx', (width) => {
    const { screenX } = framePortrait(width, 768, false, true);
    expect(screenX).toBeGreaterThan(width * .1);
    expect(screenX).toBeLessThan(width - shopPanelWidth(width) - 55);
  });

  it('frames the clerk above the expanded touch workspace', () => {
    const { screenX, screenY } = framePortrait(390, 844, false, true);
    expect(screenX).toBeCloseTo(195);
    expect(screenY / 844).toBeGreaterThan(.15);
    expect(screenY / 844).toBeLessThan(.25);
  });

  it('keeps the lens in front of a counter when approached from the rear', () => {
    const { shot } = framePortrait(1000, 720, true);
    expect(shot.eye.z).toBeGreaterThan(2.5);
    expect(Math.abs(shot.yaw)).toBeLessThan(.35);
  });

  it('keeps a walking shopper out of the camera line only when they can block the merchant', () => {
    const { shot } = framePortrait(1000, 720);
    expect(blocksPortrait({ x: .2, z: 1 }, shot.eye, station)).toBe(true);
    expect(blocksPortrait({ x: 1.4, z: 1 }, shot.eye, station)).toBe(false);
    expect(blocksPortrait({ x: 0, z: -1 }, shot.eye, station)).toBe(false);
  });

  it('frames all four Guild work bays from the public aisle', () => {
    const aisle = guildRoads.find(road => road.x === guildHall.x && road.d === guildHall.d)!;
    for (const desk of guildDesks) {
      const shot = conversationCamera(desk.publicPoint, desk, { width: 1360, height: 920 });
      expect(withinMarketArea(shot.eye, aisle)).toBe(true);
      expect(marketSegmentWalkable(shot.eye, desk.publicPoint)).toBe(true);
      expect(Math.abs(shot.eye.x - guildHall.x)).toBeLessThan(Math.abs(desk.publicPoint.x - guildHall.x));
      expect(shot.eye.z).toBeCloseTo(desk.z);
      expect(shot.yaw).toBeCloseTo(desk.yaw);
      expect(shot.aim.y).toBeLessThan(1.7);
    }
  });
});
