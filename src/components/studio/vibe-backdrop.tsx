"use client";

import * as React from "react";
import type { AlbumVibePalette } from "@/lib/vibe/color-extractor";

interface VibeBackdropProps {
  palette: AlbumVibePalette;
  artworkUrl?: string | null;
  isPlaying: boolean;
  energyLevel?: number; // 0..1 derived from rhyme density / syllables
}

/**
 * Funky, reactive Music-Vibe background canvas + liquid album-art aurora.
 * Dynamically morphs colors, floating vinyl/wave geometry, and beat pulse to match each song's theme.
 */
export function VibeBackdrop({
  palette,
  artworkUrl,
  isPlaying,
  energyLevel = 0.55,
}: VibeBackdropProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  // Sync dynamic CSS variables onto :root so borders, progress bars, and glows auto-theme!
  React.useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--vibe-1", palette.primary);
    root.style.setProperty("--vibe-2", palette.secondary);
    root.style.setProperty("--vibe-3", palette.accent);
    root.style.setProperty("--vibe-tint", palette.bgTint);
  }, [palette]);

  // Kinetic neon harmonic ribbon & vinyl pulse ring background animation
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let animId = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const speed = isPlaying ? 0.028 + energyLevel * 0.025 : 0.007;
      phase += prefersReduced ? 0 : speed;
      const beatPulse = isPlaying
        ? Math.pow(Math.max(0, Math.sin(phase * 2.2)), 4)
        : 0.12;

      // 1. Subtle glowing vinyl sonar rings centered around the upper stage
      const cx = w * 0.5;
      const cy = h * 0.42;
      const baseR = Math.min(w, h) * 0.24;

      ctx.save();
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const radius = baseR + rIdx * 96 + beatPulse * (32 + rIdx * 14);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          rIdx === 0
            ? palette.primary
            : rIdx === 1
            ? palette.secondary
            : palette.accent;
        ctx.globalAlpha = isPlaying ? 0.22 - rIdx * 0.04 + beatPulse * 0.14 : 0.1 - rIdx * 0.02;
        ctx.lineWidth = rIdx === 0 ? 1.8 : 1.2;
        ctx.stroke();
      }

      // 2. Luminous harmonic soundwave ribbons gliding across the lower studio horizon
      const waveConfigs = [
        {
          color: palette.primary,
          yFrac: 0.74,
          amp: isPlaying ? 34 + beatPulse * 26 : 16,
          freq: 0.0042,
          shift: 1.0,
          alpha: isPlaying ? 0.55 : 0.28,
        },
        {
          color: palette.secondary,
          yFrac: 0.79,
          amp: isPlaying ? 28 + beatPulse * 20 : 14,
          freq: 0.0056,
          shift: -1.35,
          alpha: isPlaying ? 0.48 : 0.24,
        },
        {
          color: palette.accent,
          yFrac: 0.84,
          amp: isPlaying ? 22 + beatPulse * 16 : 12,
          freq: 0.0071,
          shift: 0.7,
          alpha: isPlaying ? 0.42 : 0.22,
        },
      ];

      for (const cfg of waveConfigs) {
        ctx.beginPath();
        const yBase = h * cfg.yFrac;
        for (let x = 0; x <= w; x += 18) {
          const y =
            yBase +
            Math.sin(x * cfg.freq + phase * cfg.shift) * cfg.amp +
            Math.cos(x * cfg.freq * 0.55 - phase * 0.8) * (cfg.amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = cfg.color;
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = isPlaying ? 18 : 10;
        ctx.globalAlpha = cfg.alpha;
        ctx.lineWidth = isPlaying ? 2.2 : 1.5;
        ctx.stroke();
      }

      // 3. Subtle bottom-edge BARCODE equalizer pulse bars when audio is playing
      if (isPlaying) {
        ctx.shadowBlur = 10;
        const barCount = Math.min(48, Math.max(24, Math.floor(w / 32)));
        const step = w / barCount;
        for (let i = 0; i < barCount; i++) {
          const normX = i / barCount;
          const wave =
            Math.abs(Math.sin(phase * 1.9 + i * 0.48)) * 0.65 +
            Math.abs(Math.cos(phase * 1.15 - i * 0.31)) * 0.35;
          const barH = 10 + wave * (42 + beatPulse * 46) * (0.45 + energyLevel * 0.65);
          const x = i * step + step * 0.3;
          const color =
            normX < 0.35
              ? palette.secondary
              : normX < 0.7
              ? palette.accent
              : palette.primary;
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.globalAlpha = 0.26 + beatPulse * 0.16;
          ctx.fillRect(x, h - barH, Math.max(3, step * 0.28), barH);
        }
      }

      ctx.restore();
      ctx.globalAlpha = 1;

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [palette, isPlaying, energyLevel]);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: palette.bgTint }}
      aria-hidden="true"
    >
      {/* Signature BARCODE Late-Night Hip-Hop Soundstage Wallpaper (consistent across EVERY page!) */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-1000"
        style={{
          backgroundImage: "url('/bg/barcode-studio-bg.jpg')",
          opacity: artworkUrl ? 0.64 : 0.9,
          transform: isPlaying ? "scale(1.03)" : "scale(1)",
        }}
      />

      {/* Active Song Album Artwork Saturated Color Wash (tints the studio to each track's mood) */}
      {artworkUrl && (
        <div
          className="absolute inset-0 scale-125 bg-cover bg-center blur-3xl saturate-[1.8] mix-blend-screen opacity-28 transition-all duration-1000"
          style={{ backgroundImage: `url(${artworkUrl})` }}
        />
      )}

      {/* Tri-Color Dynamic Stage Lighting Orbs (blended with screen so studio details stay crisp) */}
      <div
        className="absolute -top-24 -left-24 h-[520px] w-[520px] rounded-full blur-[130px] mix-blend-screen animate-float-slow transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, ${palette.secondary}66 0%, transparent 70%)`,
          opacity: isPlaying ? 0.72 : 0.45,
        }}
      />
      <div
        className="absolute top-[8%] -right-24 h-[520px] w-[520px] rounded-full blur-[130px] mix-blend-screen animate-float-slow transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, ${palette.primary}5C 0%, transparent 70%)`,
          animationDelay: "2.4s",
          opacity: isPlaying ? 0.68 : 0.4,
        }}
      />
      <div
        className="absolute -bottom-32 left-[26%] h-[460px] w-[460px] rounded-full blur-[130px] mix-blend-screen animate-float-slow transition-colors duration-700"
        style={{
          background: `radial-gradient(circle, ${palette.accent}52 0%, transparent 70%)`,
          animationDelay: "4.6s",
          opacity: isPlaying ? 0.62 : 0.35,
        }}
      />

      {/* Interactive Soundwave, Equalizer & Vinyl Sonar Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Streetwear Halftone Texture + Gentle Readability Center Glow (preserves studio visuals!) */}
      <div className="absolute inset-0 zine-dots opacity-20" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 50% 40%, rgba(6, 4, 13, 0.24) 0%, rgba(6, 4, 13, 0.42) 65%, rgba(6, 4, 13, 0.62) 100%)",
        }}
      />
    </div>
  );
}
