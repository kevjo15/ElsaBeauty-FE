import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getPublicOrganizationProfile } from "@/services/api/publicProfileAPI";
import type { PublicOrganizationProfile } from "@/services/api/types";

const fallbackProfile: PublicOrganizationProfile = {
  name: "Elsa Beauty",
  slug: "elsa-beauty",
  logoUrl: null,
  primaryColor: "#8E3F58",
  accentColor: "#C25E76",
  contactEmail: null,
  contactPhone: null,
  locations: [],
};

interface BrandContextValue {
  profile: PublicOrganizationProfile;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

const BrandContext = createContext<BrandContextValue>({
  profile: fallbackProfile,
  loading: true,
  error: false,
  reload: async () => undefined,
});

export function BrandProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState(fallbackProfile);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setProfile(await getPublicOrganizationProfile());
    } catch {
      setProfile(fallbackProfile);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(() => ({ profile, loading, error, reload }), [profile, loading, error, reload]);
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

// Provider and hook intentionally share a module; this affects development HMR only.
// eslint-disable-next-line react-refresh/only-export-components
export const useBrand = () => useContext(BrandContext);
