import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import DisclosureMenu from "./DisclosureMenu";

describe("DisclosureMenu", () => {
  it("announces state, supports natural Tab order and closes after selection", async () => {
    const user = userEvent.setup();
    render(
      <DisclosureMenu label="Öppna meny" trigger={<span>Meny</span>}>
        <a href="#one">Första länken</a>
        <a href="#two">Andra länken</a>
      </DisclosureMenu>
    );
    const trigger = screen.getByRole("button", { name: "Öppna meny" });

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(screen.getByRole("link", { name: "Första länken" })).toHaveFocus();
    await user.click(screen.getByRole("link", { name: "Första länken" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape and outside pointer interaction", async () => {
    const user = userEvent.setup();
    render(
      <>
        <DisclosureMenu label="Öppna meny" trigger={<span>Meny</span>}>
          <button>Åtgärd</button>
        </DisclosureMenu>
        <button>Utanför</button>
      </>
    );
    const trigger = screen.getByRole("button", { name: "Öppna meny" });

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Utanför" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
