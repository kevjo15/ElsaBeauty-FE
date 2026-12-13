import React, { useId, useState } from "react";
import { resendManagementLinks } from "@/services/api/guestBookingAPI";

/**
 * "Jag har tappat bort länken."
 *
 * Utan den här är en gäst som förlorat sitt mejl permanent utelåst från sin
 * egen bokning — token finns bara där, och servern sparar bara ett hashvärde.
 *
 * Bekräftelsen är medvetet formulerad som ett villkor: servern avslöjar aldrig
 * om adressen har någon bokning, och gränssnittet får inte påstå något den inte
 * vet.
 */
const ResendManagementLink: React.FC = () => {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSending(true);

    try {
      await resendManagementLinks(email.trim());
      setSent(true);
    } catch {
      setError("Det gick inte att skicka just nu. Försök igen om en stund.");
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="alert alert-success">
        <p>
          Om adressen har en kommande bokning har vi skickat länken dit. Titta
          även i skräpposten.
        </p>
      </div>
    );
  }

  return (
    <section className="card bg-base-100 shadow-sm">
      <form className="card-body gap-4" onSubmit={handleSubmit}>
        <h2 className="card-title text-lg">Har du tappat bort länken?</h2>
        <p className="text-base-content/70">
          Ange e-postadressen du bokade med, så skickar vi den igen.
        </p>

        <div className="form-control">
          {/* label-text sätts på etiketten själv. DaisyUIs .label-omslag dämpar
              färgen så att kontrasten faller under WCAG AA — axe fångade det. */}
          <label className="label-text mb-1" htmlFor={inputId}>
            E-post
          </label>
          <input
            id={inputId}
            type="email"
            required
            autoComplete="email"
            className="input input-bordered w-full"
            placeholder="du@exempel.se"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={sending}
          />
        </div>

        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending && (
            <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          )}
          {sending ? "Skickar..." : "Skicka länken igen"}
        </button>
      </form>
    </section>
  );
};

export default ResendManagementLink;
