import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ConfirmProvider } from "@/components/dialog";
import { BottomNav, TopNav } from "@/components/nav";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Nexp", template: "%s · Nexp" },
  description: "Track your expenses",
  applicationName: "Nexp",
  appleWebApp: {
    capable: true,
    title: "Nexp",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#37102b" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body>
        <ServiceWorkerRegister />
        <ConfirmProvider>
          <div className="app">
            <TopNav />
            {children}
            <BottomNav />
          </div>
        </ConfirmProvider>
      </body>
    </html>
  );
}
