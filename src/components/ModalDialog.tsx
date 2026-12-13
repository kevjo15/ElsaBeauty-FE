import { useEffect, useId, useRef, type ReactNode } from "react";

interface ModalDialogProps {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  descriptionId?: string;
  boxClassName?: string;
  titleClassName?: string;
}

const ModalDialog = ({
  open,
  title,
  children,
  onClose,
  busy = false,
  descriptionId,
  boxClassName = "max-w-md",
  titleClassName = "",
}: ModalDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const returnFocusTo = document.activeElement as HTMLElement | null;

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }

    const initialFocus = dialog.querySelector<HTMLElement>(
      "[data-modal-initial-focus]"
    );
    initialFocus?.focus();

    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
      }
      returnFocusTo?.focus();
    };
  }, [open]);

  if (!open) return null;

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className={`modal-box ${boxClassName}`}>
        <h2 id={titleId} className={`text-lg font-bold ${titleClassName}`}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
};

export default ModalDialog;
