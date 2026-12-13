import React, { useCallback, useState, useEffect, useRef } from "react";
import { useAuth } from "@/services/api/authContext";
import { useBrand } from "@/contexts/BrandContext";
import LocationChoice from "@/components/booking/LocationChoice";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import MainLayout from "@/components/layout/main-layout";
import PublicLayout from "@/components/layout/public-layout";
import { format } from "date-fns";
import { sv } from "date-fns/locale";
import {
  createBooking,
  type Service,
  type TimeSlot,
  type BookingRequest,
} from "@/services/api";
import ServiceSelector from "@/components/booking/ServiceSelector";
import EmployeeSelector from "@/components/booking/EmployeeSelector";
import TimeSlotSelector from "@/components/booking/TimeSlotSelector";
import BookingSummary from "@/components/booking/BookingSummary";
import DateSelector from "@/components/booking/DateSelector";
import BookingConfirmationModal from "@/components/booking/BookingConfirmationModal";
import GuestContactStep from "@/components/booking/GuestContactStep";
import GuestVerificationStep from "@/components/booking/GuestVerificationStep";
import {
  completeGuestBooking,
  getPublicBookableEmployees,
  startGuestBookingSession,
  verifyGuestBookingSession,
} from "@/services/api/guestBookingAPI";
import type {
  GuestBookingCreated,
  GuestBookingSession,
  GuestContact,
} from "@/services/api/types";
import PaymentChoiceModal, {
  type PaymentChoiceResult,
} from "@/components/booking/PaymentChoiceModal";
import { isStripeEnabled } from "@/services/stripe";
import { useServices } from "@/hooks/useServices";
import { useTimeSlots } from "@/hooks/useTimeSlots";
import { CheckCircle2, Clock, X } from "lucide-react";
import { isPast, startOfDay } from "date-fns";
import { getEmployees } from "@/services/api/userAPI";
import type { Employee } from "@/services/api/types";

interface ApiError {
  response?: {
    data?: string | { error?: string };
  };
}

const extractErrorMessage = (error: unknown): string => {
  const apiError = error as ApiError;
  const data = apiError?.response?.data;
  if (typeof data === "string" && data.length > 0) return data;
  if (typeof data === "object" && data?.error) return data.error;
  return "Misslyckades med att skapa bokning. Försök igen.";
};

const BOOKING_STORAGE_KEY = "elsabeauty_booking_draft";
const DRAFT_MAX_AGE_HOURS = 24;

interface BookingDraft {
  serviceId?: string;
  serviceName?: string;
  employeeId?: string;
  date?: string;
  step: number;
  savedAt: number;
}

const saveBookingDraft = (draft: BookingDraft) => {
  try {
    sessionStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // sessionStorage might be unavailable
  }
};

const loadBookingDraft = (): BookingDraft | null => {
  try {
    const saved = sessionStorage.getItem(BOOKING_STORAGE_KEY);
    if (saved) return JSON.parse(saved) as BookingDraft;
  } catch {
    // sessionStorage might be unavailable
  }
  return null;
};

const clearBookingDraft = () => {
  try {
    sessionStorage.removeItem(BOOKING_STORAGE_KEY);
  } catch {
    // sessionStorage might be unavailable
  }
};

const isDraftValid = (draft: BookingDraft): boolean => {
  const ageInHours = (Date.now() - draft.savedAt) / (1000 * 60 * 60);
  if (ageInHours > DRAFT_MAX_AGE_HOURS) return false;
  if (draft.date) {
    const draftDate = startOfDay(new Date(draft.date));
    if (isPast(draftDate) && draftDate < startOfDay(new Date())) return false;
  }
  return true;
};

const selectionSteps = [
  { id: 1, label: "Välj behandling" },
  { id: 2, label: "Välj medarbetare" },
  { id: 3, label: "Välj datum" },
  { id: 4, label: "Välj tid" },
];

// Utan konto tillkommer kontakt- och kodstegen. Inloggade behåller exakt de
// fyra steg som funnits sedan tidigare.
const guestSteps = [
  { id: 5, label: "Dina uppgifter" },
  { id: 6, label: "Bekräfta e-post" },
];

/**
 * Salongen väljs innan de numrerade stegen, men den ÄR ett val kunden gjort.
 * Utan den i indikatorn står det "steg 1 av 4: välj behandling" efter att hon
 * redan valt något — indikatorn ljuger om hur långt hon kommit.
 *
 * Den får id 0 och är därför alltid avklarad: man kan inte stå på den och
 * samtidigt vara inne i flödet, eftersom salongen bor i adressen.
 */
const LOCATION_STEP = { id: 0, label: "Välj salong" };

const GUEST_CONTACT_STEP = 5;
const GUEST_VERIFICATION_STEP = 6;
const GUEST_DONE_STEP = 7;

const BookingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { services, error: servicesError } = useServices();
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const {
    availableSlots,
    loading: timeSlotsLoading,
    error: timeSlotsError,
  } = useTimeSlots(selectedService?.id, selectedEmployee?.id, selectedDate);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [showDraftBanner, setShowDraftBanner] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<BookingDraft | null>(null);
  const draftEmployeeIdRef = useRef<string | null>(null);
  const isGuest = !user;
  const { profile } = useBrand();
  const { locationSlug } = useParams<{ locationSlug: string }>();
  // Salongen tas ur adressen, aldrig ur sidans tillstånd — en omladdning eller
  // en delad länk måste hamna på samma salong.
  const mustChooseLocation = !locationSlug && profile.locations.length > 1;
  // Salongen visas bara när kliniken faktiskt har flera. Med en salong är den
  // en självklarhet som bara tar plats i sammanfattningen.
  const activeLocation =
    profile.locations.length > 1 && locationSlug
      ? profile.locations.find((item) => item.slug === locationSlug) ?? null
      : null;
  const [guestContact, setGuestContact] = useState<GuestContact | null>(null);
  const [guestSession, setGuestSession] = useState<GuestBookingSession | null>(null);
  const [guestSubmitting, setGuestSubmitting] = useState(false);
  const [guestResending, setGuestResending] = useState(false);
  const [guestResult, setGuestResult] = useState<GuestBookingCreated | null>(null);
  const baseSteps = isGuest ? [...selectionSteps, ...guestSteps] : selectionSteps;
  // Salongssteget visas så fort kliniken har flera salonger — även medan
  // kunden står och väljer. Utan det saknade första skärmen indikator helt,
  // och flödet såg ut att börja först efteråt.
  const showLocationStep = profile.locations.length > 1;
  const stepsConfig = showLocationStep ? [LOCATION_STEP, ...baseSteps] : baseSteps;
  const currentStep = mustChooseLocation ? LOCATION_STEP.id : step;
  // Sex steg får inte tvinga fram sidled-scroll på en 320 px-skärm.
  const isCompactSteps = stepsConfig.length > selectionSteps.length;

  const loadEmployees = useCallback(async () => {
    if (!selectedService?.id) {
      setEmployees([]);
      setEmployeesError(null);
      setEmployeesLoading(false);
      return;
    }

    setEmployeesLoading(true);
    setEmployeesError(null);
    try {
      // Utan konto används den publika listan; den inloggade motsvarigheten
      // kräver token och bär personalens e-post.
      const eligibleEmployees = isGuest
        ? await getPublicBookableEmployees(selectedService.id)
        : await getEmployees(selectedService.id);
      setEmployees(eligibleEmployees);
      const draftEmployeeId = draftEmployeeIdRef.current;
      if (draftEmployeeId) {
        setSelectedEmployee(
          eligibleEmployees.find((employee) => employee.id === draftEmployeeId) || null
        );
        draftEmployeeIdRef.current = null;
      } else {
        setSelectedEmployee((current) =>
          current && eligibleEmployees.some((employee) => employee.id === current.id)
            ? current
            : null
        );
      }
    } catch {
      setEmployees([]);
      setEmployeesError("Kunde inte hämta medarbetare.");
    } finally {
      setEmployeesLoading(false);
    }
  }, [selectedService?.id, isGuest]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    if (draftLoaded || services.length === 0) return;

    const navState = location.state as {
      preselectedServiceId?: string;
      startAtStep?: number;
    } | null;

    if (navState?.preselectedServiceId) {
      const pre = services.find((s) => s.id === navState.preselectedServiceId) || null;
      if (pre) {
        setSelectedService(pre);
        setSelectedSlot(null);
        setStep(navState.startAtStep ?? 2);
        clearBookingDraft();
        setDraftLoaded(true);
        return;
      }
    }

    const draft = loadBookingDraft();
    if (draft?.serviceId) {
      if (!isDraftValid(draft)) {
        clearBookingDraft();
        setDraftLoaded(true);
        return;
      }
      const savedService = services.find((s) => s.id === draft.serviceId);
      if (savedService) {
        setPendingDraft({ ...draft, serviceName: savedService.name });
        setShowDraftBanner(true);
      }
    }
    setDraftLoaded(true);
  }, [services, location.state, draftLoaded]);

  const handleContinueDraft = () => {
    if (!pendingDraft) return;
    const savedService = services.find((s) => s.id === pendingDraft.serviceId) || null;
    draftEmployeeIdRef.current = pendingDraft.employeeId ?? null;
    if (savedService) setSelectedService(savedService);
    if (pendingDraft.date) setSelectedDate(new Date(pendingDraft.date));

    // Utkastet återupptar bara valen. Kontakt- och kodstegen bygger på en
    // levande gästsession som inte sparas, så de kan aldrig återupptas.
    if (pendingDraft.step) {
      setStep(Math.min(pendingDraft.step, selectionSteps.length));
    }
    setShowDraftBanner(false);
    setPendingDraft(null);
  };

  const handleStartFresh = () => {
    clearBookingDraft();
    setShowDraftBanner(false);
    setPendingDraft(null);
    setSelectedService(null);
    setSelectedEmployee(null);
    setSelectedDate(undefined);
    setSelectedSlot(null);
    setStep(1);
  };

  useEffect(() => {
    if (!draftLoaded || showDraftBanner) return;
    // En slutförd bokning har inget utkast att återuppta.
    if (step >= GUEST_DONE_STEP) return;
    if (selectedService) {
      const draft: BookingDraft = {
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        employeeId: selectedEmployee?.id,
        date: selectedDate?.toISOString(),
        step: Math.min(step, selectionSteps.length),
        savedAt: Date.now(),
      };
      saveBookingDraft(draft);
    }
  }, [selectedService, selectedEmployee, selectedDate, step, draftLoaded, showDraftBanner]);

  const handleServiceChange = (serviceId: string) => {
    setSelectedService(services.find((s) => s.id === serviceId) || null);
    setSelectedEmployee(null);
    setSelectedSlot(null);
  };

  const handleEmployeeChange = (employee: Employee) => {
    setSelectedEmployee(employee);
    setSelectedSlot(null);
  };

  const handleDateChange = (date: Date | undefined) => {
    setSelectedDate(date);
    setSelectedSlot(null);
  };

  const canNavigateToStep = (targetStep: number) => {
    if (step >= GUEST_DONE_STEP) return false;
    if (targetStep <= 1) return true;
    if (targetStep === 2) return !!selectedService;
    if (targetStep === 3) return !!selectedService && !!selectedEmployee;
    if (targetStep === 4) return !!selectedService && !!selectedEmployee && !!selectedDate;
    if (targetStep === LOCATION_STEP.id) return Boolean(activeLocation);
    if (targetStep === GUEST_CONTACT_STEP) return isGuest && !!selectedSlot;
    if (targetStep === GUEST_VERIFICATION_STEP) return isGuest && !!guestSession;
    return false;
  };

  const handleStepNavigation = (targetStep: number) => {
    if (targetStep === LOCATION_STEP.id) {
      // Salongen bor i adressen, så vägen tillbaka är en navigering — inte ett
      // steg bakåt i sidans tillstånd.
      navigate("/bookings");
      return;
    }

    if (step === targetStep) return;
    if (canNavigateToStep(targetStep)) setStep(targetStep);
  };

  const handleOpenModal = () => {
    if (!selectedService || !selectedEmployee || !selectedDate || !selectedSlot) {
      setBookingError("Vänligen välj behandling, medarbetare, datum och tid.");
      return;
    }
    setBookingError(null);
    // Utan konto samlas kontaktuppgifterna in i stället för att öppna
    // bekräftelserutan direkt. Ingen tid reserveras här.
    if (isGuest) {
      setStep(GUEST_CONTACT_STEP);
      return;
    }
    setIsModalOpen(true);
  };

  // Skapar bokningen. paymentMethodId sätts när kort-på-fil-steget körts.
  const finalizeBooking = async (payment: PaymentChoiceResult = {}): Promise<boolean> => {
    if (!user || !selectedService || !selectedEmployee || !selectedSlot) {
      setBookingError("Vänligen välj behandling, medarbetare, datum och tid.");
      return false;
    }

    setBookingLoading(true);
    setBookingError(null);

    try {
      const bookingData: BookingRequest = {
        userId: user.id,
        serviceId: selectedService.id,
        employeeId: selectedEmployee.id,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        paymentMethodId: payment.paymentMethodId,
        setupIntentId: payment.setupIntentId,
        paymentIntentId: payment.paymentIntentId,
      };

      const bookingResponse = await createBooking(bookingData);
      clearBookingDraft();

      setSelectedService(null);
      setSelectedEmployee(null);
      setSelectedDate(undefined);
      setSelectedSlot(null);
      setIsModalOpen(false);
      setShowCardModal(false);

      navigate(`/booking-confirmation/${bookingResponse?.id || ""}`, {
        state: {
          bookingDetails: {
            locationName: activeLocation?.name,
            service: selectedService,
            employee: selectedEmployee,
            date: selectedDate,
            slot: selectedSlot,
            paymentStatus: bookingResponse?.paymentStatus,
            amountPaid: bookingResponse?.amountPaid,
            hasSavedCard: bookingResponse?.hasSavedCard,
          },
        },
      });
      return true;
    } catch (error: unknown) {
      const msg = extractErrorMessage(error);
      setBookingError(msg);
      // If the slot was taken by someone else, clear it so the user picks a new one
      if (msg.includes("inte längre tillgänglig")) {
        setSelectedSlot(null);
      }
      return false;
    } finally {
      setBookingLoading(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!user || !selectedService || !selectedEmployee || !selectedSlot) {
      setBookingError("Vänligen välj behandling, medarbetare, datum och tid.");
      return;
    }

    // Kort-på-fil: när Stripe är konfigurerat sparas kortet/betalningen först, sedan
    // skapas bokningen. Utan Stripe (ingen publik nyckel) bokas kortlöst — steget hoppas
    // över. Redirect-betalsätt (Klarna) hanteras via PI-metadatan + /payment-return.
    if (isStripeEnabled) {
      setIsModalOpen(false);
      setShowCardModal(true);
      return;
    }

    await finalizeBooking();
  };

  // Startar eller startar om gästsessionen. Servern äger scope, varaktighet och
  // pris; klienten skickar bara valen och kontaktuppgifterna.
  const requestGuestCode = async (contact: GuestContact): Promise<boolean> => {
    if (!selectedService || !selectedEmployee || !selectedSlot) {
      setBookingError("Vänligen välj behandling, medarbetare, datum och tid.");
      return false;
    }

    setBookingError(null);
    try {
      const session = await startGuestBookingSession({
        serviceId: selectedService.id,
        employeeId: selectedEmployee.id,
        startTime: selectedSlot.startTime,
        contact,
      });
      setGuestContact(contact);
      setGuestSession(session);
      return true;
    } catch (error: unknown) {
      const message = extractErrorMessage(error);
      setBookingError(message);
      if (message.includes("inte tillgänglig")) {
        setSelectedSlot(null);
        setStep(4);
      }
      return false;
    }
  };

  const handleGuestContactSubmit = async (contact: GuestContact) => {
    setGuestSubmitting(true);
    const started = await requestGuestCode(contact);
    setGuestSubmitting(false);
    if (started) setStep(GUEST_VERIFICATION_STEP);
  };

  const handleGuestResend = async () => {
    if (!guestContact) return;
    setGuestResending(true);
    await requestGuestCode(guestContact);
    setGuestResending(false);
  };

  const handleGuestVerify = async (code: string) => {
    if (!guestSession) return;

    setGuestSubmitting(true);
    setBookingError(null);
    try {
      await verifyGuestBookingSession(guestSession.sessionId, code);
      const created = await completeGuestBooking(guestSession.sessionId);
      clearBookingDraft();
      setGuestResult(created);
      setStep(GUEST_DONE_STEP);
    } catch (error: unknown) {
      const message = extractErrorMessage(error);
      setBookingError(message);
      // Tiden hann tas av någon annan medan koden var på väg. Kunden stannar i
      // flödet och väljer en ny tid.
      if (message.includes("inte längre tillgänglig")) {
        setSelectedSlot(null);
        setGuestSession(null);
        setStep(4);
      }
    } finally {
      setGuestSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    setGuestResult(null);
    setGuestSession(null);
    setGuestContact(null);
    setSelectedService(null);
    setSelectedEmployee(null);
    setSelectedDate(undefined);
    setSelectedSlot(null);
    setBookingError(null);
    setStep(1);
  };

  const formatTimeSlot = (slot: TimeSlot) =>
    `${format(new Date(slot.startTime), "HH:mm")} - ${format(new Date(slot.endTime), "HH:mm")}`;

  // Besökare utan konto ska inte mötas av den inloggade skalet med avatar,
  // notiser och utloggning. Inloggade behåller exakt samma ram som tidigare.
  const Layout = isGuest ? PublicLayout : MainLayout;

  return (
    <Layout>
      <div className="container mx-auto max-w-4xl px-4 py-6">
        <h1 className="mb-8 text-center text-3xl font-bold">Boka tid</h1>

        {/* Stegindikator */}
        <div className={`mb-12 px-4 sm:px-6 ${isCompactSteps ? "" : "mr-14"}`}>
          <div
            className={`mx-auto flex w-full max-w-3xl items-center justify-between ${
              isCompactSteps ? "gap-1.5 sm:gap-4" : "gap-4 sm:gap-6"
            }`}
          >
            {stepsConfig.map((item, index) => {
              const isActive = currentStep === item.id;
              const isCompleted = currentStep > item.id;
              const isClickable =
                canNavigateToStep(item.id) && currentStep >= item.id && !isActive;
              const circleClasses = [
                isCompactSteps
                  ? "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-all duration-300 sm:h-11 sm:w-11 sm:text-sm"
                  : "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all duration-300 sm:h-11 sm:w-11",
                isActive
                  ? "border-primary bg-primary text-primary-content shadow-lg shadow-primary/30"
                  : isCompleted
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-base-300 bg-base-100 text-base-content/50",
                isClickable ? "cursor-pointer hover:border-primary" : "cursor-default",
              ].join(" ");
              const labelClasses = [
                "mt-3 text-center text-sm font-medium transition-colors",
                isCompactSteps ? "hidden sm:block" : "",
                isActive ? "text-base-content" : isCompleted ? "text-base-content/80" : "text-base-content/70",
              ].join(" ");

              return (
                <React.Fragment key={item.id}>
                  {/* Lika stor andel per steg. Utan basis-0 blev varje steg så
                      brett som sin etikett, och "Välj medarbetare" — den längsta
                      — sköt sin cirkel ur led så raden såg ocentrerad ut. */}
                  <div className="flex min-w-0 flex-1 basis-0 flex-col items-center">
                    <button
                      type="button"
                      onClick={() => handleStepNavigation(item.id)}
                      disabled={!isClickable}
                      aria-label={`Steg ${index + 1}: ${item.label}`}
                      aria-current={isActive ? "step" : undefined}
                      className={circleClasses}
                    >
                      {/* Numret följer positionen, inte id:t. Salongssteget har
                          id 0 för att de fyra ursprungliga stegen inte skulle
                          behöva numreras om i flödeslogiken — men för kunden
                          ska listan läsas 1, 2, 3. */}
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        index + 1
                      )}
                    </button>
                    <span className={labelClasses}>{item.label}</span>
                  </div>
                  {index < stepsConfig.length - 1 && (
                    <div className="flex-1">
                      <div
                        className={`mx-auto mb-8 h-[2px] w-full rounded-full transition-all duration-500 ${
                          currentStep > item.id
                            ? "bg-gradient-to-r from-primary via-primary/70 to-primary/40"
                            : "bg-base-300/60"
                        }`}
                      />
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Har kliniken flera salonger väljs den först. Med en salong renderas
            ingenting här och flödet är exakt som tidigare. */}
        {mustChooseLocation ? (
          <LocationChoice locations={profile.locations} />
        ) : (
        <>
        {showDraftBanner && pendingDraft && (
          <div className="mb-6 alert bg-primary/10 border border-primary/20">
            <Clock className="h-5 w-5 text-primary" />
            <div className="flex-1">
              <p className="font-medium">Du har en påbörjad bokning</p>
              <p className="text-sm text-base-content/70">
                {pendingDraft.serviceName}
                {pendingDraft.date && (
                  <> • {format(new Date(pendingDraft.date), "d MMMM", { locale: sv })}</>
                )}
              </p>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-ghost btn-sm" onClick={handleStartFresh}>
                Börja om
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleContinueDraft}>
                Fortsätt
              </button>
            </div>
            <button className="btn btn-ghost btn-sm btn-circle" onClick={handleStartFresh} aria-label="Stäng">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-6">
          <div className="min-w-0">
          {step === 1 && (
            <>
              <ServiceSelector
                services={services}
                selectedService={selectedService}
                onServiceChange={handleServiceChange}
                title="Välj din behandling"
              />
              <div className="mt-4 flex justify-between">
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    clearBookingDraft();
                    navigate(isGuest ? "/" : "/dashboard");
                  }}
                >
                  Avbryt
                </button>
                <button className="btn btn-primary" onClick={() => setStep(2)} disabled={!selectedService}>
                  Nästa
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <EmployeeSelector
                employees={employees}
                selectedEmployee={selectedEmployee}
                onEmployeeChange={handleEmployeeChange}
                loading={employeesLoading}
                title="Välj medarbetare"
              />
              <div className="mt-4 flex justify-between">
                <button className="btn btn-ghost" onClick={() => setStep(1)}>Tillbaka</button>
                <button className="btn btn-primary" onClick={() => setStep(3)} disabled={!selectedEmployee}>
                  Nästa
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <DateSelector
                selectedDate={selectedDate}
                onDateChange={handleDateChange}
                disabled={!selectedService}
                title="Välj datum"
                selectedService={selectedService}
              />
              <div className="mt-4 flex justify-between">
                <button className="btn btn-ghost" onClick={() => setStep(2)}>Tillbaka</button>
                <button className="btn btn-primary" onClick={() => setStep(4)} disabled={!selectedDate}>
                  Nästa
                </button>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <TimeSlotSelector
                loading={timeSlotsLoading}
                selectedService={!!selectedService}
                selectedDate={!!selectedDate}
                availableSlots={availableSlots}
                selectedSlot={selectedSlot}
                onSlotSelect={setSelectedSlot}
                formatTimeSlot={formatTimeSlot}
                title="Välj tid"
                subtitle={
                  selectedDate
                    ? `Lediga tider för ${format(selectedDate, "EEEE d MMMM yyyy", { locale: sv })}`
                    : ""
                }
              />
              <div className="mt-4 flex justify-between">
                <button className="btn btn-ghost" onClick={() => setStep(3)}>Tillbaka</button>
                <button
                  className="btn btn-primary"
                  onClick={handleOpenModal}
                  disabled={!selectedSlot || bookingLoading}
                >
                  {bookingLoading ? (
                    <><span aria-hidden="true" className="loading loading-spinner mr-2" />Bekräftar...</>
                  ) : (
                    "Bekräfta bokning"
                  )}
                </button>
              </div>
            </>
          )}

          {isGuest && step === GUEST_CONTACT_STEP && (
            <GuestContactStep
              initialContact={guestContact}
              submitting={guestSubmitting}
              onSubmit={(contact) => void handleGuestContactSubmit(contact)}
              onBack={() => setStep(4)}
            />
          )}

          {isGuest && step === GUEST_VERIFICATION_STEP && guestSession && (
            <GuestVerificationStep
              maskedEmail={guestSession.maskedEmail}
              submitting={guestSubmitting}
              resending={guestResending}
              onVerify={(code) => void handleGuestVerify(code)}
              onResend={() => void handleGuestResend()}
              onBack={() => setStep(GUEST_CONTACT_STEP)}
            />
          )}

          {isGuest && step === GUEST_DONE_STEP && guestResult && (
            <section
              aria-labelledby="guest-booking-done-heading"
              className="card bg-base-100 shadow-sm"
            >
              <div className="card-body gap-4">
                <h2
                  id="guest-booking-done-heading"
                  tabIndex={-1}
                  ref={(node) => node?.focus()}
                  className="card-title text-xl outline-none"
                >
                  Din tid är bokad
                </h2>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-base-content/70">Behandling</dt>
                    <dd className="font-medium">{guestResult.booking.serviceName}</dd>
                  </div>
                  {guestResult.booking.employeeName && (
                    <div>
                      <dt className="text-base-content/70">Hos</dt>
                      <dd className="font-medium">{guestResult.booking.employeeName}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-base-content/70">Tid</dt>
                    <dd className="font-medium">
                      {format(
                        new Date(guestResult.booking.startTime),
                        "EEEE d MMMM yyyy 'kl.' HH:mm",
                        { locale: sv }
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-base-content/70">Pris</dt>
                    <dd className="font-medium">{guestResult.booking.price} kr</dd>
                  </div>
                </dl>
                <p className="text-sm text-base-content/70">
                  {guestResult.managementLinkSent
                    ? "Vi har mejlat en personlig länk där du kan se och avboka just den här tiden. Spara mejlet."
                    : "Vi kunde inte skicka bekräftelsemejlet. Din tid är bokad — kontakta oss så hjälper vi dig med din bokning."}
                </p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="btn btn-primary" onClick={handleBookAnother}>
                    Boka en tid till
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => navigate("/register")}
                  >
                    Skapa konto
                  </button>
                </div>
                <p className="text-sm text-base-content/70">
                  Ett konto är frivilligt. Med konto samlas dina bokningar på ett
                  ställe och du kan chatta med oss.
                </p>
              </div>
            </section>
          )}
        </div>

        {(servicesError || employeesError || timeSlotsError || bookingError) && (
          <div role="alert" className="alert alert-error mt-6 flex-wrap">
            <h3 className="font-bold">Fel</h3>
            <p>{servicesError || employeesError || timeSlotsError || bookingError}</p>
            {employeesError && (
              <button type="button" className="btn btn-sm" onClick={() => void loadEmployees()}>
                Försök igen
              </button>
            )}
          </div>
        )}

        <BookingConfirmationModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onConfirm={handleConfirmBooking}
          selectedService={selectedService}
          selectedEmployee={selectedEmployee}
          selectedDate={selectedDate}
          selectedSlot={selectedSlot}
          loading={bookingLoading}
          formatTimeSlot={formatTimeSlot}
        />

        <PaymentChoiceModal
          isOpen={showCardModal}
          onClose={() => setShowCardModal(false)}
          serviceId={selectedService?.id ?? ""}
          servicePrice={selectedService?.price ?? 0}
          employeeId={selectedEmployee?.id ?? ""}
          startTime={selectedSlot?.startTime ?? ""}
          endTime={selectedSlot?.endTime ?? ""}
          onComplete={(result) => finalizeBooking(result)}
        />
          </div>

          {/* Sammanfattningen följer med genom alla steg och fylls i efter hand.
              Den låg först i en sidokolumn, men den tryckte stegen åt vänster
              och lämnade ett dött fält till höger — sidan slutade vara
              centrerad. Under innehållet, i samma bredd, är den lika synlig. */}
          {/* Egen marginal i stället för att förlita sig på förälderns space-y:
              "Nästa" är en fylld knapp och högre än textknappen bredvid, så den
              nuddade kortet. */}
          {step < GUEST_DONE_STEP && (
            <div className="mt-8">
              <BookingSummary
                selectedLocation={activeLocation}
                selectedService={selectedService}
                selectedEmployee={selectedEmployee}
                selectedDate={selectedDate}
                selectedSlot={selectedSlot}
                formatTimeSlot={formatTimeSlot}
              />
            </div>
          )}
        </>
        )}
      </div>
    </Layout>
  );
};

export default BookingPage;
