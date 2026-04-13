import type { Metadata } from "next";
import { Manrope } from "next/font/google";

import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

const manrope = Manrope({ subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "PartsTrade.kz",
  description: "Тендерная площадка для покупателей и продавцов"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className={manrope.className}>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
