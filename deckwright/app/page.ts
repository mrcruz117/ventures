export interface Order { id: string; name: string; addr: string; email: string; key?: string }
export interface View3d { setView(y: number, p: number, d?: number): void; auto(v: boolean): boolean }
export interface AppHandle { S: object; set(k: string, v: unknown): void; showStep(s: number, animate: boolean): void; tab(t: string): void }

export interface CheckoutRequest { kind: 'deck' | 'shed'; email: string; name: string; addr: string; S: unknown; amount?: number; currency?: string; design?: string }
export interface CheckoutResult { ok: boolean; id?: string; redirect?: string; error?: string }
export interface PaymentsHook { mode: string; checkout(o: CheckoutRequest): Promise<CheckoutResult> }

declare global {
  interface Window {
    PDF_FONTS?: { regular: string; bold: string };
    svg2pdf?: unknown;
    __order?: Order | null;
    DeckwrightPayments?: PaymentsHook;
    __dwPaid?: boolean;
    __lastPdf?: Blob;
    deck3d?: View3d;
    shed3d?: View3d;
    deckApp?: AppHandle;
    shedApp?: AppHandle;
    Deckwright?: { prefill(o: Record<string, unknown>): void };
  }
}
