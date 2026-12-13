import { useEffect, useState } from "react";
import { getEmployeeSchedule, setEmployeeSchedule } from "@/services/api/scheduleAPI";
import type { EmployeeSchedule } from "@/services/api/types";
import ScheduleDayEditor, {
  type ScheduleDayValue,
  type ScheduleTimeField,
} from "./ScheduleDayEditor";
import { toApiTime, toTimeInput, validateWorkInterval } from "./scheduleValidation";
import { getApiErrorMessage } from "@/services/api/apiError";

const DAYS: { value: number; label: string }[] = [
  { value: 1, label: "Måndag" },
  { value: 2, label: "Tisdag" },
  { value: 3, label: "Onsdag" },
  { value: 4, label: "Torsdag" },
  { value: 5, label: "Fredag" },
  { value: 6, label: "Lördag" },
  { value: 0, label: "Söndag" },
];

interface DayRow extends ScheduleDayValue {
  dayOfWeek: number;
}

interface ScheduleEditorProps {
  employeeId: string;
}

const defaultRow = (dayOfWeek: number): DayRow => ({
  dayOfWeek,
  active: false,
  startTime: "09:00",
  endTime: "17:00",
  breakEnabled: false,
  breakStart: "12:00",
  breakEnd: "13:00",
});

const ScheduleEditor = ({ employeeId }: ScheduleEditorProps) => {
  const [rows, setRows] = useState<DayRow[]>(() => DAYS.map((day) => defaultRow(day.value)));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);

    getEmployeeSchedule(employeeId)
      .then((schedule) => {
        if (!current) return;
        setRows(
          DAYS.map((day) => {
            const match = schedule.find((item) => item.dayOfWeek === day.value);
            if (!match) return defaultRow(day.value);
            return {
              dayOfWeek: day.value,
              active: true,
              startTime: toTimeInput(match.startTime, "09:00"),
              endTime: toTimeInput(match.endTime, "17:00"),
              breakEnabled: Boolean(match.breakStart && match.breakEnd),
              breakStart: toTimeInput(match.breakStart, "12:00"),
              breakEnd: toTimeInput(match.breakEnd, "13:00"),
            };
          })
        );
      })
      .catch(() => {
        if (current) setError("Kunde inte hämta schemamallen.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [employeeId]);

  const updateRow = (dayOfWeek: number, update: (row: DayRow) => DayRow) => {
    setRows((previous) =>
      previous.map((row) => (row.dayOfWeek === dayOfWeek ? update(row) : row))
    );
    setSaved(false);
  };

  const handleSave = async () => {
    for (const row of rows.filter((item) => item.active)) {
      const validationError = validateWorkInterval(row);
      if (validationError) {
        const label = DAYS.find((day) => day.value === row.dayOfWeek)?.label ?? "Dagen";
        setError(`${label}: ${validationError}`);
        return;
      }
    }

    const schedule: EmployeeSchedule[] = rows
      .filter((row) => row.active)
      .map((row) => ({
        dayOfWeek: row.dayOfWeek,
        startTime: toApiTime(row.startTime),
        endTime: toApiTime(row.endTime),
        ...(row.breakEnabled
          ? {
              breakStart: toApiTime(row.breakStart),
              breakEnd: toApiTime(row.breakEnd),
            }
          : {}),
      }));

    setSaving(true);
    setError(null);
    try {
      await setEmployeeSchedule(employeeId, schedule);
      setSaved(true);
    } catch (mutationError) {
      setError(getApiErrorMessage(mutationError, "Kunde inte spara schemamallen."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-base-content/70" role="status">
        <span className="loading loading-spinner loading-sm" />
        Hämtar schemamall…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {DAYS.map((day) => {
          const row = rows.find((item) => item.dayOfWeek === day.value)!;
          return (
            <ScheduleDayEditor
              key={day.value}
              idPrefix={`template-${employeeId}-${day.value}`}
              label={day.label}
              value={row}
              onToggleActive={() =>
                updateRow(day.value, (current) => ({ ...current, active: !current.active }))
              }
              onToggleBreak={() =>
                updateRow(day.value, (current) => ({
                  ...current,
                  breakEnabled: !current.breakEnabled,
                }))
              }
              onTimeChange={(field: ScheduleTimeField, value: string) =>
                updateRow(day.value, (current) => ({ ...current, [field]: value }))
              }
            />
          );
        })}
      </div>

      {error && (
        <div className="alert alert-error text-sm" role="alert">
          <span>{error}</span>
        </div>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {saved ? "Schemamallen sparades." : ""}
      </p>

      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => void handleSave()}
        disabled={saving}
      >
        {saving && <span className="loading loading-spinner loading-xs" />}
        {saving ? "Sparar…" : saved ? "Sparat" : "Spara mall"}
      </button>
    </div>
  );
};

export default ScheduleEditor;
