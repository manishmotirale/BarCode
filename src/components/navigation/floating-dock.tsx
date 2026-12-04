"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookMarked,
  Disc3,
  Gamepad2,
  Heart,
  Mic2,
  Swords,
  Tv,
} from "lucide-react";
import { cn } from "@/lib/utils";

const DOCK_ITEMS = [
  { href: "/", label: "Studio", icon: Disc3, match: ["/"] },
  { href: "/shows", label: "Shows", icon: Tv, match: ["/shows"] },
  { href: "/vault", label: "Vault", icon: Heart, match: ["/vault"] },
  { href: "/game", label: "Game", icon: Gamepad2, match: ["/game"] },
  { href: "/artists", label: "Versus", icon: Swords, match: ["/artists"] },
  { href: "/cypher", label: "Cypher", icon: Mic2, match: ["/cypher"] },
  { href: "/slang", label: "Slang", icon: BookMarked, match: ["/slang"] },
];

export function FloatingDock({ hidden = false }: { hidden?: boolean }) {
  const pathname = usePathname();
  if (hidden) return null;

  return (
    <nav
      aria-label="BARCODE Floating Dock"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-1rem)]"
    >
      <div className="rounded-full liquid-glass px-2 py-1.5 flex items-center gap-0.5 sm:gap-1 shadow-[0_16px_50px_rgba(0,0,0,0.65)]">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.match.includes(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 h-10 text-[11px] font-bold transition-all duration-150 active:scale-95",
                isActive
                  ? "text-[#06040D]"
                  : "text-[#B4ADC9] hover:text-white hover:bg-white/[0.08]"
              )}
              style={
                isActive
                  ? {
                      backgroundColor: "var(--vibe-1, #C8FF00)",
                      boxShadow: "0 0 22px rgba(200,255,0,0.3)",
                    }
                  : undefined
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className={cn(isActive ? "inline" : "hidden sm:inline")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
