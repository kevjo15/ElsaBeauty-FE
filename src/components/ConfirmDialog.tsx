import { useId } from "react";
import ModalDialog from "./ModalDialog";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string | null;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Avbryt",
  busy = false,
  error,
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const descriptionId = useId();

  const requestCancel = () => {
    if (!busy) onCancel();
  };

  return (
    <ModalDialog
      open={open}
      title={title}
      descriptionId={descriptionId}
      busy={busy}
      onClose={requestCancel}
    >
      <p id={descriptionId} className="py-4 text-base-content/75">
        {description}
      </p>

      {error && (
        <p role="alert" className="alert alert-error text-sm">
          {error}
        </p>
      )}

      <div className="modal-action flex-col items-stretch sm:flex-row sm:items-center">
        <button
          data-modal-initial-focus
          type="button"
          className="btn btn-ghost w-full sm:w-auto"
          onClick={requestCancel}
          disabled={busy}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`btn w-full sm:w-auto ${destructive ? "btn-error" : "btn-primary"}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy && <span className="loading loading-spinner loading-sm" aria-hidden="true" />}
          {busy ? "Arbetar..." : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
};

export default ConfirmDialog;
