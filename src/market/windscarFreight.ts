import { marketAction } from './client';
import type { WindscarFreightAction, WindscarFreightSnapshot } from './protocol';

export type { WindscarFreightAction, WindscarFreightSnapshot, WindscarShipment } from './protocol';

export async function windscarFreight(action: WindscarFreightAction, signal?: AbortSignal): Promise<WindscarFreightSnapshot> {
  const response = await marketAction('fixture', { type: 'windscar-freight', action }, signal);
  if (!response.windscarFreight) throw Error('This Practice market does not offer Windscar freight.');
  return response.windscarFreight;
}
