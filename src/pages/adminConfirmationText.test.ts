import { describe, expect, it } from "vitest";
import { getNoShowConfirmationDescription } from "./adminConfirmationText";

describe("admin confirmation text", () => {
  it("states the saved-card charge and identifies the card", () => {
    expect(
      getNoShowConfirmationDescription({
        serviceName: "Ansiktsbehandling",
        customerName: "Karin Kund",
        hasSavedCard: true,
        cardLast4: "4242",
      })
    ).toBe(
      "Markera bokningen Ansiktsbehandling för Karin Kund som utebliven? No-show-avgiften dras då från kundens sparade kort (••4242)."
    );
  });

  it("makes the absence of an automatic charge explicit", () => {
    expect(
      getNoShowConfirmationDescription({ serviceName: "Massage" })
    ).toBe(
      "Markera bokningen Massage som utebliven? Bokningen saknar sparat kort — ingen avgift kan dras automatiskt."
    );
  });
});
