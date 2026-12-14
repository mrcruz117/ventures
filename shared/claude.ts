export interface SaveResult { status?: string }
export interface Downloads { save(file: { filename: string; data: Blob | ArrayBuffer }): Promise<SaveResult | undefined> }
export interface SampleLimits { images?: { maxCount: number } }
export interface Sample {
  (prompt: string, opts: { modelTier?: string }): Promise<{ text: string }>;
  limits(): Promise<SampleLimits>;
  json(prompt: string, opts: { images?: Blob[]; modelTier?: string }): Promise<unknown>;
}
export interface ClaudeRuntime {
  use(capability: 'downloads'): Promise<Downloads>;
  use(capability: 'sample'): Promise<Sample>;
}
export interface ClaudeError { code?: string }

declare global {
  interface Window { claude?: ClaudeRuntime }
}

export function downloads(): Promise<Downloads | null> {
  const c = window.claude;
  if (!c || !c.use) return Promise.resolve(null);
  return c.use('downloads').catch(() => null);
}

export function errorCode(e: unknown): string | undefined {
  return typeof e === 'object' && e !== null && 'code' in e ? String((e as ClaudeError).code) : undefined;
}

export async function saveFile(filename: string, data: Blob): Promise<'saved' | 'downloaded'> {
  const dl = await downloads();
  if (dl) { await dl.save({ filename, data }); return 'saved'; }
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}
