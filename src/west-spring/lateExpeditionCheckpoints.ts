import { advanceCommonDrawCheckpoint, type CommonDrawCheckpoint } from './dungeon/commonDrawCheckpoint';
import { advanceHollowCheckpoint, type HollowCheckpoint } from './dungeon/hollowBell';
import { advanceMothglassCheckpoint } from './dungeon/mothglassCheckpoint';
import type { MothglassCheckpoint } from './dungeon/mothglassState';
import { advanceThreadglassCheckpoint, type ThreadglassCheckpoint } from './dungeon/threadglass';
import type { SpringWorld } from './simulation';

export function withHollowCheckpoint(world: SpringWorld, checkpoint?: HollowCheckpoint) {
  if (!checkpoint || world.inVault !== 'hollow-bell' || world.book.flags.hollowCleared) return world;
  const hollowCheckpoint = advanceHollowCheckpoint(world.book.hollowCheckpoint, checkpoint);
  return hollowCheckpoint === world.book.hollowCheckpoint ? world : { ...world, book: { ...world.book, hollowCheckpoint } };
}

export function withThreadglassCheckpoint(world: SpringWorld, checkpoint?: ThreadglassCheckpoint) {
  if (!checkpoint || world.inVault !== 'threadglass-archive' || world.book.flags.threadglassCleared) return world;
  const threadglassCheckpoint = advanceThreadglassCheckpoint(world.book.threadglassCheckpoint, checkpoint);
  return threadglassCheckpoint === world.book.threadglassCheckpoint ? world : { ...world, book: { ...world.book, threadglassCheckpoint } };
}

export function withCommonDrawCheckpoint(world: SpringWorld, checkpoint?: CommonDrawCheckpoint) {
  if (!checkpoint || world.inVault !== 'common-draw' || world.book.flags.commonDrawCleared) return world;
  const commonDrawCheckpoint = advanceCommonDrawCheckpoint(world.book.commonDrawCheckpoint, checkpoint);
  return commonDrawCheckpoint === world.book.commonDrawCheckpoint ? world : { ...world, book: { ...world.book, commonDrawCheckpoint } };
}

export function withMothglassCheckpoint(world: SpringWorld, checkpoint?: MothglassCheckpoint) {
  if (!checkpoint || world.inVault !== 'mothglass-house' || world.book.flags.mothglassCleared) return world;
  const mothglassCheckpoint = advanceMothglassCheckpoint(world.book.mothglassCheckpoint, checkpoint);
  return mothglassCheckpoint === world.book.mothglassCheckpoint ? world : { ...world, book: { ...world.book, mothglassCheckpoint } };
}
