import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/800-italic.css";
import "@fontsource/barlow/900-italic.css";
import "./globals.css";
export const metadata = {
  title: "GaysHaven | Multiplayer Roleplay",
  description: "First-person multiplayer roleplay in Susrutha Hills.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
