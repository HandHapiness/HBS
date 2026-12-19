import "@/styles/globals.css";
import { Inter } from "next/font/google";
import { CustomerProvider } from "@/context/CustomerContext";
import CustomerAuthModal from "@/components/CustomerAuthModal";
import WholesaleCartDrawer from "@/components/WholesaleCartDrawer";

const inter = Inter({ subsets: ["latin"] });

export default function App({ Component, pageProps }) {
  return (
    <CustomerProvider>
      <main className={inter.className}>
        <Component {...pageProps} />
      </main>
      <CustomerAuthModal />
      <WholesaleCartDrawer />
    </CustomerProvider>
  );
}
