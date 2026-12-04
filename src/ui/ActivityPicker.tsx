import { useState, type ReactNode } from "react";
import { Dialog } from "./Dialog";
import "./activity-picker.css";

const categories = { all: "All", food: "Food & tea", photos: "Photos", games: "Games", village: "Village" };
type Category = Exclude<keyof typeof categories, "all">;

export function ActivityPicker({ onClose, description, groups, initial = "all", onFilter, returnFocus }: {
  onClose: () => void;
  description: string;
  groups: Partial<Record<Category, ReactNode>>;
  initial?: Category | "all";
  onFilter?: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const [filter, setFilter] = useState<keyof typeof categories>(initial);
  const choices = (Object.keys(groups) as Category[]).filter((key) => groups[key] != null);
  const visible = filter === "all" || !choices.includes(filter) ? choices : [filter];
  return (
    <Dialog title="Choose an activity" closeLabel="Close activities" className="activity-picker"
      onClose={() => {
        onClose();
        requestAnimationFrame(() => returnFocus?.focus({ preventScroll: true }));
      }}>
      <div className="activity-picker-head">
        <h2>Choose an activity</h2>
        <p>{description}</p>
        {choices.length > 1 && <div className="activity-filters" role="group" aria-label="Filter activities">
          {(["all", ...choices] as const).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => {
              if (filter !== key) {
                setFilter(key);
                onFilter?.();
              }
            }}>
              {categories[key]}
            </button>
          ))}
        </div>}
      </div>
      <div className="activity-picker-body" key={filter}>
        {visible.map((key) => (
          <section key={key} className="activity-group" data-activity-group={key} aria-label={categories[key]}>
            {filter === "all" && <h3>{categories[key]}</h3>}
            <div className="activity-grid">{groups[key]}</div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function ActivityAction({ title, description, onClick, disabled }: {
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="activity-card" aria-label={title} disabled={disabled} onClick={onClick}>
      <strong>{title}</strong>
      <small>{description}</small>
      <span aria-hidden="true">›</span>
    </button>
  );
}
