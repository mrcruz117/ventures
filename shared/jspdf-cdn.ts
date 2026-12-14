import type { jsPDF } from 'jspdf';
import { loadScript } from './dom.ts';

export const JSPDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

declare global {
  interface Window { jspdf?: { jsPDF: typeof jsPDF } }
}

export async function loadJsPDF(): Promise<typeof jsPDF> {
  if (!window.jspdf) await loadScript(JSPDF_CDN);
  if (!window.jspdf) throw new Error('jsPDF did not load');
  return window.jspdf.jsPDF;
}
