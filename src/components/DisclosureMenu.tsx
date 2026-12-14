import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface DisclosureMenuProps {
  label: string;
  trigger: ReactNode;
  children: ReactNode;
  rootClassName?: string;
  buttonClassName?: string;
  panelClassName?: string;
}

const DisclosureMenu = ({
  label,
  trigger,
  children,
  rootClassName = "",
  buttonClassName = "btn btn-ghost",
  panelClassName = "",
}: DisclosureMenuProps) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={rootClassName}>
      <button
        ref={triggerRef}
        type="button"
        className={buttonClassName}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        {trigger}
      </button>
      {open && (
        <div
          id={panelId}
          className={panelClassName}
          onClick={(event) => {
            const target = event.target;
            if (target instanceof Element && target.closest("a,button")) {
              setOpen(false);
            }
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
};

export default DisclosureMenu;
