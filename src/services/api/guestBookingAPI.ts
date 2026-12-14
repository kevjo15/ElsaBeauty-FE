import axios from "axios";
import { API_BASE_URL } from "./apiUrl";
import {
  BOOKING_LOCATION_HEADER,
  currentLocationSlug,
} from "@/services/bookingLocation";
import type {
  DaySlots,
  Employee,
  GuestBooking,
  GuestBookingCreated,
  GuestBookingSession,
  GuestContact,
  GuestVerificationResult,
} from "./types";

/**
 * Gästbokning körs mot publika endpoints och använder därför en egen klient
 * utan den inloggade sessionens Authorization-header och 401-refresh. Flödet
 * blir identiskt oavsett om någon råkar vara inloggad i samma webbläsare, och
 * hanteringstoken kan skickas i sitt eget authorization-schema.
 */
const publicClient = axios.create({
  headers: { "Content-Type": "application/json" },
});

// Gästflödet måste bära samma salong som resten av sidan. Utan den skulle en
// gäst på /salonger/majorna se Majornas tider men bokas på huvudsalongen.
publicClient.interceptors.request.use((config) => {
  const locationSlug = currentLocationSlug();
  if (locationSlug) {
    config.headers.set(BOOKING_LOCATION_HEADER, locationSlug);
  }
  return config;
});

const GUEST_SESSIONS_URL = `${API_BASE_URL}/public/booking-sessions`;
const MANAGED_BOOKING_URL = `${API_BASE_URL}/public/bookings/manage`;

const managementHeaders = (token: string) => ({
  Authorization: `BookingToken ${token}`,
});

/**
 * Valbara medarbetare för en behandling, utan inloggning. Den inloggade
 * motsvarigheten bär personalens e-post och är fortsatt skyddad — därför en
 * egen publik variant i stället för att öppna den befintliga.
 */
export async function getPublicBookableEmployees(
  serviceId: string
): Promise<Employee[]> {
  const response = await publicClient.get<Employee[]>(
    `${API_BASE_URL}/public/booking/employees`,
    { params: { serviceId } }
  );
  return response.data;
}

export async function startGuestBookingSession(request: {
  serviceId: string;
  employeeId: string;
  startTime: string;
  contact: GuestContact;
}): Promise<GuestBookingSession> {
  const response = await publicClient.post<GuestBookingSession>(
    GUEST_SESSIONS_URL,
    request
  );
  return response.data;
}

export async function verifyGuestBookingSession(
  sessionId: string,
  code: string
): Promise<GuestVerificationResult> {
  const response = await publicClient.post<GuestVerificationResult>(
    `${GUEST_SESSIONS_URL}/${sessionId}/verify`,
    { code }
  );
  return response.data;
}

export async function completeGuestBooking(
  sessionId: string
): Promise<GuestBookingCreated> {
  const response = await publicClient.post<GuestBookingCreated>(
    `${GUEST_SESSIONS_URL}/${sessionId}/book`
  );
  return response.data;
}

export async function getManagedBooking(token: string): Promise<GuestBooking> {
  const response = await publicClient.get<GuestBooking>(MANAGED_BOOKING_URL, {
    headers: managementHeaders(token),
  });
  return response.data;
}

/** Lediga tider för den egna bokningen. Servern härleder behandling och medarbetare. */
export async function getManagedBookingAvailability(
  token: string,
  date: string
): Promise<DaySlots[]> {
  const response = await publicClient.get<DaySlots[]>(
    `${MANAGED_BOOKING_URL}/availability`,
    { headers: managementHeaders(token), params: { date } }
  );
  return response.data;
}

export async function rescheduleManagedBooking(
  token: string,
  startTime: string
): Promise<GuestBooking> {
  const response = await publicClient.put<GuestBooking>(
    MANAGED_BOOKING_URL,
    { startTime },
    { headers: managementHeaders(token) }
  );
  return response.data;
}

/**
 * Hämtar kalenderfilen och startar nedladdningen. Token går i headern, så
 * filen kan inte hämtas genom att bara känna till en adress.
 */
export async function downloadManagedBookingCalendar(token: string): Promise<void> {
  const response = await publicClient.get(`${MANAGED_BOOKING_URL}/calendar`, {
    headers: managementHeaders(token),
    responseType: "blob",
  });

  const url = URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "bokning.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function cancelManagedBooking(token: string): Promise<void> {
  await publicClient.delete(MANAGED_BOOKING_URL, {
    headers: managementHeaders(token),
  });
}

/**
 * Ber om hanteringslänken igen. Servern svarar likadant oavsett om adressen har
 * bokningar — annars vore anropet ett sätt att ta reda på vilka som är kunder
 * hos kliniken. Klienten kan alltså aldrig visa "adressen finns" eller "finns
 * inte", och ska inte försöka.
 */
export async function resendManagementLinks(email: string): Promise<void> {
  await publicClient.post(`${MANAGED_BOOKING_URL}/resend`, { email });
}
