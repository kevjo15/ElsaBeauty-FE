import React, { useCallback, useEffect, useMemo, useState } from "react";
import MainLayout from "@/components/layout/main-layout";
import TodayVisits from "@/components/employee/TodayVisits";
import { useAuth } from "@/services/api/authContext";
import ScheduleSection from "@/components/schedule/ScheduleSection";
import { CalendarDays, Clock, MessageCircle, User } from "lucide-react";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfDay,
  startOfWeek,
} from "date-fns";
import { sv } from "date-fns/locale";
import { getMyAssignedBookings } from "@/services/api/bookingAPI";
import { getAllServices } from "@/services/api/serviceAPI";
import type { BookingResponse, Service } from "@/services/api/types";
import { useNavigate } from "react-router-dom";
import { useUnreadCount } from "@/hooks/useUnreadCount";

// Helper to get customer display name
const customerName = (b: BookingResponse): string => {
  const name = [b.user?.firstName, b.user?.lastName].filter(Boolean).join(" ");
  return name || b.customerName || b.user?.email || "Okänd kund";
};

// Helper to get status badge styling
const getStatusBadge = (b: BookingResponse): { text: string; className: string } => {
  const now = new Date();
  const start = new Date(b.startTime);
  const end = new Date(b.endTime);

  if (b.status) {
    const s = b.status.toLowerCase();
    if (s.includes("cancel")) return { text: "Avbokad", className: "badge-error" };
    if (s.includes("complete")) return { text: "Avslutad", className: "badge-success" };
  }

  if (end < now) return { text: "Avslutad", className: "badge-success" };
  if (start <= now && end >= now) return { text: "Pågående", className: "badge-warning" };
  return { text: "Bokad", className: "badge-info" };
};

// Chat button with unread badge
const ChatButtonWithBadge: React.FC<{
  booking: BookingResponse;
  userId: string;
  onClick: (e: React.MouseEvent) => void;
}> = ({ booking, userId, onClick }) => {
  const unread = useUnreadCount(booking.conversationId, userId);

  return (
    <button
      className="btn btn-primary btn-sm gap-1 relative"
      onClick={onClick}
    >
      <MessageCircle className="h-4 w-4" />
      Chat
      {unread > 0 && (
        <span className="badge badge-error badge-xs absolute -top-1 -right-1 text-[10px] min-w-[18px] h-[18px]">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
};

const EmployeeBookingItem: React.FC<{
  booking: BookingResponse;
  serviceName: string;
  onOpen: () => void;
  onOpenChat: () => void;
}> = ({ booking, serviceName, onOpen, onOpenChat }) => {
  const status = getStatusBadge(booking);
  const start = new Date(booking.startTime);
  const end = new Date(booking.endTime);

  return (
    <article className="rounded-xl border border-base-300 bg-base-100 p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-semibold">
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {format(start, "HH:mm", { locale: sv })}–{format(end, "HH:mm", { locale: sv })}
          </p>
          <p className="mt-1 truncate text-sm font-medium">{serviceName}</p>
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-base-content/80">
            <User className="h-3 w-3 shrink-0" aria-hidden="true" />
            {customerName(booking)}
          </p>
        </div>
        <span className={`badge badge-sm shrink-0 ${status.className}`}>
          {status.text}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-outline btn-xs" onClick={onOpen}>
          Visa detaljer
        </button>
        {booking.conversationId && (
          <button className="btn btn-primary btn-xs gap-1" onClick={onOpenChat}>
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Chat
          </button>
        )}
      </div>
    </article>
  );
};

type CalendarView = "day" | "week" | "month";
const CALENDAR_START_HOUR = 8;
const CALENDAR_END_HOUR = 20;
const HOUR_HEIGHT = 64;

const appointmentPosition = (booking: BookingResponse) => {
  const start = new Date(booking.startTime);
  const end = new Date(booking.endTime);
  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const endMinutes = end.getHours() * 60 + end.getMinutes();
  const calendarStart = CALENDAR_START_HOUR * 60;
  const calendarEnd = CALENDAR_END_HOUR * 60;
  const visibleStart = Math.max(startMinutes, calendarStart);
  const visibleEnd = Math.min(Math.max(endMinutes, visibleStart + 15), calendarEnd);

  return {
    top: ((visibleStart - calendarStart) / 60) * HOUR_HEIGHT,
    height: Math.max(((visibleEnd - visibleStart) / 60) * HOUR_HEIGHT, 30),
  };
};

export type EmployeeSection = "overview" | "bookings" | "schedule";

const sectionCopy: Record<EmployeeSection, { title: string; description: string }> = {
  overview: {
    title: "Min arbetsöversikt",
    description: "Se dagens och den kommande veckans arbetsläge.",
  },
  bookings: {
    title: "Mina bokningar",
    description: "Se tilldelade kundbesök och öppna bokningschatten.",
  },
  schedule: {
    title: "Mitt schema",
    description: "Hantera arbetstider, schemamall, raster och frånvaro.",
  },
};

const EmployeeDashboard: React.FC<{ section?: EmployeeSection }> = ({
  section = "overview",
}) => {
  const { user } = useAuth();
  const role = user?.role?.toLowerCase() ?? "";
  const isEmployee = role.includes("employee"); // kräver employee-roll
  const copy = sectionCopy[section];

  const [assigned, setAssigned] = useState<BookingResponse[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [calendarView, setCalendarView] = useState<CalendarView>("week");
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const [detailBooking, setDetailBooking] = useState<BookingResponse | null>(null);
  const navigate = useNavigate();

  const loadData = useCallback(async () => {
    try {
      setError(null);
      setIsLoading(true);
      const now = new Date();
      const start = section === "overview"
        ? startOfDay(now)
        : calendarView === "day"
          ? startOfDay(selectedDate)
          : calendarView === "month"
            ? startOfWeek(startOfMonth(selectedDate), { weekStartsOn: 1 })
            : startOfWeek(selectedDate, { weekStartsOn: 1 });
      const end = section === "overview"
        ? addDays(start, 30)
        : calendarView === "day"
          ? addDays(start, 1)
          : calendarView === "month"
            ? endOfWeek(endOfMonth(selectedDate), { weekStartsOn: 1 })
            : endOfWeek(start, { weekStartsOn: 1 });

      const promises: Promise<unknown>[] = [];
      promises.push(
        getMyAssignedBookings(start, end).then((res) =>
          setAssigned(res || [])
        )
      );
      promises.push(getAllServices().then((res) => setServices(res || [])));
      await Promise.all(promises);
    } catch {
      setError("Kunde inte hämta data. Kontrollera behörighet/inloggning.");
    } finally {
      setIsLoading(false);
    }
  }, [calendarView, section, selectedDate]);

  useEffect(() => {
    if (isEmployee && section !== "schedule") {
      void loadData();
    }
  }, [isEmployee, loadData, section]);

  const formatDateTime = (s: string) =>
    format(new Date(s), "d MMM yyyy HH:mm", { locale: sv });

  const serviceName = (id: string) =>
    services.find((s) => s.id === id)?.name || "Okänd tjänst";

  const weekInfo = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 1 });
    const end = endOfWeek(start, { weekStartsOn: 1 });
    const weekText = format(start, "'Vecka' w", { locale: sv });
    const rangeText = `${format(start, "d MMM", { locale: sv })} - ${format(end, "d MMM", { locale: sv })}`;
    const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    return { weekText, rangeText, start, end, days };
  }, [selectedDate]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(selectedDate);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 1 }),
    });
  }, [selectedDate]);

  const bookingsForWeek = useMemo(() => {
    return [...assigned].sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    );
  }, [assigned]);

  const stats = useMemo(() => {
    const now = new Date();
    const endNext7 = addDays(now, 7);
    const todayCount = assigned.filter((b) =>
      isSameDay(new Date(b.startTime), now)
    ).length;
    const upcomingWeek = assigned.filter((b) => {
      const s = new Date(b.startTime);
      return s >= now && s <= endNext7;
    }).length;
    const completed = assigned.filter(
      (b) => new Date(b.endTime) < now
    ).length;
    return { todayCount, upcomingWeek, completed };
  }, [assigned]);

  const nextBooking = useMemo(() => {
    const now = Date.now();
    return bookingsForWeek.find((booking) =>
      new Date(booking.startTime).getTime() >= now) ?? null;
  }, [bookingsForWeek]);

  const bookingsByDay = useMemo(() => new Map(
    (calendarView === "month" ? monthDays : weekInfo.days).map((day) => [
      format(day, "yyyy-MM-dd"),
      bookingsForWeek.filter((booking) =>
        isSameDay(new Date(booking.startTime), day)),
    ]),
  ), [bookingsForWeek, calendarView, monthDays, weekInfo.days]);

  const visibleCalendarDays = calendarView === "day" ? [selectedDate] : weekInfo.days;
  const navigateCalendar = (direction: -1 | 1) => {
    setSelectedDate((current) =>
      calendarView === "day"
        ? addDays(current, direction)
        : calendarView === "week"
          ? addWeeks(current, direction)
          : addMonths(current, direction)
    );
  };

  const calendarRangeLabel = calendarView === "day"
    ? format(selectedDate, "EEEE d MMMM yyyy", { locale: sv })
    : calendarView === "month"
      ? format(selectedDate, "MMMM yyyy", { locale: sv })
      : `${weekInfo.weekText} · ${weekInfo.rangeText}`;

  if (!isEmployee) {
    return (
      <MainLayout>
        <div className="max-w-3xl mx-auto px-4 py-10">
          Den här sidan är endast för medarbetare/administratör.
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-6xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">{copy.title}</h1>
          <p className="text-base-content/70">{copy.description}</p>
        </header>

        {section === "overview" && (
          <div className="space-y-6">
            <section className="grid gap-5 lg:grid-cols-5" aria-label="Dagens arbetsläge">
              <div className="card border border-primary/25 bg-primary/5 shadow-sm lg:col-span-2">
                <div className="card-body">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h2 className="card-title text-lg">Nästa kund</h2>
                  </div>
                  {nextBooking ? (
                    <div className="space-y-3">
                      <p className="text-2xl font-semibold">
                        {format(new Date(nextBooking.startTime), "EEEE d MMM, HH:mm", { locale: sv })}
                      </p>
                      <div>
                        <p className="font-medium">{serviceName(nextBooking.serviceId)}</p>
                        <p className="text-sm text-base-content/80">{customerName(nextBooking)}</p>
                      </div>
                      <button
                        className="btn btn-primary btn-sm self-start"
                        onClick={() => navigate("/employee/bookings")}
                      >
                        Öppna veckokalendern
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-base-content/80">Ingen kommande bokning de närmaste 30 dagarna.</p>
                      <button
                        className="btn btn-outline btn-sm self-start"
                        onClick={() => navigate("/employee/bookings")}
                      >
                        Visa kalendern
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-3">
                {/* Hela salongens dag med incheckning. Låg tidigare på en egen
                    receptionssida, vilket innebar två ställen som visade samma
                    dag — och den som var ledig fick byta sida för att öppna
                    dörren. */}
                <TodayVisits currentUserId={user?.id} />
              </div>
            </section>

            <section className="grid grid-cols-2 gap-4" aria-label="Bokningssammanfattning">
              <div className="rounded-xl border border-base-300 bg-base-100 p-4">
                <p className="text-sm text-base-content/80">Kommande 7 dagar</p>
                <p className="mt-1 text-2xl font-semibold">{stats.upcomingWeek}</p>
              </div>
              <div className="rounded-xl border border-base-300 bg-base-100 p-4">
                <p className="text-sm text-base-content/80">Genomförda idag</p>
                <p className="mt-1 text-2xl font-semibold">{stats.completed}</p>
              </div>
            </section>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {isLoading && section !== "schedule" && (
          <p className="text-sm text-base-content/80" role="status">
            Uppdaterar arbetskalendern…
          </p>
        )}

        {section === "bookings" && (
          <section className="card w-full border border-base-300 bg-base-100 shadow-sm" aria-labelledby="employee-calendar-heading">
            <div className="card-body gap-5 p-3 sm:p-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <h2 id="employee-calendar-heading" className="card-title">Arbetskalender</h2>
                  <p className="text-sm text-base-content/80">Tiderna visas där de faktiskt ligger under dagen.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="join" aria-label="Kalendervy">
                    {(["day", "week", "month"] as const).map((view) => (
                      <button
                        key={view}
                        className={`btn btn-sm join-item ${calendarView === view ? "btn-primary" : "btn-ghost"}`}
                        aria-pressed={calendarView === view}
                        onClick={() => setCalendarView(view)}
                      >
                        {view === "day" ? "Dag" : view === "week" ? "Vecka" : "Månad"}
                      </button>
                    ))}
                  </div>
                  <button className="btn btn-ghost btn-sm min-h-11 min-w-11" onClick={loadData}>
                    Uppdatera
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-y border-base-300 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="join" aria-label="Navigera kalendern">
                  <button className="btn btn-sm join-item" onClick={() => navigateCalendar(-1)}>
                    Föregående
                  </button>
                  <button className="btn btn-sm join-item" onClick={() => setSelectedDate(startOfDay(new Date()))}>
                    Idag
                  </button>
                  <button className="btn btn-sm join-item" onClick={() => navigateCalendar(1)}>
                    Nästa
                  </button>
                </div>
                <p className="font-semibold capitalize" aria-live="polite">{calendarRangeLabel}</p>
              </div>

              {calendarView === "month" ? (
                <div className="overflow-x-auto">
                  <div className="grid min-w-[700px] grid-cols-7 border-l border-t border-base-300" aria-label={calendarRangeLabel}>
                    {weekInfo.days.map((day) => (
                      <div key={format(day, "EEE")} className="border-b border-r border-base-300 bg-base-200/60 px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide">
                        {format(day, "EEE", { locale: sv })}
                      </div>
                    ))}
                    {monthDays.map((day) => {
                      const dayKey = format(day, "yyyy-MM-dd");
                      const dayBookings = bookingsByDay.get(dayKey) ?? [];
                      const isToday = isSameDay(day, new Date());
                      return (
                        <button
                          key={dayKey}
                          className={`min-h-28 border-b border-r border-base-300 p-2 text-left align-top transition-colors hover:bg-primary/5 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${!isSameMonth(day, selectedDate) ? "bg-base-200/40 text-base-content/50" : "bg-base-100"}`}
                          onClick={() => {
                            setSelectedDate(day);
                            setCalendarView("day");
                          }}
                          aria-label={`${format(day, "d MMMM", { locale: sv })}, ${dayBookings.length} besök`}
                        >
                          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${isToday ? "bg-primary text-primary-content" : ""}`}>
                            {format(day, "d")}
                          </span>
                          <span className="mt-2 block text-xs text-base-content/70">
                            {dayBookings.length === 0 ? "Ledigt" : `${dayBookings.length} besök`}
                          </span>
                          <span className="mt-1 block space-y-1">
                            {dayBookings.slice(0, 2).map((booking) => (
                              <span key={booking.id} className="block truncate rounded bg-primary/10 px-1.5 py-1 text-xs">
                                {format(new Date(booking.startTime), "HH:mm")} {serviceName(booking.serviceId)}
                              </span>
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  {calendarView === "week" && (
                    <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Välj dag">
                      {weekInfo.days.map((day) => (
                        <button
                          key={day.toISOString()}
                          className={`btn btn-sm min-w-16 flex-col gap-0 ${isSameDay(day, selectedDate) ? "btn-primary" : "btn-ghost border-base-300"}`}
                          onClick={() => setSelectedDate(day)}
                        >
                          <span className="text-[10px] uppercase">{format(day, "EEE", { locale: sv })}</span>
                          <span>{format(day, "d")}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="hidden overflow-x-auto lg:block">
                    <div
                      className="grid min-w-[920px]"
                      style={{ gridTemplateColumns: `4.5rem repeat(${visibleCalendarDays.length}, minmax(120px, 1fr))` }}
                      aria-label={calendarRangeLabel}
                    >
                      <div className="border-b border-r border-base-300" />
                      {visibleCalendarDays.map((day) => (
                        <button
                          key={day.toISOString()}
                          className={`border-b border-r border-base-300 px-2 py-3 text-center hover:bg-primary/5 ${isSameDay(day, new Date()) ? "bg-primary/10" : ""}`}
                          onClick={() => {
                            setSelectedDate(day);
                            setCalendarView("day");
                          }}
                        >
                          <span className="block text-xs font-semibold uppercase tracking-wide">{format(day, "EEE", { locale: sv })}</span>
                          <span className="mt-1 block text-lg font-semibold">{format(day, "d")}</span>
                        </button>
                      ))}

                      <div className="relative border-r border-base-300" style={{ height: (CALENDAR_END_HOUR - CALENDAR_START_HOUR) * HOUR_HEIGHT }}>
                        {Array.from({ length: CALENDAR_END_HOUR - CALENDAR_START_HOUR + 1 }, (_, index) => (
                          <span key={index} className="absolute right-3 -translate-y-1/2 text-xs text-base-content/80" style={{ top: index * HOUR_HEIGHT }}>
                            {String(CALENDAR_START_HOUR + index).padStart(2, "0")}:00
                          </span>
                        ))}
                      </div>

                      {visibleCalendarDays.map((day) => {
                        const dayBookings = bookingsByDay.get(format(day, "yyyy-MM-dd")) ?? [];
                        return (
                          <div
                            key={day.toISOString()}
                            className="relative border-r border-base-300"
                            style={{
                              height: (CALENDAR_END_HOUR - CALENDAR_START_HOUR) * HOUR_HEIGHT,
                              backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 63px, color-mix(in oklab, currentColor 12%, transparent) 64px)",
                            }}
                          >
                            {dayBookings.map((booking) => {
                              const position = appointmentPosition(booking);
                              const status = getStatusBadge(booking);
                              return (
                                <button
                                  key={booking.id}
                                  className="absolute left-1 right-1 overflow-hidden rounded-lg border-l-4 border-primary bg-primary/15 px-2 py-1 text-left shadow-sm transition hover:bg-primary/25 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                                  style={{ top: position.top, height: position.height }}
                                  onClick={() => setDetailBooking(booking)}
                                  aria-label={`${format(new Date(booking.startTime), "HH:mm")} ${serviceName(booking.serviceId)}, ${customerName(booking)}, ${status.text}`}
                                >
                                  <span className="block truncate text-xs font-bold">
                                    {format(new Date(booking.startTime), "HH:mm")}–{format(new Date(booking.endTime), "HH:mm")}
                                    {position.height < 42 && ` · ${serviceName(booking.serviceId)}`}
                                  </span>
                                  {position.height >= 42 && <span className="block truncate text-xs font-medium">{serviceName(booking.serviceId)}</span>}
                                  {position.height >= 58 && <span className="block truncate text-[11px] text-base-content/75">{customerName(booking)}</span>}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:hidden" aria-label={`Agenda ${format(selectedDate, "d MMMM", { locale: sv })}`}>
                    <div className="mb-3 flex items-center justify-between border-b border-base-300 pb-2">
                      <h3 className="font-semibold capitalize">{format(selectedDate, "EEEE d MMMM", { locale: sv })}</h3>
                      <span className="text-sm text-base-content/70">{(bookingsByDay.get(format(selectedDate, "yyyy-MM-dd")) ?? []).length} besök</span>
                    </div>
                    {(bookingsByDay.get(format(selectedDate, "yyyy-MM-dd")) ?? []).length === 0 ? (
                      <div className="rounded-xl border border-dashed border-base-300 p-7 text-center text-sm text-base-content/70">Inga bokningar den här dagen</div>
                    ) : (
                      <div className="space-y-2">
                        {(bookingsByDay.get(format(selectedDate, "yyyy-MM-dd")) ?? []).map((booking) => (
                          <EmployeeBookingItem
                            key={booking.id}
                            booking={booking}
                            serviceName={serviceName(booking.serviceId)}
                            onOpen={() => setDetailBooking(booking)}
                            onOpenChat={() => navigate(`/chat/${booking.id}`, { state: { booking } })}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {section === "schedule" && (
        <section className="card bg-base-100 shadow-sm border border-base-300 w-full">
          <div className="card-body">
            <h2 className="card-title mb-2">Mina arbetstider och frånvaro</h2>
            {user?.id && <ScheduleSection employeeId={user.id} />}
          </div>
        </section>
        )}

        {section === "bookings" && detailBooking && (
          <section className="card bg-base-100 shadow-sm border border-base-300 w-full">
            <div className="card-body">
              <div className="flex items-center justify-between mb-3">
                <h2 className="card-title">Detaljer</h2>
                <button className="btn btn-ghost btn-sm" onClick={() => setDetailBooking(null)}>
                  Stäng
                </button>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <span className="font-medium">Kund:</span>
                  <span className="flex items-center gap-1">
                    <User className="h-4 w-4 text-base-content/70" />
                    {customerName(detailBooking)}
                    {detailBooking.user?.email && (
                      <span className="text-base-content/70">({detailBooking.user.email})</span>
                    )}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="font-medium">Behandling:</span>
                  <span>{serviceName(detailBooking.serviceId)}</span>
                </div>
                <div className="flex gap-2">
                  <span className="font-medium">Tid:</span>
                  <span>
                    {formatDateTime(detailBooking.startTime)} - {format(new Date(detailBooking.endTime), "HH:mm", { locale: sv })}
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <span className="font-medium">Status:</span>
                  {(() => {
                    const status = getStatusBadge(detailBooking);
                    return (
                      <span className={`badge ${status.className}`}>
                        {status.text}
                      </span>
                    );
                  })()}
                </div>
                <div className="flex gap-2 items-center">
                  <span className="font-medium">Chat:</span>
                  <span className="badge badge-outline">
                    {detailBooking.conversationId ? "Chat aktiv" : "Ingen chat"}
                  </span>
                </div>
              </div>
              {detailBooking.conversationId && (
                <div className="mt-4">
                  <ChatButtonWithBadge
                    booking={detailBooking}
                    userId={user?.id || ""}
                    onClick={() =>
                      navigate(`/chat/${detailBooking.id}`, { state: { booking: detailBooking } })
                    }
                  />
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </MainLayout>
  );
};

export default EmployeeDashboard;
