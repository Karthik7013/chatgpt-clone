/**
 * Sandbox provider factory. v1 ships the Vercel adapter only; the
 * `SandboxProvider` interface is retained so another adapter (E2B, Daytona,
 * Modal) can be dropped in later without changing the runner or tool.
 *
 * Server-only: imported by the tool and runner, never by client components.
 */

import { VercelSandbox } from "./adapters/vercel";
import { DEFAULT_SANDBOX_CONFIG, type SandboxConfig, type SandboxProvider } from "./types";

export function createSandbox(
  config: SandboxConfig = DEFAULT_SANDBOX_CONFIG,
): SandboxProvider {
  return new VercelSandbox(config);
}
