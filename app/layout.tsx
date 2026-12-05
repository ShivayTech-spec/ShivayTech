import type { Metadata } from "next";
import "./globals.css";
import { Suspense } from "react";

import Navbar from "../components/layout/Navbar";
import Footer from "../components/layout/Footer";
import GuideBot from "@/components/layout/GuideBot";
import HideOnAdmin from "../components/layout/HideOnAdmin";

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
        <Suspense fallback={null}>
          <HideOnAdmin>
            <Navbar />
          </HideOnAdmin>
        </Suspense>
        <main>{children}</main>
        <Suspense fallback={null}>
          <HideOnAdmin>
            <GuideBot />
            <Footer />
          </HideOnAdmin>
        </Suspense>
      </body>
    </html>
  );
}