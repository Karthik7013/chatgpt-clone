import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxCircuit } from "./circuit";
import { runWithVercel } from "./runner";
import type { SandboxProvider } from "./types";

function createFakeProvider() {
  const calls: string[] = [];
  const written: { path: string; content: Buffer }[] = [];

  const provider = {
    run: async () => {
      calls.push("run");
      return { success: true, stdout: "ok", stderr: "", exitCode: 0 };
    },
    writeFile: async (path: string, content: string | Buffer) => {
      calls.push("write");
      written.push({ path, content: content as Buffer });
    },
    readFile: async () => null,
    listFiles: async () => [] as string[],
    exec: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
    destroy: async () => {},
  };

  return {
    provider: provider as unknown as SandboxProvider,
    calls,
    written,
  };
}

beforeEach(() => {
  sandboxCircuit.reset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("runWithVercel file injection", () => {
  it("downloads fileUrl and writes it before running", async () => {
    const { provider, calls, written } = createFakeProvider();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () =>
        new TextEncoder().encode("binary data").buffer,
    });
    vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);

    const result = await runWithVercel({
      code: "print('hi')",
      language: "python",
      fileUrl: "https://example.com/file.bin",
      createProvider: () => provider,
    });

    expect(result.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://example.com/file.bin",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(calls).toEqual(["write", "run"]);
    expect(written).toHaveLength(1);
    expect(written[0].path).toBe("/vercel/sandbox/input.bin");
    expect(written[0].content.toString()).toBe("binary data");
  });

  it("returns a structured failure when the file cannot be downloaded", async () => {
    const { provider, calls } = createFakeProvider();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: "Not Found",
      }) as unknown as typeof fetch,
    );

    const result = await runWithVercel({
      code: "print('hi')",
      language: "python",
      fileUrl: "https://example.com/missing.bin",
      createProvider: () => provider,
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain("Failed to download file");
    expect(calls).toEqual([]);
  });

  it("does not write an input file when fileUrl is absent", async () => {
    const { provider, calls, written } = createFakeProvider();

    const result = await runWithVercel({
      code: "print('hi')",
      language: "python",
      createProvider: () => provider,
    });

    expect(result.success).toBe(true);
    expect(calls).toEqual(["run"]);
    expect(written).toHaveLength(0);
  });
});