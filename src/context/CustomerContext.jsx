import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import { getWholesaleOfferStatus, getProductKey, summarizeCart } from "@/lib/wholesale";

const CustomerContext = createContext(null);
const TOKEN_KEY = "hbs_customer_token";

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("register");
  const [pendingProduct, setPendingProduct] = useState(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  // Hydrate customer session on mount
  useEffect(() => {
    let active = true;
    const saved = typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
    if (!saved) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    fetch("/api/customer/auth/me", {
      headers: { Authorization: `Bearer ${saved}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.customer) {
          setToken(saved);
          setCustomer(data.customer);
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Tick every second when logged in so countdown stays live
  useEffect(() => {
    if (!customer) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [customer]);

  const authHeaders = useCallback(
    (tok = token) => ({
      "Content-Type": "application/json",
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
    }),
    [token]
  );

  const addToCart = useCallback(
    async (product, qty = 1, tokOverride = null) => {
      const activeTok = tokOverride || token;
      if (!activeTok) {
        setPendingProduct(product);
        setAuthModalMode("register");
        setAuthModalOpen(true);
        return false;
      }
      const res = await fetch("/api/customer/cart", {
        method: "POST",
        headers: authHeaders(activeTok),
        body: JSON.stringify({ product, qty }),
      });
      const data = await res.json();
      if (res.ok && data.customer) {
        setCustomer(data.customer);
        setCartDrawerOpen(true);
        return true;
      }
      return false;
    },
    [token, authHeaders]
  );

  const setSession = useCallback(
    async (newToken, newCustomer) => {
      localStorage.setItem(TOKEN_KEY, newToken);
      setToken(newToken);
      setCustomer(newCustomer);
      setAuthModalOpen(false);
      if (pendingProduct) {
        const prod = pendingProduct;
        setPendingProduct(null);
        await addToCart(prod, 1, newToken);
      }
    },
    [pendingProduct, addToCart]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setCustomer(null);
    setCartDrawerOpen(false);
  }, []);

  const updateCartQty = useCallback(
    async (key, qty) => {
      if (!token) return;
      const res = await fetch("/api/customer/cart", {
        method: "PUT",
        headers: authHeaders(),
        body: JSON.stringify({ key, qty }),
      });
      const data = await res.json();
      if (res.ok && data.customer) setCustomer(data.customer);
    },
    [token, authHeaders]
  );

  const removeFromCart = useCallback(
    async (key) => {
      if (!token) return;
      const res = await fetch(`/api/customer/cart?key=${encodeURIComponent(key)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.customer) setCustomer(data.customer);
    },
    [token]
  );

  const toggleSaved = useCallback(
    async (product, list = "saved") => {
      if (!token) {
        setPendingProduct(null);
        setAuthModalMode("register");
        setAuthModalOpen(true);
        return false;
      }
      const res = await fetch("/api/customer/saved", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ product, list, toggle: true }),
      });
      const data = await res.json();
      if (res.ok && data.customer) {
        setCustomer(data.customer);
        return data.saved;
      }
      return false;
    },
    [token, authHeaders]
  );

  const isInList = useCallback(
    (product, list = "saved") => {
      if (!customer || !product) return false;
      const key = getProductKey(product);
      const arr = list === "watchlist" ? customer.watchlist : customer.savedProducts;
      return Array.isArray(arr) && arr.some((item) => item.key === key);
    },
    [customer]
  );

  const openUnlockWholesale = useCallback(
    (product = null) => {
      if (!token) {
        setPendingProduct(product);
        setAuthModalMode("register");
        setAuthModalOpen(true);
      } else if (product) {
        addToCart(product, 1);
      } else {
        setCartDrawerOpen(true);
      }
    },
    [token, addToCart]
  );

  const refreshCustomer = useCallback(async () => {
    if (!token) return;
    const res = await fetch("/api/customer/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && data.customer) setCustomer(data.customer);
  }, [token]);

  const offerStatus = useMemo(
    () => getWholesaleOfferStatus(customer, nowMs),
    [customer, nowMs]
  );
  const cartSummary = useMemo(
    () => summarizeCart(customer?.cart || [], offerStatus),
    [customer?.cart, offerStatus]
  );

  const value = {
    customer,
    token,
    loading,
    offerStatus,
    cartSummary,
    authModalOpen,
    setAuthModalOpen,
    authModalMode,
    setAuthModalMode,
    pendingProduct,
    cartDrawerOpen,
    setCartDrawerOpen,
    setSession,
    logout,
    addToCart,
    updateCartQty,
    removeFromCart,
    toggleSaved,
    isInList,
    openUnlockWholesale,
    refreshCustomer,
  };

  return (
    <CustomerContext.Provider value={value}>
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  return useContext(CustomerContext);
}
