import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ImageWithFallback from "./ImageWithFallback";

/**
 * Bilden döljs bakom en skelett-platshållare tills den laddat. Testet skyddar
 * det fall som faktiskt gick sönder i drift: en bild som redan låg i cachen och
 * därför var färdig innan React hann koppla på sitt onLoad.
 */
describe("ImageWithFallback", () => {
  const original = {
    complete: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "complete"),
    naturalWidth: Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "naturalWidth"
    ),
  };

  /** Låter varje bild bete sig som om den redan låg i webbläsarens cache. */
  function pretendEveryImageIsCached() {
    Object.defineProperty(HTMLImageElement.prototype, "complete", {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", {
      configurable: true,
      get: () => 800,
    });
  }

  afterEach(() => {
    if (original.complete) {
      Object.defineProperty(HTMLImageElement.prototype, "complete", original.complete);
    }
    if (original.naturalWidth) {
      Object.defineProperty(
        HTMLImageElement.prototype,
        "naturalWidth",
        original.naturalWidth
      );
    }
  });

  it("reveals an image that was already cached before React attached its handler", () => {
    pretendEveryImageIsCached();

    render(<ImageWithFallback src="/cached.webp" alt="Hero" />);

    // Utan cache-kontrollen låg bilden kvar på opacity-0 för alltid, med
    // skelettet ovanpå — vilket såg ut som att den laddade i evighet.
    expect(screen.getByAltText("Hero").className).not.toContain("opacity-0");
  });

  it("keeps the image hidden until a slow image reports that it loaded", () => {
    render(<ImageWithFallback src="/slow.webp" alt="Långsam" />);

    expect(screen.getByAltText("Långsam").className).toContain("opacity-0");
  });

  it("shows the fallback when there is no source", () => {
    render(<ImageWithFallback src={undefined} alt="Saknad bild" />);

    expect(screen.getByRole("img", { name: "Saknad bild" })).toBeInTheDocument();
    expect(screen.getByText("Bild kunde inte laddas")).toBeInTheDocument();
  });
});
