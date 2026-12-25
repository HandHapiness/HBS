import "@/styles/globals.css";
import { useEffect, useState } from "react";
import { Inter } from "next/font/google";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";
import { CustomerProvider } from "@/context/CustomerContext";
import { StorefrontProvider } from "@/context/StorefrontContext";
import CustomHeadInjector from "@/components/CustomHeadInjector";

const CustomerAuthModal = dynamic(() => import("@/components/CustomerAuthModal"), {
  ssr: false,
});
const WholesaleCartDrawer = dynamic(() => import("@/components/WholesaleCartDrawer"), {
  ssr: false,
});
const FlyToCartOverlay = dynamic(() => import("@/components/FlyToCartOverlay"), {
  ssr: false,
});
const WholesaleAnnouncementBar = dynamic(
  () => import("@/components/WholesaleAnnouncementBar"),
  { ssr: false }
);

const inter = Inter({ subsets: ["latin"] });

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const isAdminRoute = router.pathname.startsWith("/admin");

  const ssrCustomHead =
    typeof pageProps?.initialContent?.customHeadHtml === "string"
      ? pageProps.initialContent.customHeadHtml
      : null;

  const [clientCustomHead, setClientCustomHead] = useState("");

  useEffect(() => {
    if (isAdminRoute || ssrCustomHead !== null) return;
    let cancelled = false;
    fetch("/api/admin/content")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.customHeadHtml === "string") {
          setClientCustomHead(data.customHeadHtml);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdminRoute, ssrCustomHead]);

  if (isAdminRoute) {
    return (
      <CustomerProvider>
        <main className={inter.className} style={{ "--hbs-top-bar-offset": "0px" }}>
          <Component {...pageProps} />
        </main>
      </CustomerProvider>
    );
  }

  return (
    <StorefrontProvider initialContent={pageProps?.initialContent || null}>
      <CustomerProvider>
        <CustomHeadInjector html={ssrCustomHead ?? clientCustomHead} />
        <WholesaleAnnouncementBar />
        <main className={inter.className}>
          <Component {...pageProps} />
        </main>
        <CustomerAuthModal />
        <WholesaleCartDrawer />
        <FlyToCartOverlay />
      </CustomerProvider>
    </StorefrontProvider>
  );
}
