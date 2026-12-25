import { describe, expect, it } from "vitest";
import { baseToolName, partToolName } from "@/lib/tool-names";

describe("partToolName", () => {
  it("strips tool- prefix from local tool types", () => {
    expect(partToolName({ type: "tool-web-fetch" })).toBe("web-fetch");
    expect(partToolName({ type: "tool-get-time" })).toBe("get-time");
  });

  it("returns toolName for dynamic-tool parts", () => {
    expect(partToolName({ type: "dynamic-tool", toolName: "web-search" })).toBe(
      "web-search",
    );
    expect(partToolName({ type: "dynamic-tool", toolName: undefined })).toBe(
      "unknown",
    );
  });

  it("returns unknown for dynamic-tool without toolName", () => {
    expect(partToolName({ type: "dynamic-tool" })).toBe("unknown");
  });
});

describe("baseToolName", () => {
  it("returns plain names unchanged", () => {
    expect(baseToolName("web-fetch")).toBe("web-fetch");
    expect(baseToolName("get-time")).toBe("get-time");
  });

  it("strips MCP server prefix", () => {
    expect(baseToolName("local__get-time")).toBe("get-time");
    expect(baseToolName("server__web-search")).toBe("web-search");
  });

  it("returns name without separator unchanged", () => {
    expect(baseToolName("no-separator")).toBe("no-separator");
  });
});
