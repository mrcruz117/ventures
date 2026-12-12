// Read a certificate PDF entirely in the browser (nothing is uploaded).
import { getDocument, GlobalWorkerOptions } from '/vendor/pdfjs/pdf.min.mjs';
import { itemsFromDoc, summarize, withTimeout } from './fields.js';

GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';

export async function extractInBrowser(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await getDocument({ data, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const r = await withTimeout(itemsFromDoc(doc), 15000);
    return summarize(r.items, r.formFields);
  } finally { doc.destroy(); }
}
