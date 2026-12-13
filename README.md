# ElsaBeauty-FE

A modern, role-aware single-page application for a beauty clinic — booking, online payments, real-time chat, and notifications.
Built with React 19, TypeScript, and Vite, talking to the [BeautyClinic-BE](https://github.com/Kevjo15/BeautyClinic-BE) API.

Live: [zealous-moss-037161903.2.azurestaticapps.net](https://zealous-moss-037161903.2.azurestaticapps.net)

---

## Highlights

- **Role-based UI** — separate dashboards and routes for customers, employees, and admins
- **Secure auth** — in-memory access token + silent refresh via HttpOnly cookie (no tokens in `localStorage`)
- **Google sign-in** — official Google Identity Services button alongside email + password
- **Online payments (Stripe)** — pay the full price online (card, Google Pay / Apple Pay wallets, **Klarna**, **Amazon Pay**) or pay on-site with a saved card for no-show protection. Redirect methods return through a dedicated page; refunds are issued automatically on timely cancellation
- **Resilient API client** — Axios interceptors with a single-flight refresh queue that retries failed requests after re-auth
- **Real-time** — SignalR for booking-scoped chat and live notifications, auto-reconnect
- **Booking flow** — service selection, employee picker, live availability, payment choice, confirmation
- **Fast route loading** — page-level code splitting keeps customer, employee, and admin views out of the initial JavaScript entry chunk
- **Image handling** — short-lived SAS URLs from the backend with graceful loading/fallback states
- **Theming** — light/dark mode with DaisyUI + Tailwind
- **Type-safe forms** — React Hook Form + Zod validation

---

## Tech Stack

| Concern | Choice |
|---------|--------|
| Framework | React 19 + TypeScript |
| Build tool | Vite 6 |
| Routing | React Router 7 |
| Styling | Tailwind CSS 4 + DaisyUI 5 |
| HTTP | Axios (with refresh interceptors) |
| Payments | `@stripe/stripe-js` + `@stripe/react-stripe-js` (Payment Element) |
| Auth (social) | Google Identity Services |
| Real-time | `@microsoft/signalr` |
| Forms | React Hook Form + Zod |
| Tests | Vitest + React Testing Library + Playwright |
| Auth decoding | `jwt-decode` |
| Dates | `date-fns` + `react-day-picker` |
| Notifications (toast) | `sonner` |
| Icons | `lucide-react` |
| Hosting | Azure Static Web Apps |

---

## Architecture

```
src/
├── pages/              Route-level views
│   ├── HomePage, LoginPage, RegisterPage
│   ├── ForgotPasswordPage, ResetPasswordPage, ConfirmEmailPage
│   ├── CustomerDashboard, EmployeeDashboard, AdminDashboard
│   ├── ServicesPage, ServiceDetailsPage
│   ├── BookingPage, BookingConfirmationPage, PaymentReturnPage, BookingsHistoryPage
│   ├── ChatPage, ProfilePage
│   ├── PrivacyPolicyPage, TermsPage, NotFoundPage
├── components/         Reusable UI
│   ├── booking/        Selectors, summary, PaymentChoiceModal (Stripe Elements)
│   ├── landing/        Hero, AboutElsa, WhyChoose, CallToAction
│   ├── schedule/       Schedule calendar, absences and eligibility
│   ├── layout/         Layouts, footer, nav
│   ├── ImageWithFallback, NotificationCenter, BookingChat, ...
├── contexts/           SignalRContext, ChatStateContext
├── hooks/              Data + behavior hooks (useServices, useTimeSlots, useSignalRChat, ...)
├── services/
│   ├── api/            Axios instance, auth, endpoint modules, token store
│   └── chat/           Chat/booking resolution helpers
└── App.tsx             Provider composition + route table
```

### Provider Composition

The app wraps everything in a deliberate provider order:

```
Router
 └─ BrandProvider
     └─ AuthProvider
         └─ BusinessContextProvider
             └─ SignalRProvider
                 └─ ChatStateProvider
                     └─ ThemeProvider
```

SignalR connections only start once auth is resolved, so hubs always connect with a valid token.

### Routing

Public routes include the home, authentication, treatment catalogue/detail, privacy and terms pages.
Customers and guests can book at `/bookings` or `/salonger/:locationSlug/boka`. Guests verify their email and manage a booking through a private link to `/boka/hantera`. Account dashboards, booking history, payment return, chat and profile require login. The API checks permissions for the active clinic and location.

---

## Authentication

The frontend pairs with the backend's JWT + refresh-token design:

- **Access token** lives in memory (a module-level token store) — never in `localStorage`, reducing XSS exposure.
- **Refresh token** is an HttpOnly cookie the browser sends automatically (`withCredentials: true`).
- **On app load**, `AuthProvider` calls the refresh endpoint to silently restore the session from the cookie.
- **On 401**, the Axios response interceptor refreshes the token and retries the original request.

### Single-flight refresh queue

When several requests 401 at once, only **one** refresh call fires. The rest queue up and replay with the new token once refresh resolves — no thundering herd, no duplicate refreshes:

```
Request A → 401 ─┐
Request B → 401 ─┼─→ one refresh call → all retried with new token
Request C → 401 ─┘
```

A rejected session (401 or 403 during refresh) expires authentication. A temporary network failure allows a later retry.

---

## Real-time (SignalR)

Two hubs, managed centrally in `SignalRContext`:

- **Chat hub** — booking-scoped messaging between a customer and their assigned employee
- **Notification hub** — booking confirmations, reminders, and unread counts

Connections authenticate via the access token, track status (`connecting` / `connected` / `reconnecting`), and auto-reconnect. Unread state is derived in `ChatStateContext` and surfaced in the `NotificationCenter`.

---

## Getting Started

### Prerequisites

- Node.js 22.12+ (22.x), 24.x or 26+. CI uses Node 24.
- The [backend](https://github.com/Kevjo15/BeautyClinic-BE) running locally (default `http://localhost:5011`)

### 1. Install

```bash
npm ci
```

### 2. Configure environment

Create a `.env` file in the project root:

```bash
VITE_TENANT_SLUG=elsa-beauty
VITE_ORGANIZATION_SLUG=elsa-beauty
VITE_API_BASE_URL=/api
VITE_SIGNALR_BASE_URL=http://localhost:5011
VITE_LOCAL_API_PROXY_TARGET=http://localhost:5011

# Optional — feature-gated. Leave blank to hide the related UI.
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_GOOGLE_CLIENT_ID=...apps.googleusercontent.com
```

| Variable | Purpose |
|----------|---------|
| `VITE_TENANT_SLUG`, `VITE_ORGANIZATION_SLUG` | Public profile identifiers. Match the API deployment slugs. |
| `VITE_API_BASE_URL` | Base path for REST calls (proxied to backend in dev) |
| `VITE_SIGNALR_BASE_URL` | Optional SignalR hub origin; defaults to the API/current origin |
| `VITE_LOCAL_API_PROXY_TARGET` | Optional Vite-only target for local REST and SignalR proxying |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (public). Blank → payment step is hidden and bookings are made without a card |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID. Blank → the Google sign-in button is hidden |

Both feature keys are optional: the app degrades gracefully when they're absent.
The browser loads public treatment photos directly. For private images the API supplies short-lived, read-only SAS URLs.

### 3. Run

```bash
npm run dev
```

App runs at `http://localhost:5173`.

### 4. Build

```bash
npm run build      # type-check + production build
npm run preview    # preview the production build
npm run lint       # ESLint
npm test           # component, contract and validation tests
npm run test:e2e   # mocked Chromium smoke and accessibility tests
```

---

### 5. Check the real API locally

Run `npm run test:e2e:integration` with the API on `http://localhost:5012`, a dedicated local test database and the demo organization `Elsa Beauty` with location `Huvudsalong`. Leave port 5173 free for Playwright. The booking mutation test also requires `E2E_ALLOW_BUSINESS_MUTATIONS=true` and `E2E_DISPOSABLE_DATABASE_NAME` matching the actual disposable API database with prefix `ElsaBeautyBrowserMutation_`. Verify the API connection before enabling writes.

## Deployment

Hosted on **Azure Static Web Apps** via GitHub Actions. The workflow injects production `VITE_*` values from repository variables at build time. A push to `Development` triggers deployment. A pull request targeting `Development` can publish a preview. Coordinate release with the matching backend and database transition.
