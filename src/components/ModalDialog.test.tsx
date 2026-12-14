import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import ModalDialog from "./ModalDialog";

const ModalHarness = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Öppna formulär</button>
      <ModalDialog open={open} title="Redigera" onClose={() => setOpen(false)}>
        <label htmlFor="modal-name">Namn</label>
        <input id="modal-name" data-modal-initial-focus />
      </ModalDialog>
    </>
  );
};

describe("ModalDialog", () => {
  it("labels the native modal, focuses its explicit target and restores focus", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);
    const trigger = screen.getByRole("button", { name: "Öppna formulär" });

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Redigera" });
    expect(screen.getByRole("textbox", { name: "Namn" })).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("blocks Escape and backdrop dismissal while busy", () => {
    const onClose = vi.fn();
    render(
      <ModalDialog open title="Arbetar" busy onClose={onClose}>
        <button data-modal-initial-focus>Kontroll</button>
      </ModalDialog>
    );

    const dialog = screen.getByRole("dialog", { name: "Arbetar" });
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    fireEvent.click(dialog);

    expect(onClose).not.toHaveBeenCalled();
    expect(dialog).toHaveAttribute("aria-busy", "true");
  });
});
