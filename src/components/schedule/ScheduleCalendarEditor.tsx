import { useCallback, useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { sv } from "date-fns/locale";
import { RefreshCw } from "lucide-react";
import { generateWorkDays, getWorkDays } from "@/services/api/workDayAPI";
import { getEmployeeSchedule } from "@/services/api/scheduleAPI";
import type { EmployeeSchedule, ScheduledWorkDay } from "@/services/api/types";
import { getApiErrorMessage } from "@/services/api/apiError";
import ScheduleDayPanel from "./ScheduleDayPanel";

interface ScheduleCalendarEditorProps {
  employeeId: string;
  onSwitchToTemplate?: () => void;
}

const toDateString = (date: Date) => format(date, "yyyy-MM-dd");

// Hur långt fram mallen fylls. Servern tar emot upp till ett år.
const FILL_OPTIONS = [
  { label: "Denna månad", months: 1 },
  { label: "3 månader", months: 3 },
  { label: "6 månader", months: 6 },
  { label: "12 månader", months: 12 },
];

/**
 * Arbetstid, redigerad i en månadskalender.
 *
 * <para>Formen följer hur arbetet faktiskt ser ut: mallen sätts en gång och
 * fylls framåt, och därefter är allt kvarvarande arbete <em>undantag</em> — en
 * dag som börjar senare, en extra lördag. Ett veckorutnät med sju identiska
 * kort tvingade en att bläddra förbi sex dagar för att ändra den sjunde.</para>
 *
 * <para>Veckorutnät hör hemma där man jämför personer mot varandra. Den här
 * sidan visar en medarbetare i taget och har ingen sådan jämförelse att göra.</para>
 */
const ScheduleCalendarEditor = ({
  employeeId,
  onSwitchToTemplate,
}: ScheduleCalendarEditorProps) => {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [workDays, setWorkDaysState] = useState<ScheduledWorkDay[]>([]);
  const [template, setTemplate] = useState<EmployeeSchedule[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [fillMonths, setFillMonths] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filling, setFilling] = useState(false);
  const [pendingOverwrite, setPendingOverwrite] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMonth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getWorkDays(
        employeeId,
        toDateString(startOfMonth(month)),
        toDateString(endOfMonth(month))
      );
      setWorkDaysState(data);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Kunde inte hämta månaden."));
    } finally {
      setLoading(false);
    }
  }, [employeeId, month]);

  useEffect(() => {
    void loadMonth();
  }, [loadMonth]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await getEmployeeSchedule(employeeId);
        if (!cancelled) setTemplate(data);
      } catch {
        // Mallen är ett förslag i dagpanelen, inte ett krav. Utan den får
        // dagen ett vanligt arbetsdagsförslag i stället.
        if (!cancelled) setTemplate([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  const workDayByDate = useMemo(
    () => new Map(workDays.map((day) => [day.date, day])),
    [workDays]
  );

  /**
   * En dag på en annan salong räknas som schemalagd — personen har högst en
   * arbetsdag per datum — men den är inte vår. Den skiljs ut i kalendern, annars
   * ser den ut som en dag här och flyttas hit av misstag.
   */
  const belongsElsewhere = (day: ScheduledWorkDay) => !day.isAtCurrentLocation;

  const workingDays = useMemo(
    () => workDays.filter((day) => day.isAtCurrentLocation).map((day) => parseISO(day.date)),
    [workDays]
  );

  const elsewhereDays = useMemo(
    () => workDays.filter((day) => !day.isAtCurrentLocation).map((day) => parseISO(day.date)),
    [workDays]
  );

  const elsewhereNames = useMemo(
    () => [
      ...new Set(
        workDays.filter((day) => !day.isAtCurrentLocation).map((day) => day.locationName)
      ),
    ],
    [workDays]
  );

  const selectedDay = selectedDate
    ? workDayByDate.get(toDateString(selectedDate)) ?? null
    : null;

  const fillRange = useCallback(() => {
    const from = startOfMonth(month);
    return {
      from: toDateString(from),
      to: toDateString(endOfMonth(addMonths(from, fillMonths - 1))),
    };
  }, [month, fillMonths]);

  /**
   * Att fylla ersätter hela perioden. Dagar som ändrats för hand försvinner
   * därför utan att någon ser det — och sedan enskilda dagar blev arbetssättet
   * är sådana ändringar det normala, inte undantaget. Därför räknas de först.
   */
  const requestFill = async () => {
    setError(null);
    const range = fillRange();

    try {
      const existing = await getWorkDays(employeeId, range.from, range.to);
      if (existing.length > 0) {
        setPendingOverwrite(existing.length);
        return;
      }
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Kunde inte läsa perioden."));
      return;
    }

    await fillFromTemplate();
  };

  const fillFromTemplate = async () => {
    setPendingOverwrite(null);
    setFilling(true);
    setError(null);
    try {
      await generateWorkDays(employeeId, fillRange());
      await loadMonth();
    } catch (mutationError) {
      setError(getApiErrorMessage(mutationError, "Kunde inte fylla schemat."));
    } finally {
      setFilling(false);
    }
  };

  const hasTemplate = template.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-medium">Arbetstid</h3>
          <p className="text-sm text-base-content/70" role="status">
            {loading
              ? "Hämtar månaden..."
              : `${workingDays.length} dagar med arbetstid i ${format(month, "MMMM", {
                  locale: sv,
                })}.`}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label htmlFor={`fill-months-${employeeId}`} className="form-control gap-1">
            <span className="text-xs font-medium text-base-content/70">Hur långt fram</span>
            <select
              id={`fill-months-${employeeId}`}
              className="select select-bordered select-sm"
              value={fillMonths}
              onChange={(event) => setFillMonths(Number(event.target.value))}
            >
              {FILL_OPTIONS.map((option) => (
                <option key={option.months} value={option.months}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-primary btn-sm gap-2"
            onClick={() => void requestFill()}
            disabled={filling || loading || !hasTemplate}
          >
            <RefreshCw className={`h-4 w-4 ${filling ? "animate-spin" : ""}`} />
            {filling ? "Fyller schemat..." : "Fyll schemat från mallen"}
          </button>
        </div>
      </div>

      {!hasTemplate && (
        <div className="alert" role="status">
          <span>
            Ingen veckomall finns ännu.{" "}
            {onSwitchToTemplate ? (
              <button type="button" className="link" onClick={onSwitchToTemplate}>
                Skapa en mall
              </button>
            ) : (
              "Skapa en under fliken Veckomall"
            )}{" "}
            så kan schemat fyllas automatiskt.
          </span>
        </div>
      )}

      {pendingOverwrite !== null && (
        <div className="alert alert-warning items-start" role="alert">
          <div>
            <p className="font-semibold">Ersätt befintliga arbetsdagar?</p>
            <p className="mt-1 text-sm">
              Perioden har {pendingOverwrite} dagar med arbetstid. Att fylla från
              mallen skriver över dem, även dagar du ändrat för hand.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setPendingOverwrite(null)}
              >
                Avbryt
              </button>
              <button
                type="button"
                className="btn btn-warning btn-xs"
                onClick={() => void fillFromTemplate()}
              >
                Ersätt {pendingOverwrite} dagar
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
      <DayPicker
        mode="single"
        // Utan detta hade den valda dagen ingen markering alls: panelen visade
        // ett datum medan kalendern inte sa vilket.
        selected={selectedDate ?? undefined}
        month={month}
        onMonthChange={setMonth}
        onSelect={(date) => date && setSelectedDate(date)}
        locale={sv}
        weekStartsOn={1}
        showOutsideDays
        modifiers={{ working: workingDays, elsewhere: elsewhereDays }}
        // react-day-picker ger dagknappen inget tillgängligt namn utöver
        // siffran, så "7" är allt en skärmläsare hör. Markeringen är dessutom
        // bara en färg. Båda sakerna läggs till här i stället.
        components={{
          DayContent: ({ date, activeModifiers }) => (
            <>
              <span aria-hidden="true">{format(date, "d")}</span>
              <span className="sr-only">
                {format(date, "d MMMM yyyy", { locale: sv })},{" "}
                {activeModifiers.elsewhere
                  ? `arbetar på ${
                      workDayByDate.get(toDateString(date))?.locationName ?? "annan salong"
                    }`
                  : activeModifiers.working
                    ? "arbetstid inlagd"
                    : "ingen arbetstid"}
              </span>
            </>
          ),
        }}
        modifiersClassNames={{
          working: "bg-primary/20 font-semibold text-base-content rounded-full",
          elsewhere: "ring-1 ring-warning text-base-content/70 rounded-full",
        }}
        className="react-day-picker"
        classNames={{
          months: "flex",
          month: "space-y-3",
          caption: "flex justify-center relative items-center",
          caption_label: "text-sm font-medium capitalize",
          nav: "flex items-center",
          nav_button: "btn btn-ghost btn-sm btn-circle",
          nav_button_previous: "absolute left-0",
          nav_button_next: "absolute right-0",
          table: "w-full border-collapse",
          head_row: "flex",
          head_cell: "text-base-content/60 w-10 font-normal text-[0.75rem] capitalize",
          row: "flex w-full mt-1",
          cell: "h-10 w-10 text-center text-sm p-0 relative",
          day: "day h-10 w-10 p-0 font-normal rounded-full hover:bg-base-200",
          day_today: "ring-1 ring-primary",
          day_outside: "opacity-40",
          day_selected: "ring-2 ring-primary ring-offset-2 ring-offset-base-100",
          day_hidden: "invisible",
        }}
      />

      <ScheduleDayPanel
        employeeId={employeeId}
        date={selectedDate}
        workDay={selectedDay}
        otherLocationName={
          selectedDay && belongsElsewhere(selectedDay) ? selectedDay.locationName : null
        }
        template={template}
        onClose={() => setSelectedDate(null)}
        onSaved={() => void loadMonth()}
      />

      {/* Håller kolumnen upptagen innan en dag valts, så kalendern inte hoppar
          i sidled när panelen öppnas. */}
      {!selectedDate && (
        <p className="hidden self-center text-sm text-base-content/60 lg:block">
          Markerade dagar har arbetstid. Klicka på en dag för att ändra den.
        </p>
      )}
      </div>

      <p className="text-xs text-base-content/60 lg:hidden">
        Markerade dagar har arbetstid. Klicka på en dag för att ändra den.
      </p>

      {elsewhereNames.length > 0 && (
        <p className="text-xs text-base-content/70" role="status">
          Ringade dagar är inlagda på {elsewhereNames.join(", ")}, inte här. Lägger du
          in tider på en sådan dag flyttas dagen hit.
        </p>
      )}
    </div>
  );
};

export default ScheduleCalendarEditor;
