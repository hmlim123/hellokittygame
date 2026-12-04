import { rememberTogetherActivity } from "./together-checkpoint";
import { useAccounts } from "./accounts";
import { useGameStore } from "./store";
import { useVillageMotion } from "./village-motion";
import { useVisitsStore, villagePartner } from "./visits";
import { useVillageAlbum, type ShootId } from "./village-album";

export function openVillageAlbum(mode: "shared" | "practice", scene?: ShootId) {
  const game = useGameStore.getState();
  const visit = useVisitsStore.getState();
  if (game.mode !== "village" || !game.sceneReady || game.panel || game.dialogue || game.viewOnly ||
      visit.benchTea?.seated[visit.role ?? "host"]) return;

  const profile = useAccounts.getState().session?.profile.id ?? "local";
  if (mode === "shared" && (!visit.roomId || !visit.role || !visit.togetherAvailable ||
      visit.status !== "online" || !villagePartner(visit))) return;
  const scope = mode === "shared" ? `visit:${visit.roomId}:${visit.role}` : `practice:${profile}`;

  useVillageMotion.getState().stop();
  useVillageMotion.setState({ picnic: null, baking: null });
  useVillageAlbum.getState().open(mode, scope, scene);
  if (mode === "shared") rememberTogetherActivity(visit, "album");
}
