import type { IncomingMessage, ServerResponse } from 'node:http';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import { MarketError } from './book';
import { parseMarket } from './requests';
import type { MarketRuntime } from './runtime';

export async function marketHttp(
  runtime: MarketRuntime, req: IncomingMessage, res: ServerResponse,
  readJson: (req: IncomingMessage) => Promise<unknown>,
  reply: (res: ServerResponse, status: number, body: unknown) => void,
) {
  if (req.method !== 'POST' || req.headers.origin !== runtime.options.origin) {
    return reply(res, 403, { error: 'Open the market from the same Lab origin.' });
  }
  try {
    const parsed = parseMarket(await readJson(req));
    if (!parsed) return reply(res, 400, { error: 'Invalid market action.' });
    const { session, cookie } = runtime.store.session(req.headers.cookie, runtime.options.origin.startsWith('https:'));
    if (cookie) res.setHeader('Set-Cookie', cookie);
    return reply(res, 200, await runtime.handle(session, parsed.mode, parsed.command));
  } catch (error) {
    const known = error instanceof MarketError || error instanceof ProviderFailure || error instanceof OperationPending;
    return reply(res, known ? 409 : 400, { error: known ? error.message : 'The market could not complete this request.' });
  }
}
