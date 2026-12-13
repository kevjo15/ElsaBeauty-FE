import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  CircleAlert,
  MapPin,
  Pencil,
  Plus,
  Save,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useBusinessContext } from "@/contexts/BusinessContextContext";
import { useBrand } from "@/contexts/BrandContext";
import {
  createManagedLocation,
  getLocationReadiness,
  getManagedLocations,
  getOrganizationStaff,
  inviteOrganizationStaff,
  setEmployeeLocationAssignment,
  updateManagedLocation,
} from "@/services/api/organizationAdministrationAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type {
  LocationReadiness,
  ManagedLocation,
  OrganizationStaffMember,
  StaffInvitationRole,
} from "@/services/api/types";
import OrganizationOnboardingPanel from "./OrganizationOnboardingPanel";
import OrganizationProfileManager from "./OrganizationProfileManager";
import LocationProfileFields, { type LocationDraft } from "./LocationProfileFields";

const staffName = (staff: OrganizationStaffMember) =>
  [staff.firstName, staff.lastName].filter(Boolean).join(" ") || staff.email;

const emptyLocation = (timeZoneId = "Europe/Stockholm"): LocationDraft => ({
  name: "",
  slug: "",
  timeZoneId,
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "SE",
  contactEmail: "",
  contactPhone: "",
  visitInstructions: "",
  isPublic: false,
});

const locationDraft = (location: ManagedLocation): LocationDraft => ({
  name: location.name,
  slug: location.slug,
  timeZoneId: location.timeZoneId,
  addressLine1: location.addressLine1 ?? "",
  addressLine2: location.addressLine2 ?? "",
  postalCode: location.postalCode ?? "",
  city: location.city ?? "",
  countryCode: location.countryCode ?? "SE",
  contactEmail: location.contactEmail ?? "",
  contactPhone: location.contactPhone ?? "",
  visitInstructions: location.visitInstructions ?? "",
  isPublic: location.isPublic,
});

const locationRequest = (draft: LocationDraft) => ({
  name: draft.name.trim(),
  // Tom adress betyder "härled ur namnet". Att skicka tomsträng hade bett
  // servern spara en tom adress.
  slug: draft.slug.trim() || undefined,
  timeZoneId: draft.timeZoneId,
  addressLine1: draft.addressLine1.trim(),
  addressLine2: draft.addressLine2.trim() || null,
  postalCode: draft.postalCode.trim(),
  city: draft.city.trim(),
  countryCode: draft.countryCode.trim().toUpperCase(),
  contactEmail: draft.contactEmail.trim() || null,
  contactPhone: draft.contactPhone.trim() || null,
  visitInstructions: draft.visitInstructions.trim() || null,
});

interface OrganizationLocationsManagerProps {
  onLocationsChanged?: () => void;
}

export default function OrganizationLocationsManager({
  onLocationsChanged,
}: OrganizationLocationsManagerProps) {
  const { businessContext, reload: reloadBusinessContext } = useBusinessContext();
  const { reload: reloadBrand } = useBrand();
  const [locations, setLocations] = useState<ManagedLocation[]>([]);
  const [staff, setStaff] = useState<OrganizationStaffMember[]>([]);
  const [readiness, setReadiness] = useState<Record<string, LocationReadiness>>({});
  const [newLocation, setNewLocation] = useState<LocationDraft>(() => emptyLocation());
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [editedLocation, setEditedLocation] = useState<LocationDraft | null>(null);
  const [invite, setInvite] = useState<{
    firstName: string;
    lastName: string;
    email: string;
    locationId: string;
    role: StaffInvitationRole;
  }>({
    firstName: "",
    lastName: "",
    email: "",
    locationId: "",
    role: "Employee",
  });
  const [inviteOutcome, setInviteOutcome] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingLocationId, setSavingLocationId] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [pendingAssignment, setPendingAssignment] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nextLocations = await getManagedLocations();
      const [nextStaff, readinessRows] = await Promise.all([
        getOrganizationStaff(),
        Promise.all(nextLocations.map((location) => getLocationReadiness(location.id))),
      ]);
      setLocations(nextLocations);
      setStaff(nextStaff);
      setReadiness(Object.fromEntries(readinessRows.map((row) => [row.locationId, row])));
      setInvite((current) => ({
        ...current,
        locationId: current.locationId || nextLocations[0]?.id || "",
      }));
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Kunde inte hämta platser och personal."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!businessContext?.location.timeZoneId) return;
    setNewLocation((current) =>
      current.name || current.addressLine1
        ? current
        : { ...current, timeZoneId: businessContext.location.timeZoneId }
    );
  }, [businessContext?.location.timeZoneId]);

  const createLocation = async (event: FormEvent) => {
    event.preventDefault();
    if (newLocation.name.trim().length < 2) return;

    setSaving(true);
    try {
      await createManagedLocation(locationRequest(newLocation));
      setNewLocation(emptyLocation(businessContext?.location.timeZoneId));
      toast.success("Platsen har skapats.");
      await loadData();
      reloadBusinessContext();
      onLocationsChanged?.();
    } catch (createError) {
      toast.error(getApiErrorMessage(createError, "Kunde inte skapa platsen."));
    } finally {
      setSaving(false);
    }
  };

  const beginEditingLocation = (location: ManagedLocation) => {
    setEditingLocationId(location.id);
    setEditedLocation(locationDraft(location));
  };

  const saveLocation = async (event: FormEvent, location: ManagedLocation) => {
    event.preventDefault();
    if (!editedLocation) return;

    setSavingLocationId(location.id);
    try {
      await updateManagedLocation(location.id, {
        ...locationRequest(editedLocation),
        isPublic: editedLocation.isPublic,
      });
      setEditingLocationId(null);
      setEditedLocation(null);
      toast.success("Platsens uppgifter har sparats.");
      await Promise.all([loadData(), reloadBrand()]);
      reloadBusinessContext();
      onLocationsChanged?.();
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, "Kunde inte spara platsens uppgifter."));
    } finally {
      setSavingLocationId(null);
    }
  };

  const sendInvitation = async (event: FormEvent) => {
    event.preventDefault();
    setInviting(true);
    setInviteOutcome(null);
    try {
      const result = await inviteOrganizationStaff({
        locationId: invite.locationId,
        firstName: invite.firstName.trim(),
        lastName: invite.lastName.trim(),
        email: invite.email.trim(),
        role: invite.role,
      });
      const message = result.emailSent
        ? "Medarbetaråtkomsten är skapad och mejlet har skickats."
        : "Medarbetaråtkomsten är skapad, men mejlet kunde inte skickas. Försök skicka inbjudan igen.";
      setInviteOutcome(message);
      toast[result.emailSent ? "success" : "error"](message);
      setInvite((current) => ({
        ...current,
        firstName: "",
        lastName: "",
        email: "",
        role: "Employee",
      }));
      await loadData();
    } catch (inviteError) {
      const message = getApiErrorMessage(inviteError, "Kunde inte bjuda in medarbetaren.");
      setInviteOutcome(message);
      toast.error(message);
    } finally {
      setInviting(false);
    }
  };

  const updateAssignment = async (
    location: ManagedLocation,
    employee: OrganizationStaffMember,
    isAssigned: boolean
  ) => {
    const key = `${location.id}:${employee.userId}`;
    setPendingAssignment(key);
    try {
      await setEmployeeLocationAssignment(location.id, employee.userId, isAssigned);
      toast.success(
        isAssigned
          ? `${staffName(employee)} placerades på ${location.name}.`
          : `${staffName(employee)} togs bort från ${location.name}.`
      );
      await loadData();
    } catch (assignmentError) {
      toast.error(getApiErrorMessage(assignmentError, "Kunde inte ändra placeringen."));
    } finally {
      setPendingAssignment(null);
    }
  };

  if (loading) {
    return <p role="status">Hämtar platser och personal...</p>;
  }

  if (error) {
    return (
      <div role="alert" className="alert alert-error">
        <span>{error}</span>
        <button type="button" className="btn btn-sm" onClick={() => void loadData()}>
          Försök igen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <OrganizationProfileManager
        onChanged={async () => {
          reloadBusinessContext();
          await reloadBrand();
        }}
      />

      <OrganizationOnboardingPanel
        businessContext={businessContext}
        locations={locations}
        staff={staff}
        readiness={readiness}
      />

      <section id="create-location" className="card scroll-mt-24 border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-6 p-6 sm:p-8">
          <div className="max-w-3xl space-y-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="card-title">Lägg till plats</h2>
            </div>
            <p className="text-sm text-base-content/70">
              Lägg till salongen eller kliniken där personalen arbetar och kunderna ska kunna boka.
            </p>
          </div>
          <form
            className="grid max-w-5xl gap-x-8 gap-y-5 md:grid-cols-2"
            onSubmit={createLocation}
            aria-busy={saving}
          >
            <LocationProfileFields value={newLocation} onChange={setNewLocation} />
            <div className="border-t border-base-300 pt-5 md:col-span-2">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || newLocation.name.trim().length < 2}
              >
                {saving ? (
                  <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Skapa plats
              </button>
            </div>
          </form>
        </div>
      </section>

      <section id="invite-staff" className="card scroll-mt-24 border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body gap-6 p-6 sm:p-8">
          <div className="max-w-3xl space-y-2">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="card-title">Bjud in medarbetare</h2>
            </div>
            <p className="text-sm leading-relaxed text-base-content/70">
              Medarbetaren väljer själv sitt lösenord från en tidsbegränsad länk. Åtkomsten begränsas till vald plats.
            </p>
          </div>
          <form
            className="grid max-w-5xl gap-x-8 gap-y-5 md:grid-cols-2"
            onSubmit={sendInvitation}
            aria-busy={inviting}
          >
            <label className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">Förnamn</span>
              <input
                className="input input-bordered w-full"
                value={invite.firstName}
                maxLength={100}
                required
                disabled={inviting}
                autoComplete="given-name"
                onChange={(event) => setInvite((current) => ({ ...current, firstName: event.target.value }))}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">Efternamn</span>
              <input
                className="input input-bordered w-full"
                value={invite.lastName}
                maxLength={100}
                required
                disabled={inviting}
                autoComplete="family-name"
                onChange={(event) => setInvite((current) => ({ ...current, lastName: event.target.value }))}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">E-postadress</span>
              <input
                className="input input-bordered w-full"
                type="email"
                value={invite.email}
                maxLength={254}
                required
                disabled={inviting}
                autoComplete="email"
                onChange={(event) => setInvite((current) => ({ ...current, email: event.target.value }))}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">Plats</span>
              <select
                className="select select-bordered w-full"
                value={invite.locationId}
                required
                disabled={inviting}
                onChange={(event) => setInvite((current) => ({ ...current, locationId: event.target.value }))}
              >
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>{location.name}</option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-medium">Behörighet</span>
              {/* Hjälptexten ligger i etiketten för layoutens skull, men skulle
                  annars läsas upp som en del av fältets namn. Samma lösning som
                  webbadressfältet: uttryckligt namn, texten som beskrivning. */}
              <select
                aria-label="Behörighet"
                aria-describedby="invite-role-help"
                className="select select-bordered w-full"
                value={invite.role}
                disabled={inviting}
                onChange={(event) =>
                  setInvite((current) => ({
                    ...current,
                    role: event.target.value as StaffInvitationRole,
                  }))
                }
              >
                <option value="Employee">Medarbetare</option>
                <option value="OrganizationAdministrator">Klinikadministratör</option>
              </select>
              <span id="invite-role-help" className="text-sm text-base-content/70">
                {invite.role === "OrganizationAdministrator"
                  ? "Hanterar hela kliniken och kan bjuda in fler. Kan också behandla kunder som vanligt."
                  : "Arbetar på salongen och kan bokas av kunder."}
              </span>
            </label>
            <div className="flex flex-col items-start gap-3 border-t border-base-300 pt-5 md:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={inviting || !invite.locationId}>
                {inviting && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
                Skicka inbjudan
              </button>
              {inviteOutcome && <p role="status" className="text-sm">{inviteOutcome}</p>}
            </div>
          </form>
        </div>
      </section>

      <section className="scroll-mt-24 space-y-4" aria-labelledby="locations-heading">
        <div>
          <h2 id="locations-heading" className="scroll-mt-24 text-xl font-semibold">Platser och personal</h2>
          <p className="text-sm text-base-content/70">
            En medarbetare kan arbeta på flera platser. Här visas befintlig personal i organisationen.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {locations.map((location) => (
            <article key={location.id} className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body gap-4">
                {(() => {
                  const status = readiness[location.id];
                  return status ? (
                    <div className={`rounded-lg border p-3 ${status.isBookingReady ? "border-success/40 bg-success/10" : "border-warning/40 bg-warning/10"}`}>
                      <div className="flex items-center gap-2 font-semibold">
                        {status.isBookingReady ? (
                          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
                        ) : (
                          <CircleAlert className="h-5 w-5 text-warning" aria-hidden="true" />
                        )}
                        {status.isBookingReady ? "Redo för bokning" : "Att göra kvar"}
                      </div>
                      <ul className="mt-2 space-y-1 text-sm">
                        <li>{status.activeServiceCount > 0 ? "✓" : "○"} Minst en aktiv tjänst</li>
                        <li>{status.assignedEmployeeCount > 0 ? "✓" : "○"} Minst en medarbetare på platsen</li>
                        <li>{status.eligibleEmployeeCount > 0 ? "✓" : "○"} Behandling kopplad till medarbetare</li>
                        <li>{status.scheduledEmployeeCount > 0 ? "✓" : "○"} Framtida arbetstid planerad</li>
                        <li>{status.bookableEmployeeCount > 0 ? "✓" : "○"} Bokningsbar personal finns</li>
                      </ul>
                      {!status.isBookingReady && (
                        <p className="mt-2 text-sm">
                          Välj platsen som aktiv och fortsätt i{" "}
                          <Link className="font-medium text-base-content underline underline-offset-4" to="/admin/staff">Personal</Link>.
                        </p>
                      )}
                    </div>
                  ) : null;
                })()}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="card-title gap-2">
                      <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
                      {location.name}
                    </h3>
                    {location.addressLine1 && location.postalCode && location.city ? (
                      <address className="mt-2 text-sm not-italic text-base-content/70">
                        <span className="block">{location.addressLine1}</span>
                        {location.addressLine2 && <span className="block">{location.addressLine2}</span>}
                        <span className="block">{location.postalCode} {location.city}</span>
                      </address>
                    ) : (
                      <p className="mt-2 text-sm font-medium text-base-content">Adress behöver läggas till.</p>
                    )}
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {location.isDefault && <span className="badge badge-primary">Standardplats</span>}
                    <span className={`badge ${location.isPublic ? "badge-success" : "badge-ghost"}`}>
                      {location.isPublic ? "Synlig för kunder" : "Inte synlig för kunder"}
                    </span>
                    <span className="badge badge-outline gap-1">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      {location.employeeCount}
                    </span>
                  </div>
                </div>

                {editingLocationId === location.id && editedLocation ? (
                  <form
                    className="grid gap-x-6 gap-y-5 border-y border-base-300 py-5 md:grid-cols-2"
                    onSubmit={(event) => void saveLocation(event, location)}
                    aria-busy={savingLocationId === location.id}
                  >
                    <LocationProfileFields
                      value={editedLocation}
                      onChange={setEditedLocation}
                      includeVisibility
                      visibilityDisabled={
                        !editedLocation.isPublic && !readiness[location.id]?.isBookingReady
                      }
                    />
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={savingLocationId === location.id}
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {savingLocationId === location.id ? "Sparar..." : "Spara uppgifter"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={savingLocationId === location.id}
                        onClick={() => {
                          setEditingLocationId(null);
                          setEditedLocation(null);
                        }}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        Avbryt
                      </button>
                    </div>
                  </form>
                ) : (
                  <div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => beginEditingLocation(location)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                      Redigera plats
                    </button>
                  </div>
                )}

                <fieldset className="space-y-2">
                  <legend className="font-medium">Medarbetare på platsen</legend>
                  {staff.length === 0 ? (
                    <p className="text-sm text-base-content/70">Ingen befintlig personal att placera.</p>
                  ) : (
                    staff.map((employee) => {
                      const checked = employee.locations.some(
                        (assignment) => assignment.locationId === location.id
                      );
                      const key = `${location.id}:${employee.userId}`;
                      return (
                        <label
                          key={employee.userId}
                          className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg border border-base-300 px-3 py-2"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{staffName(employee)}</span>
                            <span className="block truncate text-xs text-base-content/70">{employee.email}</span>
                          </span>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-primary"
                            checked={checked}
                            disabled={pendingAssignment !== null}
                            aria-label={`${staffName(employee)} på ${location.name}`}
                            onChange={(event) =>
                              void updateAssignment(location, employee, event.target.checked)
                            }
                          />
                          {pendingAssignment === key && (
                            <span className="sr-only" role="status">Sparar placering...</span>
                          )}
                        </label>
                      );
                    })
                  )}
                </fieldset>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
