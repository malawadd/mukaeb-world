import { useCallback, useEffect, useState } from 'react';
import { isAppearance, parseAppearance, type MukaebAppearance } from '../character/appearance';
import {
  advanceSlotCheckpoint, checkpointAfterCertificate, checkpointRequiresCertificate, createFixtureStoryCertificate, fixtureStoryCertificatePolicy, isStoryCheckpoint, isStorySlotId,
  normalizeCertificateLabel, normalizeCertificateName,
  type StoryCertificateInput, type StoryCheckpoint, type StorySlot, type StorySlotId,
} from '../story/model';
import { storyTestFixtures } from '../story/runtime';
import type { ProfileState } from './types';

const storageKey = 'mukaeb-world:story-slots:v3';
type RecordV3 = { version: 3; slots: StorySlot[] };
let session: RecordV3 | null = null;
let memoryOnly = false;

function readSlots() {
  if (memoryOnly) return session;
  try {
    const text = localStorage.getItem(storageKey);
    if (text === null) return null;
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== 'object' || !('version' in value) || value.version !== 3
      || !('slots' in value) || !Array.isArray(value.slots)) return null;
    const unique = new Map<StorySlotId, StorySlot>();
    for (const slot of value.slots) {
      if (slot && isStorySlotId(slot.slot) && typeof slot.saveId === 'string' && isAppearance(slot.appearance) && isStoryCheckpoint(slot.stage)) {
        unique.set(slot.slot, slot);
      }
    }
    return { version: 3, slots: [...unique.values()] } satisfies RecordV3;
  } catch { return null; }
}

function writeSlots(slots: StorySlot[]) {
  session = { version: 3, slots };
  try {
    localStorage.setItem(storageKey, JSON.stringify(session));
    memoryOnly = false;
  } catch { memoryOnly = true; }
}

function locked<T>(action: () => T): Promise<T> {
  if (navigator.locks) return navigator.locks.request(storageKey, action);
  return Promise.resolve().then(action);
}

export function useBrowserStorySlots(legacy: Pick<ProfileState, 'appearance' | 'story'>) {
  const [storySlots, setSlots] = useState<readonly StorySlot[]>(() => readSlots()?.slots ?? []);
  const [slotStorageWarning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (!event.key || event.key === storageKey) setSlots(readSlots()?.slots ?? []);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const mutate = useCallback(async (update: (slots: readonly StorySlot[]) => StorySlot[]) => {
    await locked(() => {
      const current = readSlots();
      const adopted: StorySlot[] = !current && legacy.appearance ? [{
        slot: 1, saveId: crypto.randomUUID(), appearance: legacy.appearance,
        stage: legacy.story === 'opening' || legacy.story === 'childhood' ? legacy.story : 'complete',
      }] : [];
      const slots = update(current?.slots ?? adopted);
      writeSlots(slots);
      setSlots(slots);
      setWarning(memoryOnly ? 'Browser storage is unavailable. These story slots last until you reload.' : null);
    });
  }, [legacy.appearance, legacy.story]);

  const prepareSlots = useCallback(() => mutate((slots) => [...slots]), [mutate]);

  async function saveSlot(slot: StorySlotId, appearance: MukaebAppearance) {
    if (!isStorySlotId(slot) || !isAppearance(appearance)) throw new Error('This character cannot be saved to that slot.');
    await mutate((slots) => {
      const saved = slots.find((entry) => entry.slot === slot);
      const parsed = parseAppearance(appearance);
      if (saved) {
        if (JSON.stringify(saved.appearance) === JSON.stringify(parsed)) return [...slots];
        throw new Error('This story slot already has a character.');
      }
      return [...slots, { slot, saveId: crypto.randomUUID(), appearance: parsed, stage: 'opening' }];
    });
  }

  async function advanceSlot(slot: StorySlotId, target: StoryCheckpoint) {
    await mutate((slots) => {
      const selected = slots.find((entry) => entry.slot === slot);
      if (!selected) throw new Error('This story slot is empty.');
      const stage = advanceSlotCheckpoint(selected.stage, target);
      if (selected.stage !== stage && checkpointRequiresCertificate(stage) && !selected.certificate) {
        throw new Error('Sign the birth certificate before completing this chapter.');
      }
      return slots.map((entry) => entry.slot === slot ? { ...entry, stage } : entry);
    });
  }

  async function signCertificate(slot: StorySlotId, input: StoryCertificateInput) {
    if (!storyTestFixtures) throw new Error('Connect to the Sepolia story service before signing.');
    await mutate((slots) => {
      const selected = slots.find((entry) => entry.slot === slot);
      if (!selected) throw new Error('This story slot is empty.');
      if (selected.certificate) {
        if (selected.certificate.label === normalizeCertificateLabel(input.label)
          && selected.certificate.displayName === normalizeCertificateName(input.displayName)
          && selected.certificate.termsVersion === input.termsVersion && selected.certificate.termsDigest === input.termsDigest) return [...slots];
        throw new Error('This certificate has already been signed.');
      }
      if (selected.stage !== 'birth-certificate' && selected.stage !== 'childhood' && selected.stage !== 'complete') {
        throw new Error('This certificate is not ready to sign.');
      }
      const certificate = createFixtureStoryCertificate(input);
      if (slots.some((entry) => entry.certificate?.fullName === certificate.fullName)) throw new Error('This ENS handle is already taken.');
      return slots.map((entry) => entry.slot === slot ? {
        ...entry, certificate, stage: checkpointAfterCertificate(entry.stage),
      } : entry);
    });
  }

  const certificatePolicy = storyTestFixtures ? fixtureStoryCertificatePolicy : null;
  return { storySlots, certificatePolicy, prepareSlots, saveSlot, advanceSlot, signCertificate, slotStorageWarning };
}
