import { describe, expect, it } from "vitest";
import { locationPath, readLocationSlug } from "./bookingLocation";

describe("bookingLocation", () => {
  it("reads the branch from a location address", () => {
    expect(readLocationSlug("/salonger/majorna")).toBe("majorna");
    expect(readLocationSlug("/salonger/majorna/boka")).toBe("majorna");
    expect(readLocationSlug("/salonger/majorna/")).toBe("majorna");
  });

  it("reports no branch for pages that are not a salon", () => {
    // Prefixet är hela skyddet: utan det skulle vilken sida som helst kunna
    // tolkas som en salong och skicka fel salong till servern.
    expect(readLocationSlug("/")).toBeNull();
    expect(readLocationSlug("/bookings")).toBeNull();
    expect(readLocationSlug("/admin/locations")).toBeNull();
    expect(readLocationSlug("/services")).toBeNull();
    expect(readLocationSlug("/salonger")).toBeNull();
  });

  it("decodes a branch that needed escaping in the address", () => {
    expect(readLocationSlug("/salonger/g%C3%B6teborg")).toBe("göteborg");
  });

  it("builds the address for a branch and its booking flow", () => {
    expect(locationPath("majorna")).toBe("/salonger/majorna");
    expect(locationPath("majorna", "boka")).toBe("/salonger/majorna/boka");
  });
});
