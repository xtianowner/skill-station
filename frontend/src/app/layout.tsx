import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { TopNav } from "@/components/top-nav";
import { Toaster } from "@/components/ui/sonner";
import { LocaleProvider } from "@/lib/i18n";
import { OnboardingMount } from "@/components/onboarding/mount";

// Phase 2: Inter (sans) + JetBrains Mono (mono) per Minimal Swiss decision.
// Inter has solid CJK fallback via system; mono carries the dev-tool semantic.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "skill-station",
  description: "Manage Anthropic skills across local AI clients",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <LocaleProvider>
          <TopNav />
          <main className="flex-1 px-5 py-7 sm:px-8 sm:py-10 max-w-6xl w-full mx-auto min-w-0">
            {children}
          </main>
          <Toaster />
          <OnboardingMount />
        </LocaleProvider>
      </body>
    </html>
  );
}
