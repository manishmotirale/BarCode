import { cn } from "@/lib/utils";

interface BarcodeLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  animated?: boolean;
  className?: string;
}

/**
 * Funky Gen-Z BARCODE mark:
 * Asymmetric vertical barcode bars sculpted into an audio waveform with a blazing Acid Lime center spike.
 */
export function BarcodeMark({
  className,
  animated = false,
}: {
  className?: string;
  animated?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 36 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-7 w-9 shrink-0", className)}
      aria-hidden="true"
    >
      <rect x="1.5" y="6" width="2.2" height="16" rx="1" fill="#F7F6FF" fillOpacity="0.92" />
      <rect x="5.5" y="10" width="1.4" height="8" rx="0.7" fill="#FF2E93" />
      <rect
        x="9"
        y="4"
        width="2.6"
        height="20"
        rx="1.2"
        fill="#F7F6FF"
        className={animated ? "waveform-bar-anim" : undefined}
        style={animated ? { animationDelay: "0ms" } : undefined}
      />
      <rect x="13.6" y="8" width="1.5" height="12" rx="0.75" fill="#B4ADC9" />
      <rect
        x="17"
        y="1.5"
        width="3"
        height="25"
        rx="1.2"
        fill="#C8FF00"
        className={animated ? "waveform-bar-anim" : undefined}
        style={animated ? { animationDelay: "180ms" } : undefined}
      />
      <rect x="22" y="7" width="1.6" height="14" rx="0.8" fill="#00F0FF" />
      <rect
        x="25.4"
        y="4.5"
        width="2.5"
        height="19"
        rx="1.1"
        fill="#F7F6FF"
        className={animated ? "waveform-bar-anim" : undefined}
        style={animated ? { animationDelay: "360ms" } : undefined}
      />
      <rect x="29.8" y="10" width="1.4" height="8" rx="0.7" fill="#A855F7" />
      <rect x="32.6" y="6" width="2.2" height="16" rx="1" fill="#F7F6FF" fillOpacity="0.92" />
    </svg>
  );
}

export function BarcodeLogo({
  compact = false,
  showTagline = false,
  animated = false,
  className,
}: BarcodeLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="inline-flex h-9 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-1.5 shadow-[0_0_24px_rgba(200,255,0,0.12)]">
        <BarcodeMark animated={animated} className="h-5 w-7" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-[family-name:var(--font-display)] text-[18px] font-extrabold tracking-[-0.04em] text-[#F7F6FF]">
            BAR<span className="text-[#C8FF00]">CODE</span>
          </span>
          {showTagline && (
            <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#B4ADC9]">
              Decode the bars
            </span>
          )}
        </span>
      )}
    </span>
  );
}
