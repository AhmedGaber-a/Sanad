// src/lib/services/ipRisk.ts
// Detects VPN / proxy / Tor / relay IPs using vpnapi.io (needs VPNAPI_KEY in the environment).
// Fails open: if the key is missing or the service is slow/down, students are NOT blocked.
import { extractClientIp } from './rateLimit';

const TTL_MS = 6 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 10_000;
const cache = new Map<string, { blocked: boolean; at: number }>();

function setCacheEntry(ip: string, blocked: boolean): void {
  const now = Date.now();
  if (!cache.has(ip) && cache.size >= MAX_CACHE_ENTRIES) {
    // Prune expired entries first, then evict oldest FIFO key if still at capacity
    for (const [k, v] of cache) {
      if (now - v.at >= TTL_MS) cache.delete(k);
    }
    if (cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
  }
  cache.set(ip, { blocked, at: now });
}

export function clientIp(headers: Headers): string {
  return extractClientIp(headers);
}

function isPrivate(ip: string): boolean {
  return (
    !ip ||
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

export async function isBlockedIp(ip: string): Promise<boolean> {
  if (isPrivate(ip)) return false;
  const key = process.env.VPNAPI_KEY;
  if (!key) return false;

  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.blocked;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`https://vpnapi.io/api/${encodeURIComponent(ip)}?key=${key}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;

    const data = await res.json();
    const s = data?.security || {};
    const blocked = !!(s.vpn || s.proxy || s.tor || s.relay);
    setCacheEntry(ip, blocked);
    return blocked;
  } catch {
    return false;
  }
}
