declare module 'pdfkit' {
  export interface PDFDocumentInfo {
    Title?: string;
    Author?: string;
    Creator?: string;
    Subject?: string;
  }

  export interface PDFDocumentOptions {
    size?: string | [number, number];
    layout?: 'portrait' | 'landscape';
    autoFirstPage?: boolean;
    compress?: boolean;
    info?: PDFDocumentInfo;
  }

  export default class PDFDocument {
    constructor(options?: PDFDocumentOptions);
    registerFont(name: string, src: Buffer): this;
    addPage(): this;
    end(): void;
    on(event: 'data', listener: (chunk: Buffer) => void): this;
    on(event: 'end', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
  }
}

declare module 'svg-to-pdfkit' {
  import type PDFDocument from 'pdfkit';

  export interface SVGtoPDFOptions {
    width?: number;
    height?: number;
    preserveAspectRatio?: string;
    fontCallback?: (family: string, bold: boolean, italic: boolean) => string;
    warningCallback?: (msg: string) => void;
  }

  export default function SVGtoPDF(
    doc: PDFDocument,
    svg: string,
    x?: number,
    y?: number,
    options?: SVGtoPDFOptions,
  ): void;
}
