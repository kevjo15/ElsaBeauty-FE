import { lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/components/theme-provider";
import { SignalRProvider } from "@/contexts/SignalRContext";
import { ChatStateProvider } from "@/contexts/ChatStateContext";
import ProtectedRoute from "@/components/Protected-route";
import CustomersAndGuestsOnly from "@/components/CustomersAndGuestsOnly";
import ScrollToTop from "@/components/ScrollToTop";
import RouteMetadata from "@/components/RouteMetadata";
import { AuthProvider } from "@/services/api/authContext";
import { BusinessContextProvider } from "@/contexts/BusinessContextContext";
import { BrandProvider } from "@/contexts/BrandContext";

const LoginPage = lazy(() => import("@/pages/LoginPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));
const ConfirmEmailPage = lazy(() => import("@/pages/ConfirmEmailPage"));
const AcceptStaffInvitationPage = lazy(() => import("@/pages/AcceptStaffInvitationPage"));
const HomePage = lazy(() => import("@/pages/HomePage"));
const PrivacyPolicyPage = lazy(() => import("@/pages/PrivacyPolicyPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const BookingPage = lazy(() => import("@/pages/BookingPage"));
const BookingConfirmationPage = lazy(() => import("@/pages/BookingConfirmationPage"));
const PaymentReturnPage = lazy(() => import("@/pages/PaymentReturnPage"));
const ServicesPage = lazy(() => import("@/pages/ServicesPage"));
const ServiceDetailsPage = lazy(() => import("@/pages/ServiceDetailsPage"));
const BookingsHistoryPage = lazy(() => import("@/pages/BookingsHistoryPage"));
const EmployeeDashboard = lazy(() => import("@/pages/EmployeeDashboard"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));
const ChatPage = lazy(() => import("@/pages/ChatPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const CustomerDashboard = lazy(() => import("@/pages/CustomerDashboard"));
const ManageBookingPage = lazy(() => import("@/pages/ManageBookingPage"));
const LocationPage = lazy(() => import("@/pages/LocationPage"));

const RouteLoading = () => (
  <div role="status" aria-live="polite" className="flex min-h-[50vh] items-center justify-center gap-3">
    <h1 className="sr-only">Laddar sidan</h1>
    <span className="loading loading-spinner text-primary" aria-hidden="true" />
    <span>Laddar sidan...</span>
  </div>
);

function App() {
  return (
    <Router>
      <BrandProvider>
      <AuthProvider>
        <BusinessContextProvider>
        <SignalRProvider>
        <ChatStateProvider>
        <ThemeProvider>
          <Toaster position="top-right" richColors />
          <ScrollToTop />
          <RouteMetadata />
          <Suspense fallback={<RouteLoading />}>
            <Routes>
            {/* Publika routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/confirm-email" element={<ConfirmEmailPage />} />
            <Route path="/accept-staff-invitation" element={<AcceptStaffInvitationPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/service/:id" element={<ServiceDetailsPage />} />
            {/* Salongerna bor i sin egen del av adressrymden. Prefixet gör att
                en sida som läggs till senare aldrig kan ta över en salongs
                adress — se LocationSlug i backend för hela resonemanget. */}
            <Route path="/salonger/:locationSlug" element={<LocationPage />} />
            <Route path="/salonger/:locationSlug/boka" element={<CustomersAndGuestsOnly><BookingPage /></CustomersAndGuestsOnly>} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            {/* Skyddade routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute customersOnly>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            {/* ADR 0022: bokningen ligger före inloggning. Inloggade kunder
                behåller sitt befintliga flöde inuti samma sida.

                Gäster ska in, personal inte: en behandlare som bokade här blev
                sin egen kund och kunde välja sig själv som behandlare.
                Personal bokar åt kunder via receptionens flöde. */}
            <Route path="/bookings" element={<CustomersAndGuestsOnly><BookingPage /></CustomersAndGuestsOnly>} />
            <Route path="/boka/hantera" element={<ManageBookingPage />} />
            <Route
              path="/booking-confirmation/:bookingId?"
              element={
                <ProtectedRoute>
                  <BookingConfirmationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment-return"
              element={
                <ProtectedRoute>
                  <PaymentReturnPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/history"
              element={
                <ProtectedRoute customersOnly>
                  <BookingsHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee"
              element={
                <ProtectedRoute>
                  <EmployeeDashboard section="overview" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/bookings"
              element={
                <ProtectedRoute>
                  <EmployeeDashboard section="bookings" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/schedule"
              element={
                <ProtectedRoute>
                  <EmployeeDashboard section="schedule" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="overview" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="bookings" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="staff" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/locations"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="locations" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="services" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/betalningar"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="payments" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/handelselogg"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="audit" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute>
                  <AdminDashboard section="reports" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat/:bookingId"
              element={
                <ProtectedRoute>
                  <ChatPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            {/* Redirect /home till /dashboard för bakåtkompatibilitet */}
            <Route path="/home" element={<Navigate to="/dashboard" replace />} />

            {/* Okända adresser */}
            <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ThemeProvider>
        </ChatStateProvider>
        </SignalRProvider>
        </BusinessContextProvider>
      </AuthProvider>
      </BrandProvider>
    </Router>
  );
}

export default App;
