import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  getBusinessContext,
  getBusinessLocations,
  selectBusinessLocation,
} from "@/services/api/businessContextAPI";
import { useAuth } from "@/services/api/authContext";
import type { BusinessContext, BusinessLocationOption } from "@/services/api/types";

interface BusinessContextState {
  businessContext: BusinessContext | null;
  isLoading: boolean;
  error: string | null;
  availableLocations: BusinessLocationOption[];
  areLocationsLoading: boolean;
  locationError: string | null;
  isSwitchingLocation: boolean;
  switchLocationError: string | null;
  switchLocation: (locationId: string) => Promise<boolean>;
  reload: () => void;
}

const BusinessContextContext = createContext<BusinessContextState | undefined>(undefined);

export function BusinessContextProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [businessContext, setBusinessContext] = useState<BusinessContext | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableLocations, setAvailableLocations] = useState<BusinessLocationOption[]>([]);
  const [areLocationsLoading, setAreLocationsLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isSwitchingLocation, setIsSwitchingLocation] = useState(false);
  const [switchLocationError, setSwitchLocationError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  const reload = useCallback(() => setReloadVersion((version) => version + 1), []);

  const switchLocation = useCallback(async (locationId: string) => {
    setIsSwitchingLocation(true);
    setSwitchLocationError(null);
    try {
      await selectBusinessLocation(locationId);
      return true;
    } catch {
      setSwitchLocationError("Kunde inte byta aktiv plats. Försök igen.");
      return false;
    } finally {
      setIsSwitchingLocation(false);
    }
  }, []);

  useEffect(() => {
    let current = true;

    if (authLoading) return () => { current = false; };
    if (!user) {
      setBusinessContext(null);
      setError(null);
      setIsLoading(false);
      setAvailableLocations([]);
      setAreLocationsLoading(false);
      setLocationError(null);
      setSwitchLocationError(null);
      return () => { current = false; };
    }

    setIsLoading(true);
    setError(null);
    setAreLocationsLoading(true);
    setLocationError(null);
    void getBusinessContext()
      .then((context) => {
        if (current) setBusinessContext(context);
      })
      .catch(() => {
        if (!current) return;
        setBusinessContext(null);
        setError("Kunde inte hämta aktiv organisation och plats.");
      })
      .finally(() => {
        if (current) setIsLoading(false);
      });

    void getBusinessLocations()
      .then((locations) => {
        if (current) setAvailableLocations(locations);
      })
      .catch(() => {
        if (!current) return;
        setAvailableLocations([]);
        setLocationError("Kunde inte hämta valbara platser.");
      })
      .finally(() => {
        if (current) setAreLocationsLoading(false);
      });

    return () => {
      current = false;
    };
  }, [authLoading, user, reloadVersion]);

  return (
    <BusinessContextContext.Provider
      value={{
        businessContext,
        isLoading,
        error,
        availableLocations,
        areLocationsLoading,
        locationError,
        isSwitchingLocation,
        switchLocationError,
        switchLocation,
        reload,
      }}
    >
      {children}
    </BusinessContextContext.Provider>
  );
}

// Provider and hook intentionally share a module; this affects development HMR only.
// eslint-disable-next-line react-refresh/only-export-components
export function useBusinessContext(): BusinessContextState {
  const context = useContext(BusinessContextContext);
  if (!context) {
    throw new Error("useBusinessContext must be used within a BusinessContextProvider");
  }
  return context;
}
