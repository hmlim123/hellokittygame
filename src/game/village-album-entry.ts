import { rememberTogetherActivity } from "./together-checkpoint";
import { useAccounts } from "./accounts";
import { useGameStore } from "./store";
import { useVillageMotion } from "./village-motion";
import { useVisitsStore, villagePartner } from "./visits";
import { togetherDuration } from "./village-together";
import { visitTime } from "./visit-clock";
import { albumMark, albumShoot, useVillageAlbum, type AlbumOption, type ShootId } from "./village-album";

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

export function walkToAlbumMark(dresser: boolean, option: AlbumOption) {
  const album = useVillageAlbum.getState();
  if (!album.active) return;
  const visit = useVisitsStore.getState();
  const shot = albumShoot(album.active.scene);
  const practice = album.active.mode === "practice";
  if (practice && !dresser && album.active.practiceSetup === null) return;
  if (!practice && (visit.status !== "online" || dresser !== (visit.role === shot.dresser))) return;
  const at = practice ? album.active.shutterAt : visit.together?.action === "photo"
    && (!visit.together.shot || visit.together.shot === shot.id) ? visit.together.at - visit.clockOffset : null;
  if (at && visitTime() < at + togetherDuration("photo") * 1000) return;
  if (!useVillageMotion.getState().walkTo(albumMark(shot, dresser, option))) return;
  if (practice) album.adjust(dresser ? { practiceSetup: option, practiceFrame: null } : { practiceFrame: option });
  else visit.checkPhoto("cancel", shot.id);
}
