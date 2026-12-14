import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AppErrorBoundary from "./AppErrorBoundary";

const ThrowingChild = () => {
  throw new Error("sensitive internal detail");
};

describe("AppErrorBoundary", () => {
  it("leaves healthy application content unchanged", () => {
    render(
      <AppErrorBoundary>
        <p>Applikationen fungerar</p>
      </AppErrorBoundary>,
    );

    expect(screen.getByText("Applikationen fungerar")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("replaces an uncaught render error with safe recovery actions", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <AppErrorBoundary>
        <ThrowingChild />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole("alert")).toHaveAccessibleName("Något gick fel");
    expect(screen.getByRole("heading", { level: 1, name: "Något gick fel" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Ladda om sidan" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Till startsidan" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("sensitive internal detail")).not.toBeInTheDocument();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
