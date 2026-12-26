import { describe, expect, it } from "vitest";

import { isBinaryFile, isIngestibleFile } from "./file-types";

describe("file routing", () => {
  it("treats text extensions and MIME types as ingestible", () => {
    expect(isIngestibleFile("text/plain", "notes.txt")).toBe(true);
    expect(isIngestibleFile(undefined, "script.py")).toBe(true);
    expect(isIngestibleFile("application/json", "data.json")).toBe(true);
  });

  it("treats binary extensions as binary even with a text MIME type", () => {
    expect(isBinaryFile("text/plain", "scan.pdf")).toBe(true);
    expect(isBinaryFile("application/pdf", "scan.pdf")).toBe(true);
    expect(isBinaryFile("image/png", "photo.png")).toBe(true);
    expect(isBinaryFile("application/zip", "archive.zip")).toBe(true);
  });

  it("falls back to MIME for unknown extensions", () => {
    expect(isBinaryFile("text/plain", "file.unknown")).toBe(false);
    expect(isBinaryFile("application/octet-stream", "file.unknown")).toBe(true);
    expect(isBinaryFile(undefined, "file.unknown")).toBe(true);
    expect(isBinaryFile("image/png", undefined)).toBe(true);
  });

  it("keeps ingestible filtering intact", () => {
    expect(isIngestibleFile("application/pdf", "scan.pdf")).toBe(false);
    expect(isBinaryFile("application/pdf", "scan.pdf")).toBe(true);
  });
});