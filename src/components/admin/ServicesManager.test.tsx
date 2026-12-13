import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const serviceMocks = vi.hoisted(() => ({
  getAllServices: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
  uploadServiceImage: vi.fn(),
  getCategoriesWithServices: vi.fn(),
  createCategory: vi.fn(),
  linkServiceToCategory: vi.fn(),
  unlinkServiceFromCategory: vi.fn(),
}));

vi.mock("@/services/api/serviceAPI", () => ({
  getAllServices: serviceMocks.getAllServices,
  createService: serviceMocks.createService,
  updateService: serviceMocks.updateService,
  deleteService: serviceMocks.deleteService,
  uploadServiceImage: serviceMocks.uploadServiceImage,
}));
vi.mock("@/services/api/categoriesAPI", () => ({
  getCategoriesWithServices: serviceMocks.getCategoriesWithServices,
  createCategory: serviceMocks.createCategory,
  linkServiceToCategory: serviceMocks.linkServiceToCategory,
  unlinkServiceFromCategory: serviceMocks.unlinkServiceFromCategory,
}));
vi.mock("@/components/ImageWithFallback", () => ({
  default: ({ alt }: { alt: string }) => <div role="img" aria-label={alt} />,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ServicesManager from "./ServicesManager";

const service = {
  id: "service-1",
  name: "Ansiktsbehandling",
  description: "Beskrivning",
  duration: "01:00:00",
  price: 950,
  imageUrl: "/service.webp",
};

describe("ServicesManager dialogs", () => {
  beforeEach(() => {
    serviceMocks.getAllServices.mockReset().mockResolvedValue([service]);
    serviceMocks.getCategoriesWithServices.mockReset().mockResolvedValue([]);
    serviceMocks.deleteService.mockReset().mockResolvedValue(undefined);
  });

  it("focuses the service form and returns focus when cancelled", async () => {
    const user = userEvent.setup();
    render(<ServicesManager />);
    const trigger = await screen.findByRole("button", { name: "Ny behandling" });

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Ny behandling" });
    expect(screen.getByRole("textbox", { name: "Namn" })).toHaveFocus();
    fireEvent(dialog, new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps the existing deletion mutation behind confirmation", async () => {
    const user = userEvent.setup();
    render(<ServicesManager />);

    await screen.findAllByRole("button", { name: "Ta bort Ansiktsbehandling" });
    await user.click(
      screen.getAllByRole("button", { name: "Ta bort Ansiktsbehandling" })[0]
    );
    expect(screen.getByRole("dialog", { name: "Ta bort behandling" })).toHaveTextContent(
      "Behandlingar med bokningar kan inte tas bort"
    );
    await user.click(screen.getByRole("button", { name: "Ta bort" }));

    await waitFor(() => expect(serviceMocks.deleteService).toHaveBeenCalledWith("service-1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens the existing edit form from the mobile service card", async () => {
    const user = userEvent.setup();
    render(<ServicesManager />);

    await screen.findAllByRole("button", { name: "Redigera Ansiktsbehandling" });
    await user.click(
      screen.getAllByRole("button", { name: "Redigera Ansiktsbehandling" })[0]
    );

    expect(
      screen.getByRole("dialog", { name: "Redigera Ansiktsbehandling" })
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Namn" })).toHaveValue(
      "Ansiktsbehandling"
    );
  });

  it("distinguishes a load failure from an empty catalogue and retries", async () => {
    const user = userEvent.setup();
    serviceMocks.getAllServices
      .mockReset()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce([service]);

    render(<ServicesManager />);

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Kunde inte hämta behandlingar och kategorier.");
    expect(screen.queryByText(/Inga behandlingar ännu/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ny behandling" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Försök igen" }));
    expect(
      await screen.findAllByRole("button", { name: "Redigera Ansiktsbehandling" })
    ).toHaveLength(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
