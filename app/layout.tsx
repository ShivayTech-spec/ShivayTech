import type { Metadata } from "next";
import "./globals.css";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import GuideBot from "@/components/layout/GuideBot";

export const metadata: Metadata = {
  title: {
    default: "ShivayTech | Web Development & Digital Services",
    template: "%s | ShivayTech",
  },
  description:
    "ShivayTech builds professional websites and provides digital services to help businesses grow online.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Navbar />
        <main>{children}</main>
        <GuideBot />
        <Footer />
      </body>
    </html>
  );
}