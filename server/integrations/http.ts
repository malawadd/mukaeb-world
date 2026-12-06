import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import type { LabRuntime } from './runtime';
import { isOperationId, parseRequest } from './requests';
import { marketHttp } from '../market/http';
import type { MarketRuntime } from '../market/runtime';
import { guildFreightHttp } from '../market/guild-freight-http';

function sameKey(key: string | string[] | undefined, expected: string) {
  return typeof key === 'string' && Buffer.byteLength(key) === Buffer.byteLength(expected)
    && timingSafeEqual(Buffer.from(key), Buffer.from(expected));
}

function reply(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage) {
  if (!req.headers['content-type']?.toLowerCase().startsWith('application/json')) throw Error('Expected a JSON request.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(String(part));
    size += chunk.length;
    if (size > 4096) throw Error('Lab request is too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

export function createLabServer(runtime: LabRuntime, config: { key: string; setupKey: string; origin: string; market?: MarketRuntime }) {
  return createServer(async (req, res) => {
    const path = req.url?.split('?', 1)[0];
    const setup = path === '/api/integrations/setup';
    if (!sameKey(req.headers['x-mukaeb-lab'], setup ? config.setupKey : config.key)) return reply(res, 403, { error: 'Private Lab endpoint.' });
    const origin = req.headers.origin;
    if (origin && origin !== config.origin) return reply(res, 403, { error: 'Unexpected Lab origin.' });
    if (config.market && await guildFreightHttp(config.market, req, res, path)) return;
    if (req.method === 'GET' && path === '/api/market/status' && config.market) {
      return reply(res, 200, { testnet: config.market.options.testnet });
    }
    if (path === '/api/market' && config.market) return marketHttp(config.market, req, res, readJson, reply);
    if (req.method === 'GET' && path === '/api/integrations/status') return reply(res, 200, runtime.status());
    const id = path?.match(/^\/api\/integrations\/operations\/([^/]+)$/)?.[1];
    if (req.method === 'GET' && isOperationId(id)) {
      const operation = runtime.store.get(id);
      return operation ? reply(res, 200, operation) : reply(res, 404, { error: 'Operation was not found.' });
    }
    if (req.method !== 'POST' || !(path === '/api/integrations/operations' || setup)) return reply(res, 404, { error: 'Lab endpoint was not found.' });
    try {
      const request = parseRequest(await readJson(req), setup);
      if (!request || setup && request.action !== 'provision') return reply(res, 400, { error: 'Invalid Lab action.' });
      return reply(res, 202, runtime.begin(request));
    } catch {
      return reply(res, 400, { error: 'Invalid or conflicting Lab action.' });
    }
  });
}
