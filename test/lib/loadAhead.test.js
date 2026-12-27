import { describe, expect, it } from "vitest";
import { markLoadedAhead, wasLoadedAhead } from "@/lib/loadAhead";

describe("pages loaded ahead", () => {
  it("knows a page by its path and query, however the query is written", () => {
    markLoadedAhead("/notes");
    markLoadedAhead("/budget?semester=fall%2026");
    expect(wasLoadedAhead("/notes", "")).toBe(true);
    expect(wasLoadedAhead("/budget", "semester=fall+26")).toBe(true);
  });

  it("treats the same page with other params as a different one", () => {
    markLoadedAhead("/budget?semester=fall");
    expect(wasLoadedAhead("/budget", "semester=fall&saved=budget")).toBe(false);
    expect(wasLoadedAhead("/budget", "semester=spring")).toBe(false);
    expect(wasLoadedAhead("/settings", "")).toBe(false);
  });
});
