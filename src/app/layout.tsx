import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { getSelectedCurrency } from "@/lib/auth";
import { OmniholicAiWidget } from "@/components/everest-ai-widget";
import { ScrollProgressBar } from "@/components/motion";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://omniholic.com"),
  title: {
    default: "OMNIHOLIC — Licensed Digital Software, AI Tools & APIs",
    template: "%s | OMNIHOLIC",
  },
  description:
    "Omniholic.com offers licensed software subscriptions, AI assistants, creative applications, official prepaid vouchers, and BYOK developer APIs with transparent INR and USD pricing.",
  openGraph: {
    title: "OMNIHOLIC — Omniholic.com",
    description: "Licensed software subscriptions, AI tools, creative suites, and developer APIs with clear terms and dedicated support.",
    type: "website",
    locale: "en_IN",
    siteName: "OMNIHOLIC",
    url: "https://omniholic.com",
  },
  robots: { index: true, follow: true },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialCurrency = await getSelectedCurrency();
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-canvas text-fg antialiased selection:bg-accent/15 selection:text-fg">
        <Providers initialCurrency={initialCurrency}>
          <ScrollProgressBar />
          {children}
          <OmniholicAiWidget />
        </Providers>
      </body>
    </html>
  );
}
