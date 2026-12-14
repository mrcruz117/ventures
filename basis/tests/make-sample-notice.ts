// Draws the made-up CP2000 used as the upload test fixture: node basis/tests/make-sample-notice.ts out.pdf
import fs from 'node:fs';
import { jsPDF } from 'jspdf';

const out = process.argv[2];
if (!out) { console.error('usage: make-sample-notice.ts <out.pdf>'); process.exit(2); }

const doc = new jsPDF({ unit: 'pt', format: 'letter' });
const W = 612, H = 792;
type Row = string | [string, string];
const at = (y: number): number => H - y;

function stamp(): void {
  doc.setFillColor(230, 230, 230); doc.rect(0, H - 40, W, 40, 'F');
  doc.setTextColor(77, 77, 77); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
  doc.text('SAMPLE FOR TESTING - MADE-UP PERSON - NOT FROM THE IRS', W / 2, at(15), { align: 'center' });
  doc.setTextColor(0, 0, 0);
}

function head(pg: number): void {
  stamp();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('Sample tax agency notice (test fixture)', 54, at(H - 60));
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  let y = H - 60;
  for (const t of ['Notice  CP2000', 'Tax year  2024', 'Notice date  November 30, 2026', 'Social Security number  XXX-XX-4471', `Page ${pg} of 3`]) {
    doc.text(t, W - 54, at(y), { align: 'right' }); y -= 14;
  }
}

function lines(x: number, yStart: number, rows: Row[], size = 10, gap = 15): number {
  let y = yStart;
  for (const r of rows) {
    if (Array.isArray(r)) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(size);
      doc.text(r[0], x, at(y)); doc.text(r[1], W - 54, at(y), { align: 'right' });
    } else {
      const h = r.startsWith('#');
      doc.setFont('helvetica', h ? 'bold' : 'normal'); doc.setFontSize(size + (h ? 2 : 0));
      if (r) doc.text(r.replace(/^#+/, ''), x, at(y));
    }
    y -= gap;
  }
  return y;
}

head(1);
let y = lines(54, H - 150, ['JORDAN REYES', '1450 SAMPLE STREET', 'ANYTOWN, ST 00000', '',
  '#Proposed changes to your 2024 Form 1040', '',
  'We received information from third parties that doesn\'t match your return.', 'If the information is correct, you will owe additional tax, penalty and interest.', '']);
lines(54, y, ['#Summary of proposed changes', ['Increase in tax', '$11,528.00'], ['Accuracy-related penalty (IRC 6662)', '$2,306.00'], ['Interest charges', '$1,719.66'], ['Amount due by December 30, 2026', '$15,553.66'], '',
  'Respond by December 30, 2026. Complete the response form and send it with any documents.']);

doc.addPage();
head(2);
y = lines(54, H - 150, ['#Information reported to the IRS that doesn\'t match your return', '']);
const blocks: [string, ...[string, string][]][] = [
  ['Form 1099-B   HARBOR BROKERAGE LLC   Payer ID XX-XXX4410', ['Gross proceeds  Long-term  Cost basis not reported to IRS', '$38,250.00'], ['Shown on your return', '$0.00'], ['Difference', '$38,250.00']],
  ['Form 1099-K   PAYLINK PAYMENTS INC   Payer ID XX-XXX9921', ['Gross amount of payment card/third party network transactions', '$9,840.00'], ['Shown on your return', '$0.00'], ['Difference', '$9,840.00']],
  ['Form 1099-B   HARBOR BROKERAGE LLC   Payer ID XX-XXX4410', ['Gross proceeds  Short-term  Cost basis not reported to IRS', '$6,480.00'], ['Shown on your return', '$0.00'], ['Difference', '$6,480.00']],
  ['Form 1099-NEC   LAKESIDE DESIGN CO   Payer ID XX-XXX0287', ['Nonemployee compensation', '$4,200.00'], ['Shown on your return', '$0.00'], ['Difference', '$4,200.00']],
  ['Form 1099-INT   NORTH SHORE SAVINGS BANK   Payer ID XX-XXX3350', ['Interest income', '$418.00'], ['Federal income tax withheld', '$0.00'], ['Shown on your return', '$0.00']],
];
for (const [title, ...rows] of blocks) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(title, 54, at(y)); y -= 15;
  y = lines(70, y, rows); y -= 8;
}

doc.addPage();
head(3);
lines(54, H - 150, ['#Tax computation', 'Filing status  Single', ['Adjusted gross income  shown on return $72,040.00  corrected', '$130,236.00'], ['Taxable income  shown on return $57,440.00  corrected', '$113,026.00'], ['Tax  shown on return $7,651.00  corrected', '$17,195.00'], ['Self-employment tax  corrected', '$1,984.00'], ['Total tax  corrected', '$19,179.00'], '',
  '#What you need to do', 'If you agree, sign the response form and pay the amount due.', 'If you don\'t agree, check the box, explain why, and send supporting documents.']);

fs.writeFileSync(out, Buffer.from(doc.output('arraybuffer')));
console.log('wrote', out);
