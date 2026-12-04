const sessionTokens = new Map<string, string>();

export function guestTokenKey(host: string, database: string) {
  const url = new URL(host);
  if (url.protocol === 'ws:') url.protocol = 'http:';
  if (url.protocol === 'wss:') url.protocol = 'https:';
  return `mukaeb-world:guest:${JSON.stringify([url.href, database])}`;
}

export function readGuestToken(key: string): string | undefined {
  const stored = sessionTokens.get(key) ?? (window.localStorage.getItem(key) || undefined);
  if (stored) sessionTokens.set(key, stored);
  return stored;
}

export function saveGuestToken(key: string, token: string) {
  sessionTokens.set(key, token);
  window.localStorage.setItem(key, token);
}
