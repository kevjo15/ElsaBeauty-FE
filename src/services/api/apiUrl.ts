const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const trimTrailingSlash = (value: string) => value.replace(/\/+$/, "");
const isLocalDevHost = (host: string) =>
  host === "localhost" || host === "127.0.0.1" || host === "[::1]";

export const API_BASE_URL = rawApiBaseUrl || "/api";

function resolveSignalRBaseUrl(): string {
  const envSignalRBaseUrl = import.meta.env.VITE_SIGNALR_BASE_URL?.trim();
  if (envSignalRBaseUrl) {
    try {
      const parsed = new URL(
        envSignalRBaseUrl,
        typeof window !== "undefined" ? window.location.origin : undefined
      );

      // In local dev, prefer Vite's same-origin proxy instead of a direct backend
      // hub URL. That keeps hub auth/session behavior aligned with the rest of the app
      // and avoids browser-specific cross-origin differences.
      if (
        typeof window !== "undefined" &&
        isLocalDevHost(parsed.hostname) &&
        isLocalDevHost(window.location.hostname)
      ) {
        return window.location.origin;
      }

      return trimTrailingSlash(parsed.toString());
    } catch {
      return trimTrailingSlash(envSignalRBaseUrl);
    }
  }

  if (API_BASE_URL.startsWith("http://") || API_BASE_URL.startsWith("https://")) {
    try {
      return trimTrailingSlash(new URL(API_BASE_URL).origin);
    } catch {
      // Fallback to current origin below
    }
  }

  if (typeof window !== "undefined") {
    return trimTrailingSlash(window.location.origin);
  }

  return "";
}

export const SIGNALR_BASE_URL = resolveSignalRBaseUrl();

// Specific endpoints
export const REGISTER_URL = `${API_BASE_URL}/auth/register`;
export const LOGIN_URL = `${API_BASE_URL}/auth/login`;
export const GOOGLE_LOGIN_URL = `${API_BASE_URL}/auth/google`;
export const FORGOT_PASSWORD_URL = `${API_BASE_URL}/auth/forgot-password`;
export const RESET_PASSWORD_URL = `${API_BASE_URL}/auth/reset-password`;
export const CONFIRM_EMAIL_URL = `${API_BASE_URL}/auth/confirm-email`;
export const ACCEPT_STAFF_INVITATION_URL = `${API_BASE_URL}/auth/staff-invitations/accept`;
export const RESEND_CONFIRMATION_URL = `${API_BASE_URL}/auth/resend-confirmation`;
export const REVOKE_REFRESH_TOKEN_URL = `${API_BASE_URL}/auth/logout`;
export const REFRESH_TOKEN_URL = `${API_BASE_URL}/auth/refresh`;

export const ME_URL = `${API_BASE_URL}/me`;
export const UPDATE_PROFILE_URL = `${API_BASE_URL}/me/profile`;
export const UPDATE_PASSWORD_URL = `${API_BASE_URL}/me/password`;
export const AVATAR_URL = `${API_BASE_URL}/me/avatar`;

// Service endpoints (bild-URL:er kommer alltid färdigsignerade från API:et)
export const GET_ALL_SERVICES_URL = `${API_BASE_URL}/services`;

// Category endpoints
export const GET_ALL_CATEGORIES_URL = `${API_BASE_URL}/categories`;
export const GET_CATEGORIES_WITH_SERVICES_URL = `${API_BASE_URL}/categories/with-services`;

/* Booking endpoints */
export const CREATE_BOOKING_URL = `${API_BASE_URL}/bookings`;
export const FINALIZE_PAYMENT_URL = `${API_BASE_URL}/bookings/from-payment`;
export const CREATE_SETUP_INTENT_URL = `${API_BASE_URL}/payments/setup-intent`;
export const CREATE_PAYMENT_INTENT_URL = `${API_BASE_URL}/payments/payment-intent`;
export const BOOKINGS_BASE_URL = `${API_BASE_URL}/bookings`;
export const GET_AVAILABLE_SLOTS_URL = `${API_BASE_URL}/bookings/availability`;
export const GET_MY_BOOKINGS_URL = `${API_BASE_URL}/bookings/me`;
export const CANCEL_BOOKING_URL = `${API_BASE_URL}/bookings`;
export const GET_MY_ASSIGNED_BOOKINGS_URL = `${API_BASE_URL}/bookings/assigned`;
export const GET_BOOKING_BY_ID_URL = `${API_BASE_URL}/bookings`;
export const ASSIGN_EMPLOYEE_URL = `${API_BASE_URL}/bookings`;
export const RECEPTION_DAY_URL = `${API_BASE_URL}/bookings/reception/day`;
export const RECEPTION_CUSTOMERS_URL = `${API_BASE_URL}/bookings/reception/customers`;
export const RECEPTION_BOOKINGS_URL = `${API_BASE_URL}/bookings/reception/bookings`;
export const getReceptionWorkflowStatusUrl = (bookingId: string) =>
  `${API_BASE_URL}/bookings/${bookingId}/workflow-status`;

/* Notification endpoints */
export const NOTIFICATIONS_URL = `${API_BASE_URL}/notifications`;

/* Chat endpoints */
export const CHAT_HUB_URL = `${SIGNALR_BASE_URL}/chatHub`;
export const NOTIFICATION_HUB_URL = `${SIGNALR_BASE_URL}/notificationHub`;
export const getConversationMessagesUrl = (conversationId: string) =>
  `${API_BASE_URL}/conversations/${conversationId}/messages`;
export const sendConversationMessageUrl = (conversationId: string) =>
  `${API_BASE_URL}/conversations/${conversationId}/messages`;

/* Employee endpoints */
export const GET_EMPLOYEES_URL = `${API_BASE_URL}/users/employees`;
export const BUSINESS_CONTEXT_URL = `${API_BASE_URL}/me/business-context`;
export const BUSINESS_CONTEXT_LOCATIONS_URL = `${BUSINESS_CONTEXT_URL}/locations`;
export const BUSINESS_CONTEXT_LOCATION_URL = `${BUSINESS_CONTEXT_URL}/location`;
export const ORGANIZATION_ADMIN_URL = `${API_BASE_URL}/admin/organization`;
export const ORGANIZATION_PROFILE_URL = `${ORGANIZATION_ADMIN_URL}/profile`;
export const ORGANIZATION_LOGO_URL = `${ORGANIZATION_PROFILE_URL}/logo`;
export const ORGANIZATION_LOCATIONS_URL = `${ORGANIZATION_ADMIN_URL}/locations`;
export const ORGANIZATION_STAFF_URL = `${ORGANIZATION_ADMIN_URL}/staff`;
export const ORGANIZATION_AUDIT_URL = `${ORGANIZATION_ADMIN_URL}/audit`;
export const ORGANIZATION_STAFF_INVITATIONS_URL = `${ORGANIZATION_STAFF_URL}/invitations`;
export const getLocationReadinessUrl = (locationId: string) =>
  `${ORGANIZATION_LOCATIONS_URL}/${locationId}/readiness`;
export const getLocationStaffMembershipUrl = (locationId: string, userId: string) =>
  `${ORGANIZATION_LOCATIONS_URL}/${locationId}/staff/${encodeURIComponent(userId)}`;
export const getManagedLocationUrl = (locationId: string) =>
  `${ORGANIZATION_LOCATIONS_URL}/${locationId}`;

const publicTenantSlug = import.meta.env.VITE_TENANT_SLUG?.trim() || "elsa-beauty";
const publicOrganizationSlug =
  import.meta.env.VITE_ORGANIZATION_SLUG?.trim() || "elsa-beauty";
export const PUBLIC_ORGANIZATION_PROFILE_URL =
  `${API_BASE_URL}/public/tenants/${encodeURIComponent(publicTenantSlug)}` +
  `/organizations/${encodeURIComponent(publicOrganizationSlug)}/profile`;

/* Schedule (base template) endpoints */
export const getScheduleUrl = (employeeId: string) => `${API_BASE_URL}/schedules/${employeeId}`;

/* Work day endpoints */
export const getWorkDaysUrl = (employeeId: string) => `${API_BASE_URL}/workdays/${employeeId}`;
export const generateWorkDaysUrl = (employeeId: string) => `${API_BASE_URL}/workdays/${employeeId}/generate`;

/* Staff availability administration */
export const getEligibilityUrl = (employeeId: string) =>
  `${API_BASE_URL}/eligibility/${employeeId}`;
export const getEligibilityServiceUrl = (employeeId: string, serviceId: string) =>
  `${getEligibilityUrl(employeeId)}/services/${serviceId}`;
export const getAbsencesUrl = (employeeId: string) =>
  `${API_BASE_URL}/absences/${employeeId}`;
export const getAbsenceUrl = (employeeId: string, absenceId: string) =>
  `${getAbsencesUrl(employeeId)}/${absenceId}`;
