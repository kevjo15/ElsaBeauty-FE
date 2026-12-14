import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { sv } from "date-fns/locale";
import type { EmployeeAbsence } from "@/services/api/types";
import {
  getEmployeeAbsences,
  removeEmployeeAbsence,
  setEmployeeAbsence,
} from "@/services/api/absenceAPI";
import { getApiErrorMessage } from "@/services/api/apiError";

interface AbsenceEditorProps {
  employeeId: string;
}

const today = () => format(new Date(), "yyyy-MM-dd");

const formatPeriod = (absence: EmployeeAbsence) => {
  const from = format(parseISO(absence.from), "d MMM yyyy", { locale: sv });
  const to = format(parseISO(absence.to), "d MMM yyyy", { locale: sv });
  return absence.from === absence.to ? from : `${from} – ${to}`;
};

const AbsenceEditor = ({ employeeId }: AbsenceEditorProps) => {
  const [absences, setAbsences] = useState<EmployeeAbsence[]>([]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const sortedAbsences = useMemo(
    () => [...absences].sort((a, b) => a.from.localeCompare(b.from)),
    [absences]
  );

  const loadAbsences = async (isCurrent: () => boolean = () => true) => {
    setLoading(true);
    setError(null);
    try {
      const items = await getEmployeeAbsences(employeeId);
      if (isCurrent()) setAbsences(items);
    } catch (loadError) {
      if (isCurrent()) {
        setError(getApiErrorMessage(loadError, "Kunde inte hämta frånvaro."));
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  useEffect(() => {
    let current = true;
    setConfirmDeleteId(null);
    setStatus("");
    void loadAbsences(() => current);
    return () => {
      current = false;
    };
    // loadAbsences intentionally uses the current employee id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId]);

  const addAbsence = async () => {
    setError(null);
    setStatus("");
    if (!from || !to) {
      setError("Välj både första och sista frånvarodag.");
      return;
    }
    if (to < from) {
      setError("Sista dagen måste vara samma som eller efter den första dagen.");
      return;
    }

    setSaving(true);
    try {
      await setEmployeeAbsence(employeeId, { from, to });
      setStatus("Frånvaron sparades.");
      await loadAbsences();
    } catch (mutationError) {
      setError(getApiErrorMessage(mutationError, "Kunde inte spara frånvaron."));
    } finally {
      setSaving(false);
    }
  };

  const removeAbsence = async (absenceId: string) => {
    setDeletingId(absenceId);
    setError(null);
    setStatus("");
    try {
      await removeEmployeeAbsence(employeeId, absenceId);
      setAbsences((previous) => previous.filter((absence) => absence.id !== absenceId));
      setConfirmDeleteId(null);
      setStatus("Frånvaron togs bort.");
    } catch (mutationError) {
      setError(getApiErrorMessage(mutationError, "Kunde inte ta bort frånvaron."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-semibold">Heldagsfrånvaro</h3>
        <p className="mt-1 text-sm text-base-content/70">
          Frånvaron blockerar bokning under hela perioden. Ange ingen medicinsk information
          eller orsak här.
        </p>
      </div>

      <div className="rounded-xl border border-base-300 bg-base-100 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label htmlFor="absence-from" className="form-control gap-1">
            <span className="text-sm font-medium">Första dag</span>
            <input
              id="absence-from"
              type="date"
              className="input input-bordered w-full"
              value={from}
              onChange={(event) => {
                const value = event.target.value;
                setFrom(value);
                if (to < value) setTo(value);
              }}
            />
          </label>
          <label htmlFor="absence-to" className="form-control gap-1">
            <span className="text-sm font-medium">Sista dag</span>
            <input
              id="absence-to"
              type="date"
              className="input input-bordered w-full"
              min={from}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm mt-4"
          disabled={saving}
          onClick={() => void addAbsence()}
        >
          {saving && <span className="loading loading-spinner loading-xs" />}
          Lägg till frånvaro
        </button>
      </div>

      {error && (
        <div className="alert alert-error text-sm" role="alert">
          <span>{error}</span>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      <div>
        <h4 className="text-sm font-semibold">Registrerade perioder</h4>
        {loading ? (
          <div className="flex items-center gap-2 py-5 text-sm text-base-content/70" role="status">
            <span className="loading loading-spinner loading-sm" />
            Hämtar frånvaro…
          </div>
        ) : sortedAbsences.length === 0 ? (
          <div className="mt-2 rounded-xl border border-dashed border-base-300 p-5 text-sm text-base-content/70">
            Ingen frånvaro är registrerad.
          </div>
        ) : (
          <ul className="mt-2 space-y-2">
            {sortedAbsences.map((absence) => {
              const confirming = confirmDeleteId === absence.id;
              const deleting = deletingId === absence.id;
              return (
                <li
                  key={absence.id}
                  className="rounded-xl border border-base-300 bg-base-100 p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium">{formatPeriod(absence)}</p>
                      <p className="text-xs text-base-content/70">Hela dagar, inklusive slutdatum</p>
                    </div>
                    {confirming ? (
                      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bekräfta borttagning">
                        <span className="text-sm text-error">Ta bort perioden?</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          disabled={deleting}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Avbryt
                        </button>
                        <button
                          type="button"
                          className="btn btn-error btn-xs"
                          disabled={deleting}
                          onClick={() => void removeAbsence(absence.id)}
                        >
                          {deleting && <span className="loading loading-spinner loading-xs" />}
                          Bekräfta
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm text-error self-start sm:self-auto"
                        onClick={() => setConfirmDeleteId(absence.id)}
                      >
                        Ta bort
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

export default AbsenceEditor;
