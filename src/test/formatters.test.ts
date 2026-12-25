import { describe, expect, it } from "vitest";

import { classifyTemperature, formatRange, formatTemperature } from "@/lib/formatters";

describe("classifyTemperature", () => {
  const range = { min: 2, max: 8 };

  it("treats readings inside the allowed range, limits included, as normal", () => {
    expect(classifyTemperature(2, range)).toBe("normal");
    expect(classifyTemperature(8, range)).toBe("normal");
  });

  it("flags readings up to 1.5 °C outside the range as a warning", () => {
    expect(classifyTemperature(9.5, range)).toBe("warning");
    expect(classifyTemperature(0.5, range)).toBe("warning");
  });

  it("flags readings more than 1.5 °C outside the range as critical", () => {
    expect(classifyTemperature(10.4, range)).toBe("critical");
    expect(classifyTemperature(-0.1, range)).toBe("critical");
  });
});

describe("temperature formatting", () => {
  it("uses a true minus sign for frozen ranges", () => {
    expect(formatTemperature(-16.9)).toBe("\u221216.9 °C");
    expect(formatRange({ min: -22, max: -18 })).toBe("\u221222 to \u221218 °C");
  });
});
