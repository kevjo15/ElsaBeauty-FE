import React, { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { sv } from "date-fns/locale";
import {
  getManagedBookingAvailability,
  rescheduleManagedBooking,
} from "@/services/api/guestBookingAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { GuestBooking, TimeSlot } from "@/services/api/types";

interface GuestRescheduleSectionProps {
  token: string;
  currentStart: string;
  onRescheduled: (booking: GuestBooking) => void;
}

const toDateInput = (value: Date) => format(value, "yyyy-MM-dd");

/**
 * ADR 0022: kunden byter tid utan att först släppa den hon har. Servern
 * kontrollerar den nya tiden och behåller den gamla om den inte går igenom.
 */
const GuestRescheduleSection: React.FC<GuestRescheduleSectionProps> = ({
  token,
  currentStart,
  onRescheduled,
}) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(() => toDateInput(new Date(currentStart)));
  const slotRequest = useRef(0);
  const [slotDate, setSlotDate] = useState("");
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSlots = useCallback(async () => {
    const requestId = ++slotRequest.current;
    setLoading(true);
    setError(null);
    try {
      const days = await getManagedBookingAvailability(token, date);
      if (requestId !== slotRequest.current) return;
      setSlotDate(date);
      setSlots(days.flatMap((day) => day.availableSlots ?? [])
        .filter((slot) => slot.isAvailable && slot.startTime.slice(0, 10) === date));
    } catch (caught: unknown) {
      if (requestId !== slotRequest.current) return;
      setSlots([]);
      setError(getApiErrorMessage(caught, "Kunde inte hämta lediga tider."));
    } finally {
      if (requestId === slotRequest.current) setLoading(false);
    }
  }, [token, date]);

  useEffect(() => {
    if (open) void loadSlots();
    const requests = slotRequest;
    return () => { ++requests.current; };
  }, [open, loadSlots]);

  const handlePick = async (slot: TimeSlot) => {
    if (slot.startTime.slice(0, 10) !== date) return;
    setSaving(true);
    setError(null);
    try {
      onRescheduled(await rescheduleManagedBooking(token, slot.startTime));
      setOpen(false);
    } catch (caught: unknown) {
      const message = getApiErrorMessage(
        caught,
        "Tiden gick inte att flytta. Välj en annan tid."
      );

      // Hämta om tiderna först — loadSlots nollställer felet, så meddelandet
      // måste sättas efteråt för att inte blinka förbi.
      await loadSlots();
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const visibleSlots = slotDate === date ? slots : [];

  if (!open) {
    return (
      <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
        Boka om tiden
      </button>
    );
  }

  return (
    <section aria-labelledby="reschedule-heading" className="rounded-box border border-base-300 p-4">
      <h3 id="reschedule-heading" className="mb-1 font-semibold">
        Välj en ny tid
      </h3>
      <p className="mb-3 text-sm text-base-content/70">
        Din nuvarande tid är kvar tills du valt en ny.
      </p>

      <div className="form-control mb-3 max-w-xs">
        <label className="label-text mb-1" htmlFor="reschedule-date">
          Datum
        </label>
        <input
          id="reschedule-date"
          type="date"
          className="input input-bordered w-full"
          value={date}
          min={toDateInput(new Date())}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-error">
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-base-content/70">
          <span aria-hidden="true" className="loading loading-spinner loading-xs mr-2" />
          Hämtar lediga tider...
        </p>
      ) : visibleSlots.length === 0 ? (
        <p className="text-sm text-base-content/70">
          Inga lediga tider den dagen. Prova ett annat datum.
        </p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {visibleSlots.map((slot) => (
            <li key={slot.startTime}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={saving}
                onClick={() => void handlePick(slot)}
              >
                {format(new Date(slot.startTime), "HH:mm", { locale: sv })}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setOpen(false)}
          disabled={saving}
        >
          Behåll min nuvarande tid
        </button>
      </div>
    </section>
  );
};

export default GuestRescheduleSection;
