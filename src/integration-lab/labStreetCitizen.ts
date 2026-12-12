import { box, placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { paintCitizen } from '../free-roam/renderers/lifeArt';
import { sampleConversation } from '../character/animations/conversation';
import type { CitizenPose, PlazaCitizen } from './labRender';

const coats = [0x788353, 0xa87058, 0x5b6481, 0x936887, 0xad7853, 0x637c80, 0x589c96, 0xbc8456, 0x805b7d];
const faces = [0xbc8463, 0xaa7457, 0xbfa183, 0x9b6657, 0xd8af8b, 0xbd9679, 0x855c4b, 0x9d7059, 0xc79771];
const trim = [0xb1c499, 0xf2cc89, 0xc8b5cc, 0xdfb285, 0xa49c74, 0xbdc8b3, 0xa9d2bf, 0xe0ad71, 0xe0aebb];
const cargo = [box(0, .54, .72, .62, .56, .48, 0x9f754f), box(0, 1.08, .72, .66, .07, .51, 0xc59360),
  box(0, .78, .964, .63, .065, .02, 0x74a492)];

export function makeStreetCitizen(entry: PlazaCitizen, index: number) {
  if (entry.paint) return {
    read: entry.read, paint(parts: CubeArt[], motion: CitizenPose, _seconds: number, reduced: boolean) {
      entry.paint!(parts, motion, reduced);
    },
  };
  const coat = coats[index % coats.length], accent = trim[index % trim.length];
  const face = faces[index % faces.length];
  const hat = index % 3 === 0 ? [box(0, 2.16, -.06, 1.12, .21, 1, accent), box(0, 2.37, -.09, .91, .12, .8, coat)]
    : index % 3 === 1 ? [box(0, 2.08, .24, 1.45, .11, 1.21, accent), box(.03, 2.19, -.06, .91, .24, .85, coat)]
    : [box(0, 2.08, 0, 1.43, .14, 1.18, accent), box(.56, 1.64, -.23, .29, .48, .25, accent)];
  const clothes = index % 2 ? [box(0, .41, .34, .67, .48, .09, coat), box(0, .63, .40, .72, .09, .08, accent)]
    : [box(-.27, .58, .33, .12, .45, .09, accent), box(.28, .58, .33, .12, .45, .09, accent)];
  return {
    read: entry.read,
    paint(parts: CubeArt[], motion: CitizenPose, seconds: number, reduced: boolean) {
      const pose = { ...motion, y: 0 };
      const stride = motion.walking && !reduced ? Math.sin(motion.distance * 4.4 + index) * .75 : 0;
      const chat = !motion.walking && entry.speaking?.();
      const speech = chat ? sampleConversation({
        seconds, seed: index, role: chat.text ? 'speak' : 'listen', lineSeconds: chat.age, text: chat.text,
        reducedMotion: reduced, style: index % 2 ? 'bright' : 'warm',
      }) : undefined;
      paintCitizen(parts, pose, coat, face, { stride, wave: 0, load: entry.carry ? cargo : undefined, speech, headwear: hat });
      placeBoxes(parts, pose, clothes);
    },
  };
}
