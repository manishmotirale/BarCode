import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Mono, Syne } from "next/font/google";
import { PwaRegister } from "@/components/pwa/pwa-register";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const syne = Syne({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-syne",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "BARCODE — Drop a song. Decode the bars.",
    template: "%s · BARCODE",
  },
  description:
    "Search any rap song, vibe to synced lyrics, and tap any line for an instant Hinglish bar breakdown.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BARCODE",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "16x16" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#06040D",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${syne.variable} ${dmMono.variable} dark`}
    >
      <body className="bg-[#06040D] text-[#F7F6FF] font-sans antialiased selection:bg-[#C8FF00] selection:text-[#06040D]">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
