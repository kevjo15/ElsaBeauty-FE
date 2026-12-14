import React from "react";
import { type Service, type TimeSlot } from "@/services/api";
import type { Employee, PublicLocation } from "@/services/api/types";
import { format } from "date-fns";
import { sv } from "date-fns/locale";

interface BookingSummaryProps {
  selectedLocation?: PublicLocation | null;
  selectedService: Service | null;
  selectedEmployee: Employee | null;
  selectedDate: Date | undefined;
  selectedSlot: TimeSlot | null;
  formatTimeSlot: (slot: TimeSlot) => string;
}

interface SummaryRowProps {
  label: string;
  value: React.ReactNode | null;
}

/**
 * En rad som finns hela vägen. Ett tomt värde ritas som ett streck i stället
 * för att raden försvinner — annars hoppar sammanfattningen i höjd för varje
 * steg, och kunden ser inte vad som återstår att välja.
 */
const SummaryRow: React.FC<SummaryRowProps> = ({ label, value }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-base-content/70">{label}</dt>
    <dd className={value ? "text-right font-medium" : "text-right text-base-content/50"}>
      {value ?? "—"}
    </dd>
  </div>
);

/**
 * Sammanfattningen följer med genom hela bokningen och fylls i efter hand.
 *
 * Tidigare visades den först i sista steget och bara när allt var valt. Kunden
 * kunde alltså gå igenom fyra steg utan att se vad hon höll på att boka, och
 * fick allt på en gång precis innan hon skulle bekräfta.
 */
const BookingSummary: React.FC<BookingSummaryProps> = ({
  selectedLocation,
  selectedService,
  selectedEmployee,
  selectedDate,
  selectedSlot,
  formatTimeSlot,
}) => {
  const employeeName = selectedEmployee
    ? [selectedEmployee.firstName, selectedEmployee.lastName].filter(Boolean).join(" ") ||
      selectedEmployee.email
    : null;

  return (
    <section
      aria-labelledby="booking-summary-heading"
      className="card border border-base-300 bg-base-200"
    >
      <div className="card-body gap-3 p-5">
        <h2 id="booking-summary-heading" className="card-title text-base">
          Din bokning
        </h2>

        <dl className="grid grid-cols-1 gap-y-2 text-sm">
          {/* Salongen visas bara när kliniken har fler än en. Med en salong är
              raden en självklarhet som bara tar plats. */}
          {selectedLocation && (
            <>
              <SummaryRow label="Salong" value={selectedLocation.name} />
              <SummaryRow
                label="Adress"
                value={
                  <span className="block">
                    {selectedLocation.addressLine1}
                    <br />
                    {selectedLocation.postalCode} {selectedLocation.city}
                  </span>
                }
              />
            </>
          )}

          <SummaryRow label="Behandling" value={selectedService?.name ?? null} />
          <SummaryRow label="Medarbetare" value={employeeName} />
          <SummaryRow
            label="Datum"
            value={
              selectedDate
                ? format(selectedDate, "EEEE d MMMM yyyy", { locale: sv })
                : null
            }
          />
          <SummaryRow
            label="Tid"
            value={selectedSlot ? formatTimeSlot(selectedSlot) : null}
          />
          <SummaryRow
            label="Pris"
            value={
              selectedService ? (
                <span className="font-bold text-secondary">{selectedService.price} kr</span>
              ) : null
            }
          />
        </dl>
      </div>
    </section>
  );
};

export default BookingSummary;
