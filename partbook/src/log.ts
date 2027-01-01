export function log(event: string, fields: Readonly<Record<string, string | number | boolean>> = {}): void {
  console.info(`[partbook] ${event}`, fields);
}
