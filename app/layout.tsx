import "./globals.css";
import type { Metadata } from "next";
import { Mona_Sans } from "next/font/google";
import { Toaster } from "sonner";

const font = Mona_Sans({ weight: ["400", "600", "700"], subsets: ["latin"], variable: "--mona" });

export const metadata: Metadata = {
   title: { default: "Grxnd Auto DMs", template: "%s | Grxnd Auto DMs" },
   icons: { icon: "/logo-192.png", apple: "/logo-192.png" },
   robots: { index: false },
};

export default function RootLayout ({ children }: { children: React.ReactNode }) {
   return (
      <html lang="en-GB" className={font.variable}>
         <body><main>{children}</main><Toaster richColors position="top-center" /></body>
      </html>
   );
}
