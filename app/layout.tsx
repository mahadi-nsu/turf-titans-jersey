import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Kit Room | Tyrd Titans",
  description: "Your name. Your number. Your club. Personalise your Tyrd Titans jersey and find your perfect fit.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
