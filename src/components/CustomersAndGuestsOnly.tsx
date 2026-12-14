import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/services/api/authContext";
import { homePathForRole, isStaffRole } from "@/services/roleHome";

/**
 * Släpper in gäster och inloggade kunder, men inte personal.
 *
 * Bokningsflödet ligger medvetet före inloggning (ADR 0022), så det kan inte
 * skyddas med inloggningskrav. Utan den här grinden kunde en behandlare öppna
 * kundflödet, boka en tid åt sig själv och välja sig själv som behandlare.
 * Personal bokar åt kunder via receptionens flöde.
 *
 * Väntar in sessionsupplösningen först — annars skulle en inloggad
 * administratör hinna se kundflödet under den första renderingen.
 */
const CustomersAndGuestsOnly: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div role="status" aria-live="polite">
        <h1 className="sr-only">Laddar sidan</h1>
        Laddar...
      </div>
    );
  }

  if (isStaffRole(user?.role)) {
    return <Navigate to={homePathForRole(user?.role)} replace />;
  }

  return <>{children}</>;
};

export default CustomersAndGuestsOnly;
