/**
 * Runner: owns the sandbox lifecycle and the policy that keeps the model safe.
 *
 * - Honors the circuit breaker (never executes while open).
 * - Retries infrastructure errors with backoff (2 retries). Never retries
 *   runtime errors (user code crashed) — those are surfaced verbatim.
 * - Never throws to the model: every path returns a structured
 *   `{ success, stdout, stderr, exitCode, error }` result.
 * - Uploads generated files to R2 (best effort) and caps output length.
 * - Optionally downloads an uploaded file and writes it to
 *   /vercel/sandbox/input.bin before the code runs.
 */

import { classifyError } from "./errors";
import { sandboxCircuit } from "./circuit";
import { uploadSandboxFile, mimeTypeFor } from "./storage";
import {
  DEFAULT_SANDBOX_CONFIG,
  type SandboxConfig,
  type SandboxLanguage,
  type SandboxProvider,
  type SandboxRunResult,
} from "./types";
import { createSandbox } from "./factory";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB per generated file
const MAX_FILES = 10;
const DEFAULT_CWD = "/vercel/sandbox";
const INPUT_FILE_PATH = "/vercel/sandbox/input.bin";
const SCRIPT_NAMES = new Set(["main.py", "main.ts", "main.js"]);

const UPLOADABLE_EXT = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".svg",
  ".webp",
  ".csv",
  ".json",
  ".txt",
  ".html",
  ".css",
  ".js",
  ".md",
  ".pdf",
]);

const EXT_RE = new RegExp(
  `\\.(${Array.from(UPLOADABLE_EXT)
    .map((e) => e.slice(1))
    .join("|")})$`,
  "i",
);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const MISSING_MODULE_PY = /(?:ModuleNotFoundError|ImportError):\s*No\s+module\s+named\s+['"]([^'"]+)['"]/;
const MISSING_MODULE_NODE = /Cannot\s+find\s+module\s+['"]([^'"]+)['"]/;

function detectMissingModule(stderr: string, language: SandboxLanguage): string | null {
  const match = stderr.match(language === "python" ? MISSING_MODULE_PY : MISSING_MODULE_NODE);
  if (!match) return null;
  const name = match[1];
  // Skip relative/absolute paths, they aren't installable packages.
  if (name.startsWith(".") || name.startsWith("/") || name.startsWith("\\")) return null;
  return name;
}

async function installPackage(
  provider: SandboxProvider,
  language: SandboxLanguage,
  packageName: string,
  timeoutMs: number,
): Promise<void> {
  if (language === "python") {
    await provider.exec("pip", ["install", "-q", packageName], timeoutMs);
  } else {
    await provider.exec("npm", ["install", "-q", packageName], timeoutMs);
  }
}

function backoff(attempt: number): number {
  const base = 500 * 2 ** attempt;
  const jitter = Math.random() * 250;
  return base + jitter;
}

export interface RunOptions {
  code: string;
  language: SandboxLanguage;
  timeoutMs?: number;
  /** Optional uploaded file. Downloaded server-side and written to
   * /vercel/sandbox/input.bin before the code runs. */
  fileUrl?: string;
  config?: SandboxConfig;
  /** Injected for tests; defaults to the Vercel adapter. */
  createProvider?: (config: SandboxConfig) => SandboxProvider;
}

function failure(error: string): SandboxRunResult {
  return { success: false, stdout: "", stderr: "", exitCode: 1, error };
}

function shouldRetry(
  classified: ReturnType<typeof classifyError>,
  attempt: number,
  maxAttempts: number,
): boolean {
  return classified.isRetryable && attempt < maxAttempts - 1;
}

async function stageInputFile(provider: SandboxProvider, fileUrl: string): Promise<void> {
  const input = await downloadFile(fileUrl);
  await provider.writeFile(INPUT_FILE_PATH, input);
}

async function downloadFile(url: string): Promise<Buffer> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(60_000),
    redirect: "error",
  });
  if (!response.ok) {
    throw new Error(`Failed to download file: ${response.status} ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Runs code in the sandbox, uploads any generated files, and returns a
 * structured result. Never throws — callers always get a result object.
 */
export async function runWithVercel(options: RunOptions): Promise<SandboxRunResult> {
  const config = options.config ?? DEFAULT_SANDBOX_CONFIG;
  const timeoutMs = Math.min(
    options.timeoutMs ?? config.defaultTimeoutMs,
    config.maxTimeoutMs,
  );
  const create = options.createProvider ?? ((c: SandboxConfig) => createSandbox(c));

  if (!sandboxCircuit.allow()) {
    return failure("Sandbox temporarily unavailable. Please try again in a moment.");
  }

  const maxAttempts = 3; // initial + 2 retries for infra errors
  let lastResult: SandboxRunResult | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let provider: SandboxProvider | undefined;
    try {
      provider = create(config);

      if (options.fileUrl) {
        await stageInputFile(provider, options.fileUrl);
      }

      const result = await provider.run(options.code, options.language, timeoutMs);

      if (!result.success) {
        // Runtime error (user code crashed). If it's a missing module error,
        // auto-install the package once and re-run.
        const missingModule =
          result.stderr &&
          detectMissingModule(result.stderr, options.language);
        if (missingModule) {
          try {
            await installPackage(
              provider!,
              options.language,
              missingModule,
              timeoutMs,
            );
            const retry = await provider.run(
              options.code,
              options.language,
              timeoutMs,
            );
            await collectFiles(provider, config, retry);
            retry.stdout = truncate(retry.stdout, config.maxStdoutChars);
            retry.stderr = truncate(retry.stderr, config.maxStderrChars);
            sandboxCircuit.recordSuccess();
            lastResult = retry;
            return retry;
          } catch {
            // Install or re-run failed; fall through to surface original error.
          }
        }

        await collectFiles(provider, config, result);
        lastResult = result;
        return result;
      }

      await collectFiles(provider, config, result);

      result.stdout = truncate(result.stdout, config.maxStdoutChars);
      result.stderr = truncate(result.stderr, config.maxStderrChars);

      sandboxCircuit.recordSuccess();
      lastResult = result;
      return result;
    } catch (error) {
      const classified = classifyError(error);
      if (shouldRetry(classified, attempt, maxAttempts)) {
        await sleep(backoff(attempt));
        continue;
      }
      sandboxCircuit.recordFailure();
      const detail =
        classified.original?.message && classified.original.message !== classified.message
          ? `: ${classified.original.message}`
          : "";
      lastResult = failure(
        classified.code === "CIRCUIT_OPEN"
          ? "Sandbox temporarily unavailable."
          : `${classified.message}${detail}`,
      );
      return lastResult;
    } finally {
      await provider?.destroy().catch(() => {
        // Teardown must never mask the real result.
      });
    }
  }

  return lastResult ?? failure("Sandbox execution failed");
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max)}\n… (output truncated)`;
}

async function collectFiles(
  provider: SandboxProvider,
  config: SandboxConfig,
  result: SandboxRunResult,
): Promise<void> {
  const files: SandboxRunResult["files"] = [];

  let entries: string[];
  try {
    entries = await provider.listFiles(DEFAULT_CWD);
  } catch {
    entries = [];
  }

  for (const name of entries) {
    if (files.length >= MAX_FILES) break;
    if (SCRIPT_NAMES.has(name)) continue;
    if (!EXT_RE.test(name)) continue;

    const fullPath = `${DEFAULT_CWD}/${name}`;
    const content = await provider.readFile(fullPath).catch(() => null);
    if (!content || content.length > MAX_FILE_SIZE) continue;

    try {
      const { url } = await uploadSandboxFile(config, name, content);
      files.push({
        path: fullPath,
        url,
        size: content.length,
        mimeType: mimeTypeFor(name),
      });
    } catch {
      // Uploading one file shouldn't fail the whole run; skip it.
    }
  }

  if (files.length > 0) result.files = files;
}
