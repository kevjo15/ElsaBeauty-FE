import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import CallToAction from "./landing/CallToAction";
import Footer from "./layout/Footer";

describe("public section semantics", () => {
  it("labels the final call to action and keeps it at section-heading level", () => {
    render(
      <MemoryRouter>
        <CallToAction />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("region", { name: "Redo att börja din hudvårdsresa?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Redo att börja din hudvårdsresa?" }),
    ).toBeVisible();
  });

  it("labels contact information without inventing missing business details", () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("contentinfo", { name: "Kontakt och företagsinformation" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Våra platser" })).toBeVisible();
    expect(screen.getByText("Ingen publik besöksadress ännu.")).toBeVisible();
    expect(screen.getByText("Kontaktuppgifter kommer snart.")).toBeVisible();
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();
  });
});
