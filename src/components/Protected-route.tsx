import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/services/api/authContext";
import { homePathForRole, isStaffRole } from "@/services/roleHome";

/**
 * <c>customersOnly</c> stänger kundvyerna för personal.
 *
 * Rutterna kontrollerade tidigare bara att någon var inloggad, så en
 * behandlare kunde öppna kundflödet och boka en tid åt sig själv — och välja
 * sig själv som behandlare. Personal bokar åt kunder, via receptionens flöde.
 * Den som hamnar här skickas till sin egen översikt i stället för att nekas,
 * eftersom hon inte gjort något fel: hon står bara på fel sida.
 */
const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  customersOnly?: boolean;
}> = ({ children, customersOnly = false }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div role="status" aria-live="polite">
        <h1 className="sr-only">Laddar sidan</h1>
        Laddar...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (customersOnly && isStaffRole(user?.role)) {
    return <Navigate to={homePathForRole(user?.role)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
