import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Anton, Antonio, Archivo_Black, Bowlby_One, Bricolage_Grotesque, Caveat, DM_Sans, Dosis, Fredoka, Inter, JetBrains_Mono, Onest, Outfit, Playfair_Display, Unbounded } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"] });
const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });
const antonio = Antonio({ variable: "--font-antonio", subsets: ["latin"] });
const archivo = Archivo_Black({ variable: "--font-archivo", subsets: ["latin"], weight: "400" });
const bowlby = Bowlby_One({ variable: "--font-bowlby", subsets: ["latin"], weight: "400" });
const onest = Onest({ variable: "--font-onest", subsets: ["latin"] });
const dosis = Dosis({ variable: "--font-dosis", subsets: ["latin"] });
const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], weight: ["700", "900"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

const DESCRIPTION = "Créez le « Wrapped » de votre couple, de votre groupe WhatsApp ou de votre entreprise. Des stories prêtes à partager, faites avec vos vrais chiffres. Rien ne quitte votre téléphone.";

export const metadata: Metadata = {
  // Shared links need full addresses for their preview image (app/opengraph-image.png).
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  applicationName: "WrapCraft",
  openGraph: { type: "website", siteName: "WrapCraft", locale: "fr_FR", title: "WrapCraft · Votre année en stories", description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: "WrapCraft · Votre année en stories", description: DESCRIPTION },
  title: {
    default: "WrapCraft · Votre année en stories",
    template: "%s · WrapCraft",
  },
  description: DESCRIPTION,
};

export const viewport: Viewport = {
  themeColor: "#FF5C39",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${dmSans.variable} ${inter.variable} ${outfit.variable} ${unbounded.variable} ${fredoka.variable} ${anton.variable} ${antonio.variable} ${archivo.variable} ${bowlby.variable} ${onest.variable} ${dosis.variable} ${bricolage.variable} ${caveat.variable} ${playfair.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Analytics />
        <ServiceWorker />
      </body>
    </html>
  );
}
