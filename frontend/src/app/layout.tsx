import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "BloodChain | Real-Time Geospatial PWA",
  description: "Production-ready real-time geospatial emergency logistics tracker powered by PostGIS & Socket.IO",
  manifest: "/manifest.json",
  applicationName: "BloodChain",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BloodChain",
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/icons/icon-192x192.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-950 text-slate-100 min-h-screen antialiased selection:bg-rose-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
