// src/lib/services/youtubeService.ts
// Extracts YouTube video IDs and playlist lessons without external API keys.

export interface ImportedYouTubeLesson {
  order: number;
  title: string;
  videoUrl: string;
  youtubeVideoId: string;
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractYouTubePlaylistId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (!u.hostname.toLowerCase().includes('youtube.com')) return null;
    const list = u.searchParams.get('list');
    return list && /^[a-zA-Z0-9_-]{8,64}$/.test(list) ? list : null;
  } catch {
    return null;
  }
}

function collectPlaylistVideos(node: unknown, out: ImportedYouTubeLesson[], seen: Set<string>) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectPlaylistVideos(item, out, seen);
    return;
  }
  const obj = node as Record<string, unknown>;
  const renderer = obj.playlistVideoRenderer as Record<string, unknown> | undefined;
  if (renderer && typeof renderer.videoId === 'string') {
    const videoId = renderer.videoId;
    if (!seen.has(videoId)) {
      seen.add(videoId);
      let title = `الدرس ${out.length + 1}`;
      const titleObj = renderer.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
      if (titleObj?.runs?.[0]?.text) title = titleObj.runs[0].text;
      else if (titleObj?.simpleText) title = titleObj.simpleText;
      out.push({
        order: out.length,
        title: title.slice(0, 200),
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        youtubeVideoId: videoId,
      });
    }
    return;
  }
  for (const val of Object.values(obj)) {
    collectPlaylistVideos(val, out, seen);
  }
}

export async function importYouTubeLessons(url: string): Promise<{
  isPlaylist: boolean;
  lessons: ImportedYouTubeLesson[];
}> {
  const playlistId = extractYouTubePlaylistId(url);
  if (playlistId) {
    // 1. Try YouTube Innertube browse API (reliable JSON with all playlist videos & titles)
    try {
      const itRes = await fetch('https://www.youtube.com/youtubei/v1/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'ar' } },
          browseId: `VL${playlistId}`,
        }),
      });
      if (itRes.ok) {
        const json = await itRes.json();
        const lessons: ImportedYouTubeLesson[] = [];
        collectPlaylistVideos(json, lessons, new Set());
        if (lessons.length > 0) {
          return { isPlaylist: true, lessons: lessons.slice(0, 50) };
        }
      }
    } catch {
      // fall through to RSS
    }

    // 2. Try YouTube's public XML RSS feed
    try {
      const rssRes = await fetch(
        `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`,
        { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SanadBot/1.0)' } }
      );
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const entries = xml.split('<entry>').slice(1);
        const rssLessons: ImportedYouTubeLesson[] = [];
        for (const entry of entries) {
          const idMatch = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
          const titleMatch = entry.match(/<title>([^<]+)<\/title>/);
          if (idMatch?.[1]) {
            const videoId = idMatch[1].trim();
            rssLessons.push({
              order: rssLessons.length,
              title: (titleMatch?.[1] || `الدرس ${rssLessons.length + 1}`).trim().slice(0, 200),
              videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
              youtubeVideoId: videoId,
            });
          }
        }
        if (rssLessons.length > 0) {
          return { isPlaylist: true, lessons: rssLessons.slice(0, 50) };
        }
      }
    } catch {
      // fall through to HTML parser
    }

    // 2. Fallback: playlist HTML with CONSENT cookie
    try {
      const res = await fetch(`https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+999',
        },
      });
      if (res.ok) {
        const html = await res.text();
        const lessons: ImportedYouTubeLesson[] = [];
        const seen = new Set<string>();
        const rx = /"playlistVideoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"/g;
        let m: RegExpExecArray | null;
        while ((m = rx.exec(html)) !== null && lessons.length < 50) {
          const videoId = m[1];
          if (seen.has(videoId)) continue;
          seen.add(videoId);
          const window = html.slice(m.index, m.index + 1500);
          const tm = window.match(/"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])+)"/);
          let title = tm ? tm[1] : `الدرس ${lessons.length + 1}`;
          try {
            title = JSON.parse(`"${title}"`);
          } catch {}
          lessons.push({
            order: lessons.length,
            title: title.slice(0, 200),
            videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
            youtubeVideoId: videoId,
          });
        }
        if (lessons.length > 0) {
          return { isPlaylist: true, lessons };
        }
      }
    } catch {
      // Fall back to single video if playlist HTML parsing fails
    }
  }

  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    return { isPlaylist: false, lessons: [] };
  }

  let title = 'الدرس الأول';
  try {
    const oembed = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
    );
    if (oembed.ok) {
      const data = await oembed.json();
      if (typeof data.title === 'string' && data.title.trim()) {
        title = data.title.trim().slice(0, 200);
      }
    }
  } catch {
    // keep default title
  }

  return {
    isPlaylist: false,
    lessons: [
      {
        order: 0,
        title,
        videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        youtubeVideoId: videoId,
      },
    ],
  };
}
