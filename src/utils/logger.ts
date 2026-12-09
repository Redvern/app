export function log(scope: string, message: string, error?: unknown): void {
  const line = `[Jewckle:${scope}] ${message}`;
  if (error === undefined) console.info(line);else console.error(line, error instanceof Error ? error.message : String(error));
}
