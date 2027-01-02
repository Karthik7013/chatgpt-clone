import { describe, expect, it } from "vitest";
import { enabledTools } from "@/lib/tools/tool-registry";

describe("tool-registry", () => {
  it("has no duplicate tool names", () => {
    const names = enabledTools().map((t) => t.name);
    const unique = new Set(names);
    expect(unique.size).toBe(names.length);
  });

  it("has expected tools registered", () => {
    const names = new Set(enabledTools().map((t) => t.name));
    expect(names.has("get-time")).toBe(true);
    expect(names.has("web-search")).toBe(true);
    expect(names.has("web-fetch")).toBe(true);
    expect(names.has("run-code")).toBe(true);
    expect(names.has("read-file")).toBe(true);
  });
});
