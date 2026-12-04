import { create } from "zustand";

const key = "kitty-large-activity-controls-v1";

function readLargeControls() {
  try { return localStorage.getItem(key) === "true"; } catch { return false; }
}

export const useActivityControls = create<{ large: boolean; setLarge(large: boolean): void }>((set) => ({
  large: readLargeControls(),
  setLarge(large) {
    set({ large });
    try { localStorage.setItem(key, String(large)); } catch {}
  },
}));
