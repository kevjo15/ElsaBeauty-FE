import React, { useEffect, useId, useRef } from "react";
import { type Service, type TimeSlot } from "@/services/api";
import type { Employee } from "@/services/api/types";
import { format } from "date-fns";
import { sv } from "date-fns/locale";

interface BookingConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  selectedService: Service | null;
  selectedEmployee: Employee | null;
  selectedDate: Date | undefined;
  selectedSlot: TimeSlot | null;
  loading: boolean;
  formatTimeSlot: (slot: TimeSlot) => string;
}

const BookingConfirmationModal: React.FC<BookingConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  selectedService,
  selectedEmployee,
  selectedDate,
  selectedSlot,
  loading,
  formatTimeSlot,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const canRender = Boolean(isOpen && selectedService && selectedDate && selectedSlot);

  useEffect(() => {
    if (!canRender) return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const returnFocusTo = document.activeElement as HTMLElement | null;

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    cancelButtonRef.current?.focus();

    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
      }
      returnFocusTo?.focus();
    };
  }, [canRender]);

  if (!isOpen || !selectedService || !selectedDate || !selectedSlot) {
    return null;
  }

  const employeeName = selectedEmployee
    ? [selectedEmployee.firstName, selectedEmployee.lastName].filter(Boolean).join(" ") || selectedEmployee.email
    : null;

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={loading}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <div className="modal-box max-w-md">
        <h2 id={titleId} className="font-bold text-lg">Bekräfta din bokning</h2>
        <p id={descriptionId} className="py-4">Granska dina bokningsdetaljer innan du fortsätter.</p>

        <dl className="space-y-3 text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3">
            <dt className="font-medium">Behandling:</dt>
            <dd className="text-right break-words">{selectedService.name}</dd>
          </div>
          {employeeName && (
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3">
              <dt className="font-medium">Medarbetare:</dt>
              <dd className="text-right break-words">{employeeName}</dd>
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3">
            <dt className="font-medium">Datum:</dt>
            <dd className="text-right">{format(selectedDate, "PPP", { locale: sv })}</dd>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3">
            <dt className="font-medium">Tid:</dt>
            <dd className="text-right">{formatTimeSlot(selectedSlot)}</dd>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3 border-t border-base-300 pt-3 text-lg font-bold">
            <dt>Pris:</dt>
            <dd className="text-right">{selectedService.price} kr</dd>
          </div>
        </dl>

        <div className="modal-action flex-col items-stretch sm:flex-row sm:items-center">
          <button ref={cancelButtonRef} className="btn btn-ghost w-full sm:w-auto" onClick={onClose} disabled={loading}>
            Avbryt
          </button>
          <button className="btn btn-primary w-full sm:w-auto" onClick={() => void onConfirm()} disabled={loading}>
            {loading ? (
              <><span className="loading loading-spinner mr-2" aria-hidden="true" />Bekräftar...</>
            ) : (
              "Bekräfta"
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
};

export default BookingConfirmationModal;
