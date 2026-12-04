"use client";

import * as React from "react";
import { Check, Download, Share2, Sparkles, X } from "lucide-react";
import {
  getProxiedArtworkUrl,
  type AlbumVibePalette,
  type BarCardStyleVariant,
} from "@/lib/vibe/color-extractor";
import { cn, padBarNumber } from "@/lib/utils";

export interface BarCardPayload {
  barNumber: number;
  barText: string;
  meaningOneLine: string;
  songTitle: string;
  artist: string;
  artworkUrl?: string | null;
  vibeTag?: string;
}

interface BarCardModalProps {
  open: boolean;
  payload: BarCardPayload | null;
  palette: AlbumVibePalette;
  onClose: () => void;
}

const STYLE_VARIANTS: { id: BarCardStyleVariant; label: string }[] = [
  { id: "neon", label: "Neon" },
  { id: "sticker", label: "Sticker" },
  { id: "newspaper", label: "Newspaper-cut" },
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBarcodeWatermark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  primaryColor: string,
  textColor: string
) {
  const bars = [
    { dx: 0, w: 5, h: 30, color: textColor },
    { dx: 9, w: 3, h: 18, color: "#FF2E93" },
    { dx: 16, w: 6, h: 38, color: textColor },
    { dx: 26, w: 3, h: 24, color: textColor },
    { dx: 33, w: 7, h: 46, color: primaryColor },
    { dx: 44, w: 4, h: 28, color: "#00F0FF" },
    { dx: 52, w: 6, h: 36, color: textColor },
    { dx: 62, w: 4, h: 22, color: textColor },
  ];
  for (const b of bars) {
    ctx.fillStyle = b.color;
    drawRoundedRect(ctx, x + b.dx, y + (46 - b.h) / 2, b.w, b.h, 2);
    ctx.fill();
  }
  ctx.fillStyle = textColor;
  ctx.font = "800 34px 'Syne', 'Bricolage Grotesque', system-ui, sans-serif";
  ctx.fillText("BARCODE", x + 84, y + 32);
  ctx.fillStyle = primaryColor;
  ctx.font = "600 18px 'DM Mono', monospace";
  ctx.fillText("DECODE THE BARS", x + 84, y + 54);
}

async function renderBarCardCanvas(
  canvas: HTMLCanvasElement,
  payload: BarCardPayload,
  palette: AlbumVibePalette,
  variant: BarCardStyleVariant
): Promise<void> {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Load album art via CORS-safe local proxy
  let artImg: HTMLImageElement | null = null;
  const proxiedUrl = getProxiedArtworkUrl(payload.artworkUrl);
  if (proxiedUrl) {
    artImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const t = setTimeout(() => resolve(null), 3000);
      img.onload = () => {
        clearTimeout(t);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(t);
        resolve(null);
      };
      img.src = proxiedUrl;
    });
  }

  // 1. Base background & blurred album art
  ctx.fillStyle = "#06040D";
  ctx.fillRect(0, 0, W, H);

  if (artImg) {
    ctx.save();
    ctx.filter = "blur(48px) saturate(165%)";
    ctx.globalAlpha = 0.52;
    const scale = Math.max(W / artImg.width, H / artImg.height) * 1.15;
    const dw = artImg.width * scale;
    const dh = artImg.height * scale;
    ctx.drawImage(artImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
  }

  // Ambient tri-color mesh glows
  const glow1 = ctx.createRadialGradient(200, 260, 40, 200, 260, 680);
  glow1.addColorStop(0, `${palette.secondary}66`);
  glow1.addColorStop(1, "transparent");
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(900, 1520, 40, 900, 1520, 720);
  glow2.addColorStop(0, `${palette.primary}55`);
  glow2.addColorStop(1, "transparent");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Scrim for legibility
  const scrim = ctx.createLinearGradient(0, 0, 0, H);
  scrim.addColorStop(0, "rgba(6,4,13,0.45)");
  scrim.addColorStop(0.5, "rgba(6,4,13,0.68)");
  scrim.addColorStop(1, "rgba(6,4,13,0.92)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // Subtle halftone dots
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let gx = 32; gx < W; gx += 44) {
    for (let gy = 32; gy < H; gy += 44) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header song card (common anchor)
  const headerY = 140;
  if (artImg) {
    ctx.save();
    drawRoundedRect(ctx, 88, headerY, 136, 136, 26);
    ctx.clip();
    ctx.drawImage(artImg, 88, headerY, 136, 136);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 88, headerY, 136, 136, 26);
    ctx.stroke();
  } else {
    ctx.fillStyle = `${palette.primary}22`;
    drawRoundedRect(ctx, 88, headerY, 136, 136, 26);
    ctx.fill();
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.fillStyle = "#F7F6FF";
  ctx.font = "800 44px 'Syne', 'Bricolage Grotesque', system-ui, sans-serif";
  const songTitleShort =
    payload.songTitle.length > 26 ? `${payload.songTitle.slice(0, 25)}…` : payload.songTitle;
  ctx.fillText(songTitleShort, 254, headerY + 58);

  ctx.fillStyle = "#D4CEE6";
  ctx.font = "600 32px 'Bricolage Grotesque', system-ui, sans-serif";
  ctx.fillText(payload.artist || "BARCODE Studio", 254, headerY + 106);

  // =========================================================================
  // STYLE VARIANT 1: NEON (Acid Chrome Glass Frame)
  // =========================================================================
  if (variant === "neon") {
    ctx.save();
    drawRoundedRect(ctx, 76, 370, W - 152, 1140, 48);
    ctx.fillStyle = "rgba(12, 9, 24, 0.78)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.primary;
    ctx.stroke();
    ctx.restore();

    // Vertical neon rail
    ctx.fillStyle = palette.primary;
    drawRoundedRect(ctx, 128, 450, 12, 460, 6);
    ctx.fill();

    // Top badge pill
    const pillText = `BAR ${padBarNumber(payload.barNumber)} · ${(payload.vibeTag || "DECODED").toUpperCase()}`;
    ctx.font = "700 24px 'DM Mono', monospace";
    const pillW = Math.min(W - 260, ctx.measureText(pillText).width + 56);
    ctx.fillStyle = palette.primary;
    drawRoundedRect(ctx, 168, 444, pillW, 54, 27);
    ctx.fill();
    ctx.fillStyle = "#06040D";
    ctx.fillText(pillText, 196, 480);

    // Big kinetic bar lyric
    ctx.fillStyle = "#FFFFFF";
    const fontSize = payload.barText.length > 75 ? 58 : payload.barText.length > 42 ? 68 : 78;
    ctx.font = `800 ${fontSize}px 'Bricolage Grotesque', system-ui, sans-serif`;
    const barLines = wrapCanvasText(ctx, `“${payload.barText}”`, W - 320).slice(0, 6);
    let y = 585;
    for (const line of barLines) {
      ctx.fillText(line, 168, y);
      y += fontSize * 1.24;
    }

    // Hinglish meaning glass strip underneath
    const meaningBoxY = Math.max(y + 64, 1140);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    drawRoundedRect(ctx, 128, meaningBoxY, W - 256, 290, 32);
    ctx.fill();
    ctx.strokeStyle = `${palette.accent}70`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = "700 22px 'DM Mono', monospace";
    ctx.fillText("HINGLISH DECODE", 168, meaningBoxY + 52);

    ctx.fillStyle = "#F2EEFF";
    ctx.font = "600 34px 'Bricolage Grotesque', system-ui, sans-serif";
    const meanLines = wrapCanvasText(ctx, payload.meaningOneLine, W - 336).slice(0, 4);
    let my = meaningBoxY + 108;
    for (const ml of meanLines) {
      ctx.fillText(ml, 168, my);
      my += 46;
    }
  }

  // =========================================================================
  // STYLE VARIANT 2: STICKER (Y2K Neo-Brutalist Die-Cut Zine)
  // =========================================================================
  if (variant === "sticker") {
    ctx.save();
    ctx.translate(W / 2, 920);
    ctx.rotate(-0.032);

    // Offset hard shadow
    ctx.fillStyle = palette.secondary;
    drawRoundedRect(ctx, -440 + 22, -480 + 22, 880, 960, 46);
    ctx.fill();

    // Main acid-bright die-cut sticker card
    ctx.fillStyle = palette.primary;
    drawRoundedRect(ctx, -440, -480, 880, 960, 46);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#06040D";
    ctx.stroke();

    // Sticker top tag
    ctx.fillStyle = "#06040D";
    drawRoundedRect(ctx, -380, -420, 320, 62, 31);
    ctx.fill();
    ctx.fillStyle = palette.primary;
    ctx.font = "800 26px 'DM Mono', monospace";
    ctx.fillText(`⚡ BAR ${padBarNumber(payload.barNumber)}`, -344, -380);

    // Giant brutalist black bar typography
    ctx.fillStyle = "#06040D";
    const fontSize = payload.barText.length > 70 ? 54 : 68;
    ctx.font = `800 ${fontSize}px 'Bricolage Grotesque', system-ui, sans-serif`;
    const lines = wrapCanvasText(ctx, payload.barText, 760).slice(0, 6);
    let sy = -275;
    for (const l of lines) {
      ctx.fillText(l, -380, sy);
      sy += fontSize * 1.22;
    }

    // Meaning tape sticker at bottom
    ctx.fillStyle = "#06040D";
    drawRoundedRect(ctx, -385, 195, 770, 225, 28);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = "700 22px 'DM Mono', monospace";
    ctx.fillText("ASLI MATLAB →", -345, 248);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 32px 'Bricolage Grotesque', system-ui, sans-serif";
    const mLines = wrapCanvasText(ctx, payload.meaningOneLine, 690).slice(0, 3);
    let my = 300;
    for (const ml of mLines) {
      ctx.fillText(ml, -345, my);
      my += 44;
    }
    ctx.restore();
  }

  // =========================================================================
  // STYLE VARIANT 3: NEWSPAPER-CUT (Punk Ransom / Editorial Cutout Zine)
  // =========================================================================
  if (variant === "newspaper") {
    // Torn newsprint bar strips
    const fontSize = payload.barText.length > 68 ? 52 : 64;
    ctx.font = `800 ${fontSize}px 'Syne', Georgia, serif`;
    const barLines = wrapCanvasText(ctx, payload.barText.toUpperCase(), W - 260).slice(0, 6);

    let y = 480;
    barLines.forEach((line, idx) => {
      const tw = ctx.measureText(line).width;
      const stripW = Math.min(W - 140, tw + 72);
      const stripH = fontSize + 44;
      const angle = idx % 2 === 0 ? -0.022 : 0.018;
      const cx = 96 + stripW / 2;
      const cy = y;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      // Paper shadow
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(-stripW / 2 + 10, -stripH / 2 + 12, stripW, stripH);
      // Warm newsprint cutout strip
      ctx.fillStyle = idx === barLines.length - 1 ? palette.primary : "#F4EFE6";
      ctx.fillRect(-stripW / 2, -stripH / 2, stripW, stripH);
      ctx.fillStyle = "#08070B";
      ctx.fillText(line, -stripW / 2 + 34, fontSize * 0.34);
      ctx.restore();

      y += stripH + 22;
    });

    // Editorial footnote cutout card for Hinglish meaning
    const noteY = Math.max(y + 60, 1180);
    ctx.save();
    ctx.translate(W / 2, noteY + 135);
    ctx.rotate(0.015);
    ctx.fillStyle = "#F4EFE6";
    ctx.fillRect(-440, -135, 880, 270);
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(-440, -135, 880, 14);
    ctx.fillStyle = "#08070B";
    ctx.font = "700 22px 'DM Mono', monospace";
    ctx.fillText(`BAR ${padBarNumber(payload.barNumber)} · EDITORIAL DECODE`, -400, -76);
    ctx.font = "600 32px 'Bricolage Grotesque', system-ui, sans-serif";
    const mLines = wrapCanvasText(ctx, payload.meaningOneLine, 800).slice(0, 3);
    let my = -20;
    for (const ml of mLines) {
      ctx.fillText(ml, -400, my);
      my += 44;
    }
    ctx.restore();
  }

  // Footer BARCODE watermark
  drawBarcodeWatermark(ctx, 88, H - 220, palette.primary, "#F7F6FF");
  ctx.fillStyle = "rgba(255,255,255,0.52)";
  ctx.font = "500 22px 'DM Mono', monospace";
  ctx.fillText("1080×1920 · STORY READY", W - 390, H - 172);
}

export function BarCardModal({ open, payload, palette, onClose }: BarCardModalProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [styleVariant, setStyleVariant] = React.useState<BarCardStyleVariant>(
    palette.recommendedCardStyle
  );
  const [rendering, setRendering] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState("");

  React.useEffect(() => {
    setStyleVariant(palette.recommendedCardStyle);
  }, [palette.recommendedCardStyle, payload?.barNumber]);

  React.useEffect(() => {
    if (!open || !payload || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);
    renderBarCardCanvas(canvasRef.current, payload, palette, styleVariant)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, payload, palette, styleVariant]);

  React.useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open || !payload) return null;

  const exportCard = async (preferShare: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatusMessage("");

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 0.96)
    );
    if (!blob) return;

    const safeName = `barcode-${payload.songTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-bar-${padBarNumber(payload.barNumber)}.png`;

    // Native Web Share API on mobile when supported
    if (preferShare && typeof navigator !== "undefined" && navigator.share) {
      const file = new File([blob], safeName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${payload.songTitle} — Bar ${padBarNumber(payload.barNumber)}`,
            text: `“${payload.barText}” — decoded on BARCODE`,
          });
          setStatusMessage("Shared to Stories!");
          return;
        } catch {
          // User cancelled or share unavailable; fall through to download
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage("Downloaded 1080×1920 PNG");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="BARCODE Story Card Creator"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl liquid-glass p-5 space-y-4 animate-fade-in max-h-[94vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
              <Sparkles className="h-3 w-3" />
              1080×1920 Story Card · {palette.vibeName}
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white">
              Share This Bar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Bar Card modal"
            className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Auto-Themed Style Variant Pills */}
        <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-full p-1">
          {STYLE_VARIANTS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setStyleVariant(v.id)}
              className={cn(
                "flex-1 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                styleVariant === v.id
                  ? "bg-[#C8FF00] text-[#06040D]"
                  : "text-[#B4ADC9] hover:text-white"
              )}
            >
              {v.label}
            </button>
          ))}
        </div>

        {/* Live 9:16 Preview Canvas */}
        <div className="relative mx-auto w-[238px] sm:w-[260px] aspect-[9/16] rounded-2xl overflow-hidden border border-white/15 bg-[#06040D] shadow-2xl">
          <canvas
            ref={canvasRef}
            className="w-full h-full block object-contain"
            aria-label="1080x1920 shareable Bar Card preview"
          />
          {rendering && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center font-mono text-xs text-[#C8FF00]">
              Rendering 1080×1920…
            </div>
          )}
        </div>

        {/* Share / Download Action */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void exportCard(true)}
            className="flex-1 h-11 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95 acid-shadow"
          >
            <Share2 className="h-4 w-4" />
            Share / Save Story
          </button>
          <button
            type="button"
            onClick={() => void exportCard(false)}
            aria-label="Download PNG"
            title="Download 1080×1920 PNG"
            className="h-11 w-11 rounded-full border border-white/15 bg-white/[0.08] hover:bg-white/[0.15] text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>

        {statusMessage && (
          <div className="flex items-center justify-center gap-1.5 font-mono text-[11px] text-[#C8FF00]">
            <Check className="h-3.5 w-3.5" />
            {statusMessage}
          </div>
        )}
      </div>
    </div>
  );
}
