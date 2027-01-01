export function log(event: string, data: Record<string, unknown> = {}): void {
  console.info('[spry]', event, data);
}
