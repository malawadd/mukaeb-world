import type { IncomingMessage } from 'node:http';
import type { ProxyOptions } from 'vite';

const publicOrigin = 'https://world-eth.mukaeb.com';
const upstream = { target: 'http://127.0.0.1:3270', changeOrigin: true };
const loopbackHost = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::[0-9]+)?$/;

function allowsOrigin({ headers: { host, origin } }: IncomingMessage) {
  return origin === undefined || origin === publicOrigin
    || (host !== undefined && loopbackHost.test(host) && origin === `http://${host}`);
}

export const worldPreviewProxy: Record<string, ProxyOptions> = {
  // The SDK exchanges the guest credential for a short-lived WebSocket token on reconnect.
  '^/v1/identity/websocket-token$': {
    ...upstream,
    bypass: (request) => request.method === 'POST' && allowsOrigin(request) ? undefined : false,
  },
  '^/v1/database/mukaeb-story-sepolia/subscribe(?:\\?|$)': {
    ...upstream,
    ws: true,
    bypass: (request, response) => request.method === 'GET' && !response && allowsOrigin(request) ? undefined : false,
  },
  '^/v1(?:/|\\?|$)': { ...upstream, ws: true, bypass: () => false },
};
