import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SidebarCart from "@/components/SidebarCart";
import { Providers } from "@/components/Providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Amazon SmartCart AI — Shop by Goal, Not by Product",
  description: "Reimagining Shopping: From Intent to Cart in Seconds. AI-powered goal-centric shopping on Amazon.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#EAEDED] min-h-screen flex flex-col`}>
        <Providers>
          <Navbar />
          <SidebarCart />
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
