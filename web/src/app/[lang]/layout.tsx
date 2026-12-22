import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { AuthGate, AuthProvider } from "@/components/auth";
import { ConfirmProvider } from "@/components/dialog";
import { I18nProvider } from "@/components/i18n";
import { BottomNav, TopNav } from "@/components/nav";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { StartupImages } from "@/components/startup-images";
import { isLocale, LOCALES, translations } from "@/lib/i18n";
import "../globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

// One prerendered copy of the app per language. The proxy picks which to serve.
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return {
    title: { default: "Nexp", template: "%s · Nexp" },
    description: isLocale(lang) ? translations(lang).description : undefined,
    applicationName: "Nexp",
    appleWebApp: {
      capable: true,
      title: "Nexp",
      statusBarStyle: "default",
    },
    // iOS only shows the startup screen (see `StartupImages`) when it finds this tag, and Next
    // writes `mobile-web-app-capable` in its place.
    // `text-scale` has Chrome on Android size the page from the device's text size setting.
    other: { "apple-mobile-web-app-capable": "yes", "text-scale": "scale" },
  };
}

export const viewport: Viewport = {
  // Known before the stylesheet is: the page is never drawn in the wrong scheme.
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#37102b" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <html lang={lang} className={`${inter.variable} h-full`}>
      <body>
        <ServiceWorkerRegister />
        <StartupImages />
        <I18nProvider locale={lang}>
          <ConfirmProvider>
            <div className="app">
              <AuthProvider>
                <TopNav />
                <AuthGate>{children}</AuthGate>
                <BottomNav />
              </AuthProvider>
            </div>
          </ConfirmProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
