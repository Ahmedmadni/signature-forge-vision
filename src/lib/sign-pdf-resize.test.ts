import { describe, expect, it } from "vitest";
import { resizeSignaturePlacement, type Placement } from "./sign-pdf";

const placement: Placement = {
  id: "synthetic-marker",
  page: 1,
  image: "data:image/png;base64,synthetic",
  xPct: 0.68,
  yPct: 0.82,
  wPct: 0.32,
  hPct: 0.18,
};

describe("resizeSignaturePlacement", () => {
  it("moves the enlarged signature inward at the right and bottom edges", () => {
    const resized = resizeSignaturePlacement(placement, 0.16);
    expect(resized.wPct).toBeCloseTo(0.48);
    expect(resized.hPct).toBeCloseTo(0.27);
    expect(resized.xPct + resized.wPct).toBeCloseTo(1);
    expect(resized.yPct + resized.hPct).toBeCloseTo(1);
    expect(resized.hPct / resized.wPct).toBeCloseTo(placement.hPct / placement.wPct);
    expect(resized).toMatchObject({ id: placement.id, page: placement.page, image: placement.image });
    expect(placement.xPct).toBe(0.68);
  });

  it("leaves an interior signature's position unchanged when growing or shrinking", () => {
    const interior = { ...placement, xPct: 0.1, yPct: 0.1 };
    const grown = resizeSignaturePlacement(interior, 0.04);
    const shrunk = resizeSignaturePlacement(grown, -0.04);
    expect(grown).toMatchObject({ xPct: 0.1, yPct: 0.1 });
    expect(shrunk.wPct).toBeCloseTo(interior.wPct);
    expect(shrunk.hPct).toBeCloseTo(interior.hPct);
    expect(shrunk).toMatchObject({ xPct: 0.1, yPct: 0.1 });
  });

  it("caps tall signatures to the page height without distorting their ratio", () => {
    const tall = { ...placement, wPct: 0.1, hPct: 0.9, xPct: 0.9, yPct: 0.1 };
    const resized = resizeSignaturePlacement(tall, 0.04);
    expect(resized.hPct).toBeCloseTo(1);
    expect(resized.yPct).toBeCloseTo(0);
    expect(resized.xPct + resized.wPct).toBeCloseTo(1);
    expect(resized.hPct / resized.wPct).toBeCloseTo(9);
  });

  it("keeps the existing size limits when the signature fits", () => {
    expect(resizeSignaturePlacement(placement, -1).wPct).toBeCloseTo(0.08);
    expect(resizeSignaturePlacement(placement, 1).wPct).toBeCloseTo(0.95);
  });
});
