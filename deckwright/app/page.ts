export interface Order { id: string; name: string; addr: string; email: string; key?: string }
export interface View3d { setView(y: number, p: number, d?: number): void; auto(v: boolean): boolean }
export interface AppHandle { S: object; set(k: string, v: unknown): void; showStep(s: number, animate: boolean): void; tab(t: string): void }

declare global {
  interface Window {
    PDF_FONTS?: { regular: string; bold: string };
    svg2pdf?: unknown;
    __order?: Order | null;
    __lastPdf?: Blob;
    deck3d?: View3d;
    shed3d?: View3d;
    deckApp?: AppHandle;
    shedApp?: AppHandle;
    Deckwright?: { prefill(o: Record<string, unknown>): void };
  }
}
