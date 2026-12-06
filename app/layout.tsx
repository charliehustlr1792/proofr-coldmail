import type { Metadata } from "next";
import { QueryProvider } from "@/app/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Coldmap — thoughtful outreach, made personal",
  description:
    "Find the right Indian startup founders and write outreach that starts with what you have in common."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
