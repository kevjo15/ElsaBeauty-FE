import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Höj inte testing-librarys asyncUtilTimeout globalt. Tester som kör med
// fake timers och shouldAdvanceTime låter waitFor spola fram den virtuella
// klockan; en högre gräns flyttar då systemtiden förbi det renderade
// tidsfönstret och gör gröna tester röda. Höj testTimeout i stället.

if (typeof HTMLDialogElement !== "undefined") {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
    };
  }
}

afterEach(() => {
  cleanup();
});
