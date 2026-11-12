// src/lib/utils/compressVideo.ts
// Re-encodes a video in the browser so it fits the 40 MB limit. Videos already under the limit
// are returned as they are. Works in real time: a 5 minute video takes about 5 minutes to compress.
export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
const TARGET_BYTES = 38 * 1024 * 1024; // headroom for container overhead
const MAX_SIDE = 720;
const AUDIO_BPS = 64_000;
const MIN_VIDEO_BPS = 150_000;

function pickMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const options = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  return options.find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
}

export async function compressVideoFile(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES) return file;

  const mime = pickMime();
  if (!mime) throw new Error('المتصفح ده مش بيدعم ضغط الفيديو. جرّب متصفح تاني أو قلل حجم الفيديو.');

  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('تعذر قراءة الفيديو'));
    });

    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('تعذر قراءة مدة الفيديو');

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
    const height = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);

    const totalBps = (TARGET_BYTES * 8) / duration;
    if (totalBps - AUDIO_BPS < MIN_VIDEO_BPS) {
      throw new Error('الفيديو طويل جداً على الحد المسموح. اقصر الفيديو وجرّب تاني.');
    }
    const videoBps = Math.floor(totalBps - AUDIO_BPS);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر تجهيز الضغط');

    const stream = canvas.captureStream(30);
    // Keep the sound when the browser can capture it from the video element.
    const videoWithCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream };
    const sourceStream = videoWithCapture.captureStream?.();
    sourceStream?.getAudioTracks().forEach((track) => stream.addTrack(track));

    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: videoBps,
      audioBitsPerSecond: AUDIO_BPS,
    });

    const chunks: Blob[] = [];
    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(';')[0] }));
      recorder.onerror = () => reject(new Error('فشل ضغط الفيديو'));
    });

    let frame = 0;
    const draw = () => {
      ctx.drawImage(video, 0, 0, width, height);
      frame = requestAnimationFrame(draw);
    };

    video.onended = () => {
      cancelAnimationFrame(frame);
      ctx.drawImage(video, 0, 0, width, height);
      if (recorder.state !== 'inactive') recorder.stop();
    };

    recorder.start(1000);
    await video.play();
    draw();
    const out = await finished;

    if (out.size > MAX_UPLOAD_BYTES) {
      throw new Error('الفيديو لسه أكبر من 40 ميجا بعد الضغط. اقصر الفيديو وجرّب تاني.');
    }

    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'video';
    return new File([out], `${baseName}.${ext}`, { type: out.type || `video/${ext}`, lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(url);
  }
}
