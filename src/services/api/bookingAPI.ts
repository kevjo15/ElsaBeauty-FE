import { BOOKING_LOCATION_HEADER } from "@/services/bookingLocation";
import {
  GET_AVAILABLE_SLOTS_URL,
  CREATE_BOOKING_URL,
  FINALIZE_PAYMENT_URL,
  GET_MY_BOOKINGS_URL,
  CANCEL_BOOKING_URL,
  GET_MY_ASSIGNED_BOOKINGS_URL,
  ASSIGN_EMPLOYEE_URL,
  GET_BOOKING_BY_ID_URL,
  API_BASE_URL,
  RECEPTION_DAY_URL,
  RECEPTION_BOOKINGS_URL,
  RECEPTION_CUSTOMERS_URL,
  getReceptionWorkflowStatusUrl,
} from "./apiUrl";
import { api } from "./apiService";
import { isAxiosError } from "axios";
import {
  TimeSlot,
  DaySlots,
  BookingRequest,
  BookingResponse,
  BookingsReport,
  ReceptionWorkflowStatus,
  ReceptionCustomer,
  CreateReceptionCustomerRequest,
  CreateReceptionBookingRequest,
} from "./types";

/**
 * Hämtar bokningsrapporten (endast admin). from/to är "yyyy-MM-dd".
 */
export async function getBookingsReport(
  from: string,
  to: string
): Promise<BookingsReport> {
  const response = await api.get<BookingsReport>(
    `${API_BASE_URL}/bookings/report`,
    { params: { from, to } }
  );
  return response.data;
}

/**
 * Laddar ner rapporten som CSV (endast admin) och triggar fil-nedladdning.
 */
export async function downloadBookingsReportCsv(
  from: string,
  to: string
): Promise<void> {
  const response = await api.get<Blob>(`${API_BASE_URL}/bookings/report/csv`, {
    params: { from, to },
    responseType: "blob",
  });

  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bokningar_${from}_${to}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Gets available time slots for a service on a specific date.
 */
export async function getAvailableTimeSlots(
  serviceId: string,
  employeeId: string,
  date: string,
  locationSlug?: string
): Promise<TimeSlot[]> {
  const response = await api.get<DaySlots[]>(GET_AVAILABLE_SLOTS_URL, {
    params: { serviceId, employeeId, date },
    ...(locationSlug ? { headers: { [BOOKING_LOCATION_HEADER]: locationSlug } } : {}),
  });

  const availableSlots: TimeSlot[] = [];
  (response.data ?? []).forEach((day) => {
    day.availableSlots.forEach((slot) => {
      if (slot.startTime.slice(0, 10) !== date) return;
      if (slot.isAvailable) {
        availableSlots.push(slot);
      }
    });
  });

  return availableSlots;
}

/**
 * Creates a new booking.
 */
export async function createBooking(
  bookingData: BookingRequest
): Promise<BookingResponse | null> {
  try {
    const response = await api.post<BookingResponse>(CREATE_BOOKING_URL, bookingData);
    return response.data;
  } catch (error) {
    console.error("Failed to create booking:", error);
    throw error;
  }
}

/**
 * Slutför en bokning efter en genomförd onlinebetalning (redirect-retur, t.ex. Klarna).
 * Bokningsuppgifterna hämtas serverside ur PaymentIntent-metadatan; idempotent.
 */
export async function finalizePaymentBooking(
  paymentIntentId: string
): Promise<BookingResponse | null> {
  const response = await api.post<BookingResponse>(FINALIZE_PAYMENT_URL, {
    paymentIntentId,
  });
  return response.data;
}

/**
 * Gets bookings for the current user.
 */
export async function getMyBookings(): Promise<BookingResponse[]> {
  const response = await api.get<BookingResponse[]>(GET_MY_BOOKINGS_URL);
  return Array.isArray(response.data) ? response.data : [];
}

/**
 * Cancels a booking by ID.
 */
/**
 * Flyttar en egen bokning till en ny tid. Behandling och medarbetare behålls —
 * servern prövar om tiden och behåller den gamla om den nya inte går igenom.
 */
export async function rescheduleBooking(
  booking: Pick<BookingResponse, "id" | "serviceId" | "employeeId">,
  slot: Pick<TimeSlot, "startTime" | "endTime">
): Promise<BookingResponse> {
  const response = await api.put<BookingResponse>(
    `${CANCEL_BOOKING_URL}/${booking.id}`,
    {
      startTime: slot.startTime,
      endTime: slot.endTime,
      serviceId: booking.serviceId,
      employeeId: booking.employeeId,
    }
  );
  return response.data;
}

export async function cancelBooking(bookingId: string): Promise<boolean> {
  try {
    await api.delete(`${CANCEL_BOOKING_URL}/${bookingId}`);
    return true;
  } catch (error) {
    console.error("Failed to cancel booking:", error);
    return false;
  }
}

/**
 * Gets bookings assigned to the current employee.
 */
export async function getMyAssignedBookings(
  from?: Date,
  to?: Date
): Promise<BookingResponse[]> {
  const params: Record<string, string> = {};
  if (from) params.from = from.toISOString();
  if (to) params.to = to.toISOString();

  const response = await api.get<BookingResponse[]>(GET_MY_ASSIGNED_BOOKINGS_URL, {
    params,
  });
  return response.data ?? [];
}

/**
 * Assigns an employee to a booking.
 */
export async function assignEmployee(
  bookingId: string,
  employeeId: string
): Promise<BookingResponse> {
  const response = await api.put<BookingResponse>(
    `${ASSIGN_EMPLOYEE_URL}/${bookingId}/employee`,
    { employeeId }
  );
  return response.data;
}

/**
 * Gets all bookings (admin only).
 */
export async function getAllBookings(): Promise<BookingResponse[]> {
  const response = await api.get<BookingResponse[]>(`${API_BASE_URL}/bookings`);
  return response.data ?? [];
}

export async function getReceptionDay(date: string): Promise<BookingResponse[]> {
  const response = await api.get<BookingResponse[]>(RECEPTION_DAY_URL, {
    params: { date },
  });
  return response.data ?? [];
}

export async function searchReceptionCustomers(
  query: string
): Promise<ReceptionCustomer[]> {
  const response = await api.get<ReceptionCustomer[]>(RECEPTION_CUSTOMERS_URL, {
    params: { query },
  });
  return response.data ?? [];
}

export async function createReceptionCustomer(
  customer: CreateReceptionCustomerRequest
): Promise<ReceptionCustomer> {
  const response = await api.post<ReceptionCustomer>(
    RECEPTION_CUSTOMERS_URL,
    customer
  );
  return response.data;
}

export async function createReceptionBooking(
  booking: CreateReceptionBookingRequest
): Promise<BookingResponse> {
  const response = await api.post<BookingResponse>(
    RECEPTION_BOOKINGS_URL,
    booking
  );
  return response.data;
}

export async function setReceptionWorkflowStatus(
  bookingId: string,
  status: ReceptionWorkflowStatus
): Promise<BookingResponse> {
  const response = await api.put<BookingResponse>(
    getReceptionWorkflowStatusUrl(bookingId),
    { status }
  );
  return response.data;
}

/**
 * Gets a booking by ID.
 */
export async function getBookingById(
  bookingId: string
): Promise<BookingResponse | null> {
  try {
    const response = await api.get<BookingResponse>(
      `${GET_BOOKING_BY_ID_URL}/${bookingId}`
    );
    return response.data ?? null;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}
