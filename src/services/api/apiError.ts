import axios from "axios";

interface ProblemDetailsLike {
  title?: unknown;
  detail?: unknown;
  error?: unknown;
}

const nonEmptyString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;

  const data: unknown = error.response?.data;
  const direct = nonEmptyString(data);
  if (direct) return direct;

  if (data && typeof data === "object") {
    const problem = data as ProblemDetailsLike;
    const message =
      nonEmptyString(problem.detail) ??
      nonEmptyString(problem.title) ??
      nonEmptyString(problem.error);
    if (message) return message;
  }

  switch (error.response?.status) {
    case 401:
      return "Sessionen har gått ut. Logga in igen.";
    case 403:
      return "Du saknar behörighet för den här åtgärden.";
    case 404:
      return "Medarbetaren eller posten kunde inte hittas i den aktiva verksamheten.";
    case 409:
      return "Ändringen krockar med befintliga uppgifter.";
    default:
      return fallback;
  }
}
