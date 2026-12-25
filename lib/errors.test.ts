import { describe, expect, it } from "vitest";
import { friendlyError } from "@/lib/errors";

describe("friendlyError", () => {
  it("maps 429/rate_limit/quota to rate limit message", () => {
    expect(friendlyError(new Error("429"))).toBe(
      "Rate limit exceeded. Try a different model or wait a moment.",
    );
    expect(friendlyError(new Error("rate_limit"))).toBe(
      "Rate limit exceeded. Try a different model or wait a moment.",
    );
    expect(friendlyError(new Error("quota"))).toBe(
      "Rate limit exceeded. Try a different model or wait a moment.",
    );
  });

  it("maps API key / permission errors", () => {
    expect(friendlyError(new Error("API key not configured"))).toBe(
      "API key error. Check your provider API key in .env.local.",
    );
    expect(friendlyError(new Error("PERMISSION_DENIED"))).toBe(
      "API key error. Check your provider API key in .env.local.",
    );
    expect(friendlyError(new Error("403"))).toBe(
      "API key error. Check your provider API key in .env.local.",
    );
  });

  it("maps invalid request errors", () => {
    expect(friendlyError(new Error("Unknown provider"))).toBe(
      "Invalid request. Try another model, or a shorter prompt or smaller file.",
    );
    expect(friendlyError(new Error("Unknown model"))).toBe(
      "Invalid request. Try another model, or a shorter prompt or smaller file.",
    );
    expect(friendlyError(new Error("INVALID_ARGUMENT"))).toBe(
      "Invalid request. Try another model, or a shorter prompt or smaller file.",
    );
    expect(friendlyError(new Error("400"))).toBe(
      "Invalid request. Try another model, or a shorter prompt or smaller file.",
    );
  });

  it("maps service unavailable", () => {
    expect(friendlyError(new Error("UNAVAILABLE"))).toBe(
      "Service temporarily unavailable. Try again later.",
    );
    expect(friendlyError(new Error("503"))).toBe(
      "Service temporarily unavailable. Try again later.",
    );
  });

  it("maps timeout errors", () => {
    expect(friendlyError(new Error("deadline_exceeded"))).toBe(
      "Request timed out. Try a shorter prompt or smaller file.",
    );
    expect(friendlyError(new Error("504"))).toBe(
      "Request timed out. Try a shorter prompt or smaller file.",
    );
  });

  it("returns generic message for unknown errors", () => {
    expect(friendlyError(new Error("something unexpected"))).toBe(
      "Something went wrong. Try again.",
    );
    expect(friendlyError("raw string error")).toBe(
      "Something went wrong. Try again.",
    );
    expect(friendlyError(null)).toBe("Something went wrong. Try again.");
  });
});
