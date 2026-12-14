interface NoShowConfirmationBooking {
  serviceName?: string;
  customerName?: string;
  hasSavedCard?: boolean;
  cardLast4?: string;
}

export const getNoShowConfirmationDescription = (
  booking: NoShowConfirmationBooking
) =>
  `Markera bokningen ${booking.serviceName || "behandlingen"}${
    booking.customerName ? ` för ${booking.customerName}` : ""
  } som utebliven? ${
    booking.hasSavedCard
      ? `No-show-avgiften dras då från kundens sparade kort${
          booking.cardLast4 ? ` (••${booking.cardLast4})` : ""
        }.`
      : "Bokningen saknar sparat kort — ingen avgift kan dras automatiskt."
  }`;
