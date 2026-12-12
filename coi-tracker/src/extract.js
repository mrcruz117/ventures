// Server-side PDF reading: opens the PDF with pdf.js (Node build) and uses the shared field logic.
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { itemsFromDoc, summarize, withTimeout, CORE } from '../web/js/fields.js';
export { fieldsFromItems, toLines, withTimeout } from '../web/js/fields.js';

export async function pdfItems(buf) {
  const doc = await getDocument({ data: new Uint8Array(buf), verbosity: 0, isEvalSupported: false, useSystemFonts: false }).promise;
  try { return await itemsFromDoc(doc); } finally { await doc.destroy(); }
}

export const EXTRACT_TIMEOUT_MS = Number(process.env.EXTRACT_TIMEOUT_MS || 15000);

/** Extract fields from a PDF buffer. Returns { fields, method, found, missingCore, textChars }. */
export async function extractPdf(buf) {
  let r;
  try { r = await withTimeout(pdfItems(buf), EXTRACT_TIMEOUT_MS); }
  catch { return { fields: {}, method: 'none', found: 0, missingCore: CORE, textChars: 0, error: 'Could not read this PDF.' }; }
  return summarize(r.items, r.formFields);
}
