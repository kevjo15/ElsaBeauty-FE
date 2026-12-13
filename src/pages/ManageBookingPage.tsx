import React, { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { sv } from "date-fns/locale";
import PublicLayout from "@/components/layout/public-layout";
import {
  cancelManagedBooking,
  downloadManagedBookingCalendar,
  getManagedBooking,
} from "@/services/api/guestBookingAPI";
import GuestRescheduleSection from "@/components/booking/GuestRescheduleSection";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { GuestBooking } from "@/services/api/types";
import ConfirmDialog from "@/components/ConfirmDialog";
import { CalendarPlus } from "lucide-react";
import ResendManagementLink from "@/components/booking/ResendManagementLink";

const INVALID_LINK_MESSAGE =
  "Länken är inte längre giltig. Kontakta oss så hjälper vi dig med din bokning.";

/**
 * ADR 0022: öppnas från den mejlade länken. Token läses en gång ur adressen och
 * tas sedan bort ur den synliga adressen — den blir aldrig en inloggad session
 * och sparas inte mellan besök.
 */
const ManageBookingPage: React.FC = () => {
  const tokenRef = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [booking, setBooking] = useState<GuestBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);

  if (tokenRef.current === null) {
    const params = new URLSearchParams(window.location.search);
    tokenRef.current = params.get("t") ?? "";
  }

  const load = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) {
      setError(INVALID_LINK_MESSAGE);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setBooking(await getManagedBooking(token));
    } catch (caught: unknown) {
      setBooking(null);
      setError(getApiErrorMessage(caught, INVALID_LINK_MESSAGE));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Ta bort token ur adressfältet direkt så att den inte hamnar i historik,
    // bokmärken eller delade länkar.
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    void load();
  }, [load]);

  useEffect(() => {
    if (!loading) headingRef.current?.focus();
  }, [loading, error, cancelled]);

  const handleAddToCalendar = async () => {
    const token = tokenRef.current;
    if (!token) return;

    try {
      await downloadManagedBookingCalendar(token);
    } catch (caught: unknown) {
      setError(getApiErrorMessage(caught, "Kalenderfilen kunde inte hämtas."));
    }
  };

  const handleCancel = async () => {
    const token = tokenRef.current;
    if (!token) return;

    setConfirmOpen(false);
    setCancelling(true);
    setError(null);
    try {
      await cancelManagedBooking(token);
      setCancelled(true);
      await load();
    } catch (caught: unknown) {
      setError(getApiErrorMessage(caught, INVALID_LINK_MESSAGE));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <PublicLayout>
      <div className="container mx-auto max-w-2xl px-4 py-10">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mb-6 text-3xl font-bold outline-none"
        >
          Din bokning
        </h1>

        {loading && (
          <p role="status" className="text-base-content/70">
            <span aria-hidden="true" className="loading loading-spinner mr-2" />
            Hämtar din bokning...
          </p>
        )}

        {!loading && error && (
          <div className="space-y-6">
            <div role="alert" className="alert alert-error">
              <p>{error}</p>
            </div>
            {/* En trasig eller utgången länk är exakt det läge där gästen
                behöver en ny — utan detta är hon utelåst från sin egen tid. */}
            <ResendManagementLink />
          </div>
        )}

        {!loading && booking && (
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body gap-4">
              {cancelled && (
                <div role="status" className="alert alert-success">
                  <p>Din tid är avbokad.</p>
                </div>
              )}

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-base-content/70">Behandling</dt>
                  <dd className="font-medium">{booking.serviceName}</dd>
                </div>
                {booking.employeeName && (
                  <div>
                    <dt className="text-base-content/70">Hos</dt>
                    <dd className="font-medium">{booking.employeeName}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-base-content/70">Tid</dt>
                  <dd className="font-medium">
                    {format(
                      new Date(booking.startTime),
                      "EEEE d MMMM yyyy 'kl.' HH:mm",
                      { locale: sv }
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-base-content/70">Pris</dt>
                  <dd className="font-medium">{booking.price} kr</dd>
                </div>
              </dl>

              <div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void handleAddToCalendar()}
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Lägg till i kalender
                </button>
              </div>

              {booking.status === "Cancelled" ? (
                <p className="text-sm text-base-content/70">
                  Den här tiden är avbokad. Du är varmt välkommen att boka en ny tid.
                </p>
              ) : booking.canCancel ? (
                <div className="flex flex-col gap-3">
                  <GuestRescheduleSection
                    token={tokenRef.current!}
                    currentStart={booking.startTime}
                    onRescheduled={(updated) => {
                      setBooking(updated);
                      setCancelled(false);
                    }}
                  />
                  <div>
                    <button
                      type="button"
                      className="btn btn-outline btn-error"
                      onClick={() => setConfirmOpen(true)}
                      disabled={cancelling}
                    >
                      {cancelling ? "Avbokar..." : "Avboka tiden"}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-base-content/70">
                  Den här tiden går inte längre att avboka här. Kontakta oss så
                  hjälper vi dig.
                </p>
              )}
            </div>
          </section>
        )}

        <ConfirmDialog
          open={confirmOpen}
          title="Avboka tiden?"
          description="Vill du avboka den här tiden? Du kan boka en ny tid när du vill."
          confirmLabel="Ja, avboka"
          cancelLabel="Behåll tiden"
          busy={cancelling}
          destructive
          onConfirm={() => void handleCancel()}
          onCancel={() => setConfirmOpen(false)}
        />
      </div>
    </PublicLayout>
  );
};

export default ManageBookingPage;
