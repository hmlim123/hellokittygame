import { create } from "zustand";
import type { TogetherMoment, VisitPlayer } from "./visits";

export const ALBUM_SHOOTS = [
  {
    id: "garden", title: "Garden portrait", place: "Pip’s garden",
    x: 6, z: 3.45, side: -1, dresser: "host",
    setups: ["Garden bouquet", "Wildflower baskets"],
  },
  {
    id: "cafe", title: "Café afternoon", place: "Momo’s café",
    x: 7, z: -0.58, side: 1, dresser: "guest",
    setups: ["Cookie service", "Tea for two"],
  },
  {
    id: "lanterns", title: "Lantern evening", place: "Little plaza",
    x: 0, z: 2.65, side: 1, dresser: "host",
    setups: ["Rose lanterns", "Lavender lanterns"],
  },
] as const;

export const ALBUM_FRAMES = ["Close portrait", "Wide village"] as const;
export const ALBUM_PALETTES = ["Rose", "Lavender", "Sage"] as const;
export const ALBUM_TITLE = "A day in the village";
export const ALBUM_SHOT_LIMIT = 440_000;
export type AlbumShoot = typeof ALBUM_SHOOTS[number];
export type ShootId = AlbumShoot["id"];
export type AlbumOption = 0 | 1;
export type AlbumPose = TogetherMoment["pose"];
export type AlbumPalette = typeof ALBUM_PALETTES[number];

export function albumShoot(id: ShootId) {
  return ALBUM_SHOOTS.find((shot) => shot.id === id)!;
}

export function albumMark(shot: AlbumShoot, dresser: boolean, option: AlbumOption) {
  return {
    x: shot.x + (dresser ? -0.8 : 0.8) * shot.side,
    z: shot.z + (option === 0 ? -0.36 : 0.36) * shot.side,
  };
}

export function markOption(position: { x: number; z: number }, shot: AlbumShoot, dresser: boolean): AlbumOption | null {
  for (const option of [0, 1] as const) {
    const mark = albumMark(shot, dresser, option);
    if (Math.hypot(position.x - mark.x, position.z - mark.z) < 0.31) return option;
  }
  return null;
}

function visitMark(player: VisitPlayer | undefined, shot: AlbumShoot) {
  return player?.connected && (!player.area || player.area === "village") && player.speed < 0.25
    ? markOption(player, shot, player.id === shot.dresser) : null;
}

export function partnerAlbumShoot(player: VisitPlayer | undefined) {
  return ALBUM_SHOOTS.find((shot) => visitMark(player, shot) !== null)?.id;
}

export function albumComposition(players: VisitPlayer[], shot: AlbumShoot) {
  return {
    setup: visitMark(players.find((p) => p.id === shot.dresser), shot),
    frame: visitMark(players.find((p) => p.id !== shot.dresser), shot),
  };
}

export type AlbumPhoto = {
  image: string;
  at: number;
  setup: AlbumOption;
  frame: AlbumOption;
  pose: AlbumPose;
};

export type AlbumDraft = {
  createdAt: number;
  shots: Partial<Record<ShootId, AlbumPhoto>>;
  title: string;
  palette: AlbumPalette;
  cover: ShootId;
};

type Mode = "shared" | "practice";
type AlbumSession = {
  mode: Mode;
  scene: ShootId;
  practiceSetup: AlbumOption | null;
  practiceFrame: AlbumOption | null;
  pose: AlbumPose;
  shutterAt: number | null;
};

const DRAFT_KEY = "kitty-village-album-v1";
const newDraft = (): AlbumDraft => ({
  createdAt: Date.now(), shots: {}, title: ALBUM_TITLE, palette: "Rose", cover: "garden",
});

function isPhoto(photo: unknown): photo is AlbumPhoto {
  if (!photo || typeof photo !== "object") return false;
  const p = photo as Partial<AlbumPhoto>;
  return typeof p.image === "string" && p.image.length <= ALBUM_SHOT_LIMIT &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.image) &&
    typeof p.at === "number" && Number.isFinite(p.at) &&
    (p.setup === 0 || p.setup === 1) && (p.frame === 0 || p.frame === 1) &&
    (p.pose === "wave" || p.pose === "lean" || p.pose === "still");
}

function loadDraft(mode: Mode, scope: string): AlbumDraft {
  try {
    const stored = JSON.parse(sessionStorage.getItem(`${DRAFT_KEY}:${mode}`) || "null");
    if (stored?.scope === scope && stored.draft && Number.isFinite(stored.draft.createdAt)) {
      const d = stored.draft;
      const shots: AlbumDraft["shots"] = {};
      for (const { id } of ALBUM_SHOOTS) {
        const photo = d.shots?.[id];
        if (isPhoto(photo)) shots[id] = photo;
      }
      const cover = ALBUM_SHOOTS.find(({ id }) => id === d.cover)?.id ?? "garden";
      const palette = ALBUM_PALETTES.find((color) => color === d.palette) ?? "Rose";
      return { createdAt: d.createdAt, shots, cover, palette,
        title: typeof d.title === "string" ? d.title.slice(0, 45) : ALBUM_TITLE };
    }
  } catch {}
  return newDraft();
}

function persistDraft(mode: Mode, scope: string, draft: AlbumDraft) {
  try {
    sessionStorage.setItem(`${DRAFT_KEY}:${mode}`, JSON.stringify({ scope, draft }));
  } catch {}
}

type Workshop = {
  active: AlbumSession | null;
  scope: string | null;
  draft: AlbumDraft;
  open(mode: Mode, scope: string, destination?: ShootId): void;
  select(scene: ShootId): void;
  adjust(settings: Partial<Omit<AlbumSession, "mode" | "scene">>): void;
  keepShot(scope: string, scene: ShootId, photo: AlbumPhoto): void;
  design(settings: Partial<Pick<AlbumDraft, "title" | "palette" | "cover">>): void;
  close(): void;
};

function startScene(mode: Mode, scene: ShootId): AlbumSession {
  return { mode, scene, practiceSetup: null, practiceFrame: null, pose: "wave", shutterAt: null };
}

export const useVillageAlbum = create<Workshop>((set, get) => ({
  active: null,
  scope: null,
  draft: newDraft(),
  open(mode, scope, destination) {
    const prior = get();
    const draft = scope === prior.scope ? prior.draft : loadDraft(mode, scope);
    const next = destination ?? ALBUM_SHOOTS.find(({ id }) => !draft.shots[id])?.id ?? "garden";
    set({ active: startScene(mode, next), scope, draft });
  },
  select(scene) {
    const { active } = get();
    if (active) set({ active: startScene(active.mode, scene) });
  },
  adjust(settings) {
    const { active } = get();
    if (active) set({ active: { ...active, ...settings } });
  },
  keepShot(scope, scene, photo) {
    const prior = get();
    if (!prior.active || scope !== prior.scope || (prior.draft.shots[scene]?.at ?? 0) >= photo.at) return;
    const draft = { ...prior.draft, shots: { ...prior.draft.shots, [scene]: photo } };
    persistDraft(prior.active.mode, scope, draft);
    set({ draft });
  },
  design(settings) {
    const { active, scope, draft } = get();
    if (!active || !scope) return;
    const next = { ...draft, ...settings };
    persistDraft(active.mode, scope, next);
    set({ draft: next });
  },
  close() {
    set({ active: null });
  },
}));
