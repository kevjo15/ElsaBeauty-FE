import { useEffect, useState } from "react";
import { format } from "date-fns";
import { sv } from "date-fns/locale";
import ModalDialog from "@/components/ModalDialog";
import ScheduleDayEditor, {
  type ScheduleDayValue,
  type ScheduleTimeField,
} from "./ScheduleDayEditor";
import { toApiTime, validateWorkInterval } from "./scheduleValidation";
import { buildDayValue } from "./scheduleDayValue";
import { setWorkDays } from "@/services/api/workDayAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import { useIsWideScreen } from "@/hooks/useIsWideScreen";
import type { EmployeeSchedule, ScheduledWorkDay } from "@/services/api/types";

interface ScheduleDayPanelProps {
  employeeId: string;
  /** Dagen som redigeras, eller null när panelen är stängd. */
  date: Date | null;
  /** Befintliga tider för dagen, om den redan har några. */
  workDay: ScheduledWorkDay | null;
  /** Salongen dagen ligger på, när det inte är den man arbetar i. */
  otherLocationName?: string | null;
  /** Veckomallen, som ger förslaget för en dag utan tider. */
  template: EmployeeSchedule[];
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Redigering av en enskild dag.
 *
 * Efter att mallen är satt och fylld framåt är allt kvarvarande arbete
 * <em>undantag</em>: en dag som börjar senare, en extra lördag. Sju identiska
 * kort är fel form för att ändra en av dem.
 *
 * Hela lediga dagar hör hemma under Frånvaro. Den här panelen handlar bara om
 * tider, annars finns två ställen som kan säga olika om samma dag.
 */
const ScheduleDayPanel = ({
  employeeId,
  date,
  workDay,
  otherLocationName,
  template,
  onClose,
  onSaved,
}: ScheduleDayPanelProps) => {
  const [value, setValue] = useState<ScheduleDayValue | null>(null);
  const [saving, setSaving] = useState(false);
  const wideScreen = useIsWideScreen();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setValue(date ? buildDayValue(date, workDay, template) : null);
  }, [date, workDay, template]);

  if (!date || !value) {
    return null;
  }

  const dateString = format(date, "yyyy-MM-dd");

  const save = async () => {
    if (value.active) {
      const validationError = validateWorkInterval(value);
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    setSaving(true);
    setError(null);
    try {
      // Ett tomt workDays för dagens intervall tar bort arbetstiden. Samma
      // anrop både lägger till och tar bort, så det finns ingen väg där dagen
      // hamnar i ett halvsparat tillstånd.
      await setWorkDays(employeeId, {
        from: dateString,
        to: dateString,
        workDays: value.active
          ? [
              {
                date: dateString,
                startTime: toApiTime(value.startTime),
                endTime: toApiTime(value.endTime),
                ...(value.breakEnabled
                  ? {
                      breakStart: toApiTime(value.breakStart),
                      breakEnd: toApiTime(value.breakEnd),
                    }
                  : {}),
              },
            ]
          : [],
      });
      onSaved();
      onClose();
    } catch (mutationError) {
      setError(getApiErrorMessage(mutationError, "Kunde inte spara dagen."));
    } finally {
      setSaving(false);
    }
  };

  const heading = format(date, "EEEE d MMMM yyyy", { locale: sv });

  const body = (
      <div className="space-y-4">
        <ScheduleDayEditor
          idPrefix={`day-${dateString}`}
          label={format(date, "EEEE d MMMM", { locale: sv })}
          value={value}
          onToggleActive={() =>
            setValue((current) =>
              current ? { ...current, active: !current.active } : current
            )
          }
          onToggleBreak={() =>
            setValue((current) =>
              current ? { ...current, breakEnabled: !current.breakEnabled } : current
            )
          }
          onTimeChange={(field: ScheduleTimeField, next: string) =>
            setValue((current) => (current ? { ...current, [field]: next } : current))
          }
        />

        {/* Att spara här flyttar dagen hit: personen har en arbetsdag per datum,
            och den ligger på en salong i taget. Det ska stå innan man sparar,
            inte upptäckas efteråt av den andra salongen. */}
        {otherLocationName && (
          <div className="alert alert-warning items-start text-sm" role="status">
            <span>
              Dagen är inlagd på {otherLocationName}. Sparar du tider här flyttas
              den hit, och {otherLocationName} har henne inte längre den dagen.
            </span>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <p className="text-xs text-base-content/60">
          Hela lediga dagar lägger du in under Frånvaro.
        </p>

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Avbryt
          </button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? "Sparar..." : "Spara dagen"}
          </button>
        </div>
      </div>
  );

  // På en stor skärm finns gott om plats bredvid kalendern, och att dimma hela
  // sidan för en liten blankett tar bort sammanhanget: man vill se månaden
  // medan man ändrar en dag. På en liten skärm finns ingen sådan plats.
  if (wideScreen) {
    return (
      <section
        aria-label={heading}
        className="rounded-box border border-base-300 bg-base-100 p-4"
      >
        <h3 className="mb-3 font-medium first-letter:uppercase">{heading}</h3>
        {body}
      </section>
    );
  }

  return (
    <ModalDialog open onClose={onClose} busy={saving} title={heading}>
      {body}
    </ModalDialog>
  );
};

export default ScheduleDayPanel;
