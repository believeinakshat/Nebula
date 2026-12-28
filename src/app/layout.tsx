import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import "./clay.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "Sila صلة: a CRM for any business",
  description: "Customers, pipeline, team access and plans for any business, with a real estate version built in. A working demo with made-up people.",
};
export const viewport: Viewport = { themeColor: "#f1edee" };

// Picks light or dark before the first paint. The key is shared with the portfolio.
const pickTheme = `try{var t=localStorage.getItem('theme')}catch(e){}if(t!=='dark')t='light';document.documentElement.dataset.theme=t`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: pickTheme }} /></head>
      <body>{children}</body>
    </html>
  );
}
