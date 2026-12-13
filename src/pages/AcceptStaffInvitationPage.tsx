import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, KeyRound, TriangleAlert } from "lucide-react";
import AuthLayout from "@/components/layout/auth-layout";
import { acceptStaffInvitation } from "@/services/api/authService";

const schema = z
  .object({
    password: z
      .string()
      .min(8, "Lösenordet måste vara minst 8 tecken.")
      .regex(/[A-Z]/, "Minst en versal krävs.")
      .regex(/[a-z]/, "Minst en gemen krävs.")
      .regex(/[0-9]/, "Minst en siffra krävs.")
      .regex(/[^a-zA-Z0-9]/, "Minst ett specialtecken krävs."),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Lösenorden matchar inte.",
  });

type FormValues = z.infer<typeof schema>;

export default function AcceptStaffInvitationPage() {
  const [searchParams] = useSearchParams();
  const [invitation] = useState(() => ({
    userId: searchParams.get("userId") ?? "",
    token: searchParams.get("token") ?? "",
  }));
  const [serverError, setServerError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const linkIsComplete = Boolean(invitation.userId && invitation.token);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  useEffect(() => {
    if (searchParams.has("userId") || searchParams.has("token")) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname
      );
    }
  }, [searchParams]);

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await acceptStaffInvitation({
        ...invitation,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      form.reset();
      setCompleted(true);
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "Inbjudningslänken kunde inte användas. Kontakta salongens administratör."
      );
    }
  };

  return (
    <AuthLayout>
      <div className="card w-full bg-base-100 shadow-xl ring-1 ring-base-300/60">
        <div className="card-body gap-6 p-6 sm:p-9">
          {completed ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-success" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-semibold">Kontot är aktiverat</h1>
              <p className="mt-2 text-base-content/70">
                Du kan nu logga in och öppna din medarbetarvy.
              </p>
              <Link to="/login" className="btn btn-primary mt-6">Logga in</Link>
            </div>
          ) : !linkIsComplete ? (
            <div className="py-4 text-center">
              <TriangleAlert className="mx-auto h-12 w-12 text-warning" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-semibold">Inbjudningslänken är ofullständig</h1>
              <p className="mt-2 text-base-content/70">
                Öppna länken från mejlet igen eller kontakta salongens administratör.
              </p>
              <Link to="/login" className="btn btn-outline mt-6">Till inloggningen</Link>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
                <h1 className="text-2xl font-semibold">Aktivera medarbetarkonto</h1>
              </div>
              <p className="max-w-md leading-relaxed text-base-content/70">
                Välj ett eget lösenord. Inbjudningslänken kan bara användas en gång.
              </p>
              <form
                className="flex w-full flex-col gap-5"
                onSubmit={form.handleSubmit(onSubmit)}
                aria-busy={form.formState.isSubmitting}
              >
                {Object.keys(form.formState.errors).length > 0 && (
                  <p role="alert" className="sr-only">Kontrollera de markerade fälten.</p>
                )}
                <label className="flex w-full flex-col gap-2" htmlFor="staff-password">
                  <span className="text-sm font-medium">Lösenord</span>
                  <input
                    id="staff-password"
                    type="password"
                    autoComplete="new-password"
                    className="input input-bordered w-full"
                    disabled={form.formState.isSubmitting}
                    aria-invalid={Boolean(form.formState.errors.password)}
                    aria-describedby={form.formState.errors.password ? "staff-password-error" : undefined}
                    {...form.register("password")}
                  />
                  {form.formState.errors.password && (
                    <span id="staff-password-error" className="mt-1 text-sm text-error">
                      {form.formState.errors.password.message}
                    </span>
                  )}
                </label>
                <label className="flex w-full flex-col gap-2" htmlFor="staff-confirm-password">
                  <span className="text-sm font-medium">Bekräfta lösenord</span>
                  <input
                    id="staff-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    className="input input-bordered w-full"
                    disabled={form.formState.isSubmitting}
                    aria-invalid={Boolean(form.formState.errors.confirmPassword)}
                    aria-describedby={form.formState.errors.confirmPassword ? "staff-confirm-password-error" : undefined}
                    {...form.register("confirmPassword")}
                  />
                  {form.formState.errors.confirmPassword && (
                    <span id="staff-confirm-password-error" className="mt-1 text-sm text-error">
                      {form.formState.errors.confirmPassword.message}
                    </span>
                  )}
                </label>
                {serverError && <p role="alert" className="text-sm text-error">{serverError}</p>}
                <div className="border-t border-base-300 pt-5">
                  <button className="btn btn-primary w-full" type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting && (
                      <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                    )}
                    Aktivera konto
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
