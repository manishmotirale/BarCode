export interface RhymeColorStyle {
  bg: string;
  bgActive: string;
  border: string;
  text: string;
  dot: string;
  badge: string;
  underline: string;
}

const PALETTE: Record<string, RhymeColorStyle> = {
  violet: {
    bg: "bg-[#C8FF00]/16",
    bgActive: "bg-[#C8FF00]/32",
    border: "border-[#C8FF00]/55",
    text: "text-[#E4FF7A]",
    dot: "bg-[#C8FF00]",
    badge: "bg-[#C8FF00]/15 text-[#E4FF7A] border-[#C8FF00]/45",
    underline: "decoration-[#C8FF00]",
  },
  blue: {
    bg: "bg-[#FF2E93]/18",
    bgActive: "bg-[#FF2E93]/34",
    border: "border-[#FF2E93]/55",
    text: "text-[#FF8AC2]",
    dot: "bg-[#FF2E93]",
    badge: "bg-[#FF2E93]/16 text-[#FF8AC2] border-[#FF2E93]/45",
    underline: "decoration-[#FF2E93]",
  },
  cyan: {
    bg: "bg-[#00F0FF]/16",
    bgActive: "bg-[#00F0FF]/30",
    border: "border-[#00F0FF]/55",
    text: "text-[#7CF7FF]",
    dot: "bg-[#00F0FF]",
    badge: "bg-[#00F0FF]/15 text-[#7CF7FF] border-[#00F0FF]/45",
    underline: "decoration-[#00F0FF]",
  },
  indigo: {
    bg: "bg-[#A855F7]/20",
    bgActive: "bg-[#A855F7]/36",
    border: "border-[#A855F7]/55",
    text: "text-[#D8B4FE]",
    dot: "bg-[#A855F7]",
    badge: "bg-[#A855F7]/18 text-[#D8B4FE] border-[#A855F7]/45",
    underline: "decoration-[#A855F7]",
  },
  teal: {
    bg: "bg-[#34D399]/16",
    bgActive: "bg-[#34D399]/32",
    border: "border-[#34D399]/50",
    text: "text-[#6EE7B7]",
    dot: "bg-[#34D399]",
    badge: "bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/40",
    underline: "decoration-[#34D399]",
  },
  amber: {
    bg: "bg-[#FF9500]/18",
    bgActive: "bg-[#FF9500]/32",
    border: "border-[#FF9500]/50",
    text: "text-[#FFCB7D]",
    dot: "bg-[#FF9500]",
    badge: "bg-[#FF9500]/16 text-[#FFCB7D] border-[#FF9500]/45",
    underline: "decoration-[#FF9500]",
  },
  rose: {
    bg: "bg-[#F43F5E]/18",
    bgActive: "bg-[#F43F5E]/34",
    border: "border-[#F43F5E]/50",
    text: "text-[#FDA4AF]",
    dot: "bg-[#F43F5E]",
    badge: "bg-[#F43F5E]/16 text-[#FDA4AF] border-[#F43F5E]/45",
    underline: "decoration-[#F43F5E]",
  },
  emerald: {
    bg: "bg-[#60A5FA]/18",
    bgActive: "bg-[#60A5FA]/32",
    border: "border-[#60A5FA]/50",
    text: "text-[#93C5FD]",
    dot: "bg-[#60A5FA]",
    badge: "bg-[#60A5FA]/15 text-[#93C5FD] border-[#60A5FA]/40",
    underline: "decoration-[#60A5FA]",
  },
};

export function getRhymeColorStyle(colorKey: string): RhymeColorStyle {
  return PALETTE[colorKey] ?? PALETTE.violet;
}
