import type { Metadata } from "next";
import { Sniglet } from "next/font/google";
import "./globals.css";

const sniglet = Sniglet({
  variable: "--font-sniglet",
  subsets: ["latin"],
  weight: ["400", "800"],
});

export const metadata: Metadata = {
  title: "Shiba Focus — your study buddy",
  description: "A cute pixel-art Shiba Inu that keeps you company while you work.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className={`${sniglet.className} min-h-full flex flex-col`}>{children}</body>
    </html>
  );
}
