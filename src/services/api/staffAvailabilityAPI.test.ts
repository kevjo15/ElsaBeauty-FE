import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./apiService";
import {
  getEmployeeEligibility,
  grantEmployeeService,
  revokeEmployeeService,
} from "./eligibilityAPI";
import {
  getEmployeeAbsences,
  removeEmployeeAbsence,
  setEmployeeAbsence,
} from "./absenceAPI";
import { getEmployees } from "./userAPI";

vi.mock("./apiService", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("staff availability API contracts", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({});
    vi.mocked(api.put).mockResolvedValue({});
    vi.mocked(api.delete).mockResolvedValue({});
  });

  it("uses the backend eligibility routes without client-owned scope", async () => {
    await getEmployeeEligibility("employee-1");
    await grantEmployeeService("employee-1", "service-1");
    await revokeEmployeeService("employee-1", "service-1");

    expect(api.get).toHaveBeenCalledWith("/api/eligibility/employee-1");
    expect(api.put).toHaveBeenCalledWith(
      "/api/eligibility/employee-1/services/service-1"
    );
    expect(api.delete).toHaveBeenCalledWith(
      "/api/eligibility/employee-1/services/service-1"
    );
  });

  it("uses inclusive absence payloads and resource-specific delete routes", async () => {
    await getEmployeeAbsences("employee-1");
    await setEmployeeAbsence("employee-1", { from: "2026-08-10", to: "2026-08-12" });
    await removeEmployeeAbsence("employee-1", "absence-1");

    expect(api.get).toHaveBeenCalledWith("/api/absences/employee-1");
    expect(api.post).toHaveBeenCalledWith("/api/absences/employee-1", {
      from: "2026-08-10",
      to: "2026-08-12",
    });
    expect(api.delete).toHaveBeenCalledWith(
      "/api/absences/employee-1/absence-1"
    );
  });

  it("filters booking discovery by service without sending business scope", async () => {
    await getEmployees("service-1");

    expect(api.get).toHaveBeenCalledWith("/api/users/employees", {
      params: { serviceId: "service-1" },
    });
  });
});
