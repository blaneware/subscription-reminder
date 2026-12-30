import { TAGLINE, TAGLINE_SUB } from "./brand";
import { formatMoney } from "./money";

export type ShareCardInput = {
  dodged: number;
  atRisk: number;
  caught: number;
  badge: string;
  appUrl: string;
  serviceNames: string[];
};

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  ctx.fillStyle = "#F7F3E8";
  ctx.fillRect(0, 0, 1080, 1080);

  ctx.fillStyle = "#FFD633";
  ctx.fillRect(0, 0, 1080, 28);

  roundRect(ctx, 72, 88, 936, 820, 36);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = "#FFD633";
  ctx.fillRect(72, 88, 28, 820);

  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  ctx.fillStyle = "#111111";
  ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("SUBSCRIPTION REMINDER", 140, 170);
  ctx.font = '600 28px Inter, sans-serif';
  ctx.fillStyle = "#555555";
  ctx.fillText("Savings ticket", 140, 214);

  ctx.fillStyle = "#166534";
  ctx.font = '800 120px "Plus Jakarta Sans", sans-serif';
  const hero = formatMoney(input.dodged);
  ctx.fillText(hero, 140, 370);

  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = "#166534";
  ctx.fillText(`Dodged so far  ${formatMoney(input.dodged)}`, 140, 450);
  ctx.fillStyle = "#92400E";
  ctx.fillText(`Still at risk  ${formatMoney(input.atRisk)}`, 140, 502);

  ctx.fillStyle = "#111111";
  ctx.font = "600 30px Inter, sans-serif";
  ctx.fillText(`${input.caught} caught in time`, 140, 570);

  roundRect(ctx, 140, 610, 420, 64, 32);
  ctx.fillStyle = "#111111";
  ctx.fill();
  ctx.fillStyle = "#FFD633";
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.badge || "First Catch", 168, 652);

  if (input.serviceNames.length > 0) {
    ctx.fillStyle = "#555555";
    ctx.font = "400 24px Inter, sans-serif";
    const line = input.serviceNames.slice(0, 4).join("  ·  ");
    ctx.fillText(line.slice(0, 48), 140, 730);
  }

  ctx.fillStyle = "#111111";
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(input.appUrl.replace(/^https?:\/\//, ""), 140, 820);
  ctx.font = "600 26px Inter, sans-serif";
  ctx.fillStyle = "#555555";
  ctx.fillText("@MrSubscriptions", 140, 864);

  ctx.fillStyle = "#111111";
  ctx.font = "700 28px \"Plus Jakarta Sans\", sans-serif";
  ctx.fillText(TAGLINE, 72, 968);
  ctx.fillStyle = "#555555";
  ctx.font = "600 24px Inter, sans-serif";
  ctx.fillText(TAGLINE_SUB, 72, 1004);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not make the share image.");
  return blob;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
