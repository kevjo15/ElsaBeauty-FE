import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import ModalDialog from "@/components/ModalDialog";
import {
  createReceptionBooking,
  createReceptionCustomer,
  getAvailableTimeSlots,
  searchReceptionCustomers,
} from "@/services/api/bookingAPI";
import { getAllServices } from "@/services/api/serviceAPI";
import { getEmployees } from "@/services/api/userAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type {
  BookingResponse,
  Employee,
  ReceptionCustomer,
  Service,
  TimeSlot,
} from "@/services/api/types";

type BookingKind = "WalkIn" | "StaffAssisted";

const customerLabel = (customer: ReceptionCustomer): string =>
  `${customer.firstName} ${customer.lastName}`.trim();

const timeOf = (value: string): string => value.match(/T(\d{2}:\d{2})/)?.[1] ?? value;

/**
 * Personalens väg att boka åt en kund — den som står i dörren (drop-in) eller
 * ringer (bokad tid). Kunden väljs ur klinikens kundregister eller skapas som
 * ny post; ingen inloggning eller e-post krävs av kunden.
 *
 * Låg tidigare på receptionssidan. Flödet är oförändrat: välj kund,
 * behandling, medarbetare, dag och en ledig tid — servern äger pris,
 * varaktighet och krockkontroll precis som i kundflödet.
 */
const BookCustomerDialog: React.FC<{
  open: boolean;
  initialDate: string;
  onClose: () => void;
  onBooked: (booking: BookingResponse) => void;
}> = ({ open, initialDate, onClose, onBooked }) => {
  const [kind, setKind] = useState<BookingKind>("StaffAssisted");
  const [customer, setCustomer] = useState<ReceptionCustomer | null>(null);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    firstName: "",
    lastName: "",
    phoneNumber: "",
    email: "",
  });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ReceptionCustomer[]>([]);
  const [searched, setSearched] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(initialDate);
  const [slotKey, setSlotKey] = useState("");
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotStart, setSlotStart] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDate(initialDate);
    void getAllServices().then((data) => setServices(data ?? []));
  }, [open, initialDate]);

  // Medarbetarlistan filtreras på behandlingen: behörigheten att utföra en
  // behandling är platsstyrd, och en medarbetare utan behörighet ska inte gå
  // att välja här när hon inte går att välja i kundflödet.
  useEffect(() => {
    if (!open || !serviceId) {
      setEmployees([]);
      return;
    }
    void getEmployees(serviceId).then((data) => setEmployees(data ?? []));
  }, [open, serviceId]);

  useEffect(() => {
    setSlotStart("");
    if (!open || !serviceId || !employeeId || !date) {
      setSlots([]);
      return;
    }
    let active = true;
    setLoadingSlots(true);
    void getAvailableTimeSlots(serviceId, employeeId, date)
      .then((data) => { if (active) { setSlots(data); setSlotKey(`${serviceId}:${employeeId}:${date}`); } })
      .catch(() => { if (active) setSlots([]); })
      .finally(() => { if (active) setLoadingSlots(false); });
    return () => { active = false; };
  }, [open, serviceId, employeeId, date]);

  const search = useCallback(async () => {
    setSearched(true);
    try {
      setResults(await searchReceptionCustomers(query.trim()));
    } catch (searchError) {
      toast.error(getApiErrorMessage(searchError, "Kunde inte söka efter kunden."));
    }
  }, [query]);

  const saveNewCustomer = async () => {
    setBusy(true);
    try {
      const created = await createReceptionCustomer({
        firstName: newCustomer.firstName.trim(),
        lastName: newCustomer.lastName.trim(),
        phoneNumber: newCustomer.phoneNumber.trim() || undefined,
        email: newCustomer.email.trim() || undefined,
      });
      setCustomer(created);
      setCreatingCustomer(false);
      setNewCustomer({ firstName: "", lastName: "", phoneNumber: "", email: "" });
    } catch (createError) {
      toast.error(getApiErrorMessage(createError, "Kunde inte spara kunden."));
    } finally {
      setBusy(false);
    }
  };

  const visibleSlots = slotKey === `${serviceId}:${employeeId}:${date}` ? slots : [];

  const submit = async () => {
    if (!customer || !serviceId || !employeeId || !visibleSlots.some(slot => slot.startTime === slotStart)) return;
    setBusy(true);
    try {
      const booking = await createReceptionBooking({
        customerRecordId: customer.id,
        serviceId,
        employeeId,
        startTime: slotStart,
        source: kind,
      });
      // Kvittensen renderas av besökslistan som en kvarstående statusrad,
      // inte som en toast: den som bokar i dörren ska kunna vända sig om och
      // fortfarande se att det gick.
      onBooked(booking);
      reset();
    } catch (bookError) {
      toast.error(getApiErrorMessage(bookError, "Kunde inte boka kunden."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setCustomer(null);
    setCreatingCustomer(false);
    setQuery("");
    setResults([]);
    setSearched(false);
    setServiceId("");
    setEmployeeId("");
    setSlotStart("");
  };

  const close = () => {
    reset();
    onClose();
  };

  const canSubmit = useMemo(
    () => Boolean(customer && serviceId && employeeId && slotStart && !busy),
    [customer, serviceId, employeeId, slotStart, busy]
  );

  return (
    <ModalDialog open={open} title="Boka kund" onClose={close} busy={busy} boxClassName="max-w-lg">
      <div className="space-y-4">
        {/* Drop-in är en kund som står i dörren; bokad tid en som ringer.
            Skillnaden följer med bokningen så rapporterna kan skilja dem åt. */}
        <div className="join" role="group" aria-label="Typ av bokning">
          <button
            type="button"
            className={`btn btn-sm join-item ${kind === "StaffAssisted" ? "btn-primary" : ""}`}
            aria-pressed={kind === "StaffAssisted"}
            onClick={() => setKind("StaffAssisted")}
          >
            Bokad tid
          </button>
          <button
            type="button"
            className={`btn btn-sm join-item ${kind === "WalkIn" ? "btn-primary" : ""}`}
            aria-pressed={kind === "WalkIn"}
            onClick={() => setKind("WalkIn")}
          >
            Drop-in
          </button>
        </div>

        {customer ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-base-300 p-3">
            <div>
              <p className="font-medium">{customerLabel(customer)}</p>
              {(customer.phoneNumber || customer.email) && (
                <p className="text-sm text-base-content/70">
                  {customer.phoneNumber ?? customer.email}
                </p>
              )}
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setCustomer(null)}>
              Byt kund
            </button>
          </div>
        ) : creatingCustomer ? (
          <fieldset className="space-y-3">
            <legend className="font-medium">Ny kund</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium">Förnamn</span>
                <input
                  className="input input-bordered w-full"
                  autoComplete="given-name"
                  maxLength={100}
                  value={newCustomer.firstName}
                  onChange={(event) =>
                    setNewCustomer((current) => ({ ...current, firstName: event.target.value }))
                  }
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium">Efternamn</span>
                <input
                  className="input input-bordered w-full"
                  autoComplete="family-name"
                  maxLength={100}
                  value={newCustomer.lastName}
                  onChange={(event) =>
                    setNewCustomer((current) => ({ ...current, lastName: event.target.value }))
                  }
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium">Telefon</span>
                <input
                  className="input input-bordered w-full"
                  autoComplete="tel"
                  maxLength={30}
                  value={newCustomer.phoneNumber}
                  onChange={(event) =>
                    setNewCustomer((current) => ({ ...current, phoneNumber: event.target.value }))
                  }
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-sm font-medium">E-post</span>
                <input
                  className="input input-bordered w-full"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={newCustomer.email}
                  onChange={(event) =>
                    setNewCustomer((current) => ({ ...current, email: event.target.value }))
                  }
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-sm" onClick={() => setCreatingCustomer(false)}>
                Avbryt
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy || !newCustomer.firstName.trim() || !newCustomer.lastName.trim()}
                onClick={() => void saveNewCustomer()}
              >
                Spara kund
              </button>
            </div>
          </fieldset>
        ) : (
          <div className="space-y-2">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-sm font-medium">Sök kund</span>
              <div className="flex min-w-0 gap-2">
                <input
                  className="input input-bordered w-full"
                  placeholder="Namn, e-post eller telefon"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void search();
                    }
                  }}
                />
                <button type="button" className="btn" onClick={() => void search()}>
                  Sök
                </button>
              </div>
            </label>
            {results.length > 0 && (
              <ul className="divide-y divide-base-300 rounded-lg border border-base-300">
                {results.map((result) => (
                  <li key={result.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-base-200"
                      onClick={() => setCustomer(result)}
                    >
                      <span>{customerLabel(result)}</span>
                      <span className="text-sm text-base-content/70">
                        {result.phoneNumber ?? result.email ?? ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {searched && results.length === 0 && (
              <p className="text-sm text-base-content/70">Ingen kund hittades.</p>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setCreatingCustomer(true)}
            >
              Ny kund
            </button>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">Behandling</span>
            <select
              className="select select-bordered w-full"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
            >
              <option value="">Välj behandling</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">Medarbetare</span>
            <select
              className="select select-bordered w-full"
              value={employeeId}
              disabled={!serviceId}
              onChange={(event) => setEmployeeId(event.target.value)}
            >
              <option value="">Välj medarbetare</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.firstName} {employee.lastName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">Datum</span>
            <input
              className="input input-bordered w-full"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">Ledig tid</span>
            <select
              className="select select-bordered w-full"
              value={slotStart}
              disabled={!serviceId || !employeeId || loadingSlots}
              onChange={(event) => setSlotStart(event.target.value)}
            >
              <option value="">
                {loadingSlots ? "Hämtar tider..." : "Välj tid"}
              </option>
              {visibleSlots.map((slot) => (
                <option key={slot.startTime} value={slot.startTime}>
                  {timeOf(slot.startTime)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!loadingSlots && serviceId && employeeId && visibleSlots.length === 0 && (
          <p className="text-sm text-base-content/70">Inga lediga tider den dagen.</p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={close} disabled={busy}>
            Avbryt
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit}
            onClick={() => void submit()}
          >
            {kind === "WalkIn" ? "Lägg till drop-in" : "Boka tid"}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};

export default BookCustomerDialog;
