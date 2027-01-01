import { detect, loadLandmarker } from '../src/pose/mediapipe.ts';
import type { PoseFrame } from '../src/pose/pose.ts';

async function extract(count: number, fps: number): Promise<PoseFrame[]> {
  const landmarker = await loadLandmarker();
  const frames: PoseFrame[] = [];
  for (let i = 0; i < count; i++) {
    const img = new Image();
    img.src = `/frame/${i}`;
    await img.decode();
    frames.push(detect(landmarker, img, Math.round((i * 1000) / fps)));
  }
  return frames;
}

Object.assign(window, { extract });
