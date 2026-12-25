import { describe, expect, it } from "vitest";
import type { UIMessage } from "ai";
import { titleFromMessage, renameTitle } from "@/lib/chat-store";

function msg(parts: UIMessage["parts"]): UIMessage {
  return { role: "user", parts } as UIMessage;
}

describe("titleFromMessage", () => {
  it("derives title from text parts", () => {
    expect(titleFromMessage(msg([{ type: "text", text: "Hello world" }]))).toBe(
      "Hello world",
    );
  });

  it("truncates long titles at 48 chars with ellipsis", () => {
    const longText = "This is a very long message that exceeds forty eight characters limit";
    expect(
      titleFromMessage(msg([{ type: "text", text: longText }])),
    ).toBe("This is a very long message that exceeds forty e…");
  });

  it("returns New chat for empty text", () => {
    expect(titleFromMessage(msg([]))).toBe("New chat");
  });

  it("returns New chat for non-text parts only", () => {
    expect(
      titleFromMessage(msg([{ type: "file", filename: "test.txt", mediaType: "text/plain", url: "http://example.com" }])),
    ).toBe("New chat");
  });
});

describe("renameTitle", () => {
  it("returns trimmed title when different", () => {
    expect(renameTitle("  New title  ", "Old title")).toBe("New title");
  });

  it("returns null when unchanged", () => {
    expect(renameTitle("Same title", "Same title")).toBeNull();
  });

  it("returns null when empty", () => {
    expect(renameTitle("", "Old title")).toBeNull();
    expect(renameTitle("   ", "Old title")).toBeNull();
  });
});
