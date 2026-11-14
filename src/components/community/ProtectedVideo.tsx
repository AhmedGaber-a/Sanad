// src/components/community/ProtectedVideo.tsx
'use client';
import { useRef } from 'react';

// Plays a community video so the viewer watches it from start to end:
// - no skipping forward (dragging the bar or arrow keys past what was already played)
// - no download button, no picture-in-picture, no right-click menu
// - playback speed stays at 1x
// This is a browser-side guard. It stops normal use, but a person with developer tools
// can still reach the file. Real protection would need DRM, which is not set up here.
export function ProtectedVideo({ src, className }: { src?: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  // The furthest point the viewer has actually played to.
  const maxPlayed = useRef(0);

  const onTimeUpdate = () => {
    const v = ref.current;
    if (!v || v.seeking) return;
    if (v.currentTime > maxPlayed.current) maxPlayed.current = v.currentTime;
  };

  const onSeeking = () => {
    const v = ref.current;
    if (!v) return;
    // Allow going back, but snap forward jumps back to the furthest point played.
    if (v.currentTime > maxPlayed.current + 0.5) {
      v.currentTime = maxPlayed.current;
    }
  };

  const onRateChange = () => {
    const v = ref.current;
    if (v && v.playbackRate !== 1) v.playbackRate = 1;
  };

  return (
    <video
      ref={ref}
      src={src}
      className={className}
      controls
      controlsList="nodownload noplaybackrate"
      disablePictureInPicture
      onContextMenu={(e) => e.preventDefault()}
      onTimeUpdate={onTimeUpdate}
      onSeeking={onSeeking}
      onRateChange={onRateChange}
    />
  );
}
