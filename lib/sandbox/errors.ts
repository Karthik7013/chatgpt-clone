/**
 * Normalized sandbox errors. Every error the sandbox layer produces carries a
 * stable code so the runner and tool can decide whether to retry, surface
 * stderr, or return a structured failure to the model — without leaking
 * provider internals.
 */

export type SandboxErrorCode =
  | "INFRA_ERROR"
  | "RUNTIME_ERROR"
  | "TIMEOUT_ERROR"
  | "CIRCUIT_OPEN"
  | "VALIDATION_ERROR"
  | "STORAGE_ERROR"
  | "UNKNOWN_ERROR";

export interface SandboxErrorOptions {
  /** Underlying provider error, if any. */
  original?: Error;
  /** Whether the error is safe to retry (infra failures only). */
  isRetryable?: boolean;
}

export class SandboxError extends Error {
  readonly code: SandboxErrorCode;
  readonly original?: Error;
  readonly isRetryable: boolean;

  constructor(message: string, code: SandboxErrorCode, options: SandboxErrorOptions = {}) {
    super(message);
    this.name = "SandboxError";
    this.code = code;
    this.original = options.original;
    this.isRetryable = options.isRetryable ?? false;
  }
}

/**
 * Classifies a raw error thrown by the Vercel Sandbox SDK or R2 client into a
 * normalized SandboxError. Never throws itself.
 */
export function classifyError(error: unknown): SandboxError {
  if (error instanceof SandboxError) return error;

  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes("circuit") || lower.includes("temporarily unavailable")) {
    return new SandboxError("Sandbox temporarily unavailable", "CIRCUIT_OPEN", {
      original: error instanceof Error ? error : undefined,
    });
  }
  if (lower.includes("timeout") || lower.includes("deadline") || lower.includes("killed")) {
    return new SandboxError("Sandbox execution timed out", "TIMEOUT_ERROR", {
      original: error instanceof Error ? error : undefined,
      isRetryable: false,
    });
  }
  if (
    lower.includes("econnrefused") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("502") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("unavailable")
  ) {
    return new SandboxError("Sandbox infrastructure error", "INFRA_ERROR", {
      original: error instanceof Error ? error : undefined,
      isRetryable: true,
    });
  }
  if (lower.includes("r2") || lower.includes("s3") || lower.includes("storage")) {
    return new SandboxError("File storage error", "STORAGE_ERROR", {
      original: error instanceof Error ? error : undefined,
      isRetryable: true,
    });
  }

  return new SandboxError(message, "UNKNOWN_ERROR", {
    original: error instanceof Error ? error : undefined,
  });
}
