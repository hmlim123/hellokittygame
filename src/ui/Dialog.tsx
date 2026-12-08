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
    if (!el) return;
    el.showModal();
    const viewport = window.visualViewport;
    let frame = 0;
    const update = () => {
      if (!viewport) return;
      const clipped = viewport.scale === 1 &&
        (viewport.height < window.innerHeight - 50 || viewport.offsetTop > 1);
      el.toggleAttribute("data-clipped-viewport", clipped);
      if (!clipped) return;
      el.style.setProperty("--dialog-viewport-height", `${viewport.height}px`);
      el.style.setProperty("--dialog-viewport-top", `${viewport.offsetTop}px`);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!(field instanceof HTMLElement) || !el.contains(field) ||
            !field.matches("input, textarea, select")) return;
        const bounds = field.getBoundingClientRect();
        const visible = el.getBoundingClientRect();
        if (bounds.bottom > visible.bottom - 12) el.scrollTop += bounds.bottom - visible.bottom + 12;
        else if (bounds.top < visible.top + 12) el.scrollTop -= visible.top + 12 - bounds.top;
      });
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      cancelAnimationFrame(frame);
      el.close();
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
