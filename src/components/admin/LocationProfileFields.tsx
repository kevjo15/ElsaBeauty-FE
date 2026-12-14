import type { LocationProfileInput } from "@/services/api/types";

export type LocationDraft = {
  [Key in keyof LocationProfileInput]-?: NonNullable<LocationProfileInput[Key]>;
} & { isPublic: boolean };

interface LocationProfileFieldsProps {
  value: LocationDraft;
  onChange: (value: LocationDraft) => void;
  includeVisibility?: boolean;
  visibilityDisabled?: boolean;
}

export default function LocationProfileFields({
  value,
  onChange,
  includeVisibility = false,
  visibilityDisabled = false,
}: LocationProfileFieldsProps) {
  const set = <Key extends keyof LocationDraft>(key: Key, next: LocationDraft[Key]) =>
    onChange({ ...value, [key]: next });

  return (
    <>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Platsens namn</span>
        <input className="input input-bordered w-full" required maxLength={200}
          value={value.name} onChange={(event) => set("name", event.target.value)} />
      </label>
      {/* Adressen är den länk kliniken sätter i annonser och i sin Instagram-bio,
          så hon ska både se den och kunna välja den. Lämnas den tom härleder
          servern en ur namnet. */}
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Webbadress</span>
        <span className="flex items-center gap-1">
          <span className="shrink-0 text-sm text-base-content/70">/salonger/</span>
          {/* Egen etikett: prefixet och hjälptexten ligger i samma <label> och
              skulle annars läsas upp som en del av fältets namn. */}
          <input aria-label="Webbadress" className="input input-bordered w-full" maxLength={80}
            placeholder="majorna" pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Små bokstäver, siffror och bindestreck."
            value={value.slug} onChange={(event) => set("slug", event.target.value)} />
        </span>
        <span className="text-xs text-base-content/70">
          Lämna tomt så skapas den av namnet. En adress du delat ändras inte när
          platsen byter namn.
        </span>
      </label>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Tidszon</span>
        <select className="select select-bordered w-full" required value={value.timeZoneId}
          onChange={(event) => set("timeZoneId", event.target.value)}>
          <option value="Europe/Stockholm">Europe/Stockholm</option>
          <option value="Europe/Oslo">Europe/Oslo</option>
          <option value="Europe/Copenhagen">Europe/Copenhagen</option>
          <option value="Europe/Helsinki">Europe/Helsinki</option>
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-2 md:col-span-2">
        <span className="text-sm font-medium">Gatuadress</span>
        <input className="input input-bordered w-full" required maxLength={200}
          autoComplete="address-line1" value={value.addressLine1}
          onChange={(event) => set("addressLine1", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2 md:col-span-2">
        <span className="text-sm font-medium">Adressrad 2 <span className="font-normal text-base-content/70">(valfritt)</span></span>
        <input className="input input-bordered w-full" maxLength={200}
          autoComplete="address-line2" value={value.addressLine2}
          onChange={(event) => set("addressLine2", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Postnummer</span>
        <input className="input input-bordered w-full" required maxLength={20}
          autoComplete="postal-code" value={value.postalCode}
          onChange={(event) => set("postalCode", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Ort</span>
        <input className="input input-bordered w-full" required maxLength={100}
          autoComplete="address-level2" value={value.city}
          onChange={(event) => set("city", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Landkod</span>
        <input className="input input-bordered w-full uppercase" required maxLength={2}
          pattern="[A-Za-z]{2}" autoComplete="country" value={value.countryCode}
          onChange={(event) => set("countryCode", event.target.value.toUpperCase())} />
      </label>
      <label className="flex min-w-0 flex-col gap-2">
        <span className="text-sm font-medium">Telefon <span className="font-normal text-base-content/70">(valfritt)</span></span>
        <input className="input input-bordered w-full" type="tel" maxLength={32}
          autoComplete="tel" value={value.contactPhone}
          onChange={(event) => set("contactPhone", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2 md:col-span-2">
        <span className="text-sm font-medium">E-post <span className="font-normal text-base-content/70">(valfritt)</span></span>
        <input className="input input-bordered w-full" type="email" maxLength={254}
          autoComplete="email" value={value.contactEmail}
          onChange={(event) => set("contactEmail", event.target.value)} />
      </label>
      <label className="flex min-w-0 flex-col gap-2 md:col-span-2">
        <span className="text-sm font-medium">Information inför besöket <span className="font-normal text-base-content/70">(valfritt)</span></span>
        <textarea className="textarea textarea-bordered min-h-24 w-full" maxLength={1000}
          value={value.visitInstructions}
          onChange={(event) => set("visitInstructions", event.target.value)} />
      </label>
      {includeVisibility && (
        <label className={`flex items-start gap-3 md:col-span-2 ${visibilityDisabled ? "text-base-content/70" : ""}`}>
          <input type="checkbox" className="checkbox checkbox-primary mt-0.5"
            checked={value.isPublic} disabled={visibilityDisabled}
            onChange={(event) => set("isPublic", event.target.checked)} />
          <span>
            <span className="block font-medium">Visa platsen för kunder</span>
            <span className="block text-sm">
              Platsen kan visas först när tjänster, personal och arbetstider är klara.
            </span>
          </span>
        </label>
      )}
    </>
  );
}
