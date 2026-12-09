import type { Player, Position } from '../../free-roam/sim/types';
import { springHeightAt } from '../terrain';
import type { QuestBook } from './questTypes';

const skyGates = [{ x: 87, y: 9.5, z: -12 }, { x: 91, y: 17, z: -26 }, { x: 96, y: 22, z: -40 }];
const footGates = [{ x: 88, z: -18 }, { x: 92, z: -30 }, { x: 96, z: -42 }];

export function courseMarks(route: 'sky' | 'foot'): readonly Position[] {
  return route === 'sky' ? skyGates : footGates.map(at => ({ ...at, y: springHeightAt(at.x, at.z) }));
}

export function nextCourseMark(book: QuestBook) {
  return book.course && book.progress.kite === 'course' ? courseMarks(book.course.route)[book.course.gate] : undefined;
}

export function crossCourseMark(book: QuestBook, player: Player) {
  const at = nextCourseMark(book);
  const course = book.course;
  if (!course || !at || player.ride !== (course.route === 'sky' ? 'flight' : 'foot')) return null;
  const margin = course.route === 'sky' ? 3.15 : 2.1;
  if (Math.hypot(at.x - player.x, at.z - player.z, at.y - player.y) > margin) return null;
  const gate = course.gate + 1, done = gate === 3;
  return {
    book: { ...book, course: { ...course, gate }, flags: done ? { ...book.flags, kiteReadings: true as const } : book.flags },
    notice: done ? 'Three readings recorded. Land or walk in to Jouri at the high station.' : `Reading ${gate} of 3 recorded. Follow the next marker uphill.`,
  };
}
