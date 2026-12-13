import { useBrand } from "@/contexts/BrandContext";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import MainLayout from "@/components/layout/main-layout";
import {
  Calendar,
  Trash2,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
  CalendarDays,
  History,
} from "lucide-react";
import {
  cancelBooking,
  getMyBookings,
  type BookingResponse,
} from "@/services/api";
import { useServices } from "@/hooks/useServices";
import {
  differenceInDays,
  format,
  formatDistanceStrict,
  isAfter,
  isPast as isPastDate,
} from "date-fns";
import { sv } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import ConfirmDialog from "@/components/ConfirmDialog";
import LinkPreviousBookingsCard from "@/components/booking/LinkPreviousBookingsCard";
import RescheduleDialog from "@/components/booking/RescheduleDialog";

type Tab = "upcoming" | "history";

const getStatusInfo = (status?: string, isPast?: boolean) => {
  const st = (status || "").toLowerCase();
  if (st.includes("cancel")) {
    return { text: "Avbokad", className: "badge-error", icon: XCircle };
  }
  if (st.includes("noshow")) {
    return { text: "Utebliven", className: "badge-error", icon: XCircle };
  }
  if (st.includes("completed") || st.includes("done") || st.includes("finished") || isPast) {
    return { text: "Avslutad", className: "badge-success", icon: CheckCircle2 };
  }
  return { text: "Bokad", className: "badge-neutral", icon: Clock };
};

/** Betalstatus-badge för onlinebetalning (visas ej för "betala på plats"). */
const getPaymentBadge = (paymentStatus?: string) => {
  switch (paymentStatus) {
    case "PaidInFull":
      return { text: "Betald", className: "badge-success" };
    case "Refunded":
      return { text: "Återbetald", className: "badge-info" };
    default:
      return null;
  }
};

const ChatButtonWithBadge: React.FC<{ booking: BookingResponse }> = ({ booking }) => {
  const navigate = useNavigate();
  const unread = useUnreadCount(booking.conversationId);
  return (
    <button
      className="btn btn-primary btn-sm flex-1 sm:flex-none relative"
      onClick={() => navigate(`/chat/${booking.id}`, { state: { booking } })}
    >
      <MessageCircle className="h-4 w-4" />
      Chat
      {unread > 0 && (
        <span className="badge badge-error badge-xs absolute -top-1 -right-1 min-w-[18px] h-[18px] text-[10px]">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
};

const BookingsHistoryPage: React.FC = () => {
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [err, setErr] = useState<string | null>(null);
  const [active, setActive] = useState<Tab>("upcoming");
  const [rescheduling, setRescheduling] = useState<BookingResponse | null>(null);
  const [canceling, setCanceling] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingResponse | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [referenceTime, setReferenceTime] = useState(() => new Date());
  const { services } = useServices();
  const { profile } = useBrand();

  const serviceName = (serviceId: string) =>
    services.find((s) => s.id === serviceId)?.name || "Behandling";

  const refresh = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const data = await getMyBookings();
      setBookings(data);
      setReferenceTime(new Date());
    } catch {
      setErr("Kunde inte hämta bokningar just nu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const { upcoming, history } = useMemo(() => {
    const up: BookingResponse[] = [];
    const past: BookingResponse[] = [];
    for (const b of bookings) {
      const start = new Date(b.startTime);
      const end = new Date(b.endTime);
      const canceled = (b.status || "").toLowerCase().includes("cancel");
      if (!canceled && (isAfter(start, referenceTime) || isAfter(end, referenceTime))) {
        up.push(b);
      } else {
        past.push(b);
      }
    }
    up.sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );
    past.sort(
      (a, b) =>
        new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
    );
    return { upcoming: up, history: past };
  }, [bookings, referenceTime]);

  const cancellationMessage = (booking: BookingResponse) => {
    const paidOnline = booking.paymentStatus === "PaidInFull";
    const hoursUntil =
      (new Date(booking.startTime).getTime() - Date.now()) / 3_600_000;

    let message = "Är du säker på att du vill avboka denna tid?";
    if (paidOnline) {
      message =
        hoursUntil > 24
          ? `Du avbokar mer än 24 timmar före besöket — ${booking.amountPaid} kr återbetalas till ditt kort. Vill du fortsätta?`
          : `Avbokning mindre än 24 timmar före besöket ger ingen återbetalning (${booking.amountPaid} kr behålls enligt villkoren). Vill du fortsätta?`;
    }

    return message;
  };

  const requestCancellation = (booking: BookingResponse) => {
    setCancelError(null);
    setCancelTarget(booking);
  };

  const closeCancellation = () => {
    if (canceling) return;
    setCancelError(null);
    setCancelTarget(null);
  };

  const confirmCancellation = async () => {
    const booking = cancelTarget;
    if (!booking) return;
    setCanceling(booking.id);
    setCancelError(null);
    try {
      const success = await cancelBooking(booking.id);
      if (success) {
        setBookings((prev) => prev.filter((b) => b.id !== booking.id));
        setCancelTarget(null);
      } else {
        setCancelError("Avbokning misslyckades. Försök igen.");
      }
    } catch {
      setCancelError("Avbokning misslyckades. Försök igen.");
    } finally {
      setCanceling(null);
    }
  };

  const renderBookingCard = (booking: BookingResponse, canCancel?: boolean) => {
    const start = new Date(booking.startTime);
    const end = new Date(booking.endTime);
    const pastBooking = isPastDate(end);
    const daysUntil = differenceInDays(start, referenceTime);
    const isSoon = !pastBooking && daysUntil >= 0 && daysUntil <= 7;
    const durationLabel = formatDistanceStrict(start, end, { locale: sv });
    const statusInfo = getStatusInfo(booking.status, pastBooking);
    const StatusIcon = statusInfo.icon;
    const paymentBadge = getPaymentBadge(booking.paymentStatus);

    return (
      <div key={booking.id} className={`card bg-base-100 shadow-sm border border-base-200 hover:shadow-md transition-shadow ${pastBooking ? "opacity-75" : ""}`}>
        <div className="card-body p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            {/* Left: Main info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <span className={`badge ${statusInfo.className} gap-1`}>
                  <StatusIcon className="h-3 w-3" />
                  {statusInfo.text}
                </span>
                {paymentBadge && (
                  <span className={`badge badge-outline ${paymentBadge.className}`}>
                    {paymentBadge.text}
                  </span>
                )}
                {isSoon && (
                  <span className="badge badge-secondary badge-outline">
                    {daysUntil === 0 ? "Idag" : `Om ${daysUntil} dag${daysUntil === 1 ? "" : "ar"}`}
                  </span>
                )}
              </div>

              {profile.locations.length > 1 && booking.locationName && <p className="text-sm text-base-content/75">Salong: {booking.locationName}</p>}
              <h3 className="font-semibold text-lg text-base-content truncate">
                {serviceName(booking.serviceId)}
              </h3>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-base-content/70">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  {format(start, "d MMM yyyy", { locale: sv })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  {format(start, "HH:mm")} - {format(end, "HH:mm")}
                </span>
                <span className="text-base-content/50">({durationLabel})</span>
              </div>
            </div>

            {/* Right: Actions */}
            <div className="flex flex-row sm:flex-col gap-2 sm:items-end">
              {booking.conversationId ? (
                <ChatButtonWithBadge booking={booking} />
              ) : (
                <div className="tooltip tooltip-left flex-1 sm:flex-none" data-tip="Chat aktiveras när behandlare tilldelats">
                  <button className="btn btn-ghost btn-sm w-full opacity-50" disabled>
                    <MessageCircle className="h-4 w-4" />
                    Chat
                  </button>
                </div>
              )}
              {canCancel && (
                <button
                  className="btn btn-ghost btn-sm flex-1 sm:flex-none"
                  onClick={() => setRescheduling(booking)}
                >
                  <CalendarDays className="h-4 w-4" />
                  Boka om
                </button>
              )}
              {canCancel && (
                <button
                  className="btn btn-ghost btn-sm text-error hover:bg-error/10 flex-1 sm:flex-none"
                  onClick={() => requestCancellation(booking)}
                  disabled={canceling === booking.id}
                >
                  {canceling === booking.id ? (
                    <span className="loading loading-spinner loading-xs" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Avboka
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderList = (
    items: BookingResponse[],
    emptyText: string,
    canCancel?: boolean
  ) => {
    if (!items.length) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Calendar className="h-12 w-12 text-base-content/30" />
          <p className="text-base-content/60 max-w-xs">{emptyText}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((booking) => renderBookingCard(booking, canCancel))}
      </div>
    );
  };

  return (
    <MainLayout>
      <section className="mx-auto max-w-3xl px-4 py-6 pb-16">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-base-content">Mina bokningar</h1>
            <p className="text-sm text-base-content/60 mt-0.5">
              {upcoming.length} kommande · {history.length} avslutade
            </p>
          </div>
          <button
            className="btn btn-ghost btn-sm btn-circle"
            onClick={refresh}
            disabled={loading}
            title="Uppdatera"
            aria-label={loading ? "Uppdaterar bokningar" : "Uppdatera bokningar"}
          >
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {err && (
          <div role="alert" className="alert alert-error mb-6">
            <span>{err}</span>
          </div>
        )}

        <LinkPreviousBookingsCard onLinked={() => void refresh()} />

        <RescheduleDialog
          booking={rescheduling}
          onClose={() => setRescheduling(null)}
          onRescheduled={() => void refresh()}
        />

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-base-200 rounded-lg mb-6">
          <button
            className={`flex-1 btn btn-sm ${active === "upcoming" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActive("upcoming")}
          >
            <CalendarDays className="h-4 w-4" />
            Kommande
            {upcoming.length > 0 && (
              <span className={`badge badge-sm ${active === "upcoming" ? "badge-primary-content bg-primary-content/20" : "badge-neutral"}`}>
                {upcoming.length}
              </span>
            )}
          </button>
          <button
            className={`flex-1 btn btn-sm ${active === "history" ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setActive("history")}
          >
            <History className="h-4 w-4" />
            Historik
            {history.length > 0 && (
              <span className={`badge badge-sm ${active === "history" ? "badge-primary-content bg-primary-content/20" : "badge-neutral"}`}>
                {history.length}
              </span>
            )}
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div role="status" aria-live="polite">
            <span className="sr-only">Laddar dina bokningar.</span>
            <div aria-hidden="true" className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-28 w-full rounded-xl" />
              ))}
            </div>
          </div>
        ) : active === "upcoming" ? (
          renderList(
            upcoming,
            "Du har inga kommande bokningar. Boka en behandling för att komma igång!",
            true
          )
        ) : (
          renderList(
            history,
            "Ingen historik ännu. Dina avslutade behandlingar visas här."
          )
        )}
      </section>

      <ConfirmDialog
        open={cancelTarget !== null}
        title="Avboka bokningen?"
        description={cancelTarget ? cancellationMessage(cancelTarget) : ""}
        confirmLabel="Avboka bokningen"
        cancelLabel="Behåll bokningen"
        busy={canceling !== null}
        error={cancelError}
        destructive
        onConfirm={() => void confirmCancellation()}
        onCancel={closeCancellation}
      />
    </MainLayout>
  );
};

export default BookingsHistoryPage;
