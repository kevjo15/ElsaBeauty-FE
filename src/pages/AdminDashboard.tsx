import React, { useCallback, useEffect, useMemo, useState } from "react";
import MainLayout from "@/components/layout/main-layout";
import { useAuth } from "@/services/api/authContext";
import TodayVisits from "@/components/employee/TodayVisits";
import {
  assignEmployee,
  getAllBookings,
} from "@/services/api/bookingAPI";
import { getEmployees } from "@/services/api/userAPI";
import { getAllServices } from "@/services/api/serviceAPI";
import type { BookingResponse, Employee, Service } from "@/services/api/types";
import { addDays, format, startOfDay } from "date-fns";
import { sv } from "date-fns/locale";
import { Building2, Eye, MapPin, User, UserX } from "lucide-react";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { markBookingNoShow } from "@/services/api/paymentAPI";
import ScheduleSection from "@/components/schedule/ScheduleSection";
import BookingsReport from "@/components/admin/BookingsReport";
import PaymentsManager from "@/components/admin/PaymentsManager";
import ServicesManager from "@/components/admin/ServicesManager";
import OrganizationLocationsManager from "@/components/admin/OrganizationLocationsManager";
import AuditLogViewer from "@/components/admin/AuditLogViewer";
import ConfirmDialog from "@/components/ConfirmDialog";
import ModalDialog from "@/components/ModalDialog";
import { getNoShowConfirmationDescription } from "./adminConfirmationText";
import { useBusinessContext } from "@/contexts/BusinessContextContext";
import { getEmployeeEligibility } from "@/services/api/eligibilityAPI";

// Helper to get customer display name
const customerName = (b: BookingResponse): string => {
  const name = [b.user?.firstName, b.user?.lastName].filter(Boolean).join(" ");
  return name || b.customerName || b.user?.email || "Okänd kund";
};

// Helper to get booking status badge
const getStatusBadge = (b: BookingResponse): { text: string; className: string } => {
  const now = new Date();
  const start = new Date(b.startTime);
  const end = new Date(b.endTime);

  // If explicit status exists, use it
  if (b.status) {
    const s = b.status.toLowerCase();
    if (s.includes("cancel")) return { text: "Avbokad", className: "badge-error" };
    if (s.includes("noshow")) return { text: "Utebliven", className: "badge-error" };
    if (s.includes("complete")) return { text: "Avslutad", className: "badge-success" };
  }

  // Otherwise calculate from time
  if (end < now) return { text: "Avslutad", className: "badge-success" };
  if (start <= now && end >= now) return { text: "Pågående", className: "badge-warning" };
  return { text: "Bokad", className: "badge-info" };
};

// Confirmation dialog state type
type AssignConfirmState = {
  bookingId: string;
  employeeId: string;
  employeeName: string;
  serviceName: string;
} | null;

export type AdminSection =
  | "overview"
  | "bookings"
  | "staff"
  | "locations"
  | "services"
  | "reports"
  | "payments"
  | "audit";

const sectionCopy: Record<AdminSection, { title: string; description: string }> = {
  overview: {
    title: "Administrativ översikt",
    description: "Följ verksamhetens bokningsläge och kommande belastning.",
  },
  bookings: {
    title: "Bokningar",
    description: "Hantera alla bokningar, status och behörig personal.",
  },
  staff: {
    title: "Personal",
    description: "Hantera arbetstider, raster, behandlingar och frånvaro.",
  },
  locations: {
    title: "Platser",
    description: "Skapa filialer och placera befintliga medarbetare på rätt salong.",
  },
  services: {
    title: "Tjänster",
    description: "Hantera behandlingar, kategorier, priser och innehåll.",
  },
  reports: {
    title: "Rapporter",
    description: "Följ bokningsutfall och exportera verksamhetsdata.",
  },
  audit: {
    title: "Händelselogg",
    description: "Se vad som har gjorts i verksamheten och när.",
  },
  payments: {
    title: "Betalningar",
    description: "Koppla ert Stripe-konto för att ta emot betalningar online.",
  },
};

const AdminDashboard: React.FC<{ section?: AdminSection }> = ({ section = "overview" }) => {
  const { user } = useAuth();
  const { businessContext, reload: reloadBusinessContext } = useBusinessContext();
  const role = user?.role?.toLowerCase() ?? "";
  const isAdmin = role.includes("admin");
  const copy = sectionCopy[section];

  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [eligibleServiceIdsByEmployee, setEligibleServiceIdsByEmployee] = useState<
    Record<string, string[]>
  >({});
  const [detailBooking, setDetailBooking] = useState<BookingResponse | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [noShowTarget, setNoShowTarget] = useState<BookingResponse | null>(null);
  const [noShowLoading, setNoShowLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortSoonest, setSortSoonest] = useState<boolean>(false);
  const [assignConfirm, setAssignConfirm] = useState<AssignConfirmState>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [selectedScheduleEmployee, setSelectedScheduleEmployee] = useState<Employee | null>(null);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [all, emps, srvs] = await Promise.all([
        getAllBookings(),
        getEmployees(),
        getAllServices(),
      ]);
      setBookings(all || []);
      setEmployees(emps || []);
      setServices(srvs || []);
      const eligibilityPairs = await Promise.all(
        (emps || []).map(async (employee) => [
          employee.id,
          await getEmployeeEligibility(employee.id),
        ] as const)
      );
      setEligibleServiceIdsByEmployee(Object.fromEntries(eligibilityPairs));
    } catch {
      setError("Kunde inte hämta data. Kontrollera behörighet/inloggning.");
    }
  }, []);

  // Utebliven kan bara markeras på en passerad, ej avslutad/avbokad bokning.
  const canMarkNoShow = (b: BookingResponse) => {
    const isPastBooking = new Date(b.endTime) < new Date();
    const status = (b.status || "").toLowerCase();
    const isTerminal =
      status.includes("cancel") ||
      status.includes("noshow") ||
      status.includes("complete");
    return isPastBooking && !isTerminal;
  };

  const handleMarkNoShow = async () => {
    if (!noShowTarget) return;
    setNoShowLoading(true);
    try {
      await markBookingNoShow(noShowTarget.id);
      toast.success("Bokningen markerades som utebliven.");
      setNoShowTarget(null);
      await loadData();
    } catch (e) {
      const data =
        e instanceof AxiosError ? e.response?.data : undefined;
      const msg =
        typeof data === "string" && data
          ? data
          : data?.title || data?.error || "Kunde inte markera som utebliven.";
      toast.error(msg);
    } finally {
      setNoShowLoading(false);
    }
  };

  useEffect(() => {
    if (
      isAdmin &&
      section !== "reports" &&
      section !== "services" &&
      section !== "locations" &&
      section !== "audit"
    ) {
      void loadData();
    }
  }, [isAdmin, loadData, section]);

  // Opens confirmation dialog before assigning
  const requestAssign = (bookingId: string, employeeId: string) => {
    if (!employeeId) return;
    const emp = employees.find((e) => e.id === employeeId);
    const booking = bookings.find((b) => b.id === bookingId);
    const empName = emp ? `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.email : "Okänd";
    const srvName = booking ? serviceName(booking.serviceId) : "Bokning";
    setAssignConfirm({ bookingId, employeeId, employeeName: empName, serviceName: srvName });
  };

  // Actually performs the assignment after confirmation
  const handleAssign = async () => {
    if (!assignConfirm) return;
    const { bookingId, employeeId } = assignConfirm;
    setAssignConfirm(null);
    setAssigning(bookingId);
    setError(null);
    try {
      const res = await assignEmployee(bookingId, employeeId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res : b)));
    } catch {
      setError("Kunde inte tilldela medarbetaren. Försök igen.");
    } finally {
      setAssigning(null);
    }
  };

  const formatTime = (value: string) =>
    format(new Date(value), "d MMM yyyy HH:mm", { locale: sv });

  const serviceName = (id: string) =>
    services.find((s) => s.id === id)?.name || "Okänd tjänst";

  const renderEmployeeOptions = (booking: BookingResponse) => {
    const eligibleEmployees = employees.filter((employee) =>
      eligibleServiceIdsByEmployee[employee.id]?.includes(booking.serviceId)
    );
    const currentEmployee = employees.find((employee) => employee.id === booking.employeeId);
    const currentIsEligible = eligibleEmployees.some(
      (employee) => employee.id === booking.employeeId
    );

    return (
      <>
        {!booking.employeeId && (
          <option value="" disabled>
            Saknar medarbetare – välj för att korrigera
          </option>
        )}
        {booking.employeeId && !currentEmployee && (
          <option value={booking.employeeId} disabled>
            Tidigare medarbetare – välj en aktiv behörig medarbetare
          </option>
        )}
        {currentEmployee && !currentIsEligible && (
          <option value={currentEmployee.id} disabled>
            {currentEmployee.firstName || ""} {currentEmployee.lastName || ""} – kan inte utföra behandlingen
          </option>
        )}
        {eligibleEmployees.map((employee) => (
          <option key={employee.id} value={employee.id}>
            {employee.firstName || ""} {employee.lastName || ""} ({employee.email})
          </option>
        ))}
      </>
    );
  };

  const sortedBookings = useMemo(() => {
    const sorted = [...bookings].sort((a, b) => {
      const diff =
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
      return sortSoonest ? diff : -diff;
    });
    return sorted;
  }, [bookings, sortSoonest]);

  // Pagination
  const totalPages = Math.ceil(sortedBookings.length / pageSize);
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedBookings.slice(start, start + pageSize);
  }, [sortedBookings, currentPage, pageSize]);

  const miniChart = useMemo(() => {
    const today = startOfDay(new Date());
    const days: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const day = addDays(today, -i);
      const dayStr = day.toISOString().slice(0, 10);
      const count = bookings.filter((b) => b.startTime.slice(0, 10) === dayStr).length;
      days.push({ label: format(day, "EEE", { locale: sv }), value: count });
    }
    const max = Math.max(...days.map((d) => d.value), 1);
    return { days, max };
  }, [bookings]);

  const upcomingChart = useMemo(() => {
    const today = startOfDay(new Date());
    const days: { label: string; value: number }[] = [];
    for (let i = 0; i < 7; i += 1) {
      const day = addDays(today, i);
      const dayStr = day.toISOString().slice(0, 10);
      const count = bookings.filter((b) => b.startTime.slice(0, 10) === dayStr).length;
      days.push({ label: format(day, "EEE", { locale: sv }), value: count });
    }
    const max = Math.max(...days.map((d) => d.value), 1);
    return { days, max };
  }, [bookings]);

  if (!isAdmin) {
    return (
      <MainLayout>
        <div className="max-w-3xl mx-auto px-4 py-10">
          Den här sidan är endast för administratörer.
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-7xl xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-12 space-y-10">
        <header className="space-y-2">
          <h1 className="text-3xl font-bold">{copy.title}</h1>
          <p className="text-base-content/70 text-sm md:text-base">
            {copy.description}
          </p>
          {businessContext && (
            <p
              className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
              aria-label={`Administration för ${businessContext.organization.name}, plats ${businessContext.location.name}`}
            >
              <span className="inline-flex items-center gap-1 font-medium">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                {businessContext.organization.name}
              </span>
              <span className="inline-flex items-center gap-1 text-base-content/70">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {businessContext.location.name}
              </span>
            </p>
          )}
          {section !== "reports" &&
            section !== "services" &&
            section !== "locations" &&
            section !== "audit" && (
            <div className="flex gap-2">
              <button className="btn btn-ghost btn-sm" onClick={loadData}>
                Uppdatera
              </button>
            </div>
          )}
        </header>

        {section === "overview" && (
          <>
        {/* Incheckning och kundbokning bodde tidigare på en egen
            receptionssida i administratörens meny. Sidan är borttagen —
            samma dag visades på två ställen — så vyn bor nu i översikten,
            precis som hos medarbetaren. */}
        <TodayVisits currentUserId={user?.id} />

        <section className="max-w-sm">
          <div className="card bg-base-100 border border-base-300 shadow-sm rounded-xl">
            <div className="card-body py-5">
              <p className="text-sm text-base-content/70">Alla bokningar</p>
              <p className="text-2xl font-semibold leading-tight">{bookings.length}</p>
            </div>
          </div>
        </section>

        <section className="card bg-base-100 border border-base-300 shadow-sm rounded-xl">
          <div className="card-body">
            <div className="flex items-center justify-between">
              <h2 className="card-title">Bokningar (7 dagar bakåt & framåt)</h2>
              <span className="text-xs text-base-content/70">Snabb överblick</span>
            </div>
            <div className="grid md:grid-cols-2 gap-4 mt-2">
              <div>
                <p className="text-sm text-base-content/70 mb-1">Senaste 7 dagar</p>
                <div className="flex items-end gap-1 sm:gap-3">
                  {miniChart.days.map((d) => (
                    <div key={d.label} className="flex min-w-[20px] flex-1 flex-col items-center gap-1 sm:min-w-[28px]">
                      <div
                        className="w-full rounded bg-primary/30"
                        style={{
                          height: `${(d.value / miniChart.max) * 80 + 6}px`,
                          minHeight: 6,
                        }}
                        title={`${d.value} bokningar`}
                      >
                        <div className="w-full h-full bg-primary rounded" style={{ opacity: 0.8 }} />
                      </div>
                      <span className="text-[11px] text-base-content/70 uppercase">{d.label}</span>
                      <span className="text-xs font-semibold">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm text-base-content/70 mb-1">Kommande 7 dagar</p>
                <div className="flex items-end gap-1 sm:gap-3">
                  {upcomingChart.days.map((d) => (
                    <div key={d.label} className="flex min-w-[20px] flex-1 flex-col items-center gap-1 sm:min-w-[28px]">
                      <div
                        className="w-full rounded bg-primary/30"
                        style={{
                          height: `${(d.value / upcomingChart.max) * 80 + 6}px`,
                          minHeight: 6,
                        }}
                        title={`${d.value} bokningar`}
                      >
                        <div className="w-full h-full bg-primary rounded" style={{ opacity: 0.8 }} />
                      </div>
                      <span className="text-[11px] text-base-content/70 uppercase">{d.label}</span>
                      <span className="text-xs font-semibold">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
          </>
        )}

        {section === "reports" && <BookingsReport />}

        {section === "payments" && <PaymentsManager />}

        {section === "audit" && <AuditLogViewer />}

        {section === "locations" && (
          <OrganizationLocationsManager onLocationsChanged={reloadBusinessContext} />
        )}

        {error && (
          <div role="alert" className="alert alert-error">
            <span>{error}</span>
          </div>
        )}

        {section === "bookings" && (
        <section className="space-y-4">
          <div className="flex flex-wrap justify-end gap-2">
              <button
                className="btn btn-ghost btn-sm"
                aria-pressed={sortSoonest}
                onClick={() => setSortSoonest((v) => !v)}
              >
                Sortera: {sortSoonest ? "Snart start" : "Senaste först"}
              </button>
              <button className="btn btn-outline btn-sm" onClick={loadData}>
                Uppdatera
              </button>
          </div>

          <div className="card bg-base-100 shadow-sm border border-base-300 w-full rounded-xl">
            <div className="card-body">
              <div className="flex items-center justify-between gap-3">
                <h2 className="card-title">Alla bokningar</h2>
                <span className="text-xs text-base-content/70">
                  {sortedBookings.length} st
                </span>
              </div>

              {/* Mobile: Card layout */}
              <div className="md:hidden space-y-3">
                {paginatedBookings.map((b) => {
                  const status = getStatusBadge(b);
                  return (
                    <article
                      key={b.id}
                      className="card bg-base-200/50 border border-base-300"
                    >
                      <div className="card-body p-4 gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{formatTime(b.startTime)}</p>
                            <p className="text-xs text-base-content/70 break-words mt-0.5">
                              {serviceName(b.serviceId)}
                            </p>
                          </div>
                          <span className={`badge badge-sm ${status.className}`}>
                            {status.text}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-sm">
                          <User className="h-4 w-4 text-base-content/70 shrink-0" />
                          <span className="truncate">{customerName(b)}</span>
                        </div>
                        <label
                          className="text-sm font-medium"
                          htmlFor={`mobile-admin-assignment-${b.id}`}
                        >
                          Medarbetare
                        </label>
                        <select
                          id={`mobile-admin-assignment-${b.id}`}
                          className="select select-bordered select-sm w-full"
                          value={b.employeeId || ""}
                          onChange={(e) => requestAssign(b.id, e.target.value)}
                        >
                          {renderEmployeeOptions(b)}
                        </select>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-label={`Visa detaljer för ${customerName(b)}`}
                            onClick={() => setDetailBooking(b)}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                            Detaljer
                          </button>
                          {canMarkNoShow(b) && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm text-error"
                              onClick={() => setNoShowTarget(b)}
                            >
                              <UserX className="h-4 w-4" aria-hidden="true" />
                              Markera utebliven
                            </button>
                          )}
                          {assigning === b.id && (
                            <span role="status" className="inline-flex items-center gap-2 text-xs">
                              <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                              <span className="sr-only">Tilldelar medarbetare...</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop: Table layout */}
              <div className="hidden md:block overflow-x-auto">
                <table className="table table-sm w-full">
                  <thead>
                    <tr className="text-xs uppercase text-base-content/70">
                      <th className="w-44">Tid</th>
                      <th className="w-48">Kund</th>
                      <th className="w-52">Behandling</th>
                      <th className="w-56">Medarbetare</th>
                      <th className="w-24">Status</th>
                      <th className="text-right w-32">Åtgärder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBookings.map((b) => {
                      const status = getStatusBadge(b);
                      return (
                        <tr key={b.id}>
                          <td className="whitespace-nowrap">{formatTime(b.startTime)}</td>
                          <td className="text-sm">
                            <div className="flex items-center gap-2">
                              <User className="h-4 w-4 text-base-content/70" />
                              <span className="truncate max-w-[140px]">{customerName(b)}</span>
                            </div>
                          </td>
                          <td className="text-xs max-w-[200px] truncate">
                            {serviceName(b.serviceId)}
                          </td>
                          <td>
                            <label
                              className="sr-only"
                              htmlFor={`desktop-admin-assignment-${b.id}`}
                            >
                              Medarbetare för {serviceName(b.serviceId)}
                            </label>
                            <select
                              id={`desktop-admin-assignment-${b.id}`}
                              className="select select-bordered select-sm w-full max-w-[200px]"
                              value={b.employeeId || ""}
                              onChange={(e) => requestAssign(b.id, e.target.value)}
                            >
                              {renderEmployeeOptions(b)}
                            </select>
                          </td>
                          <td>
                            <span className={`badge whitespace-nowrap ${status.className}`}>
                              {status.text}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                type="button"
                                className="btn btn-ghost btn-xs"
                                aria-label={`Visa detaljer för ${customerName(b)}`}
                                onClick={() => setDetailBooking(b)}
                              >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              </button>
                              {canMarkNoShow(b) && (
                                <button
                                  className="btn btn-ghost btn-xs text-error"
                                  title="Markera som utebliven"
                                  aria-label="Markera som utebliven"
                                  onClick={() => setNoShowTarget(b)}
                                >
                                  <UserX className="h-4 w-4" />
                                </button>
                              )}
                              {assigning === b.id && (
                                <span role="status" className="inline-flex items-center">
                                  <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                                  <span className="sr-only">Tilldelar medarbetare...</span>
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t border-base-300">
                  <span className="text-sm text-base-content/70">
                    Visar {(currentPage - 1) * pageSize + 1}-{Math.min(currentPage * pageSize, sortedBookings.length)} av {sortedBookings.length}
                  </span>
                  <div className="join">
                    <button
                      className="join-item btn btn-sm"
                      aria-label="Första sidan"
                      onClick={() => setCurrentPage(1)}
                      disabled={currentPage === 1}
                    >
                      «
                    </button>
                    <button
                      className="join-item btn btn-sm"
                      aria-label="Föregående sida"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                    >
                      ‹
                    </button>
                    <span className="join-item btn btn-sm btn-disabled" aria-current="page">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      className="join-item btn btn-sm"
                      aria-label="Nästa sida"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                    >
                      ›
                    </button>
                    <button
                      className="join-item btn btn-sm"
                      aria-label="Sista sidan"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={currentPage === totalPages}
                    >
                      »
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
        )}

        {section === "staff" && (
        <section className="card bg-base-100 shadow-sm border border-base-300 rounded-xl">
          <div className="card-body">
            <h2 className="card-title">Hantera personal</h2>
            <p className="text-sm text-base-content/70 mb-4">
              Välj en medarbetare för att hantera arbetstider, raster, tjänster och
              frånvaro.
            </p>
            <label htmlFor="staff-management-employee" className="text-sm font-medium">
              Medarbetare
            </label>
            <select
              id="staff-management-employee"
              className="select select-bordered w-full max-w-sm"
              value={selectedScheduleEmployee?.id || ""}
              onChange={(e) => {
                const emp = employees.find((em) => em.id === e.target.value) || null;
                setSelectedScheduleEmployee(emp);
              }}
            >
              <option value="">Välj medarbetare...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {[emp.firstName, emp.lastName].filter(Boolean).join(" ") || emp.email}
                </option>
              ))}
            </select>
            {selectedScheduleEmployee && (
              <div className="mt-4">
                <ScheduleSection
                  key={selectedScheduleEmployee.id}
                  employeeId={selectedScheduleEmployee.id}
                  services={services}
                />
              </div>
            )}
          </div>
        </section>
        )}

        {section === "services" && <ServicesManager />}

        {section === "bookings" && (
          <>
        <ConfirmDialog
          open={assignConfirm !== null}
          title="Bekräfta tilldelning"
          description={
            assignConfirm
              ? `Vill du tilldela ${assignConfirm.employeeName} till ${assignConfirm.serviceName}?`
              : ""
          }
          confirmLabel="Bekräfta"
          onCancel={() => setAssignConfirm(null)}
          onConfirm={() => void handleAssign()}
        />

        {/* Bekräfta no-show → drar avgift från sparat kort */}
        <ConfirmDialog
          open={noShowTarget !== null}
          title="Markera som utebliven"
          description={
            noShowTarget
              ? getNoShowConfirmationDescription(noShowTarget)
              : ""
          }
          confirmLabel="Markera utebliven"
          busy={noShowLoading}
          destructive
          onCancel={() => setNoShowTarget(null)}
          onConfirm={() => void handleMarkNoShow()}
        />

        <ModalDialog
          open={detailBooking !== null}
          title="Bokningsdetaljer"
          onClose={() => setDetailBooking(null)}
        >
          {detailBooking && (
            <>
              <div className="space-y-2 text-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                  <span className="font-medium">Kund:</span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1 break-all">
                    <User className="h-4 w-4 text-base-content/70" />
                    {customerName(detailBooking)}
                    {detailBooking.user?.email && (
                      <span className="text-base-content/70">({detailBooking.user.email})</span>
                    )}
                  </span>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                  <span className="font-medium">Behandling:</span>
                  <span>{serviceName(detailBooking.serviceId)}</span>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:gap-2">
                  <span className="font-medium">Tid:</span>
                  <span>{formatTime(detailBooking.startTime)}</span>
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
                <div className="flex flex-col gap-1">
                  <label className="font-medium" htmlFor="detail-booking-employee">
                    Medarbetare
                  </label>
                  <select
                    id="detail-booking-employee"
                    className="select select-bordered select-sm w-full"
                    value={detailBooking.employeeId || ""}
                    onChange={(e) => requestAssign(detailBooking.id, e.target.value)}
                  >
                    {renderEmployeeOptions(detailBooking)}
                  </select>
                </div>
              </div>
              <div className="modal-action">
                <button
                  data-modal-initial-focus
                  type="button"
                  className="btn btn-primary w-full sm:w-auto"
                  onClick={() => setDetailBooking(null)}
                >
                  Stäng
                </button>
              </div>
            </>
          )}
        </ModalDialog>
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default AdminDashboard;
