export type PaymentReturnState =
  | { kind: "processing" }
  | { kind: "failed"; message: string }
  | { kind: "already-booked" };

export const getPaymentReturnFailureState = (
  error: unknown
): PaymentReturnState => {
  const response = (error as { response?: { status?: number; data?: unknown } })
    ?.response;
  const data = response?.data;
  const message =
    typeof data === "string"
      ? data
      : (data as { error?: string })?.error || "";

  if (response?.status === 409) {
    return { kind: "already-booked" };
  }

  return {
    kind: "failed",
    message:
      message ||
      "Bokningen kunde inte slutföras. Kontakta kliniken om beloppet dragits.",
  };
};
