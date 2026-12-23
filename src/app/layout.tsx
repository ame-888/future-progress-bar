import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Future Progress Bar — Humanity's Real-Time Technological Trajectory",
  description:
    "Live real-time progress tracker measuring humanity's trajectory from January 1, 2000 toward 20 civilizational technological milestones.",
  openGraph: {
    title: "Future Progress Bar",
    description:
      "Live progress from Jan 1, 2000 toward 20 major technological breakthroughs—anchored by strict resolution criteria and daily evidence-based forecasts.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#05080d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
