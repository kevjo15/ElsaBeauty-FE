import React, { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { sv } from "date-fns/locale";
import ModalDialog from "@/components/ModalDialog";
import { getAvailableTimeSlots, rescheduleBooking } from "@/services/api/bookingAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { BookingResponse, TimeSlot } from "@/services/api/types";

interface RescheduleDialogProps {
  booking: BookingResponse | null;
  onClose: () => void;
  onRescheduled: () => void;
}

const toDateInput = (value: Date) => format(value, "yyyy-MM-dd");

/**
 * Ombokning för inloggade kunder. Samma princip som gästens hanteringslänk:
 * den nuvarande tiden behålls tills en ny är bekräftad av servern.
 */
const RescheduleDialog: React.FC<RescheduleDialogProps> = ({
  booking,
  onClose,
  onRescheduled,
}) => {
  const [date, setDate] = useState("");
  const slotRequest = useRef(0);
  const [slotDate, setSlotDate] = useState("");
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booking) {
      setDate(toDateInput(new Date(booking.startTime)));
      setError(null);
    }
  }, [booking]);

  const loadSlots = useCallback(async () => {
    const requestId = ++slotRequest.current;
    if (!booking?.employeeId || !date) {
      setSlots([]);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const nextSlots = await getAvailableTimeSlots(booking.serviceId, booking.employeeId, date, booking.locationSlug);
      if (requestId !== slotRequest.current) return;
      setSlots(nextSlots); setSlotDate(date);
    } catch (caught: unknown) {
      if (requestId !== slotRequest.current) return;
      setSlots([]);
      setError(getApiErrorMessage(caught, "Kunde inte hämta lediga tider."));
    } finally {
      if (requestId === slotRequest.current) setLoading(false);
    }
  }, [booking, date]);

  useEffect(() => {
    void loadSlots();

    const requests = slotRequest;
    return () => { ++requests.current; };
  }, [loadSlots]);

  const handlePick = async (slot: TimeSlot) => {
    if (!booking || slot.startTime.slice(0, 10) !== date) return;

    setSaving(true);
    try {
      await rescheduleBooking(booking, slot);
      onRescheduled();
      onClose();
    } catch (caught: unknown) {
      const message = getApiErrorMessage(
        caught,
        "Tiden gick inte att flytta. Välj en annan tid."
      );

      // loadSlots nollställer felet, så meddelandet sätts efter omladdningen.
      await loadSlots();
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const visibleSlots = slotDate === date ? slots : [];

  return (
    <ModalDialog
      open={Boolean(booking)}
      title="Boka om tiden"
      busy={saving}
      onClose={onClose}
    >
      <p className="py-2 text-sm text-base-content/75">
        Din nuvarande tid är kvar tills du valt en ny. Behandling och medarbetare
        är desamma.
      </p>

      <div className="form-control mb-3 max-w-xs">
        <label className="label-text mb-1" htmlFor="reschedule-booking-date">
          Datum
        </label>
        <input
          id="reschedule-booking-date"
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
        <p role="status" className="text-sm text-base-content/75">
          <span aria-hidden="true" className="loading loading-spinner loading-xs mr-2" />
          Hämtar lediga tider...
        </p>
      ) : visibleSlots.length === 0 ? (
        <p className="text-sm text-base-content/75">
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

      <div className="modal-action">
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
          Behåll min nuvarande tid
        </button>
      </div>
    </ModalDialog>
  );
};

export default RescheduleDialog;
