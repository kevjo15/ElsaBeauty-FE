import React, { useEffect, useRef, useState } from "react";
import type { GuestContact } from "@/services/api/types";

interface GuestContactStepProps {
  initialContact?: GuestContact | null;
  submitting: boolean;
  onSubmit: (contact: GuestContact) => void;
  onBack: () => void;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const phoneDigits = (value: string) => value.replace(/\D/g, "").length;

interface GuestFieldProps {
  id: string;
  label: string;
  error?: string;
  children: (describedBy: string | undefined, invalid: boolean) => React.ReactNode;
}

/**
 * Etiketten kopplas uttryckligen med htmlFor och felet ligger utanför den.
 * Ett fel inuti etiketten skulle bakas in i fältets uppläsa namn i stället för
 * att annonseras som en beskrivning.
 */
const GuestField: React.FC<GuestFieldProps> = ({ id, label, error, children }) => (
  <div className="form-control">
    <label className="label-text mb-1" htmlFor={id}>
      {label}
    </label>
    {children(error ? `${id}-error` : undefined, Boolean(error))}
    {error && (
      <span id={`${id}-error`} className="mt-1 text-sm text-error">
        {error}
      </span>
    )}
  </div>
);

/**
 * ADR 0022: kontaktsteget skapar inget konto. Texterna får aldrig antyda att
 * tiden är reserverad — den kontrolleras om när bokningen slutförs.
 */
const GuestContactStep: React.FC<GuestContactStepProps> = ({
  initialContact,
  submitting,
  onSubmit,
  onBack,
}) => {
  const [firstName, setFirstName] = useState(initialContact?.firstName ?? "");
  const [lastName, setLastName] = useState(initialContact?.lastName ?? "");
  const [email, setEmail] = useState(initialContact?.email ?? "");
  const [phoneNumber, setPhoneNumber] = useState(initialContact?.phoneNumber ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!firstName.trim()) nextErrors.firstName = "Ange ditt förnamn.";
    if (!lastName.trim()) nextErrors.lastName = "Ange ditt efternamn.";
    if (!emailPattern.test(email.trim())) {
      nextErrors.email = "Ange en giltig e-postadress.";
    }
    // Kliniken behöver kunna nå kunden samma dag. Numret verifieras inte —
    // bara e-posten bevisas — men det måste vara ifyllt och rimligt.
    if (phoneDigits(phoneNumber) < 7) {
      nextErrors.phoneNumber = "Ange ditt mobilnummer.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phoneNumber: phoneNumber.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="card-title text-xl outline-none"
        >
          Dina uppgifter
        </h2>
        <p className="text-sm text-base-content/70">
          Du behöver inget konto för att boka. Vi skickar en kod till din e-post så
          att vi vet att adressen är din, och vi använder ditt mobilnummer om vi
          behöver nå dig samma dag. Tiden är bokad först när du är klar med
          nästa steg.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <GuestField id="guest-first-name" label="Förnamn" error={errors.firstName}>
            {(describedBy, invalid) => (
              <input
                id="guest-first-name"
                className="input input-bordered w-full"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                maxLength={100}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </GuestField>

          <GuestField id="guest-last-name" label="Efternamn" error={errors.lastName}>
            {(describedBy, invalid) => (
              <input
                id="guest-last-name"
                className="input input-bordered w-full"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
                maxLength={100}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </GuestField>

          <GuestField id="guest-email" label="E-post" error={errors.email}>
            {(describedBy, invalid) => (
              <input
                id="guest-email"
                className="input input-bordered w-full"
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </GuestField>

          <GuestField id="guest-phone" label="Mobilnummer" error={errors.phoneNumber}>
            {(describedBy, invalid) => (
              <input
                id="guest-phone"
                className="input input-bordered w-full"
                type="tel"
                inputMode="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                autoComplete="tel"
                maxLength={32}
                aria-invalid={invalid}
                aria-describedby={describedBy}
              />
            )}
          </GuestField>
        </div>

        <div className="mt-2 flex justify-between">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            Tillbaka
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? (
              <>
                <span aria-hidden="true" className="loading loading-spinner mr-2" />
                Skickar kod...
              </>
            ) : (
              "Skicka kod"
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default GuestContactStep;
