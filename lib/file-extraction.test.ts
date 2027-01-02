import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  EXTRACTED_FILE_PATH,
  buildExtractionScript,
  formatExtractionResult,
} from "./file-extraction";

const hasPython = (() => {
  try {
    execFileSync("python3", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe("buildExtractionScript", () => {
  it("reads the runner input and writes the collected output file", () => {
    const script = buildExtractionScript("resume.pdf", "application/pdf");

    expect(script).toContain('SOURCE = "/vercel/sandbox/input.bin"');
    expect(script).toContain(`NAME = "resume.pdf"`);
    expect(script).toContain(EXTRACTED_FILE_PATH);
    expect(script).toContain("pypdf");
    expect(script).toContain("pillow");
    expect(script).toContain("[Page {index + 1}]");
    expect(script).toContain("[Worksheet");
    expect(script).toContain("[Slide");
  });

  describe.skipIf(!hasPython)("extraction script syntax", () => {
    it("compiles as Python", () => {
      const dir = mkdtempSync(join(tmpdir(), "file-extraction-"));
      const file = join(dir, "extraction.py");
      writeFileSync(file, buildExtractionScript("a.pdf", "application/pdf"));

      execFileSync("python3", ["-m", "py_compile", file]);
    });
  });
});

describe("formatExtractionResult", () => {
  it("inlines successful extraction with markers", () => {
    const text = formatExtractionResult(
      { success: true, stdout: "hello world", stderr: "", exitCode: 0 },
      "resume.pdf",
    );

    expect(text).toBe(
      "--- File: resume.pdf ---\nhello world\n--- End of file ---",
    );
  });

  it("inlines a failure placeholder with the file URL for retry", () => {
    const text = formatExtractionResult(
      {
        success: false,
        stdout: "",
        stderr: "boom",
        exitCode: 1,
        error: "boom",
      },
      "scan.pdf",
      "https://example.com/scan.pdf",
    );

    expect(text).toContain("[Failed to extract text: boom]");
    expect(text).toContain('fileUrl: "https://example.com/scan.pdf"');
  });

  it("points to the collected file when stdout was truncated", () => {
    const text = formatExtractionResult(
      {
        success: true,
        stdout: `${"x".repeat(10_000)}\n… (output truncated)`,
        stderr: "",
        exitCode: 0,
        files: [
          {
            path: EXTRACTED_FILE_PATH,
            url: "https://example.com/extracted.txt",
            size: 20_000,
            mimeType: "text/plain",
          },
        ],
      },
      "big.pdf",
    );

    expect(text).toContain("x".repeat(10_000));
    expect(text).toContain(
      "Extracted text continues in a file: https://example.com/extracted.txt",
    );
    expect(text).not.toContain("… (output truncated)");
  });

  it("notes when the full text is too large to collect", () => {
    const text = formatExtractionResult(
      {
        success: true,
        stdout: `${"y".repeat(10_000)}\n… (output truncated)`,
        stderr: "",
        exitCode: 0,
      },
      "huge.pdf",
    );

    expect(text).toContain("too large to attach as a file");
  });
});