import { useEffect, useState, type FormEvent } from "react";
import { Building2, ImageUp, Save } from "lucide-react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/services/api/apiError";
import {
  getOrganizationProfile,
  updateOrganizationProfile,
  uploadOrganizationLogo,
} from "@/services/api/organizationAdministrationAPI";
import type { OrganizationProfile } from "@/services/api/types";

interface OrganizationProfileManagerProps {
  onChanged?: () => void | Promise<void>;
}

const emptyProfile: OrganizationProfile = {
  name: "",
  slug: "",
  logoUrl: null,
  primaryColor: "#8E3F58",
  accentColor: "#C25E76",
  contactEmail: null,
  contactPhone: null,
};

export default function OrganizationProfileManager({
  onChanged,
}: OrganizationProfileManagerProps) {
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setProfile(await getOrganizationProfile());
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Kunde inte hämta verksamhetsprofilen."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const updated = await updateOrganizationProfile({
        name: profile.name.trim(),
        contactEmail: profile.contactEmail?.trim() || null,
        contactPhone: profile.contactPhone?.trim() || null,
      });
      setProfile(updated);
      await onChanged?.();
      toast.success("Verksamhetsprofilen har sparats.");
    } catch (saveError) {
      toast.error(getApiErrorMessage(saveError, "Kunde inte spara verksamhetsprofilen."));
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const updated = await uploadOrganizationLogo(file);
      setProfile(updated);
      await onChanged?.();
      toast.success("Logotypen har uppdaterats.");
    } catch (uploadError) {
      toast.error(getApiErrorMessage(uploadError, "Kunde inte ladda upp logotypen."));
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <p role="status">Hämtar verksamhetsprofil...</p>;
  if (error) {
    return (
      <div className="alert alert-error" role="alert">
        <span>{error}</span>
        <button className="btn btn-sm" type="button" onClick={() => void load()}>
          Försök igen
        </button>
      </div>
    );
  }

  return (
    <section className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body gap-6 p-6 sm:p-8">
        <div className="max-w-3xl space-y-2">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="card-title">Verksamhetsprofil</h2>
          </div>
          <p className="text-sm text-base-content/70">
            Uppgifterna och färgerna används på bokningssidan och i kundernas kontaktvägar.
          </p>
        </div>

        <div className="flex flex-col gap-4 border-b border-base-300 pb-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-32 items-center justify-center overflow-hidden rounded-md border border-base-300 bg-base-200">
            {profile.logoUrl ? (
              <img src={profile.logoUrl} alt={`${profile.name} logotyp`} className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-sm text-base-content/70">Ingen logotyp</span>
            )}
          </div>
          <label className="btn btn-outline btn-sm w-fit">
            <ImageUp className="h-4 w-4" aria-hidden="true" />
            {uploading ? "Laddar upp..." : "Ladda upp logotyp"}
            <input
              type="file"
              className="sr-only"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={(event) => void uploadLogo(event.target.files?.[0])}
            />
          </label>
        </div>

        <form className="grid max-w-5xl gap-x-8 gap-y-5 md:grid-cols-2" onSubmit={save}>
          <label className="flex min-w-0 flex-col gap-2 md:col-span-2">
            <span className="text-sm font-medium">Verksamhetens namn</span>
            <input
              className="input input-bordered w-full max-w-xl"
              required
              maxLength={200}
              value={profile.name}
              onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-medium">E-post</span>
            <input
              type="email"
              className="input input-bordered w-full"
              maxLength={254}
              value={profile.contactEmail ?? ""}
              onChange={(event) => setProfile((current) => ({ ...current, contactEmail: event.target.value }))}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-medium">Telefon</span>
            <input
              type="tel"
              className="input input-bordered w-full"
              maxLength={32}
              value={profile.contactPhone ?? ""}
              onChange={(event) => setProfile((current) => ({ ...current, contactPhone: event.target.value }))}
            />
          </label>
          <div className="border-t border-base-300 pt-5 md:col-span-2">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? "Sparar..." : "Spara verksamhetsprofil"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
