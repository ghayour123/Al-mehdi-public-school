import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import "./globals.css";
import type { Metadata } from "next";
import { Toaster } from "@/components/client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "Al Mehdi Public School — Free education, PEF affiliated", template: "%s · Al Mehdi Public School" },
  icons: { icon: "/icon.png", apple: "/icon.png" },
  description: "Al Mehdi Public School, Punjab, Pakistan. Affiliated with the Punjab Education Foundation. Education and books are free.",
};

const theme = `try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: theme }} /></head>
      <body>{children}<Toaster /></body>
    </html>
  );
}
