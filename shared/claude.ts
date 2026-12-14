export interface SaveResult { status?: string }
export interface Downloads { save(file: { filename: string; data: Blob }): Promise<SaveResult | undefined> }
export interface ClaudeRuntime { use(capability: 'downloads'): Promise<Downloads> }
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
