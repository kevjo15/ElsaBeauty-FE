import { describe, expect, it } from "vitest";
import { primaryRole } from "./roleHome";

describe("primary UI role", () => {
  it("keeps staff access when a customer is invited", () => {
    expect(primaryRole(["Customer", "Employee"])).toBe("Employee");
    expect(primaryRole(["Employee", "Customer"])).toBe("Employee");
  });
  it("keeps administrator navigation regardless of claim order", () => {
    expect(primaryRole(["Customer", "Employee", "Admin"])).toBe("Admin");
    expect(primaryRole("employee")).toBe("Employee");
    expect(primaryRole(undefined)).toBeUndefined();
  });
});
