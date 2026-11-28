import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./garage.css";
import "./combat.css";

export const metadata: Metadata = {
  title: "Blitz Sim — ангар и бои с ботами",
  description:
    "Полноценная веб-игра в стиле World of Tanks Blitz: 3D-ангар, реальные иконки танков, магазин со всеми контейнерами, 3D-анимация выпадения и танковые бои против ботов.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className="dark">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icons/blitz.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icons/blitz-192.png" />
        <meta name="theme-color" content="#0a0e14" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="WoT Blitz" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('beforeinstallprompt', function(e) { e.preventDefault(); window.__blitzInstall = e; });
              if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function(){});
                });
              }
            `,
          }}
        />
      </head>
      <body className="bg-[#0a0e14] text-slate-100 antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
