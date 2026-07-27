import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Klintskär",
  description:
    "Jacob Klintskär's personal website and self-hosted learning project.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
