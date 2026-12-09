import { useState, type ReactNode } from "react";
import { SelectedLabel } from "./PlayTogether";
import { Dialog } from "./Dialog";
import "./activity-picker.css";

const categories = { all: "All", food: "Food & tea", photos: "Photos", games: "Games", village: "Village" };
type Category = Exclude<keyof typeof categories, "all">;
export type ActivityTime = "quick" | "evening" | "resume";
const times = { quick: "Quick together", evening: "An evening together", resume: "Finish what we started" };

export function ActivityTimeTabs({ value, onChange }: {
  value: ActivityTime | null; onChange(value: ActivityTime | null): void;
}) {
  return <div className="activity-time-tabs" role="group" aria-label="Choose by time">
    {(Object.keys(times) as ActivityTime[]).map((time) => <button type="button" key={time} aria-pressed={value === time}
      onClick={() => onChange(value === time ? null : time)}>{times[time]}</button>)}
  </div>;
}


export function ActivityPicker({ onClose, description, groups, byTime, initial = "all", onFilter, returnFocus }: {
  onClose: () => void;
  description: string;
  groups: Partial<Record<Category, ReactNode>>;
  byTime?: Record<ActivityTime, ReactNode>;
  initial?: Category | "all";
  onFilter?: () => void;
  returnFocus?: HTMLElement | null;
}) {
  const [time, setTime] = useState<ActivityTime | null>(null);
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
        {byTime && <ActivityTimeTabs value={time} onChange={(value) => {
          setTime(value);
          onFilter?.();
        }} />}
        {!time && choices.length > 1 && <div className="activity-filters" role="group" aria-label="Filter activities">
          {(["all", ...choices] as const).map((key) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => {
              if (filter !== key) {
                setFilter(key);
                onFilter?.();
              }
            }}>
              {categories[key]}
              {filter === key && <SelectedLabel />}
            </button>
          ))}
        </div>}
      </div>
      <div className="activity-picker-body" key={time ?? filter}>
        {time && byTime ? <section className="activity-group" aria-label={times[time]}>
          <div className="activity-grid">{byTime[time]}</div>
        </section> :
        visible.map((key) => (
          <section key={key} className="activity-group" data-activity-group={key} aria-label={categories[key]}>
            {filter === "all" && <h3>{categories[key]}</h3>}
            <div className="activity-grid">{groups[key]}</div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function ActivityAction({ title, description, onClick, disabled, pace, estimate, jobs }: {
  title: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
  pace?: "Quick" | "Multi-step";
  estimate?: string;
  jobs?: string;
}) {
  return (
    <button type="button" className="activity-card" aria-label={title}
      aria-description={[description, pace, estimate, jobs].filter(Boolean).join(". ")} disabled={disabled} onClick={onClick}>
      <strong>{title}</strong>
      {pace && <small className="activity-pace">{pace}</small>}
      <small>{description}</small>
      {estimate && <small className="activity-estimate">{estimate}{jobs && ` · ${jobs}`}</small>}
      <span aria-hidden="true">›</span>
    </button>
  );
}
