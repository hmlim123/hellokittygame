import {
  ALBUM_SHOOTS, ALBUM_SHOT_LIMIT, ALBUM_TITLE, albumShoot, type AlbumDraft,
} from "./village-album";

export const ALBUM_THEME = {
  Rose: { ink: "#673c50", edge: "#bc8198", paper: "#fff4ec", wash: "#efd4dd" },
  Lavender: { ink: "#4d3d67", edge: "#9a85b5", paper: "#fbf2ff", wash: "#e8def4" },
  Sage: { ink: "#3e5640", edge: "#819476", paper: "#f8f6e9", wash: "#dfe8cf" },
};

function canvasAt(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("The album could not be drawn.");
  return { canvas, c };
}

async function loadImage(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

export async function compressAlbumShot(source: string) {
  const image = await loadImage(source);
  const scale = Math.min(1, 760 / Math.max(image.width, image.height));
  const { canvas, c } = canvasAt(Math.round(image.width * scale), Math.round(image.height * scale));
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  let data = canvas.toDataURL("image/jpeg", 0.84);
  if (data.length > ALBUM_SHOT_LIMIT) data = canvas.toDataURL("image/jpeg", 0.66);
  if (data.length > ALBUM_SHOT_LIMIT) throw new Error("The photo was too large to keep.");
  return data;
}

function photograph(c: CanvasRenderingContext2D, image: HTMLImageElement, box: [number, number, number, number]) {
  const [x, y, width, height] = box;
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale, h = image.height * scale;
  c.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

export async function drawVillageAlbum(draft: AlbumDraft, practice: boolean) {
  const order = [draft.cover, ...ALBUM_SHOOTS.map(({ id }) => id).filter((id) => id !== draft.cover)];
  const photos = await Promise.all(order.map((id) => {
    const shot = draft.shots[id];
    if (!shot) throw new Error("Take a photo at all three places first.");
    return loadImage(shot.image);
  }));
  const { canvas, c } = canvasAt(1200, 1460);
  const theme = ALBUM_THEME[draft.palette];
  c.fillStyle = theme.paper;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.strokeStyle = theme.edge;
  c.lineWidth = 3;
  c.strokeRect(35, 35, canvas.width - 70, canvas.height - 70);
  c.fillStyle = theme.ink;
  c.textAlign = "center";
  c.font = "60px Georgia, serif";
  c.fillText(draft.title.trim() || ALBUM_TITLE, 600, 110, 1040);
  c.font = "italic 28px Georgia, serif";
  c.fillText(practice ? "My village photo album" : "Nancy & My Melody", 600, 158);

  const boxes: [number, number, number, number][] = [
    [73, 203, 1054, 624], [73, 931, 514, 385], [613, 931, 514, 385],
  ];
  photos.forEach((image, index) => {
    const [x, y, width, height] = boxes[index];
    c.fillStyle = theme.wash;
    c.fillRect(x, y, width, height + 67);
    photograph(c, image, [x + 14, y + 14, width - 28, height - 23]);
    c.fillStyle = theme.ink;
    c.font = index === 0 ? "40px Georgia, serif" : "32px Georgia, serif";
    c.fillText(albumShoot(order[index]).title, x + width / 2, y + height + 42, width - 24);
  });
  return canvas;
}

export function albumThumbnail(album: HTMLCanvasElement) {
  const { canvas, c } = canvasAt(150, 180);
  c.drawImage(album, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.68);
}
