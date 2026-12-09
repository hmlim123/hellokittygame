import { OUTING_PHOTO_LIMIT, validOutingPhoto } from "../../shared/picnic-outing.mjs";
import type { TogetherMoment } from "./visits";
import { visitTime } from "./visit-clock";

export const togetherDuration = (action: string) =>
  action === "stir" || action === "decorate" || action === "highfive"
    ? 4
    : action === "photo"
      ? 6
      : 3;

export function togetherElapsed(moment: TogetherMoment, clockOffset: number) {
  return (visitTime() + clockOffset - moment.at) / 1000;
}

// The UI reads the current village renderer after the shared photo countdown.
export const villagePhoto = { capture: null as (() => string) | null };

export async function outingThumbnail(source: string, aspect?: number) {
  const picture = new Image();
  picture.src = source;
  await picture.decode();
  const canvas = document.createElement("canvas");
  for (const width of [310, 245, 180, 132]) {
    canvas.width = width;
    canvas.height = aspect ? Math.round(width / aspect) : Math.min(width, Math.floor(width * (picture.height / picture.width)));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff6ee";
    context.fillRect(0, 0, width, canvas.height);
    if (aspect) {
      const cropWidth = Math.min(picture.width, picture.height * aspect);
      const cropHeight = cropWidth / aspect;
      context.drawImage(picture, (picture.width - cropWidth) / 2, (picture.height - cropHeight) / 2,
        cropWidth, cropHeight, 0, 0, width, canvas.height);
    } else {
      const scale = Math.min(width / picture.width, canvas.height / picture.height);
      const w = picture.width * scale, h = picture.height * scale;
      context.drawImage(picture, (width - w) / 2, (canvas.height - h) / 2, w, h);
    }
    const result = canvas.toDataURL("image/jpeg", 0.62);
    if (result.length <= OUTING_PHOTO_LIMIT && validOutingPhoto(result)) return result;
  }
  return null;
}
