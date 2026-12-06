import type { IncomingMessage, ServerResponse } from 'node:http';
import { OperationPending } from '../integrations/provider';
import { MarketError } from './book';
import { guildFreightConfig } from './guild-freight-chain';
import { freightCatalog, freightCatalogPath, freightQuotePath } from './guild-freight-protocol';
import { serveGuildFreightQuote } from './guild-freight';
import type { MarketRuntime } from './runtime';

export async function guildFreightHttp(runtime: MarketRuntime, req: IncomingMessage, res: ServerResponse, path?: string) {
  if (req.method !== 'GET' || (path !== freightCatalogPath && path !== freightQuotePath)) return false;
  const config = runtime.options.testnet ? guildFreightConfig() : null;
  const origin = runtime.options.origin;
  let response: Response;
  try {
    if (path === freightCatalogPath) {
      response = Response.json(config ? freightCatalog(origin, config.payTo) : { x402Version: 2, items: [],
        pagination: { limit: 1, offset: 0, total: 0 } });
    } else if (!config) {
      response = Response.json({ error: 'The Guild freight budget is unavailable.' }, { status: 503 });
    } else {
      const header = req.headers['payment-signature'];
      response = await serveGuildFreightQuote(runtime.store, origin, typeof header === 'string' ? header : null);
    }
  } catch (error) {
    const known = error instanceof MarketError || error instanceof OperationPending;
    response = Response.json({ error: known ? error.message : 'The Guild could not verify this freight quote.' },
      { status: error instanceof MarketError ? 400 : 503 });
  }
  res.writeHead(response.status, { ...Object.fromEntries(response.headers), 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff' });
  res.end(await response.text());
  return true;
}
