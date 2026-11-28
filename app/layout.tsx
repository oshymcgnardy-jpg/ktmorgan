import type { Metadata, Viewport } from "next";
import Pwa from "./pwa";
import "./globals.css";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  title: "KTmorgan Finanças",
  description: "Controle seus gastos e receitas, com orçamentos e relatórios. Funciona offline.",
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icon-192.png`, apple: `${base}/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: "KTmorgan", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#2557c4",
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <Pwa />
      </body>
    </html>
  );
}
