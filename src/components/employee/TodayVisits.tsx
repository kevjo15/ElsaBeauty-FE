import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Play, Undo2 } from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { sv } from "date-fns/locale";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import BookCustomerDialog from "@/components/employee/BookCustomerDialog";
import { getReceptionDay, setReceptionWorkflowStatus } from "@/services/api/bookingAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { BookingResponse, ReceptionWorkflowStatus } from "@/services/api/types";

const statusPresentation: Record<string, { label: string; badge: string }> = {
  active: { label: "Bokad", badge: "badge-info" },
  arrived: { label: "Anlänt", badge: "badge-primary" },
  inprogress: { label: "Pågår", badge: "badge-warning" },
  completed: { label: "Klar", badge: "badge-success" },
  cancelled: { label: "Avbokad", badge: "badge-error" },
  noshow: { label: "Utebliven", badge: "badge-error" },
};

/**
 * Vad kassan behöver veta i dörren: är besöket redan betalt online, eller ska
 * kunden betala här? Statusen sätts av servern vid betalning/återbetalning och
 * ändras aldrig härifrån.
 */
const paymentPresentation = (booking: BookingResponse): { label: string; badge: string } => {
  switch (booking.paymentStatus) {
    case "PaidInFull":
      return { label: "Betald online", badge: "badge-success badge-outline" };
    case "Refunded":
      return { label: "Återbetald", badge: "badge-ghost" };
    default:
      return { label: "Betalning på plats", badge: "badge-outline" };
  }
};

const customerName = (booking: BookingResponse): string =>
  [booking.user?.firstName, booking.user?.lastName].filter(Boolean).join(" ") ||
  booking.customerName ||
  booking.user?.email ||
  "Okänd kund";

const employeeName = (booking: BookingResponse): string =>
  [booking.employee?.firstName, booking.employee?.lastName].filter(Boolean).join(" ") ||
  booking.employeeName ||
  "Ej tilldelad";

const timeOf = (value: string): string => value.match(/T(\d{2}:\d{2})/)?.[1] ?? value;

function VisitActions({
  booking,
  busy,
  onChange,
  onComplete,
}: {
  booking: BookingResponse;
  busy: boolean;
  onChange: (status: ReceptionWorkflowStatus) => void;
  onComplete: () => void;
}) {
  const status = booking.status?.toLowerCase() ?? "active";
  const customer = customerName(booking);

  if (status === "active") {
    return (
      <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onChange("Arrived")}>
        <Check className="h-4 w-4" aria-hidden="true" />
        Markera anlänt
        <span className="sr-only"> för {customer}</span>
      </button>
    );
  }
  if (status === "arrived") {
    return (
      <>
        <button
          className="btn btn-ghost btn-sm btn-square"
          aria-label={`Ångra ankomst för ${customer}`}
          disabled={busy}
          onClick={() => onChange("Active")}
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => onChange("InProgress")}>
          <Play className="h-4 w-4" aria-hidden="true" />
          Starta behandling
          <span className="sr-only"> för {customer}</span>
        </button>
      </>
    );
  }
  if (status === "inprogress") {
    return (
      <>
        <button
          className="btn btn-ghost btn-sm btn-square"
          aria-label={`Tillbaka till anlänt för ${customer}`}
          disabled={busy}
          onClick={() => onChange("Arrived")}
        >
          <Undo2 className="h-4 w-4" aria-hidden="true" />
        </button>
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={onComplete}>
          <Check className="h-4 w-4" aria-hidden="true" />
          Markera klar
          <span className="sr-only"> för {customer}</span>
        </button>
      </>
    );
  }
  return null;
}

/**
 * Dagens besök på salongen, med incheckning.
 *
 * Hela salongens dag visas, inte bara de egna besöken: kunden som kliver in
 * möts av den som är ledig, och hennes egen behandlare är ofta mitt i en
 * behandling. Fick bara den egna behandlaren checka in vore det alltid hon som
 * är upptagen som skulle göra det, och statusen kom för sent för att vara till
 * nytta.
 *
 * Egna besök märks med ord, inte bara med färg och kantlinje — en markering som
 * bara är en färg finns inte för den som använder skärmläsare, och samma
 * misstag har gjorts en gång tidigare i kalendern.
 */
const TodayVisits: React.FC<{ currentUserId?: string }> = ({ currentUserId }) => {
  const [visits, setVisits] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [completion, setCompletion] = useState<{ bookingId: string; customer: string } | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const [booking, setBooking] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const today = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  // Dagen går att bläddra: gårdagens läge behövs när man stänger, morgondagens
  // när man förbereder. Statusarna per besök syns bara här.
  const [selectedDate, setSelectedDate] = useState(today);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setVisits(await getReceptionDay(selectedDate));
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Kunde inte hämta dagens besök."));
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const isMine = useCallback(
    (booking: BookingResponse) =>
      Boolean(currentUserId) && booking.employeeId === currentUserId,
    [currentUserId]
  );

  const shown = onlyMine ? visits.filter(isMine) : visits;
  const mineCount = visits.filter(isMine).length;

  const updateStatus = async (bookingId: string, status: ReceptionWorkflowStatus) => {
    setBusyBookingId(bookingId);
    try {
      const updated = await setReceptionWorkflowStatus(bookingId, status);
      setVisits((current) =>
        current.map((visit) => (visit.id === bookingId ? updated : visit))
      );
      return true;
    } catch (updateError) {
      toast.error(getApiErrorMessage(updateError, "Kunde inte ändra besökets status."));
      return false;
    } finally {
      setBusyBookingId(null);
    }
  };

  return (
    <section className="card border border-base-300 bg-base-100 shadow-sm" aria-label="Dagens besök">
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="card-title text-lg">Dagens besök</h2>
            <p className="text-sm text-base-content/70">
              {format(parseISO(selectedDate), "EEEE d MMMM", { locale: sv })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="join">
              <button
                type="button"
                className="btn btn-sm join-item"
                aria-label="Föregående dag"
                onClick={() =>
                  setSelectedDate(format(addDays(parseISO(selectedDate), -1), "yyyy-MM-dd"))
                }
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              {selectedDate !== today && (
                <button
                  type="button"
                  className="btn btn-sm join-item"
                  onClick={() => setSelectedDate(today)}
                >
                  Idag
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm join-item"
                aria-label="Nästa dag"
                onClick={() =>
                  setSelectedDate(format(addDays(parseISO(selectedDate), 1), "yyyy-MM-dd"))
                }
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setBooking(true)}
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              Boka kund
            </button>
            {mineCount > 0 && visits.length !== mineCount && (
              <label className="label cursor-pointer gap-2 py-0">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={onlyMine}
                  onChange={(event) => setOnlyMine(event.target.checked)}
                />
                <span className="label-text text-sm">Visa bara mina</span>
              </label>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-base-300 bg-base-300 sm:grid-cols-4" aria-label="Dagens läge">
          {(
            [
              ["Bokade", "active"],
              ["Anlänt", "arrived"],
              ["Pågår", "inprogress"],
              ["Klara", "completed"],
            ] as const
          ).map(([label, key]) => (
            <div key={key} className="bg-base-100 p-3">
              <dt className="text-sm text-base-content/70">{label}</dt>
              <dd className="text-xl font-semibold">
                {visits.filter((visit) => (visit.status?.toLowerCase() ?? "active") === key).length}
              </dd>
            </div>
          ))}
        </dl>

        {loading && (
          <p className="text-sm text-base-content/70" role="status">
            Hämtar dagens besök…
          </p>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-sm" onClick={() => void load()}>
              Försök igen
            </button>
          </div>
        )}

        {confirmation && (
          <div className="alert alert-success py-2" role="status">
            <span>{confirmation}</span>
          </div>
        )}

        {!loading && !error && shown.length === 0 && (
          <p className="text-sm text-base-content/80">
            {onlyMine ? "Du har inga besök den här dagen." : "Inga besök den här dagen."}
          </p>
        )}

        <ol className="space-y-2">
          {shown.map((booking) => {
            const status = booking.status?.toLowerCase() ?? "active";
            const presentation = statusPresentation[status] ?? statusPresentation.active;
            const mine = isMine(booking);

            return (
              <li
                key={booking.id}
                className={
                  mine
                    ? "rounded-lg border-2 border-primary bg-primary/5 p-3"
                    : "rounded-lg border border-base-300 p-3"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {timeOf(booking.startTime)}–{timeOf(booking.endTime)} {customerName(booking)}
                    </p>
                    <p className="text-sm text-base-content/80">
                      {booking.serviceName ?? "Behandling"} ·{" "}
                      {/* Ordet, inte bara ramen: en markering som bara är en
                          färg finns inte för den som lyssnar på sidan. */}
                      {mine ? "Din kund" : employeeName(booking)}
                    </p>
                    <span className={`badge badge-sm ${paymentPresentation(booking).badge}`}>
                      {paymentPresentation(booking).label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`badge ${presentation.badge}`}>{presentation.label}</span>
                    <VisitActions
                      booking={booking}
                      busy={busyBookingId === booking.id}
                      onChange={(next) => void updateStatus(booking.id, next)}
                      onComplete={() =>
                        setCompletion({ bookingId: booking.id, customer: customerName(booking) })
                      }
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <BookCustomerDialog
        open={booking}
        initialDate={selectedDate}
        onClose={() => setBooking(false)}
        onBooked={(created) => {
          setBooking(false);
          const name = customerName(created);
          const time = timeOf(created.startTime);
          setConfirmation(
            created.source === "WalkIn"
              ? `Drop-in för ${name} kl. ${time} är tillagd`
              : `Bokningen för ${name} kl. ${time} är tillagd`
          );
          void load();
        }}
      />

      <ConfirmDialog
        open={completion !== null}
        title="Markera besöket som klart"
        description={
          completion
            ? `${completion.customer}s behandling markeras som klar. Betalning på plats registreras inte av detta steg.`
            : ""
        }
        confirmLabel="Markera klar"
        busy={completion ? busyBookingId === completion.bookingId : false}
        onCancel={() => setCompletion(null)}
        onConfirm={() => {
          if (!completion) return;
          void updateStatus(completion.bookingId, "Completed").then((ok) => {
            if (ok) setCompletion(null);
          });
        }}
      />
    </section>
  );
};

export default TodayVisits;
