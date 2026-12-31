import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9fafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0e12" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://synqsquad.vercel.app"),
  title: "XYERO | Building High-Trust Collaborator Networks — Home of RIVQ",
  description:
    "Xyero builds quiet, verified collaboration tools for ambitious builders and researchers. Explore who we are, why we built RIVQ, and sign in to access the live directory.",
  keywords: [
    "Xyero",
    "RIVQ",
    "hackathon teammate finder",
    "research collaborator",
    "SIH 2026 team finder",
    "ETHGlobal teammate",
    "AI paper co-author",
    "NeurIPS collaborator",
    "open to collaborate",
    "talent directory",
  ],
  authors: [{ name: "Rajnish Singh" }, { name: "Xyero Team" }],
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "RIVQ",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "RIVQ | Match & Build Winning Teams",
    description:
      "Two-way discovery for hackathons and research collaborations. Zero noise, verified Google accounts, connect directly on Gmail.",
    type: "website",
    url: "https://synqsquad.vercel.app",
    siteName: "RIVQ",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "RIVQ Logo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "RIVQ | Find Hackathon Teammates & Research Co-Authors",
    description:
      "Two-way discovery for hackathons and research. Verified Google accounts, talk directly on Gmail.",
    images: ["/og-image.png"],
  },
  verification: {
    google: "google61d96b399c5e87d8",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`h-full antialiased dark ${cormorantGaramond.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans selection:bg-[#8c6239] selection:text-[#f4f0ea]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
