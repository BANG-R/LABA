import "./globals.css";
export const metadata = {
  icons: { icon: "/icon.svg" },
  title: "LABA POS — Aplikasi Belajar",
  description: "Kasir, persediaan dan laporan usaha",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
