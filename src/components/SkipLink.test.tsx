import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SkipLink, { MAIN_CONTENT_ID } from "./SkipLink";

describe("SkipLink", () => {
  it("is the first keyboard target and moves focus to main content", async () => {
    const user = userEvent.setup();
    render(
      <>
        <SkipLink />
        <nav>
          <a href="/other">Navigation</a>
        </nav>
        <main id={MAIN_CONTENT_ID} tabIndex={-1}>
          Innehåll
        </main>
      </>
    );

    await user.tab();
    const skipLink = screen.getByRole("link", { name: "Hoppa till huvudinnehåll" });
    expect(skipLink).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
  });
});
