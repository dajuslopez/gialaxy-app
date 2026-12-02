export type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

export interface StructuredLogInput {
  severity: LogSeverity;
  route: string;
  status: number;
  durationMs: number;
  code?: string;
  trace?: string;
}

const ALLOWED_KEYS = ['severity', 'route', 'status', 'durationMs', 'code', 'trace'] as const;

/**
 * Emits allowlist-filtered JSON logs suitable for Google Cloud Logging.
 * Never logs PII (emails, tokens, prompts, answers, or PINs).
 */
export function logStructured(input: StructuredLogInput): Record<string, string | number> {
  const safePayload: Record<string, string | number> = {};

  for (const key of ALLOWED_KEYS) {
    const value = input[key];
    if (value !== undefined) {
      safePayload[key] = value;
    }
  }

  const line = JSON.stringify(safePayload);
  if (input.severity === 'ERROR') {
    console.error(line);
  } else if (input.severity === 'WARNING') {
    console.warn(line);
  } else {
    console.info(line);
  }

  return safePayload;
}
