import { useEffect, useMemo, useState } from "react";
import { Plus, Search, UserRound, X } from "lucide-react";
import ModalDialog from "@/components/ModalDialog";
import {
  createReceptionBooking,
  createReceptionCustomer,
  getAvailableTimeSlots,
  searchReceptionCustomers,
} from "@/services/api/bookingAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import { getAllServices } from "@/services/api/serviceAPI";
import type {
  BookingResponse,
  Employee,
  ReceptionCustomer,
  Service,
  TimeSlot,
} from "@/services/api/types";
import { getEmployees } from "@/services/api/userAPI";

interface ReceptionBookingDialogProps {
  open: boolean;
  initialDate: string;
  onClose: () => void;
  onCreated: (booking: BookingResponse) => void;
}

function customerLabel(customer: ReceptionCustomer): string {
  return `${customer.firstName} ${customer.lastName}`.trim();
}

function employeeLabel(employee: Employee): string {
  return [employee.firstName, employee.lastName].filter(Boolean).join(" ")
    || employee.email;
}

function slotTime(slot: TimeSlot): string {
  return slot.startTime.match(/T(\d{2}:\d{2})/)?.[1] ?? slot.startTime;
}

const emptyCustomer = {
  firstName: "",
  lastName: "",
  email: "",
  phoneNumber: "",
};

export default function ReceptionBookingDialog({
  open,
  initialDate,
  onClose,
  onCreated,
}: ReceptionBookingDialogProps) {
  const [source, setSource] = useState<"StaffAssisted" | "WalkIn">("StaffAssisted");
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<ReceptionCustomer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<ReceptionCustomer | null>(null);
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [customerDraft, setCustomerDraft] = useState(emptyCustomer);
  const [services, setServices] = useState<Service[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [date, setDate] = useState(initialDate);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [startTime, setStartTime] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [searching, setSearching] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDate(initialDate);
    setError(null);
    setLoadingCatalog(true);
    void getAllServices()
      .then(setServices)
      .catch((loadError) => {
        setError(getApiErrorMessage(loadError, "Kunde inte hämta behandlingar."));
      })
      .finally(() => setLoadingCatalog(false));
  }, [initialDate, open]);

  useEffect(() => {
    if (!open || selectedCustomer || query.trim().length < 2) {
      setCustomers([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(() => {
      void searchReceptionCustomers(query.trim())
        .then(setCustomers)
        .catch((searchError) => {
          setError(getApiErrorMessage(searchError, "Kunde inte söka efter kunder."));
        })
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, query, selectedCustomer]);

  useEffect(() => {
    setEmployeeId("");
    setEmployees([]);
    setStartTime("");
    setSlots([]);
    if (!serviceId) return;

    setLoadingEmployees(true);
    void getEmployees(serviceId)
      .then(setEmployees)
      .catch((loadError) => {
        setError(getApiErrorMessage(loadError, "Kunde inte hämta medarbetare."));
      })
      .finally(() => setLoadingEmployees(false));
  }, [serviceId]);

  useEffect(() => {
    setStartTime("");
    setSlots([]);
    if (!serviceId || !employeeId || !date) return;

    setLoadingSlots(true);
    void getAvailableTimeSlots(serviceId, employeeId, date)
      .then(setSlots)
      .catch((loadError) => {
        setError(getApiErrorMessage(loadError, "Kunde inte hämta lediga tider."));
      })
      .finally(() => setLoadingSlots(false));
  }, [date, employeeId, serviceId]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === serviceId),
    [serviceId, services]
  );
  const canSubmit = Boolean(
    selectedCustomer && serviceId && employeeId && startTime && !saving
  );

  const resetAndClose = () => {
    setSource("StaffAssisted");
    setQuery("");
    setCustomers([]);
    setSelectedCustomer(null);
    setCreatingCustomer(false);
    setCustomerDraft(emptyCustomer);
    setServiceId("");
    setEmployees([]);
    setEmployeeId("");
    setSlots([]);
    setStartTime("");
    setError(null);
    onClose();
  };

  const saveCustomer = async () => {
    setSaving(true);
    setError(null);
    try {
      const customer = await createReceptionCustomer({
        firstName: customerDraft.firstName,
        lastName: customerDraft.lastName,
        email: customerDraft.email || undefined,
        phoneNumber: customerDraft.phoneNumber || undefined,
      });
      setSelectedCustomer(customer);
      setCreatingCustomer(false);
      setQuery("");
    } catch (saveError) {
      setError(getApiErrorMessage(saveError, "Kunde inte skapa kunden."));
    } finally {
      setSaving(false);
    }
  };

  const saveBooking = async () => {
    if (!canSubmit || !selectedCustomer) return;
    setSaving(true);
    setError(null);
    try {
      const booking = await createReceptionBooking({
        customerRecordId: selectedCustomer.id,
        serviceId,
        employeeId,
        startTime,
        source,
      });
      onCreated(booking);
      resetAndClose();
    } catch (saveError) {
      setError(getApiErrorMessage(saveError, "Kunde inte skapa bokningen."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      title="Boka kund"
      onClose={resetAndClose}
      busy={saving}
      boxClassName="max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto"
    >
      <div className="mt-5 space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Typ av besök</legend>
          <div className="join w-full">
            <button
              type="button"
              className={`btn join-item flex-1 ${source === "StaffAssisted" ? "btn-primary" : ""}`}
              aria-pressed={source === "StaffAssisted"}
              onClick={() => setSource("StaffAssisted")}
            >
              Bokad tid
            </button>
            <button
              type="button"
              className={`btn join-item flex-1 ${source === "WalkIn" ? "btn-primary" : ""}`}
              aria-pressed={source === "WalkIn"}
              onClick={() => setSource("WalkIn")}
            >
              Drop-in
            </button>
          </div>
        </fieldset>

        <section aria-labelledby="reception-customer-heading">
          <div className="flex items-center justify-between gap-3">
            <h3 id="reception-customer-heading" className="font-semibold">Kund</h3>
            {!selectedCustomer && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setCreatingCustomer((current) => !current);
                  setError(null);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Ny kund
              </button>
            )}
          </div>

          {selectedCustomer ? (
            <div className="mt-2 flex items-start justify-between gap-3 border-y border-base-300 py-3">
              <div className="flex min-w-0 gap-2">
                <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">{customerLabel(selectedCustomer)}</p>
                  <p className="truncate text-sm text-base-content/70">
                    {selectedCustomer.email || selectedCustomer.phoneNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                aria-label="Byt kund"
                title="Byt kund"
                onClick={() => setSelectedCustomer(null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : creatingCustomer ? (
            <div className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="form-control">
                  <span className="label-text mb-1">Förnamn</span>
                  <input
                    className="input input-bordered w-full"
                    value={customerDraft.firstName}
                    onChange={(event) => setCustomerDraft({
                      ...customerDraft,
                      firstName: event.target.value,
                    })}
                    autoComplete="given-name"
                    data-modal-initial-focus
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1">Efternamn</span>
                  <input
                    className="input input-bordered w-full"
                    value={customerDraft.lastName}
                    onChange={(event) => setCustomerDraft({
                      ...customerDraft,
                      lastName: event.target.value,
                    })}
                    autoComplete="family-name"
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1">Telefon</span>
                  <input
                    className="input input-bordered w-full"
                    type="tel"
                    value={customerDraft.phoneNumber}
                    onChange={(event) => setCustomerDraft({
                      ...customerDraft,
                      phoneNumber: event.target.value,
                    })}
                    autoComplete="tel"
                  />
                </label>
                <label className="form-control">
                  <span className="label-text mb-1">E-post</span>
                  <input
                    className="input input-bordered w-full"
                    type="email"
                    value={customerDraft.email}
                    onChange={(event) => setCustomerDraft({
                      ...customerDraft,
                      email: event.target.value,
                    })}
                    autoComplete="email"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCreatingCustomer(false)}
                >
                  Avbryt
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={
                    saving
                    || !customerDraft.firstName.trim()
                    || !customerDraft.lastName.trim()
                    || (!customerDraft.email.trim() && !customerDraft.phoneNumber.trim())
                  }
                  onClick={() => void saveCustomer()}
                >
                  Spara kund
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-2">
              <label className="input input-bordered flex items-center gap-2">
                <Search className="h-4 w-4 text-base-content/60" aria-hidden="true" />
                <input
                  className="min-w-0 grow"
                  aria-label="Sök kund"
                  placeholder="Namn, telefon eller e-post"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  data-modal-initial-focus
                />
                {searching && (
                  <span className="loading loading-spinner loading-xs" aria-label="Söker" />
                )}
              </label>
              {query.trim().length >= 2 && !searching && (
                <div className="mt-2 divide-y divide-base-300 border-y border-base-300">
                  {customers.length === 0 ? (
                    <p className="py-3 text-sm text-base-content/70">
                      Ingen kund hittades.
                    </p>
                  ) : customers.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      className="flex w-full items-center justify-between gap-3 py-3 text-left"
                      onClick={() => setSelectedCustomer(customer)}
                    >
                      <span className="font-medium">{customerLabel(customer)}</span>
                      <span className="truncate text-sm text-base-content/70">
                        {customer.phoneNumber || customer.email}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="form-control">
            <span className="label-text mb-1">Behandling</span>
            <select
              className="select select-bordered w-full"
              value={serviceId}
              disabled={loadingCatalog}
              onChange={(event) => setServiceId(event.target.value)}
            >
              <option value="">Välj behandling</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>{service.name}</option>
              ))}
            </select>
          </label>
          <label className="form-control">
            <span className="label-text mb-1">Medarbetare</span>
            <select
              className="select select-bordered w-full"
              value={employeeId}
              disabled={!serviceId || loadingEmployees}
              onChange={(event) => setEmployeeId(event.target.value)}
            >
              <option value="">Välj medarbetare</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employeeLabel(employee)}
                </option>
              ))}
            </select>
          </label>
          <label className="form-control">
            <span className="label-text mb-1">Datum</span>
            <input
              type="date"
              className="input input-bordered w-full"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label className="form-control">
            <span className="label-text mb-1">Ledig tid</span>
            <select
              className="select select-bordered w-full"
              value={startTime}
              disabled={!employeeId || loadingSlots}
              onChange={(event) => setStartTime(event.target.value)}
            >
              <option value="">
                {loadingSlots ? "Hämtar tider..." : "Välj tid"}
              </option>
              {slots.map((slot) => (
                <option key={slot.startTime} value={slot.startTime}>
                  {slotTime(slot)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedService && (
          <p className="text-sm text-base-content/70">
            {selectedService.name}. Betalning på plats registreras separat.
          </p>
        )}
        {error && <div className="alert alert-error py-2" role="alert">{error}</div>}

        <div className="modal-action">
          <button type="button" className="btn" disabled={saving} onClick={resetAndClose}>
            Avbryt
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit}
            onClick={() => void saveBooking()}
          >
            {saving ? (
              <span className="loading loading-spinner loading-sm" aria-hidden="true" />
            ) : null}
            {source === "WalkIn" ? "Lägg till drop-in" : "Skapa bokning"}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
