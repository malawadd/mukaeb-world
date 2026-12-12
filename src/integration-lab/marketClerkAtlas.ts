import { Assets, Rectangle, Texture } from 'pixi.js';
import type { TradeCostume } from '../character/rig/tradeCostume';
import { cameraYaw } from '../playground/renderers/actors';
import { clerkCell, clerkLooks, clerkSheetSize, type ClerkLook } from './clerkLooks';

const files = import.meta.glob('../../assets/market/clerks/clerks-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const lookKey = (role: TradeCostume, variant?: number) => role + (variant ?? '');
const slots = new Map(clerkLooks.map((look, i) => [lookKey(look.role, look.variant), i]));

export async function loadMarketClerks(requested: readonly ClerkLook[]) {
  const entries = new Map(requested.map((look) => {
    const key = lookKey(look.role, look.variant);
    return [key, slots.get(key)!];
  }));
  const pages = new Set([...entries.values()].map((slot) => Math.floor(slot / 6)));
  const sources = new Map(await Promise.all([...pages].map(async (page) => {
    const url = files[`../../assets/market/clerks/clerks-${page}.webp`];
    return [page, await Assets.load<Texture>(url)] as const;
  })));
  const frames = new Map([...entries].map(([key, slot]) => {
    const source = sources.get(Math.floor(slot / 6))!.source;
    const left = slot % 2 * clerkSheetSize.width;
    const top = Math.floor(slot % 6 / 2) * clerkSheetSize.height;
    const poses = Array.from({ length: clerkCell.poses }, (_, row) =>
      Array.from({ length: clerkCell.directions }, (_, direction) => new Texture({
        source, frame: new Rectangle(left + direction * clerkCell.width, top + row * clerkCell.height, clerkCell.width, clerkCell.height),
      })));
    return [key, poses] as const;
  }));
  return {
    texture(role: TradeCostume, yaw: number, row: number, variant?: number) {
      const angle = Math.round((yaw - cameraYaw) / (Math.PI / 4));
      const pose = row < 3 ? row : row < 19 ? 3 + Math.floor((row - 3) * 3 / 16) : 0;
      return frames.get(lookKey(role, variant))![pose][(angle % 8 + 8) % 8];
    },
    destroy() { for (const poses of frames.values()) for (const row of poses) for (const frame of row) frame.destroy(); },
  };
}
