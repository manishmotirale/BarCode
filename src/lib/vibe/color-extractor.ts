export type BarCardStyleVariant = "neon" | "sticker" | "newspaper";

export interface AlbumVibePalette {
  primary: string;
  secondary: string;
  accent: string;
  bgTint: string;
  vibeName: string;
  recommendedCardStyle: BarCardStyleVariant;
}

export const DEFAULT_VIBE_PALETTE: AlbumVibePalette = {
  primary: "#C8FF00",
  secondary: "#FF2E93",
  accent: "#00F0FF",
  bgTint: "#120826",
  vibeName: "Acid Cypher",
  recommendedCardStyle: "neon",
};

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function getProxiedArtworkUrl(artworkUrl?: string | null): string | null {
  if (!artworkUrl) return null;
  if (artworkUrl.startsWith("/") || artworkUrl.startsWith("data:") || artworkUrl.startsWith("blob:")) {
    return artworkUrl;
  }
  return `/api/artwork?url=${encodeURIComponent(artworkUrl)}`;
}

/**
 * Extracts 3 vibrant dominant colors from album artwork on an offscreen canvas
 * and derives a matching Gen-Z vibe mood + Bar Card style recommendation.
 */
export async function extractAlbumPalette(
  artworkUrl?: string | null
): Promise<AlbumVibePalette> {
  if (typeof window === "undefined" || !artworkUrl) {
    return DEFAULT_VIBE_PALETTE;
  }

  const proxied = getProxiedArtworkUrl(artworkUrl);
  if (!proxied) return DEFAULT_VIBE_PALETTE;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    const timeout = setTimeout(() => resolve(DEFAULT_VIBE_PALETTE), 3500);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const size = 48;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(DEFAULT_VIBE_PALETTE);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // Quantize pixels into 12 hue buckets (30deg each) weighted by saturation & vibrancy
        const buckets: {
          weight: number;
          hSum: number;
          sSum: number;
          lSum: number;
          count: number;
        }[] = Array.from({ length: 12 }, () => ({
          weight: 0,
          hSum: 0,
          sSum: 0,
          lSum: 0,
          count: 0,
        }));

        let avgSat = 0;
        let sampleCount = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const [h, s, l] = rgbToHsl(r, g, b);
          avgSat += s;
          sampleCount += 1;

          // Ignore near-pure black/white background noise
          if (l < 12 || l > 90) continue;
          const bIdx = Math.floor(h / 30) % 12;
          const vibrancy = (s / 100) * (1 - Math.abs(l - 54) / 55) + 0.08;
          buckets[bIdx].weight += vibrancy;
          buckets[bIdx].hSum += h;
          buckets[bIdx].sSum += s;
          buckets[bIdx].lSum += l;
          buckets[bIdx].count += 1;
        }

        const meanSat = sampleCount > 0 ? avgSat / sampleCount : 40;
        const ranked = buckets
          .map((b, idx) => ({ ...b, idx }))
          .filter((b) => b.count > 0)
          .sort((a, b) => b.weight - a.weight);

        if (ranked.length === 0 || meanSat < 14) {
          // Monochrome / gritty cover art -> Newspaper-cut zine style with Acid Lime spark!
          resolve({
            primary: "#C8FF00",
            secondary: "#F7F6FF",
            accent: "#FF2E93",
            bgTint: "#0D0B14",
            vibeName: "Gritty Zine",
            recommendedCardStyle: "newspaper",
          });
          return;
        }

        const pickDistinct = () => {
          const picks = [ranked[0]];
          for (const cand of ranked.slice(1)) {
            if (picks.length >= 3) break;
            const farEnough = picks.every((p) => {
              const diff = Math.abs(p.idx - cand.idx);
              return Math.min(diff, 12 - diff) >= 2;
            });
            if (farEnough) picks.push(cand);
          }
          return picks;
        };

        const picked = pickDistinct();
        const h1 = picked[0].hSum / picked[0].count;
        const s1 = Math.max(76, Math.min(98, picked[0].sSum / picked[0].count + 16));
        const l1 = Math.max(54, Math.min(64, picked[0].lSum / picked[0].count));

        const h2 = picked[1] ? picked[1].hSum / picked[1].count : (h1 + 145) % 360;
        const s2 = picked[1] ? Math.max(72, Math.min(96, picked[1].sSum / picked[1].count + 14)) : 90;
        const l2 = 58;

        const h3 = picked[2] ? picked[2].hSum / picked[2].count : (h1 + 230) % 360;
        const s3 = 88;
        const l3 = 60;

        // Pick vibe name & card style from hue family
        let vibeName = "Neon Aura";
        let recommendedCardStyle: BarCardStyleVariant = "neon";
        if (h1 >= 0 && h1 < 48) {
          vibeName = "Inferno Heat";
          recommendedCardStyle = "sticker";
        } else if (h1 >= 48 && h1 < 150) {
          vibeName = "Acid Wave";
          recommendedCardStyle = "neon";
        } else if (h1 >= 150 && h1 < 250) {
          vibeName = "Cyber Cold";
          recommendedCardStyle = "neon";
        } else {
          vibeName = "Hyper Haze";
          recommendedCardStyle = "sticker";
        }

        resolve({
          primary: hslToHex(h1, s1, l1),
          secondary: hslToHex(h2, s2, l2),
          accent: hslToHex(h3, s3, l3),
          bgTint: hslToHex(h1, 48, 8),
          vibeName,
          recommendedCardStyle,
        });
      } catch {
        resolve(DEFAULT_VIBE_PALETTE);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(DEFAULT_VIBE_PALETTE);
    };

    img.src = proxied;
  });
}
