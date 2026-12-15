import { create } from "zustand";
import { visitTime } from "./visit-clock";

export const CAFE_COOKIES = [
  { name: "Heart", icing: "Rose", color: "#e381a4" },
  { name: "Star", icing: "Lemon", color: "#edc251" },
  { name: "Flower", icing: "Lavender", color: "#ac88d1" },
] as const;
export const CAFE_OVEN_MS = 4200;
export type CafePhase = "mix" | "decorate" | "ready" | "served";
export type CafeAction = "stir" | "decorate" | "present";

export const CAFE_ACTIONS = {
  stir: { phase: "mix", actor: "host", seconds: 4 },
  decorate: { phase: "decorate", actor: "guest", seconds: 4 },
  present: { phase: "ready", actor: "host", seconds: 3 },
} as const;

export function isCafeAction(action: string | undefined): action is CafeAction {
  return action === "stir" || action === "decorate" || action === "present";
}

type CafeDraft = {
  ingredients: number;
  stirs: number;
  cuts: number;
  iced: number;
  ovenAt: number | null;
  ovenHeat: number;
  trayOut: boolean;
};
const newDraft = (): CafeDraft => ({
  ingredients: 0,
  stirs: 0,
  cuts: 0,
  iced: 0,
  ovenAt: null,
  ovenHeat: 0,
  trayOut: false,
});

type Workshop = {
  key: string | null;
  draft: CafeDraft;
  restartAt: number | null;
  lastHandoffAt: number;
  practicePhase: CafePhase;
  practiceSlots: readonly boolean[];
  practicePourAt: number;
  practiceTasted: boolean;
  rehearsal: { action: CafeAction; at: number } | null;
  motion: { action: CafeAction; at: number } | null;
  begin(key: string): void;
  newBatch(at?: number): void;
  syncHandoff(room: string, action: "stir" | "present", at: number): void;
  prepare(change: Partial<CafeDraft>, action?: CafeAction): void;
  rehearse(action: CafeAction): void;
  setPracticeSlot(slot: number): void;
};

export const useCafeWorkshop = create<Workshop>((set, get) => ({
  key: null,
  draft: newDraft(),
  restartAt: null,
  lastHandoffAt: 0,
  practicePhase: "mix",
  practiceSlots: [false, false, false], practicePourAt: 0, practiceTasted: false,
  rehearsal: null,
  motion: null,
  begin(key) {
    if (get().key !== key)
      set({ key, draft: newDraft(), restartAt: null, lastHandoffAt: 0, practicePhase: "mix",
        practiceSlots: [false, false, false], practicePourAt: 0, practiceTasted: false, rehearsal: null, motion: null });
  },
  newBatch(at) {
    set({ draft: newDraft(), restartAt: at ?? null, practicePhase: "mix",
      practiceSlots: [false, false, false], practicePourAt: 0, practiceTasted: false, rehearsal: null, motion: null });
  },
  syncHandoff(room, action, at) {
    const { key, lastHandoffAt, draft } = get();
    if (key !== `visit:${room}` || at <= lastHandoffAt) return;
    const next = action === "present" ? newDraft() : {
      ...draft, cuts: 0, iced: 0, ovenAt: null, ovenHeat: 0, trayOut: false,
    };
    set({ lastHandoffAt: at, restartAt: null, motion: null, draft: next });
  },
  prepare(change, action) {
    set((s) => ({ draft: { ...s.draft, ...change },
      motion: action ? { action, at: visitTime() } : s.motion }));
  },
  rehearse(action) {
    set({
      rehearsal: { action, at: visitTime() },
      motion: null,
      practicePhase: action === "stir" ? "decorate" : action === "decorate" ? "ready" : "served",
      ...(action === "present" ? { practiceSlots: [false, true, false], practicePourAt: 0, practiceTasted: false } : {}),
    });
  },
  setPracticeSlot(slot) {
    set((s) => ({ ...(slot === 2 && !s.practiceSlots[2] ? { practicePourAt: visitTime() } : {}), practiceSlots: s.practiceSlots.map((value, i) => value || i === slot) }));
  },
}));
