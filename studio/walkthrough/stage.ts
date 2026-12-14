// Globals the recording stage (stage.html) and the Studio app expose to the drive scripts.
import type { App } from '../engine/runtime.ts';

export interface Segment { id: string; text: string; dur: number }

declare global {
  interface Window {
    caption(lines: [string, number][]): void;
    tapAt(x: number, y: number): void;
    card(html: string, color?: string): void;
    hideCard(): void;
    setStep(step: string): void;
    bc(on: boolean): void;
    showG(): void;
  }
}

export type StudioHandle = { app: App; go(v: unknown): void; render(): void };
