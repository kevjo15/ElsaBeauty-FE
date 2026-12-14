import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser as loginUserApi } from "../services/api/authService";
import { homePathForRole } from "../services/roleHome";

export function useLogin() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const session = await loginUserApi(email, password);
      setLoading(false);
      // Personal ska landa i sin egen översikt, inte i kundens. Tidigare
      // skickades alla till /dashboard.
      navigate(homePathForRole(session?.role));
    } catch (err: unknown) {
      setLoading(false);
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Ett oväntat fel inträffade. Försök igen.");
      }
    }
  };

  return { login, error, loading };
}
