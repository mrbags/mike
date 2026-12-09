import type { Metadata } from "next";
// Self-hosted Inter and EB Garamond; sets --font-inter and --font-eb-garamond.
import "./fonts/fonts.css";
import "./globals.css";
import { Providers } from "@/app/components/providers";
import {
    BRAND_LOGO_URL,
    BRAND_NAME,
    BRAND_SITE_URL,
    BRAND_TITLE,
} from "@/app/lib/brand";

export const metadata: Metadata = {
    // The deployment's own origin (FRONTEND_URL at build time), so link
    // previews point at this install rather than Mike's hosted app.
    ...(BRAND_SITE_URL ? { metadataBase: new URL(BRAND_SITE_URL) } : {}),
    title: BRAND_TITLE,
    description:
        "AI-powered legal document analysis and contract review platform.",
    icons: {
        icon: BRAND_LOGO_URL
            ? [{ url: BRAND_LOGO_URL }]
            : [
                  { url: "/icon.svg", type: "image/svg+xml" },
                  { url: "/favicon.ico" },
              ],
        apple: BRAND_LOGO_URL ?? "/apple-touch-icon.png",
    },
    openGraph: {
        type: "website",
        ...(BRAND_SITE_URL ? { url: BRAND_SITE_URL } : {}),
        siteName: BRAND_NAME,
        title: BRAND_TITLE,
        description:
            "AI-powered legal document analysis and contract review platform.",
        images: [
            {
                url: "/link-image.jpg",
                width: 1200,
                height: 651,
                alt: BRAND_NAME,
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: BRAND_TITLE,
        description:
            "AI-powered legal document analysis and contract review platform.",
        images: ["/link-image.jpg"],
    },
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body
                className="font-sans antialiased"
            >
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
