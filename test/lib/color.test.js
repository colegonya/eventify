import { describe, it, expect } from "vitest";
import { contrastTextColor, filledColors, isHexColor } from "@/lib/color";

describe("contrastTextColor", () => {
  it("switches to dark text on light category fills so a chip never reads white on white", () => {
    expect(contrastTextColor("#eab308")).toBe("#1e293b");
    expect(contrastTextColor("#1E3A5F")).toBe("#ffffff");
  });
});

describe("filledColors", () => {
  it("darkens a mid-tone color just enough for white text, and leaves the rest alone", () => {
    expect(filledColors("#3b82f6")).toEqual({ background: "#3173dd", color: "#ffffff" });
    expect(filledColors("#7b2132")).toEqual({ background: "#7b2132", color: "#ffffff" });
    expect(filledColors("#eab308")).toEqual({ background: "#eab308", color: "#1e293b" });
  });

  it("gives every color text that passes WCAG AA", () => {
    const channel = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
    const luminance = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const steps = ["00", "33", "66", "99", "cc", "ff"];
    for (const r of steps) for (const g of steps) for (const b of steps) {
      const { background, color } = filledColors(`#${r}${g}${b}`);
      const [light, dark] = [luminance(background), luminance(color)].sort((x, y) => y - x);
      expect((light + 0.05) / (dark + 0.05), `#${r}${g}${b}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("isHexColor", () => {
  it("accepts six-digit hex codes in either case", () => {
    expect(isHexColor("#7b2132")).toBe(true);
    expect(isHexColor("#1E3A5F")).toBe(true);
  });

  // These values land in a <style> tag, so anything looser is an injection path.
  it("rejects shorthand, missing hash, and anything trailing", () => {
    expect(isHexColor("#fff")).toBe(false);
    expect(isHexColor("7b2132")).toBe(false);
    expect(isHexColor("#7b2132; }")).toBe(false);
    expect(isHexColor("")).toBe(false);
  });
});
