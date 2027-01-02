import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UIMessage } from "ai";

const { runWithVercel } = vi.hoisted(() => ({ runWithVercel: vi.fn() }));

vi.mock("@/lib/sandbox/runner", () => ({ runWithVercel }));

import {
  createAttachmentContext,
  createAttachmentReader,
  createReadFileTool,
  READ_FILE_CHUNK_CHARS,
  type AttachmentReference,
} from "./read-file";

function attachment(
  overrides: Partial<AttachmentReference> = {},
): AttachmentReference {
  return {
    id: "attachment-1",
    filename: "notes.txt",
    mediaType: "text/plain",
    url: "https://ia-upload.karthiktumala143.workers.dev/notes.txt",
    ...overrides,
  };
}

beforeEach(() => {
  runWithVercel.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("createAttachmentContext", () => {
  it("replaces file parts with an ID and keeps the URL out of model messages", () => {
    const url = "https://ia-upload.karthiktumala143.workers.dev/report.pdf";
    const messages = [
      {
        id: "m1",
        role: "user",
        parts: [
          { type: "text", text: "Summarize this." },
          {
            type: "file",
            filename: "report.pdf",
            mediaType: "application/pdf",
            url,
          },
        ],
      },
    ] as unknown as UIMessage[];

    const result = createAttachmentContext(messages);

    expect(result.attachments.get("attachment-1")).toEqual({
      id: "attachment-1",
      filename: "report.pdf",
      mediaType: "application/pdf",
      url,
    });
    expect(JSON.stringify(result.messages)).toContain("attachment-1");
    expect(JSON.stringify(result.messages)).not.toContain(url);
    expect(result.messages[0].parts.some((part) => part.type === "file")).toBe(
      false,
    );
  });
});

describe("createAttachmentReader", () => {
  it("reads text directly in bounded chunks and caches it for later chunks", async () => {
    const content = "x".repeat(READ_FILE_CHUNK_CHARS + 3);
    const fetch = vi.fn().mockResolvedValue(new Response(content));
    vi.stubGlobal("fetch", fetch);
    const read = createAttachmentReader(
      new Map([["attachment-1", attachment()]]),
    );

    const first = await read("attachment-1");
    const second = await read("attachment-1", 1, first.nextOffset ?? 0);

    expect(first.content).toHaveLength(READ_FILE_CHUNK_CHARS);
    expect(first.hasMore).toBe(true);
    expect(first.nextOffset).toBe(READ_FILE_CHUNK_CHARS);
    expect(second.content).toBe("xxx");
    expect(second.hasMore).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(runWithVercel).not.toHaveBeenCalled();
  });

  it("uses the sandbox extractor for binary attachments", async () => {
    const content = "pdf text ".repeat(700);
    runWithVercel.mockResolvedValue({
      success: true,
      stdout: content,
      stderr: "",
      exitCode: 0,
    });
    const read = createAttachmentReader(
      new Map([
        [
          "attachment-1",
          attachment({
            filename: "report.pdf",
            mediaType: "application/pdf",
            url: "https://ia-upload.karthiktumala143.workers.dev/report.pdf",
          }),
        ],
      ]),
    );

    const first = await read("attachment-1");
    const second = await read("attachment-1", 1, first.nextOffset ?? 0);

    expect(first.content).toBe(content.slice(0, READ_FILE_CHUNK_CHARS));
    expect(second.content).toBe(content.slice(READ_FILE_CHUNK_CHARS));
    expect(runWithVercel).toHaveBeenCalledTimes(1);
    expect(runWithVercel.mock.calls[0][0].fileUrl).toBe(
      "https://ia-upload.karthiktumala143.workers.dev/report.pdf",
    );
  });

  it("uses page boundaries and provides the next section for PDFs", async () => {
    runWithVercel.mockResolvedValue({
      success: true,
      stdout: "[Page 1]\nfirst page\f[Page 2]\nsecond page",
      stderr: "",
      exitCode: 0,
    });
    const read = createAttachmentReader(
      new Map([
        [
          "attachment-1",
          attachment({
            filename: "report.pdf",
            mediaType: "application/pdf",
            url: "https://ia-upload.karthiktumala143.workers.dev/report.pdf",
          }),
        ],
      ]),
    );

    const first = await read("attachment-1");
    const second = await read("attachment-1", first.nextSection ?? 1);

    expect(first.sectionLabel).toBe("Page 1");
    expect(first.content).toBe("first page");
    expect(first.nextSection).toBe(2);
    expect(second.sectionLabel).toBe("Page 2");
    expect(second.content).toBe("second page");
    expect(second.hasMore).toBe(false);
  });

  it("rejects URLs outside the configured upload service", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const read = createAttachmentReader(
      new Map([
        [
          "attachment-1",
          attachment({ url: "https://example.com/secret.txt" }),
        ],
      ]),
    );

    await expect(read("attachment-1")).rejects.toThrow(
      "not from the configured upload or public storage service",
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(runWithVercel).not.toHaveBeenCalled();
  });

  it("allows URLs under the configured R2 public URL", async () => {
    const r2Origin = "https://pub-01692b18035c42a2b8cea94484268982.r2.dev";
    vi.stubEnv("R2_PUBLIC_URL", r2Origin);
    const fetch = vi.fn().mockResolvedValue(new Response("file contents"));
    vi.stubGlobal("fetch", fetch);
    const read = createAttachmentReader(
      new Map([
        [
          "attachment-1",
          attachment({ url: `${r2Origin}/1798875027822-document.md` }),
        ],
      ]),
    );

    await expect(read("attachment-1")).resolves.toMatchObject({
      content: "file contents",
      hasMore: false,
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][1]).toMatchObject({ redirect: "error" });
  });

  it("returns an explicit safe error instead of throwing a masked tool exception", async () => {
    const readTool = createReadFileTool(
      new Map([
        [
          "attachment-1",
          attachment({ url: "https://example.com/secret.txt" }),
        ],
      ]),
    );

    const result = await readTool.execute(
      { attachmentId: "attachment-1" },
      { toolCallId: "call-1", messages: [], context: {} },
    );

    expect(result).toEqual({
      success: false,
      error:
        'Could not read "notes.txt": This attachment URL is not from the configured upload or public storage service.',
    });
  });
});
