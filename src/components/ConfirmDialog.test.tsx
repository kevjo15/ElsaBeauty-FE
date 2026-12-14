import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

const DialogHarness = ({ onConfirm = () => undefined }: { onConfirm?: () => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Öppna
      </button>
      <ConfirmDialog
        open={open}
        title="Bekräfta åtgärden"
        description="Kontrollera innan du fortsätter."
        confirmLabel="Fortsätt"
        cancelLabel="Avbryt"
        onConfirm={onConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
};

describe("ConfirmDialog", () => {
  it("labels the modal, focuses the safe action and returns focus on cancel", async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);
    const trigger = screen.getByRole("button", { name: "Öppna" });

    await user.click(trigger);

    expect(screen.getByRole("dialog", { name: "Bekräfta åtgärden" })).toBeInTheDocument();
    expect(screen.getByText("Kontrollera innan du fortsätter.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Avbryt" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Avbryt" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("handles Escape and does not dismiss or confirm while busy", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        open
        title="Bekräfta"
        description="Beskrivning"
        confirmLabel="Fortsätt"
        busy
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Bekräfta" });
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    fireEvent.click(dialog);
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Arbetar..." })).toBeDisabled();

    rerender(
      <ConfirmDialog
        open
        title="Bekräfta"
        description="Beskrivning"
        confirmLabel="Fortsätt"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    fireEvent(
      screen.getByRole("dialog", { name: "Bekräfta" }),
      new Event("cancel", { cancelable: true })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
