import "./globals.css";

export const metadata = {
  title: "APPTANT — A4 Photo Template Editor",
  description:
    "Simple browser-based A4 portrait photo-template editor with live preview and print-ready 300 DPI PNG export.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
