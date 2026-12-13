import React, { useEffect, useRef, useState } from "react";

interface GuestVerificationStepProps {
  maskedEmail: string;
  submitting: boolean;
  resending: boolean;
  onVerify: (code: string) => void;
  onResend: () => void;
  onBack: () => void;
}

/**
 * ADR 0022: koden bekräftar bara e-postadressen. Den loggar inte in besökaren
 * och håller inte tiden — det står uttryckligen i texten.
 */
const GuestVerificationStep: React.FC<GuestVerificationStepProps> = ({
  maskedEmail,
  submitting,
  resending,
  onVerify,
  onResend,
  onBack,
}) => {
  const [code, setCode] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const trimmedCode = code.replace(/\D/g, "").slice(0, 6);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (trimmedCode.length === 6) onVerify(trimmedCode);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="card-title text-xl outline-none"
        >
          Bekräfta din e-post
        </h2>
        <p className="text-sm text-base-content/70">
          Vi har skickat en sexsiffrig kod till {maskedEmail}. Koden gäller i tio
          minuter. Tiden är inte bokad förrän du har slutfört bokningen.
        </p>

        <div className="form-control max-w-xs">
          <label className="label-text mb-1" htmlFor="guest-code">
            Kod från mejlet
          </label>
          <input
            id="guest-code"
            className="input input-bordered w-full tracking-[0.4em]"
            value={trimmedCode}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            aria-describedby="guest-code-help"
          />
          <span id="guest-code-help" className="mt-1 text-sm text-base-content/70">
            Sex siffror. Du kan klistra in koden.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onResend}
            disabled={resending || submitting}
          >
            {resending ? "Skickar ny kod..." : "Skicka en ny kod"}
          </button>
        </div>

        <div className="mt-2 flex justify-between">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Tillbaka
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || trimmedCode.length !== 6}
          >
            {submitting ? (
              <>
                <span aria-hidden="true" className="loading loading-spinner mr-2" />
                Bokar...
              </>
            ) : (
              "Bekräfta och boka"
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default GuestVerificationStep;
