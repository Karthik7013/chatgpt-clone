import { describe, expect, it } from "vitest";
import { parseModelIdentifier } from "@/lib/providers/factory";

describe("parseModelIdentifier", () => {
  it("parses provider:model format", () => {
    expect(parseModelIdentifier("kilo:kilo-auto/free")).toEqual({
      providerId: "kilo",
      modelId: "kilo-auto/free",
    });
    expect(parseModelIdentifier("openrouter:google/gemma-4-26b-a4b-it:free")).toEqual({
      providerId: "openrouter",
      modelId: "google/gemma-4-26b-a4b-it:free",
    });
  });

  it("defaults to kilo provider when no colon", () => {
    expect(parseModelIdentifier("kilo-auto/free")).toEqual({
      providerId: "kilo",
      modelId: "kilo-auto/free",
    });
  });
});
