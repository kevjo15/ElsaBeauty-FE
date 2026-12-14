import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, ScrollText } from "lucide-react";
import { getAuditLog } from "@/services/api/organizationAdministrationAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { AuditLogEntry, AuditLogPage } from "@/services/api/types";

const PAGE_SIZE = 25;

/**
 * Namnen kommer från servern och är stabila. Saknas ett namn här visas det
 * som det står i stället för att raden döljs — en händelse ska aldrig kunna
 * försvinna ur loggen för att gränssnittet inte känner igen den.
 */
const ACTION_LABELS: Record<string, string> = {
  "booking.created": "Bokning skapad",
  "booking.updated": "Bokning ändrad",
  "booking.employee_assigned": "Medarbetare tilldelad",
  "booking.cancelled": "Bokning avbokad",
  "booking.marked_no_show": "Utebliven kund",
  "booking.workflow_status_changed": "Bokningsstatus ändrad",
  "booking.payment_auto_refunded": "Betalning automatiskt återbetald",
  "customer_record.created": "Kundkort skapat",
  "customer_records.searched": "Sökning bland kunder",
  "customer_record.linked": "Kundkort kopplat till konto",
  "customer_bookings.viewed": "Kunds bokningar visade",
  "guest_booking.session_started": "Bokning utan konto påbörjad",
  "guest_booking.session_verified": "Bokning utan konto bekräftad",
  "guest_booking.verification_failed": "Misslyckad bekräftelse av kod",
  "booking_management_grant.issued": "Länk till bokning skickad",
  "booking_management.access_denied": "Nekad åtkomst till bokning",
  "report.generated": "Rapport visad",
  "report.exported": "Rapport exporterad",
  "account.anonymized": "Konto avidentifierat",
  "schedule.set": "Arbetstider sparade",
  "workdays.set": "Arbetsdagar sparade",
  "workdays.generated": "Arbetsdagar skapade från mall",
  "eligibility.granted": "Behandling tillagd på medarbetare",
  "eligibility.revoked": "Behandling borttagen från medarbetare",
  "absence.set": "Frånvaro registrerad",
  "absence.removed": "Frånvaro borttagen",
  "location.created": "Plats skapad",
  "location.updated": "Plats ändrad",
  "organization.profile_updated": "Verksamhetens uppgifter ändrade",
  "organization.logo_updated": "Logga ändrad",
  "merchant_account.connected": "Betalkonto kopplat",
  "merchant_account.status_changed": "Betalkontots status ändrad",
  "location_membership.granted": "Medarbetare placerad på plats",
  "location_membership.revoked": "Medarbetare borttagen från plats",
  "staff.access_provisioned": "Medarbetare fick inloggning",
  "audit_log.read": "Händelseloggen lästes",
  "audit_log.purged": "Gamla händelser gallrade",
};

/** Urvalet i filtret. Håller sig till det kliniken själv brukar leta efter. */
const FILTER_ACTIONS = [
  "booking.created",
  "booking.updated",
  "booking.cancelled",
  "booking.marked_no_show",
  "report.exported",
  "customer_bookings.viewed",
  "location.updated",
  "organization.profile_updated",
  "merchant_account.status_changed",
  "staff.access_provisioned",
  "audit_log.read",
];

const ACTOR_LABELS: Record<string, string> = {
  User: "Inloggad person",
  Guest: "Kund utan konto",
  System: "Automatiskt",
  Anonymous: "Okänd",
};

const OUTCOME_LABELS: Record<string, string> = {
  Success: "Genomfört",
  Failure: "Misslyckades",
  Denied: "Nekat",
};

const actionLabel = (action: string) => ACTION_LABELS[action] ?? action;

/**
 * Datumfälten är dagar, medan loggen är tidpunkter. Hela den valda dagen ska
 * räknas med, i klinikens egen tid — därför omvandlas dagen här och inte i
 * fältet.
 */
const dayStart = (day: string) => new Date(`${day}T00:00:00`).toISOString().slice(0, 19);
const dayEnd = (day: string) => new Date(`${day}T23:59:59`).toISOString().slice(0, 19);

const occurredAt = (value: string) => {
  const parsed = new Date(value.endsWith("Z") ? value : `${value}Z`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" });
};

/**
 * Detaljerna sparas som text. Kan de inte läsas visas de som de står i stället
 * för att raden ser tom ut.
 */
const describeMetadata = (metadata: string | null): string | null => {
  if (!metadata) return null;
  try {
    const parsed: unknown = JSON.parse(metadata);
    if (!parsed || typeof parsed !== "object") return metadata;
    const pairs = Object.entries(parsed as Record<string, unknown>)
      .filter(([, value]) => value !== null && value !== "")
      .map(([key, value]) => `${key}: ${String(value)}`);
    return pairs.length > 0 ? pairs.join(" · ") : null;
  } catch {
    return metadata;
  }
};

const EntryRow: React.FC<{ entry: AuditLogEntry }> = ({ entry }) => {
  const details = describeMetadata(entry.metadata);
  return (
    <tr>
      <td className="whitespace-nowrap align-top text-sm">{occurredAt(entry.occurredAtUtc)}</td>
      <td className="align-top">
        <span className="font-medium">{actionLabel(entry.action)}</span>
        {details && (
          <span className="mt-1 block break-words text-xs text-base-content/70">{details}</span>
        )}
      </td>
      <td className="align-top text-sm">
        <span className="block">{entry.targetType}</span>
        <span className="block break-all text-xs text-base-content/70">{entry.targetId}</span>
      </td>
      <td className="align-top text-sm">
        <span className="block">{ACTOR_LABELS[entry.actorType] ?? entry.actorType}</span>
        {entry.actorId && (
          <span className="block break-all text-xs text-base-content/70">{entry.actorId}</span>
        )}
      </td>
      <td className="whitespace-nowrap align-top text-sm">
        {OUTCOME_LABELS[entry.outcome] ?? entry.outcome}
      </td>
    </tr>
  );
};

/**
 * Klinikens egen händelselogg (ADR 0011).
 *
 * Skärmen visar bara vad servern lämnar ut: raderna går inte att ändra, och
 * ingenting filtreras bort här som servern skickat med. Loggen bär id:n, inte
 * namn — den som läser ser vad som hände, inte vem personen är.
 */
const AuditLogViewer: React.FC = () => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AuditLogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(
        await getAuditLog({
          from: from ? dayStart(from) : undefined,
          to: to ? dayEnd(to) : undefined,
          action: action || undefined,
          page,
          pageSize: PAGE_SIZE,
        })
      );
    } catch (caught: unknown) {
      setError(getApiErrorMessage(caught, "Kunde inte hämta händelseloggen."));
    } finally {
      setLoading(false);
    }
  }, [from, to, action, page]);

  useEffect(() => {
    void load();
  }, [load]);

  // Ett nytt filter ska visa sin första sida, inte den sida man råkade stå på.
  const changeFilter = (apply: () => void) => {
    apply();
    setPage(1);
  };

  const entries = result?.entries ?? [];
  const total = result?.totalCount ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <section className="space-y-4" aria-labelledby="audit-log-heading">
      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 id="audit-log-heading" className="card-title">
                <ScrollText className="h-5 w-5" aria-hidden="true" />
                Händelselogg
              </h2>
              <p className="max-w-2xl text-sm text-base-content/70">
                Här står vad som har gjorts i verksamheten och när. Raderna sparas som
                de skrevs och går inte att ändra i efterhand.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void load()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              Uppdatera
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">Från och med</span>
              <input
                type="date"
                className="input input-bordered w-full"
                value={from}
                onChange={(event) => changeFilter(() => setFrom(event.target.value))}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">Till och med</span>
              <input
                type="date"
                className="input input-bordered w-full"
                value={to}
                onChange={(event) => changeFilter(() => setTo(event.target.value))}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium">Händelse</span>
              <select
                className="select select-bordered w-full"
                value={action}
                onChange={(event) => changeFilter(() => setAction(event.target.value))}
              >
                <option value="">Alla händelser</option>
                {FILTER_ACTIONS.map((name) => (
                  <option key={name} value={name}>
                    {actionLabel(name)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="alert alert-error">
          <span>{error}</span>
        </div>
      )}

      <div className="card border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-4">
          {loading && entries.length === 0 ? (
            <p className="text-sm text-base-content/70">Hämtar händelser …</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-base-content/70">
              Inga händelser matchar det du valt.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                {/* DaisyUI dämpar rubrikraden så mycket att den faller under
                    kontrastkravet. Rapporttabellen gör redan samma sak. */}
                <thead className="text-base-content">
                  <tr>
                    <th scope="col">När</th>
                    <th scope="col">Händelse</th>
                    <th scope="col">Gällde</th>
                    <th scope="col">Utfördes av</th>
                    <th scope="col">Utfall</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <EntryRow key={entry.id} entry={entry} />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-base-content/70">
              {total === 0
                ? "Inga händelser"
                : `Visar sida ${result?.page ?? page} av ${lastPage} · ${total} händelser`}
            </p>
            <div className="join">
              <button
                type="button"
                className="btn btn-sm join-item"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={loading || page <= 1}
              >
                Föregående
              </button>
              <button
                type="button"
                className="btn btn-sm join-item"
                onClick={() => setPage((current) => current + 1)}
                disabled={loading || page >= lastPage}
              >
                Nästa
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AuditLogViewer;
