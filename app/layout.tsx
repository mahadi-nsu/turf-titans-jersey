import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Turf Titans | Jersey",
  description: "Personalise your Turf Titans jersey with your name, number and size.",
  icons: { icon: "/images/club-logo.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
