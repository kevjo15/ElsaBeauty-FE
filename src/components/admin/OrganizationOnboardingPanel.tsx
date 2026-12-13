import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  CircleAlert,
  ClipboardCheck,
  ListTodo,
  MapPin,
  Scissors,
  Users,
} from "lucide-react";
import type {
  BusinessContext,
  LocationReadiness,
  ManagedLocation,
  OrganizationStaffMember,
} from "@/services/api/types";

interface OrganizationOnboardingPanelProps {
  businessContext: BusinessContext | null;
  locations: ManagedLocation[];
  staff: OrganizationStaffMember[];
  readiness: Record<string, LocationReadiness>;
}

const statusClass = {
  complete: "border-success/40 bg-success/10 text-success",
  attention: "border-warning/40 bg-warning/10 text-warning",
} as const;

type StepStatus = keyof typeof statusClass;

interface NextAction {
  title: string;
  description: string;
  label?: string;
  to?: string;
  hash?: string;
}

function StatusBadge({ status, label }: { status: StepStatus; label: string }) {
  return (
    <span className={`badge border ${statusClass[status]}`}>
      {status === "complete" ? (
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

export default function OrganizationOnboardingPanel({
  businessContext,
  locations,
  staff,
  readiness,
}: OrganizationOnboardingPanelProps) {
  const readinessRows = Object.values(readiness);
  const activeLocationCount = locations.filter((location) => location.isActive).length;
  const readyLocationCount = readinessRows.filter((row) => row.isBookingReady).length;
  const organizationServiceCount = readinessRows.reduce(
    (highest, row) => Math.max(highest, row.activeServiceCount),
    0
  );
  const hasLocation = locations.length > 0;
  const hasStaff = staff.length > 0;
  const allKnownLocationsReady =
    hasLocation && readinessRows.length === locations.length && readyLocationCount === locations.length;
  const rowsMissing = (requirement: string) =>
    readinessRows.filter((row) => row.missingRequirements.includes(requirement));
  const locationSummary = (rows: LocationReadiness[]) => {
    const names = rows.map((row) => row.locationName);
    if (names.length === 0) return "den berörda platsen";
    if (names.length === 1) return names[0];
    return `${names.slice(0, 2).join(" och ")}${names.length > 2 ? ` samt ${names.length - 2} till` : ""}`;
  };

  const activeServiceMissing = rowsMissing("active_service");
  const assignmentMissing = rowsMissing("assigned_employee");
  const eligibilityMissing = rowsMissing("service_eligibility");
  const workDayMissing = rowsMissing("future_work_day");
  const knownRequirements = new Set([
    "active_service",
    "assigned_employee",
    "service_eligibility",
    "future_work_day",
  ]);
  const hasUnknownRequirement = readinessRows.some((row) =>
    row.missingRequirements.some((requirement) => !knownRequirements.has(requirement))
  );

  let nextAction: NextAction;
  if (!hasLocation) {
    nextAction = {
      title: "Skapa verksamhetens första plats",
      description: "Lägg till salongen eller kliniken där kunderna ska kunna boka.",
      label: "Lägg till plats",
      hash: "#create-location",
    };
  } else if (activeServiceMissing.length > 0 || organizationServiceCount === 0) {
    nextAction = {
      title: "Lägg till en aktiv tjänst",
      description: `Tjänster saknas för ${locationSummary(activeServiceMissing)}.`,
      label: "Gå till Tjänster",
      to: "/admin/services",
    };
  } else if (!hasStaff) {
    nextAction = {
      title: "Bjud in personal",
      description: "Medarbetaren visas här efter att inbjudan har godkänts.",
      label: "Bjud in medarbetare",
      hash: "#invite-staff",
    };
  } else if (assignmentMissing.length > 0) {
    nextAction = {
      title: "Placera personal på plats",
      description: `Ingen medarbetare är tillagd på ${locationSummary(assignmentMissing)}.`,
      label: "Hantera placeringar",
      hash: "#locations-heading",
    };
  } else if (eligibilityMissing.length > 0) {
    nextAction = {
      title: "Välj behandlingar för personalen",
      description: `Personal på ${locationSummary(eligibilityMissing)} behöver kopplas till minst en tjänst.`,
      label: "Gå till Personal",
      to: "/admin/staff",
    };
  } else if (workDayMissing.length > 0) {
    nextAction = {
      title: "Planera framtida arbetstid",
      description: `Arbetstid saknas på ${locationSummary(workDayMissing)}.`,
      label: "Gå till Personal",
      to: "/admin/staff",
    };
  } else if (!allKnownLocationsReady || hasUnknownRequirement) {
    nextAction = {
      title: "Kontrollera vad som återstår",
      description: "Något återstår innan platsen kan ta emot bokningar. Se checklistan längre ner.",
      label: "Visa platsstatus",
      hash: "#locations-heading",
    };
  } else {
    nextAction = {
      title: "Allt är klart för bokning",
      description: "Kunder kan boka de tjänster och tider som är tillgängliga.",
    };
  }

  return (
    <section
      className="rounded-lg border border-base-300 bg-base-100 p-5 shadow-sm sm:p-6"
      aria-labelledby="organization-onboarding-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium uppercase tracking-normal text-base-content/70">
            Kom igång
          </p>
          <h2 id="organization-onboarding-heading" className="text-xl font-semibold">
            Gör salongen bokningsklar
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-base-content/70">
            Här ser du vad som är klart och vad som behöver göras innan kunder kan boka hos{" "}
            {businessContext?.organization.name ?? "verksamheten"}.
          </p>
        </div>
        <StatusBadge
          status={allKnownLocationsReady ? "complete" : "attention"}
          label={allKnownLocationsReady ? "Redo för bokning" : "Att göra kvar"}
        />
      </div>

      <div className="mt-5 flex flex-col gap-3 border-y border-base-300 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <ListTodo className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="text-sm font-medium text-base-content/70">Nästa åtgärd</p>
            <h3 className="font-semibold">{nextAction.title}</h3>
            <p className="mt-1 text-sm text-base-content/70">{nextAction.description}</p>
          </div>
        </div>
        {nextAction.label && nextAction.to && (
          <Link className="btn btn-outline btn-sm shrink-0" to={nextAction.to}>
            {nextAction.label}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        {nextAction.label && nextAction.hash && (
          <a className="btn btn-outline btn-sm shrink-0" href={nextAction.hash}>
            {nextAction.label}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-5">
        <article className="rounded-lg border border-base-300 p-4">
          <div className="flex items-center gap-2 font-medium">
            <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
            Verksamhet
          </div>
          <p className="mt-2 text-sm text-base-content/70">
            {businessContext?.organization.name ?? "Företagsuppgifter kunde inte hämtas"}
          </p>
          <div className="mt-3">
            <StatusBadge
              status={businessContext ? "complete" : "attention"}
              label={businessContext ? "Klart" : "Kontrollera"}
            />
          </div>
        </article>

        <article className="rounded-lg border border-base-300 p-4">
          <div className="flex items-center gap-2 font-medium">
            <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
            Platser
          </div>
          <p className="mt-2 text-sm text-base-content/70">
            {activeLocationCount} {activeLocationCount === 1 ? "aktiv plats" : "aktiva platser"}.
          </p>
          <div className="mt-3">
            <StatusBadge
              status={hasLocation ? "complete" : "attention"}
              label={hasLocation ? "Klart" : "Lägg till"}
            />
          </div>
        </article>

        <article className="rounded-lg border border-base-300 p-4">
          <div className="flex items-center gap-2 font-medium">
            <Scissors className="h-4 w-4 text-primary" aria-hidden="true" />
            Tjänster
          </div>
          <p className="mt-2 text-sm text-base-content/70">
            {organizationServiceCount} {organizationServiceCount === 1 ? "aktiv tjänst" : "aktiva tjänster"}.
          </p>
          <div className="mt-3">
            <StatusBadge
              status={organizationServiceCount > 0 ? "complete" : "attention"}
              label={organizationServiceCount > 0 ? "Klart" : "Lägg till"}
            />
          </div>
          <Link className="mt-3 inline-flex text-sm font-medium underline underline-offset-4" to="/admin/services">
            Hantera tjänster
          </Link>
        </article>

        <article className="rounded-lg border border-base-300 p-4">
          <div className="flex items-center gap-2 font-medium">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            Personal
          </div>
          <p className="mt-2 text-sm text-base-content/70">
            {staff.length} medarbetare.
          </p>
          <div className="mt-3">
            <StatusBadge
              status={hasStaff ? "complete" : "attention"}
              label={hasStaff ? "Klart" : "Bjud in"}
            />
          </div>
          <Link className="mt-3 inline-flex text-sm font-medium underline underline-offset-4" to="/admin/staff">
            Hantera personal
          </Link>
        </article>

        <article className="rounded-lg border border-base-300 p-4">
          <div className="flex items-center gap-2 font-medium">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            Tillgänglighet
          </div>
          <p className="mt-2 text-sm text-base-content/70">
            {readyLocationCount} av {locations.length} {locations.length === 1 ? "plats" : "platser"} kan ta emot bokningar.
          </p>
          <div className="mt-3">
            <StatusBadge
              status={allKnownLocationsReady ? "complete" : "attention"}
              label={allKnownLocationsReady ? "Klart" : "Kontrollera"}
            />
          </div>
          <Link className="mt-3 inline-flex text-sm font-medium underline underline-offset-4" to="/admin/staff">
            Hantera arbetstider
          </Link>
        </article>
      </div>

      <div className="mt-5 rounded-lg border border-base-300 p-4">
        <div className="flex items-center gap-2 font-medium">
          <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          Bokningsstatus
        </div>
        <p className="mt-2 text-sm text-base-content/70">
          {readyLocationCount} av {locations.length} {locations.length === 1 ? "plats kan" : "platser kan"} ta emot bokningar.
        </p>
      </div>
    </section>
  );
}
