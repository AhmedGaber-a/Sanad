// src/lib/services/clientIp.ts
// Pure, Edge-runtime-safe IP extraction helper shared by middleware (ipRisk) and API rate limiting.

function normalizeIpValue(raw: string): string {
  let ip = raw.trim();

  if (ip.startsWith('::ffff:')) {
    ip = ip.substring(7);
  }

  if (ip.startsWith('[') && ip.includes(']')) {
    ip = ip.slice(1, ip.indexOf(']'));
  }

  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/.test(ip)) {
    ip = ip.split(':')[0];
  }

  return ip.replace(/\0/g, '').trim().toLowerCase();
}

function isPrivateIp(ip: string): boolean {
  return (
    !ip ||
    ip === '127.0.0.1' ||
    ip === '::1' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

/**
 * Robustly normalizes and extracts client IP from trusted proxy headers.
 */
export function extractClientIp(headers: Headers): string {
  const vercelIp = headers.get('x-vercel-forwarded-for');
  const trustCloudflare = process.env.TRUST_CLOUDFLARE === 'true';
  const trustProxy =
    process.env.TRUST_PROXY === 'true' || process.env.NODE_ENV !== 'production';

  let rawCandidate = '';

  if (vercelIp && vercelIp.trim()) {
    rawCandidate = vercelIp.split(',')[0].trim();
  } else if (trustCloudflare && headers.get('cf-connecting-ip')?.trim()) {
    rawCandidate = headers.get('cf-connecting-ip')!.trim();
  } else if (trustProxy) {
    const forwarded = headers.get('x-forwarded-for');
    if (forwarded && forwarded.trim()) {
      const hops = forwarded
        .split(',')
        .map((h) => normalizeIpValue(h))
        .filter(Boolean);
      const nonPrivate = hops.filter((h) => !isPrivateIp(h));
      rawCandidate =
        nonPrivate.length > 0 ? nonPrivate[nonPrivate.length - 1] : hops[0] || '';
    } else if (headers.get('x-real-ip')?.trim()) {
      rawCandidate = headers.get('x-real-ip')!.trim();
    }
  }

  const ip = normalizeIpValue(rawCandidate);
  if (!ip || ip === 'unknown') {
    return '127.0.0.1';
  }

  return ip;
}
