import { useEffect, useRef, type ReactNode } from "react";
export function Dialog({
  title,
  onClose,
  closeLabel,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  closeLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => {
      el?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close.current();
      }}
    >
      <button
        className="close-dialog"
        aria-label={closeLabel ?? `Close ${title}`}
        onClick={onClose}
      >
        ×
      </button>
      {children}
    </dialog>
  );
}
