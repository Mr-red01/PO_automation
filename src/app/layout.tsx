import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Oakmere Industrial — PO Automation Pipeline",
  description:
    "Purchase order automation pipeline for Oakmere Industrial (fake demo data). AI reads the PDF, deterministic checks verify fields, human approves to write to ERP, CRM, folder, order log, and email.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="font-sans antialiased bg-[#080c11] text-slate-100 pipeline-grid-bg">
        {children}
      </body>
    </html>
  );
}
