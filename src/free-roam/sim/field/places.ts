import { heightAt } from '../terrain';
import type { Zone } from '../types';
import type { FieldPlace } from './types';

export function fieldPlace(x: number, z: number, zone: Zone = 'basin', lift = 0): FieldPlace {
  return { x, z, y: heightAt(zone, x, z) + lift, zone };
}
