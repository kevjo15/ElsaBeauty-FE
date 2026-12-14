export interface Service {
  id: string;
  name: string;
  description: string;
  duration: string;
  price: number;
  imageUrl: string;
}

export interface BusinessContext {
  tenant: { id: string; name: string; slug: string };
  organization: { id: string; name: string; slug: string };
  location: {
    id: string;
    name: string;
    slug: string;
    timeZoneId: string;
  };
  memberships: {
    tenantRole: string | null;
    organizationRole: string | null;
    locationRole: string | null;
  };
}

export interface BusinessLocationOption {
  id: string;
  name: string;
  slug: string;
  timeZoneId: string;
}

export interface ManagedLocation {
  id: string;
  name: string;
  slug: string;
  timeZoneId: string;
  addressLine1: string | null;
  addressLine2: string | null;
  postalCode: string | null;
  city: string | null;
  countryCode: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  visitInstructions: string | null;
  isPublic: boolean;
  isDefault: boolean;
  isActive: boolean;
  employeeCount: number;
}

export interface LocationProfileInput {
  name: string;
  /**
   * Platsens publika adress: salong.se/salonger/<slug>. Utelämnas den härleder
   * servern en ur namnet. Den följer INTE med vid en namnändring — en adress
   * kliniken delat får inte sluta fungera för att salongen döps om.
   */
  slug?: string;
  timeZoneId: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  city: string;
  countryCode: string;
  contactEmail: string | null;
  contactPhone: string | null;
  visitInstructions: string | null;
  isPublic?: boolean;
}

/**
 * En rad ur klinikens händelselogg. Bär id:n och utfall, aldrig namn eller
 * kontaktuppgifter — den som läser ser vad som hände, inte vem personen är.
 */
export interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  outcome: string;
  actorType: string;
  actorId: string | null;
  occurredAtUtc: string;
  metadata: string | null;
}

export interface AuditLogPage {
  entries: AuditLogEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface AuditLogQuery {
  from?: string;
  to?: string;
  action?: string;
  page?: number;
  pageSize?: number;
}

export interface OrganizationProfile {
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  contactEmail: string | null;
  contactPhone: string | null;
}

export interface PublicLocation {
  id: string;
  name: string;
  slug: string;
  timeZoneId: string;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  city: string;
  countryCode: string;
  contactEmail: string | null;
  contactPhone: string | null;
  visitInstructions: string | null;
}

export interface PublicOrganizationProfile extends OrganizationProfile {
  locations: PublicLocation[];
}

export interface StaffLocationAssignment {
  locationId: string;
  locationName: string;
}

export interface OrganizationStaffMember {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  locations: StaffLocationAssignment[];
}

export interface LocationReadiness {
  locationId: string;
  locationName: string;
  activeServiceCount: number;
  assignedEmployeeCount: number;
  eligibleEmployeeCount: number;
  scheduledEmployeeCount: number;
  bookableEmployeeCount: number;
  isBookingReady: boolean;
  missingRequirements: string[];
}

/**
 * Behörigheten en inbjudan delar ut. Servern avgör om den som bjuder in får
 * dela ut den, och en inbjudan sänker aldrig en behörighet någon redan har.
 * Utelämnas fältet blir det Employee.
 */
export type StaffInvitationRole = "Employee" | "OrganizationAdministrator";

export interface InviteStaffRequest {
  locationId: string;
  firstName: string;
  lastName: string;
  email: string;
  role?: StaffInvitationRole;
}

export interface StaffInvitationResult {
  emailSent: boolean;
}

/**
 * Body för skapa/uppdatera behandling. duration är en .NET TimeSpan-sträng
 * ("HH:mm:ss"). imageUrl ignoreras av API:et (bilden hanteras via
 * uploadServiceImage) men fältet ingår i DTO-kontraktet — skicka "".
 */
export interface ServiceInput {
  name: string;
  description: string;
  duration: string;
  price: number;
  imageUrl: string;
}

export interface Category {
  name: string;
}

export interface CategoryWithServices {
  id: string;
  name: string;
  services: Service[];
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

export interface DaySlots {
  date: string;
  availableSlots: TimeSlot[];
}

export interface BookingRequest {
  userId: string;
  serviceId: string;
  employeeId: string;
  startTime: string;
  endTime: string;
  /** Stripe payment-method-id från sparat kort (betala på plats/kort-på-fil). */
  paymentMethodId?: string;
  setupIntentId?: string;
  /** Stripe PaymentIntent-id om kunden betalade hela priset online. */
  paymentIntentId?: string;
}

export interface EmployeeSchedule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
}

export interface WorkDay {
  date: string;      // "yyyy-MM-dd"
  startTime: string; // "HH:mm:ss"
  endTime: string;   // "HH:mm:ss"
  breakStart?: string | null;
  breakEnd?: string | null;
}

/**
 * En arbetsdag som den visas för den som schemalägger: med salongen dagen
 * ligger på. Schemavyn visar personens alla dagar oavsett salong, och utan
 * namnet ser en dag på en annan salong ut som en dag här.
 *
 * Skrivvägen ({@link WorkDay}) bär den inte — vilken salong en dag hör till
 * avgörs av var man arbetar, aldrig av det gränssnittet skickar.
 */
export interface ScheduledWorkDay extends WorkDay {
  locationName: string;
  /** Om dagen ligger på salongen man arbetar i just nu. Servern avgör det. */
  isAtCurrentLocation: boolean;
}

export interface SetWorkDaysRequest {
  from: string;          // "yyyy-MM-dd"
  to: string;            // "yyyy-MM-dd"
  workDays: WorkDay[];
}

export interface GenerateWorkDaysRequest {
  from: string; // "yyyy-MM-dd"
  to: string;   // "yyyy-MM-dd"
}

export interface BookingResponse {
  locationId?: string;
  locationName?: string;
  locationSlug?: string;
  id: string;
  userId?: string | null;
  customerRecordId?: string | null;
  serviceId: string;
  startTime: string;
  endTime: string;
  employeeId?: string;
  conversationId?: string;
  isChatOpen?: boolean;
  status?: string;
  source?: "CustomerOnline" | "StaffAssisted" | "WalkIn" | "GuestOnline" | string;
  // Kort-på-fil-status
  hasSavedCard?: boolean;
  cardBrand?: string;
  cardLast4?: string;
  // Onlinebetalning: "None" | "PaidInFull" | "Refunded"
  paymentStatus?: string;
  amountPaid?: number;
  // Flat strings
  employeeName?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhoneNumber?: string;
  serviceName?: string;
  // Nested objects populated from BE
  user?: { firstName?: string; lastName?: string; email?: string };
  employee?: { firstName?: string; lastName?: string; email?: string };
  service?: { id: string; name: string; description?: string; duration?: string; price?: number };
}

/** Gästbokning (ADR 0022). Telefon är frivillig och räknas inte som verifierad. */
export interface GuestContact {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
}

export interface GuestBookingSession {
  sessionId: string;
  maskedEmail: string;
  codeExpiresAtUtc: string;
  sessionExpiresAtUtc: string;
  attemptsRemaining: number;
}

export interface GuestVerificationResult {
  sessionId: string;
  sessionExpiresAtUtc: string;
}

/** Publik vy av en bokning: inga interna ID:n och inga kunduppgifter. */
export interface GuestBooking {
  serviceName: string;
  employeeName?: string | null;
  startTime: string;
  endTime: string;
  price: number;
  status: string;
  canCancel: boolean;
}

export interface GuestBookingCreated {
  booking: GuestBooking;
  managementLinkSent: boolean;
}

/**
 * Om kontot kan kopplas till klinikens kundpost (ADR 0022). Innehåller
 * medvetet inga uppgifter om posten i sig.
 */
export interface CustomerRecordLinkStatus {
  isLinked: boolean;
  canLink: boolean;
  requiresClinicAssistance: boolean;
  requiresConfirmedEmail: boolean;
}

/**
 * Klinikens Stripe-koppling (ADR 0005). Innehåller inget Stripe äger —
 * bank- och ägaruppgifter finns bara hos Stripe.
 */
export interface MerchantAccountStatus {
  isConnected: boolean;
  canAcceptPayments: boolean;
  awaitingStripeReview: boolean;
  payoutsEnabled: boolean;
  isDisabled: boolean;
  dashboardUrl?: string | null;
}

export interface MerchantOnboardingLink {
  onboardingUrl: string;
}

export interface ReceptionCustomer {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phoneNumber?: string | null;
  hasLinkedAccount: boolean;
}

export interface CreateReceptionCustomerRequest {
  firstName: string;
  lastName: string;
  email?: string;
  phoneNumber?: string;
}

export interface CreateReceptionBookingRequest {
  customerRecordId: string;
  serviceId: string;
  employeeId: string;
  startTime: string;
  source: "StaffAssisted" | "WalkIn";
}

export type ReceptionWorkflowStatus =
  | "Active"
  | "Arrived"
  | "InProgress"
  | "Completed";

export interface BookingsReportRow {
  startTime: string;
  serviceName: string;
  price: number;
  customerName: string;
  employeeName: string;
  isCancelled: boolean;
  isNoShow: boolean;
}

export interface BookingsReportServiceLine {
  serviceName: string;
  count: number;
  revenue: number;
}

export interface BookingsReport {
  from: string;
  to: string;
  totalBookings: number;
  totalRevenue: number;
  amountCollected: number;
  cancelledBookings: number;
  noShowBookings: number;
  perService: BookingsReportServiceLine[];
  rows: BookingsReportRow[];
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
}

export interface UpdatePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChatMessage {
  id?: string;
  conversationId: string;
  senderId: string;
  content: string;
  sentAt: string;
  readAt?: string;
}

export interface BookingChatMeta {
  startTime: string;
  endTime: string;
  status?: string;
  isChatOpen?: boolean;
}

export interface Employee {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
}

export interface EmployeeAbsence {
  id: string;
  from: string; // "yyyy-MM-dd", inclusive
  to: string;   // "yyyy-MM-dd", inclusive
}

export interface SetEmployeeAbsenceRequest {
  from: string;
  to: string;
}

export enum NotificationType {
  BookingReminder = 0,
  BookingConfirmation = 1,
  BookingCancellation = 2,
  BookingUpdated = 3,
  MessageReceived = 4,
  NoShowFeeCharged = 5,
  PaymentFailed = 6,
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
  type: NotificationType;
  bookingId?: string;
  userId: string;
  conversationId?: string;
}
