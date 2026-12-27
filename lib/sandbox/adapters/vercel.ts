/**
 * Vercel Sandbox adapter: implements SandboxProvider on top of
 * @vercel/sandbox. One sandbox per provider instance, kept alive across
 * `run`/`readFile`/`listFiles` so the tool can collect generated files, and
 * torn down by `destroy`.
 *
 * Security: the sandbox allows outbound network so the runner can download
 * uploaded files and model code can install packages; no environment
 * variables are injected, so server secrets never enter the sandbox. All
 * errors are normalized to SandboxError.
 */

import { Sandbox } from "@vercel/sandbox";

import { classifyError } from "../errors";
import type {
  SandboxConfig,
  SandboxLanguage,
  SandboxProvider,
  SandboxRunResult,
} from "../types";

const SCRIPT_FILES: Record<SandboxLanguage, { file: string; cmd: string }> = {
  python: { file: "main.py", cmd: "python3" },
  node: { file: "main.ts", cmd: "node" },
  javascript: { file: "main.js", cmd: "node" },
  typescript: { file: "main.ts", cmd: "node" },
};

const DEFAULT_CWD = "/vercel/sandbox";

export class VercelSandbox implements SandboxProvider {
  private sandbox: Sandbox | null = null;
  private readonly config: SandboxConfig;

  constructor(config: SandboxConfig) {
    this.config = config;
  }

  private async ensureSandbox(): Promise<Sandbox> {
    if (this.sandbox) return this.sandbox;
    try {
      this.sandbox = await Sandbox.create({
        timeout: this.config.maxTimeoutMs,
        networkPolicy: "allow-all",
        resources: { vcpus: 1 },
        // Deliberately no `env`: server secrets never enter the sandbox.
      });
      // The sandbox's default cwd (/vercel/sandbox) may not exist on a fresh
      // VM, which makes chdir fail. Create it so code runs and generated
      // files land in a known, collectable location.
      try {
        await this.sandbox.fs.mkdir(DEFAULT_CWD, { recursive: true });
      } catch {
        // Already exists or unsupported — ignore.
      }
      return this.sandbox;
    } catch (error) {
      this.sandbox = null;
      throw classifyError(error);
    }
  }

  async run(
    code: string,
    language: SandboxLanguage,
    timeoutMs: number,
  ): Promise<SandboxRunResult> {
    const sb = await this.ensureSandbox();
    const { file, cmd } = SCRIPT_FILES[language];
    const scriptPath = `/tmp/${file}`;

    try {
      await sb.writeFiles([{ path: scriptPath, content: code }]);
      const finished = await sb.runCommand(
        {
          cmd,
          args: [scriptPath],
          cwd: DEFAULT_CWD,
          timeoutMs,
        },
      );

      const stdout = await finished.stdout();
      const stderr = await finished.stderr();
      const exitCode = finished.exitCode;

      return {
        success: exitCode === 0,
        stdout,
        stderr,
        exitCode,
        durationMs: finished.durationMs,
        ...(exitCode !== 0
          ? { error: stderr || `Process exited with code ${exitCode}` }
          : {}),
      };
    } catch (error) {
      throw classifyError(error);
    }
  }

  async writeFile(path: string, content: string | Buffer): Promise<void> {
    const sb = await this.ensureSandbox();
    try {
      await sb.fs.writeFile(path, content);
    } catch (error) {
      throw classifyError(error);
    }
  }

  async readFile(path: string): Promise<Buffer | null> {
    const sb = await this.ensureSandbox();
    try {
      return await sb.fs.readFile(path);
    } catch {
      return null;
    }
  }

  async listFiles(dir: string = DEFAULT_CWD): Promise<string[]> {
    const sb = await this.ensureSandbox();
    try {
      return await sb.fs.readdir(dir);
    } catch {
      return [];
    }
  }

  async exec(
    command: string,
    args?: string[],
    timeoutMs?: number,
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const sb = await this.ensureSandbox();
    try {
      const finished = await sb.runCommand(command, args, {
        timeoutMs: timeoutMs ?? this.config.maxTimeoutMs,
      });
      return {
        stdout: await finished.stdout(),
        stderr: await finished.stderr(),
        exitCode: finished.exitCode,
      };
    } catch (error) {
      throw classifyError(error);
    }
  }

  async destroy(): Promise<void> {
    const sb = this.sandbox;
    this.sandbox = null;
    if (!sb) return;
    try {
      // Use delete() instead of stop() so no snapshot is taken on teardown
      // and orphaned snapshots are cleaned up. stop() would create a snapshot
      // (or leave one behind), which counts against the Hobby plan's snapshot
      // storage quota and causes "Snapshots Storage" 402 errors.
      await sb.delete({ deleteOrphanSnapshots: true });
    } catch {
      // Already deleted or gone; nothing to clean up.
    }
  }
}
