import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UIMessage } from "ai";

const { runWithVercel } = vi.hoisted(() => ({ runWithVercel: vi.fn() }));

vi.mock("@/lib/sandbox/runner", () => ({ runWithVercel }));

import {
  attachFileContents,
  withoutFileParts,
} from "./attach-file-contents";

function filePart(filename: string, mediaType: string, url: string) {
  return {
    type: "file" as const,
    id: filename,
    filename,
    mediaType,
    url,
    tmpUrl: url,
  };
}

function userMessage(files: ReturnType<typeof filePart>[]): UIMessage {
  return {
    id: "m1",
    role: "user",
    parts: [{ type: "text", text: "hello" }, ...files],
  } as unknown as UIMessage;
}

function textOf(messages: UIMessage[]): string | undefined {
  const texts =
    messages[0]?.parts.filter((part) => part.type === "text") ?? [];
  return texts.at(-1)?.text;
}

beforeEach(() => {
  runWithVercel.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("attachFileContents", () => {
  it("parses every binary file in parallel and inlines extracted text", async () => {
    runWithVercel.mockImplementation(
      async ({ fileUrl }: { fileUrl: string }) => ({
        success: true,
        stdout: `extracted:${fileUrl}`,
        stderr: "",
        exitCode: 0,
        files: [],
      }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () =>
          new TextEncoder().encode("plain text").buffer,
      }),
    );

    const result = await attachFileContents([
      userMessage([
        filePart("a.pdf", "application/pdf", "https://example.com/a.pdf"),
        filePart("b.png", "image/png", "https://example.com/b.png"),
        filePart("c.txt", "text/plain", "https://example.com/c.txt"),
      ]),
    ]);

    expect(runWithVercel).toHaveBeenCalledTimes(2);
    const text = textOf(result);
    expect(text).toContain("--- File: a.pdf ---");
    expect(text).toContain("extracted:https://example.com/a.pdf");
    expect(text).toContain("--- File: b.png ---");
    expect(text).toContain("extracted:https://example.com/b.png");
    expect(text).toContain(
      "--- File: c.txt ---\nplain text\n--- End of file ---",
    );
    expect(result[0].parts.some((part) => part.type === "file")).toBe(false);
  });

  it("inlines a placeholder instead of throwing when parsing fails", async () => {
    runWithVercel.mockResolvedValue({
      success: false,
      stdout: "",
      stderr: "boom",
      exitCode: 1,
      error: "boom",
    });

    const result = await attachFileContents([
      userMessage([
        filePart("a.pdf", "application/pdf", "https://example.com/a.pdf"),
      ]),
    ]);

    expect(textOf(result)).toContain("[Failed to extract text: boom]");
    expect(textOf(result)).toContain(
      'fileUrl: "https://example.com/a.pdf"',
    );
  });

  it("strips original file parts only after content is inlined", async () => {
    runWithVercel.mockResolvedValue({
      success: true,
      stdout: "extracted",
      stderr: "",
      exitCode: 0,
      files: [],
    });

    const result = await attachFileContents([
      userMessage([
        filePart("a.pdf", "application/pdf", "https://example.com/a.pdf"),
      ]),
    ]);
    const stripped = withoutFileParts(result);

    expect(stripped[0].parts.some((part) => part.type === "file")).toBe(false);
    expect(textOf(stripped)).toContain("extracted");
  });
});