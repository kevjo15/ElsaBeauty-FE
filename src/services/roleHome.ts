/**
 * Var en inloggad person hör hemma.
 *
 * Personal och kunder har skilda vyer, och gränsen fanns tidigare bara i
 * menyn: inloggningen skickade alla till kundöversikten, och kundrutterna
 * kontrollerade bara att man var inloggad. En behandlare kunde därför boka en
 * tid åt sig själv och till och med välja sig själv som behandlare.
 *
 * Regeln bor här, på ett ställe, så att inloggningen, menyn och rutt-skyddet
 * inte kan glida ifrån varandra.
 */
export type StaffKind = "admin" | "employee" | "customer";

export const kindForRole = (role: string | undefined | null): StaffKind => {
  const value = role?.toLowerCase() ?? "";
  if (value.includes("admin")) return "admin";
  if (value.includes("employee")) return "employee";
  return "customer";
};

export const isStaffRole = (role: string | undefined | null): boolean =>
  kindForRole(role) !== "customer";

/** Startsidan för rollen: personalens egen översikt, kundens egen. */
export const homePathForRole = (role: string | undefined | null): string => {
  switch (kindForRole(role)) {
    case "admin":
      return "/admin";
    case "employee":
      return "/employee";
    default:
      return "/dashboard";
  }
};

/** JWTs may contain several roles. Preserve a deterministic supported UI home. */
export function primaryRole(value: unknown): string | undefined {
  const roles = (Array.isArray(value) ? value : [value])
    .filter((role): role is string => typeof role === "string");
  return ["Admin", "Employee", "Customer"].find((candidate) =>
    roles.some((role) => role.toLowerCase() === candidate.toLowerCase())
  ) ?? [...roles].sort()[0];
}
