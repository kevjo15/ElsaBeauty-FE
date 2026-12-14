import { useEffect, useMemo, useState } from "react";
import type { Service } from "@/services/api/types";
import {
  getEmployeeEligibility,
  grantEmployeeService,
  revokeEmployeeService,
} from "@/services/api/eligibilityAPI";
import { getApiErrorMessage } from "@/services/api/apiError";

interface EligibilityEditorProps {
  employeeId: string;
  services: Service[];
}

const EligibilityEditor = ({ employeeId, services }: EligibilityEditorProps) => {
  const [eligibleIds, setEligibleIds] = useState<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const sortedServices = useMemo(
    () => [...services].sort((a, b) => a.name.localeCompare(b.name, "sv")),
    [services]
  );

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    setStatus("");

    getEmployeeEligibility(employeeId)
      .then((ids) => {
        if (current) setEligibleIds(new Set(ids));
      })
      .catch((loadError: unknown) => {
        if (current) {
          setError(getApiErrorMessage(loadError, "Kunde inte hämta tjänstebehörighet."));
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [employeeId]);

  const updateEligibility = async (service: Service) => {
    if (pendingIds.has(service.id)) return;

    const wasEligible = eligibleIds.has(service.id);
    setError(null);
    setStatus("");
    setEligibleIds((previous) => {
      const next = new Set(previous);
      if (wasEligible) next.delete(service.id);
      else next.add(service.id);
      return next;
    });
    setPendingIds((previous) => new Set(previous).add(service.id));

    try {
      if (wasEligible) await revokeEmployeeService(employeeId, service.id);
      else await grantEmployeeService(employeeId, service.id);
      setStatus(
        wasEligible
          ? `${service.name} togs bort från medarbetaren.`
          : `${service.name} lades till för medarbetaren.`
      );
    } catch (mutationError) {
      setEligibleIds((previous) => {
        const next = new Set(previous);
        if (wasEligible) next.add(service.id);
        else next.delete(service.id);
        return next;
      });
      setError(
        getApiErrorMessage(mutationError, "Kunde inte uppdatera tjänstebehörigheten.")
      );
    } finally {
      setPendingIds((previous) => {
        const next = new Set(previous);
        next.delete(service.id);
        return next;
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-base-content/70" role="status">
        <span className="loading loading-spinner loading-sm" />
        Hämtar tjänster…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-semibold">Tjänster som medarbetaren kan utföra</h3>
        <p className="mt-1 text-sm text-base-content/70">
          Valen styr vilka behandlingar medarbetaren kan bokas för. Varje ändring sparas
          direkt.
        </p>
      </div>

      {error && (
        <div className="alert alert-error text-sm" role="alert">
          <span>{error}</span>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {sortedServices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-base-300 p-6 text-sm text-base-content/70">
          Inga tjänster finns att tilldela.
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {sortedServices.map((service) => {
            const checked = eligibleIds.has(service.id);
            const pending = pendingIds.has(service.id);
            const inputId = `eligibility-${employeeId}-${service.id}`;
            return (
              <li key={service.id} className="rounded-xl border border-base-300 bg-base-100 p-4">
                <label htmlFor={inputId} className="flex cursor-pointer items-start gap-3">
                  <input
                    id={inputId}
                    type="checkbox"
                    className="checkbox checkbox-primary mt-0.5"
                    checked={checked}
                    disabled={pending}
                    onChange={() => void updateEligibility(service)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{service.name}</span>
                    <span className="mt-1 block text-xs text-base-content/70">
                      {checked ? "Kan bokas" : "Inte bokningsbar"}
                      {pending ? " · Sparar…" : ""}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default EligibilityEditor;
