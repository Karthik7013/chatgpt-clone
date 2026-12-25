import { apiOk } from "@/lib/api-response";
import { sandboxCircuit } from "@/lib/sandbox/circuit";
import { DEFAULT_SANDBOX_CONFIG } from "@/lib/sandbox/types";

interface HealthPayload {
  ok: boolean;
  provider: "vercel";
  circuit: { state: "closed" | "open"; isOpen: boolean };
  configured: { vercel: boolean; r2: boolean; bucket: string | null };
  runtime: { maxTimeoutMs: number; defaultTimeoutMs: number };
  probe?: {
    success: boolean;
    exitCode: number | null;
    error: string | null;
  };
}

/**
 * GET /api/health/sandbox — lightweight sandbox readiness probe.
 *
 * Reports circuit state and configured flags without spinning up a billable
 * sandbox by default. Set SANDBOX_HEALTH_PROBE=1 to also run a trivial
 * execution end-to-end.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const hasVercel = Boolean(
    process.env.VERCEL_TOKEN || process.env.VERCEL_OIDC_TOKEN,
  );
  const hasR2 = Boolean(
    process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME,
  );

  const payload: HealthPayload = {
    ok: !sandboxCircuit.isOpen && hasVercel,
    provider: "vercel",
    circuit: { state: sandboxCircuit.isOpen ? "open" : "closed", isOpen: sandboxCircuit.isOpen },
    configured: {
      vercel: hasVercel,
      r2: hasR2,
      bucket: DEFAULT_SANDBOX_CONFIG.r2Bucket || null,
    },
    runtime: {
      maxTimeoutMs: DEFAULT_SANDBOX_CONFIG.maxTimeoutMs,
      defaultTimeoutMs: DEFAULT_SANDBOX_CONFIG.defaultTimeoutMs,
    },
  };

  if (process.env.SANDBOX_HEALTH_PROBE === "1" && hasVercel) {
    try {
      const { runWithVercel } = await import("@/lib/sandbox/runner");
      const result = await runWithVercel({
        code: "print('ok')",
        language: "python",
        timeoutMs: 10_000,
      });
      payload.ok = result.success;
      payload.probe = {
        success: result.success,
        exitCode: result.exitCode,
        error: result.error ?? null,
      };
    } catch (error) {
      payload.ok = false;
      payload.probe = {
        success: false,
        exitCode: null,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  return apiOk(payload, payload.ok ? 200 : 503);
}
