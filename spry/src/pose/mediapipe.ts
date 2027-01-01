import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { toPoseFrame, type PoseFrame, type PoseSource } from './pose.ts';

const VERSION = '1.4.0';
export const MEDIAPIPE = {
  bundle: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/vision_bundle.mjs`,
  wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`,
  model: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'
} as const;

type Vision = typeof import('@mediapipe/tasks-vision');

export async function loadLandmarker(): Promise<PoseLandmarker> {
  const vision = (await import(MEDIAPIPE.bundle)) as Vision;
  const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE.wasm);
  return vision.PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MEDIAPIPE.model, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numPoses: 1
  });
}

export function detect(landmarker: PoseLandmarker, image: HTMLVideoElement | HTMLImageElement, t: number): PoseFrame {
  const [w, h] = image instanceof HTMLVideoElement ? [image.videoWidth, image.videoHeight] : [image.naturalWidth, image.naturalHeight];
  return toPoseFrame(t, w / Math.max(1, h), landmarker.detectForVideo(image, t).landmarks[0]);
}

export function cameraSource(video: HTMLVideoElement, landmarker: PoseLandmarker): PoseSource {
  let raf = 0;
  let last = -1;
  return {
    async start(onFrame) {
      cancelAnimationFrame(raf);
      const tick = (): void => {
        raf = requestAnimationFrame(tick);
        if (video.readyState < 2 || video.currentTime === last) return;
        last = video.currentTime;
        onFrame(detect(landmarker, video, performance.now()));
      };
      raf = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(raf);
    }
  };
}
