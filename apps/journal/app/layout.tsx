import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Inter, Literata } from "next/font/google";
import "./globals.css";
import "./rituel.css";
import "./ame.css";
import "./bibliotheque.css";
import "./rapport.css";
import { Sidebar, MobileBar } from "@/components/Nav";
import ToastHost from "@/components/ToastHost";
import AppNotices from "@/components/AppNotices";
import OpeningSequence from "@/components/OpeningSequence";
import SpotlightLayer from "@/components/SpotlightLayer";
import ImpressionPage from "@/components/monde/ImpressionPage";

const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

/** La voix des livres : dessinée pour la lecture longue à l'écran. */
const livre = Literata({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-livre",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Journal — Organisation & Disciplines",
  description: "Module Journal — Productivity Core",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Journal",
  },
  other: {
    // Ancien nom du tag "capable" (mobile-web-app-capable) -- garde la compatibilite
    // avec les versions d'iOS Safari qui ne reconnaissent que le prefixe apple-.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0908",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${livre.variable}`}>
      <body>
        {/* Avant le premier rendu : cache les cartes que la ligne va dessiner. */}
        <script dangerouslySetInnerHTML={{ __html: `if(!location.pathname.startsWith("/lobby")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.trace="page"` }} />
        <OpeningSequence />
        <SpotlightLayer />
        <div className="app">
          <Sidebar />
          <div className="content">
            <AppNotices />
            {children}
          </div>
        </div>
        <MobileBar />
        <ToastHost />
        <ImpressionPage />
      </body>
    </html>
  );
}
