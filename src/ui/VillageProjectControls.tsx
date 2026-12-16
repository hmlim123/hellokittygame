import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DELIVERY_ROUTES, FESTIVALS } from "../../shared/village-events.mjs";
import type { Project, ProjectsView, Seat } from "../game/village-projects";
import { ActivityDock, ActivityProgress } from "./ActivityDock";

type Progress = { label: string; step: number; total: number; you: string; partner: string; wait?: string };
const slot = createContext<HTMLElement | null | undefined>(undefined);
const name = (role: Seat) => role === "host" ? "Melody" : "Nancy";
const ready = (value: unknown, task: string) => value ? "Ready" : task;

function projectProgress(project: Project, view: ProjectsView, role: Seat): Progress | null {
  const partner = role === "host" ? "guest" : "host";
  const partnerName = name(role);
  if (project === "festival") {
    const f = view.festival;
    if (!f || f.stage === "done") return { label: "Plan the festival", step: f ? 6 : 0, total: 6, you: "Choose a theme", partner: "Pick a job" };
    const chef = f.cook === role;
    if (f.stage === "setup") return {
      label: f.menu && f.decor ? "Open the festival stall" : "Festival setup",
      step: Number(!!f.menu && !!f.decor), total: 6,
      you: chef ? ready(f.menu, "Prepare the menu") : ready(f.decor, "Set the lights and sign"),
      partner: chef ? ready(f.decor, "Set the lights and sign") : ready(f.menu, "Prepare the menu"),
      wait: chef ? "Waiting for the lights and sign" : "Waiting for the menu",
    };
    if (f.stage === "order") return {
      label: `Guest ${f.served + 1} of ${FESTIVALS[f.theme].guests.length}`,
      step: 2 + f.served, total: 6,
      you: chef ? ready(f.packed, "Pack the tray") : f.packed ? "Serve the tray" : "Share the customer’s order",
      partner: chef ? f.packed ? "Serve the tray" : "Take the order" : ready(f.packed, "Pack the tray"),
      wait: chef ? `Waiting for ${partnerName} to serve` : "Waiting for the tray",
    };
    if (f.stage === "toast") return {
      label: "Picnic toast", step: 4, total: 6,
      you: ready(f.toast[role], "Raise your cup"), partner: ready(f.toast[partner], "Raise a cup"),
      wait: `Waiting for ${partnerName} to raise a cup`,
    };
    return {
      label: "Group photo", step: 5, total: 6,
      you: ready(f.ready[role], "Get in the photo"), partner: ready(f.ready[partner], "Get in the photo"),
      wait: f.photoAt ? "Hold your pose" : `Waiting for ${partnerName} to get ready`,
    };
  }
  if (project === "harvest") {
    const h = view.harvest;
    const berry = h?.berriesBy === role;
    const job = berry ? "Berries" : "Herbs", other = berry ? "Herbs" : "Berries";
    if (h?.plan && h.stage === "grow") {
      const { reader, intent, bed } = h.plan;
      const planter = reader === "host" ? "guest" : "host";
      const planted = h.watered[planter];
      const task = (seat: Seat) => seat === reader
        ? !intent ? "Read Pip’s card" : !bed ? "Share Pip’s clue" : planted ? "Check the sprouts" : "Wait for water"
        : !intent ? "Wait for the crop choice" : !bed ? "Choose the bed" : planted ? "Bed watered" : "Water the bed";
      return { label: "Grow and pick", step: planted ? 1 : 0, total: 4, you: task(role), partner: task(partner), wait: task(role) };
    }
    if (h?.plan && h.stage === "done") return { label: "Picnic served", step: 4, total: 4,
      you: ready(h.tasted?.[role], "Taste your picnic"), partner: ready(h.tasted?.[partner], "Taste the picnic"),
      wait: h.tasted?.[role] ? `Waiting for ${partnerName}` : "Taste the picnic together" };
    if (!h || h.stage === "done") return { label: h ? "Picnic served" : "Plan the garden picnic", step: h ? 4 : 0, total: 4, you: "Get seeds", partner: "Pick a crop" };
    if (h.stage === "grow") {
      const action = (seat: Seat, owns: string) => h.harvested[seat] ? "Crop picked" : h.watered[seat] ? `${owns} growing` : `Plant and water ${owns.toLowerCase()}`;
      return { label: "Grow and pick", step: h.watered.host && h.watered.guest ? 1 : 0, total: 4,
        you: action(role, job), partner: action(partner, other), wait: h.harvested[role] ? `Waiting for ${partnerName}’s crop` : "Waiting for your crop" };
    }
    if (h.stage === "cook") return { label: "Make your recipes", step: 2, total: 4,
      you: berry ? ready(h.recipes.berries, "Make the pastry") : ready(h.recipes.herbs, "Make the tea"),
      partner: berry ? ready(h.recipes.herbs, "Make the tea") : ready(h.recipes.berries, "Make the pastry"), wait: `Waiting for ${partnerName}’s recipe` };
    return { label: "Serve the picnic", step: 3, total: 4, you: ready(h.served[role], "Set out your recipe"),
      partner: ready(h.served[partner], "Set out a recipe"), wait: `Waiting for ${partnerName} to serve` };
  }
  if (project === "route") {
    const r = view.route;
    if (!r || r.stage === "done") return { label: r ? "Delivery finished" : "Choose a delivery", step: r ? 5 : 0, total: 5, you: "Pick a pace", partner: "Get ready" };
    const guide = r.guide === role;
    if (r.stage === "unpack") return { label: "Unpack together", step: 4, total: 5, you: ready(r.unpacked[role], "Unpack your half"),
      partner: ready(r.unpacked[partner], "Unpack their half"), wait: `Waiting for ${partnerName} to unpack` };
    const action = r.stage === "pickup" ? "Pick up the basket" : r.waypoint ? `Walk to ${r.waypoint.label}` : "Wait for a pin";
    const navigate = r.stage === "pickup" ? "Read the route" : r.waypoint ? "Guide the carrier" : "Send the next pin";
    return { label: r.stage === "pickup" ? "Collect the basket" : `Stop ${r.stop + 1} of ${DELIVERY_ROUTES[r.variant].stops.length}`,
      step: r.stage === "pickup" ? 0 : r.stop + 1, total: 5, you: guide ? navigate : action, partner: guide ? action : navigate,
      wait: guide ? "Waiting for the carrier" : "Waiting for a map pin" };
  }
  if (project === "market") {
    const order = view.market.order;
    if (!order) return { label: "Welcome a visitor", step: 0, total: 3, you: "Go to the stall", partner: "Take a station" };
    const talker = order.talker === role;
    const stage = order.stage === "ask" ? 1 : order.stage === "pack" ? 2 : 3;
    const service = stage === 1 ? "Take the order" : stage === 3 ? "Serve the order" : "Share the clues";
    const packing = stage === 2 ? "Pack the order" : stage === 3 ? "Tray ready" : "Wait for the order";
    return { label: order.visitor + "’s order", step: stage - 1, total: 3, you: talker ? service : packing,
      partner: talker ? packing : service, wait: stage === 2 ? "Waiting for the tray" : stage === 3 ? "Waiting for serving" : "Waiting for the order" };
  }
  if (project === "window") {
    const draft = view.window.draft;
    const pastries = draft?.pastries.filter(Boolean).length ?? 0;
    const baker = draft?.baker === role;
    const arrange = pastries === 3 ? "Pastries ready" : "Arrange the pastries", decorate = draft?.sign ? "Sign ready" : "Set the lights and sign";
    return { label: "Build the window display", step: draft ? pastries + Number(!!draft.sign) : view.window.display ? 5 : 0, total: 5,
      you: draft ? baker ? arrange : decorate : "Go to the café", partner: draft ? baker ? decorate : arrange : "Get ready",
      wait: baker ? arrange : "Waiting for the pastry stands" };
  }
  if (project === "mail") return { label: "Doorstep post", step: view.mailbox.outgoing === "delivered" ? 2 : 0, total: 2,
    you: view.mailbox.inbox ? "Check your doorstep" : "Wrap or deliver a parcel", partner: view.mailbox.outgoing === "delivered" ? "Parcel waiting" : "Check their doorstep" };
  if (project === "corner") return { label: "Make the corner yours", step: Number(!!view.corner.site) + Object.values(view.corner.items).filter(Boolean).length, total: 4,
    you: view.corner.site ? "Arrange decorations" : "Choose a location", partner: "Decorate with you", wait: "Choose a decoration below" };
  return null;
}

export function VillageProjectControls({ project, view, role, children }: {
  project: Project; view: ProjectsView; role: Seat; children: ReactNode;
}) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const progress = projectProgress(project, view, role);
  if (!progress) return children;
  return <slot.Provider value={target}>
    <div className="project-command-bar" aria-label="Activity step">
      <div className="project-step-heading">
        <strong>{progress.label}</strong>
        <span aria-hidden="true">{progress.step} / {progress.total}</span>
      </div>
      <ActivityProgress value={progress.step} total={progress.total} label={progress.label + " progress"} />
      <div className="project-jobs">
        <span><strong>You</strong> {progress.you}</span>
        <span><strong>{name(role)}</strong> {progress.partner}</span>
      </div>
      <ActivityDock>
        <div className="project-command-slot" ref={setTarget} />
        <p className="project-command-wait" role="status">{progress.wait ?? "Choose what to do below"}</p>
      </ActivityDock>
    </div>
    {children}
  </slot.Provider>;
}

export function ProjectPrimary({ className = "", ...props }: ComponentProps<"button">) {
  const target = useContext(slot);
  const button = <button type="button" {...props} className={`primary ${className}`} />;
  return target ? createPortal(button, target) : target === undefined ? button : null;
}

export function ProjectDetails({ label, children, initiallyOpen = false }: { label: string; children: ReactNode; initiallyOpen?: boolean }) {
  return <details className="project-details" open={initiallyOpen || undefined}>
    <summary>{label}</summary>
    <div>{children}</div>
  </details>;
}
