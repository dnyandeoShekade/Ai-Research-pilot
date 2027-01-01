import "./globals.css";

export const metadata = {
  title: "PaperTrail",
  description: "AI-powered research and research automation platform.",
  applicationName: "PaperTrail",
  manifest: "/manifest.webmanifest",
  icons: {
    apple: "/icons/orbit-apple.png",
  },
  appleWebApp: {
    capable: true,
    title: "PaperTrail",
    statusBarStyle: "default",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090B",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
