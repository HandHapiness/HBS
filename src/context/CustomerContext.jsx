// src/context/CustomerContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { summarizeCart, getWholesaleOfferStatus, getProductKey } from "@/lib/wholesale";

const CustomerContext = createContext(null);
const TOKEN_KEY = "hbs_customer_token";

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("register");
  const [pendingProduct, setPendingProduct] = useState(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);

  const getStoredToken = () =>
    typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;

  const refreshCustomer = useCallback(async () => {
    const t = getStoredToken();
    setToken(t);
    if (!t) {
      setCustomer(null);
      setLoading(false);
      return null;
    }
    try {
      const res = await fetch("/api/customer/auth/me", {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      });
      if (!res.ok) {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setCustomer(null);
        setLoading(false);
        return null;
      }
      const data = await res.json();
      setCustomer(data.customer || null);
      setLoading(false);
      return data.customer || null;
    } catch {
      setLoading(false);
      return null;
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    const t = getStoredToken();
    if (!t) {
      setOrders([]);
      return [];
    }
    try {
      const res = await fetch("/api/customer/orders", {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      });
      if (!res.ok) return [];
      const data = await res.json();
      setOrders(data.orders || []);
      return data.orders || [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    refreshCustomer().then((cust) => {
      if (cust) refreshOrders();
    });
  }, [refreshCustomer, refreshOrders]);

  // Used by CustomerAuthModal.jsx after login/register
  const setSession = useCallback(
    async (newToken, newCustomer) => {
      if (newToken && typeof window !== "undefined") {
        localStorage.setItem(TOKEN_KEY, newToken);
      }
      setToken(newToken || null);
      let updatedCustomer = newCustomer || null;
      setCustomer(updatedCustomer);
      setAuthModalOpen(false);

      if (pendingProduct && newToken) {
        try {
          const isBatch = Array.isArray(pendingProduct);
          const payload = isBatch
            ? { action: "add_many", items: pendingProduct }
            : { action: "add", product: pendingProduct, qty: pendingProduct.qty || 1 };
          const res = await fetch("/api/customer/cart", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${newToken}`,
            },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          const nextCart = Array.isArray(data.cart)
            ? data.cart
            : Array.isArray(data.customer?.cart)
            ? data.customer.cart
            : null;
          if (res.ok && nextCart) {
            updatedCustomer = { ...(updatedCustomer || {}), cart: nextCart };
            setCustomer(updatedCustomer);
          } else {
            console.error("Add pendingProduct to cart failed:", data);
          }
        } catch (e) {
          console.error("Add pendingProduct error:", e);
        }
        setPendingProduct(null);
        setCartDrawerOpen(true);
      }

      if (newToken) {
        try {
          const res = await fetch("/api/customer/orders", {
            headers: { Authorization: `Bearer ${newToken}` },
            cache: "no-store",
          });
          if (res.ok) {
            const data = await res.json();
            setOrders(data.orders || []);
          }
        } catch { }
      }
    },
    [pendingProduct]
  );

  // Supports both login(email, password) and login({ email, password })
  const login = useCallback(async (emailOrObj, maybePassword) => {
    const email = typeof emailOrObj === "object" ? emailOrObj?.email : emailOrObj;
    const password = typeof emailOrObj === "object" ? emailOrObj?.password : maybePassword;

    const res = await fetch("/api/customer/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setCustomer(data.customer);
    await refreshOrders();
    return data.customer;
  }, [refreshOrders]);

  const register = useCallback(async ({ name, email, password, businessName, shippingAddress, phone }) => {
    const res = await fetch("/api/customer/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, businessName, shippingAddress, phone }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Registration failed");
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setCustomer(data.customer);
    await refreshOrders();
    return data.customer;
  }, [refreshOrders]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setCustomer(null);
    setOrders([]);
  }, []);

  const toggleSaved = useCallback(async (product, list = "saved") => {
    const t = getStoredToken();
    if (!t) {
      setPendingProduct(product || null);
      setAuthModalMode("register");
      setAuthModalOpen(true);
      return null;
    }
    const res = await fetch("/api/customer/saved", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ product, list, toggle: true }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update list");
    const nextSaved = Array.isArray(data.savedProducts)
      ? data.savedProducts
      : Array.isArray(data.customer?.savedProducts)
      ? data.customer.savedProducts
      : null;
    const nextWatchlist = Array.isArray(data.watchlist)
      ? data.watchlist
      : Array.isArray(data.customer?.watchlist)
      ? data.customer.watchlist
      : null;
    setCustomer((prev) =>
      prev
        ? {
          ...prev,
          savedProducts: nextSaved ?? prev.savedProducts,
          watchlist: nextWatchlist ?? prev.watchlist,
        }
        : prev
    );
    return data;
  }, []);

  const addToCart = useCallback(async (product, qty = 1) => {
    const t = getStoredToken();
    if (!t) {
      setPendingProduct(product || null);
      setAuthModalMode("register");
      setAuthModalOpen(true);
      return null;
    }
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "add", product, qty }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to add to cart");
    const nextCart = Array.isArray(data.cart)
      ? data.cart
      : Array.isArray(data.customer?.cart)
      ? data.customer.cart
      : null;
    if (nextCart) {
      setCustomer((prev) => (prev ? { ...prev, cart: nextCart } : prev));
    }
    return nextCart;
  }, []);

  const addManyToCart = useCallback(async (items = []) => {
    const validItems = Array.isArray(items) ? items.filter(Boolean) : [];
    if (validItems.length === 0) return null;
    const t = getStoredToken();
    if (!t) {
      setPendingProduct(validItems);
      setAuthModalMode("register");
      setAuthModalOpen(true);
      return null;
    }
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "add_many", items: validItems }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to add items to cart");
    const nextCart = Array.isArray(data.cart)
      ? data.cart
      : Array.isArray(data.customer?.cart)
      ? data.customer.cart
      : null;
    if (nextCart) {
      setCustomer((prev) => (prev ? { ...prev, cart: nextCart } : prev));
    }
    return nextCart;
  }, []);

  const updateCartQty = useCallback(async (productOrKey, qty) => {
    const t = getStoredToken();
    if (!t) return null;
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = product?.key || getProductKey(product);
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "update", key, product, qty }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update cart");
    const nextCart = Array.isArray(data.cart)
      ? data.cart
      : Array.isArray(data.customer?.cart)
      ? data.customer.cart
      : null;
    if (nextCart) {
      setCustomer((prev) => (prev ? { ...prev, cart: nextCart } : prev));
    }
    return nextCart;
  }, []);

  const removeFromCart = useCallback(async (productOrKey) => {
    const t = getStoredToken();
    if (!t) return null;
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = product?.key || getProductKey(product);
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "remove", key, product }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to remove item");
    const nextCart = Array.isArray(data.cart)
      ? data.cart
      : Array.isArray(data.customer?.cart)
      ? data.customer.cart
      : null;
    if (nextCart) {
      setCustomer((prev) => (prev ? { ...prev, cart: nextCart } : prev));
    }
    return nextCart;
  }, []);

  const updateCartItemNote = useCallback(async (productOrKey, note) => {
    const t = getStoredToken();
    if (!t) return null;
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = product?.key || getProductKey(product);
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "update_note", key, product, note }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to save note");
    const nextCart = Array.isArray(data.cart)
      ? data.cart
      : Array.isArray(data.customer?.cart)
      ? data.customer.cart
      : null;
    if (nextCart) {
      setCustomer((prev) => (prev ? { ...prev, cart: nextCart } : prev));
    }
    return nextCart;
  }, []);

  // Redirect to Stripe Checkout for Wholesale Orders
  const placeOrder = useCallback(async ({ shippingAddress = "", notes = "" } = {}) => {
    const t = getStoredToken();
    if (!t) throw new Error("Please sign in first.");
    const res = await fetch("/api/customer/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ shippingAddress, notes }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to start Stripe checkout");
    if (data.url && typeof window !== "undefined") {
      window.location.href = data.url;
      await new Promise(() => { });
    }
    return data;
  }, []);

  // Called after returning from Stripe Checkout with session_id
  const confirmStripeOrder = useCallback(async (sessionId) => {
    const t = getStoredToken();
    if (!t) throw new Error("Please sign in first.");
    const res = await fetch("/api/customer/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ sessionId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to confirm Stripe payment");
    setCustomer((prev) => (prev ? { ...prev, cart: [] } : prev));
    await refreshOrders();
    return data.order;
  }, [refreshOrders]);

  const openUnlockWholesale = useCallback(
    async (productOrItems = null) => {
      const t = getStoredToken();
      if (t && customer) {
        if (Array.isArray(productOrItems) && productOrItems.length > 0) {
          try {
            await addManyToCart(productOrItems);
          } catch (err) {
            console.error("Failed to add staged variations to wholesale cart:", err);
          }
        } else if (productOrItems) {
          try {
            await addToCart(productOrItems, productOrItems.qty || 1);
          } catch (err) {
            console.error("Failed to add to wholesale cart:", err);
          }
        }
        setCartDrawerOpen(true);
        return;
      }
      setPendingProduct(productOrItems);
      setAuthModalMode("register");
      setAuthModalOpen(true);
    },
    [customer, addToCart, addManyToCart]
  );

  const isInList = useCallback(
    (product, list = "saved") => {
      if (!customer || !product) return false;
      const arr = list === "watchlist" ? customer.watchlist : customer.savedProducts;
      if (!Array.isArray(arr)) return false;
      const key = String(product.key || getProductKey(product)).trim().toLowerCase();
      return arr.some(
        (p) => String(p.key || getProductKey(p)).trim().toLowerCase() === key
      );
    },
    [customer]
  );

  const rawOffer = getWholesaleOfferStatus(customer);
  const offerStatus = {
    ...rawOffer,
    daysLeft: Math.max(0, Math.ceil((rawOffer.remainingMs || 0) / (24 * 60 * 60 * 1000))),
  };
  const cartSummary = summarizeCart(customer?.cart || [], offerStatus);

  return (
    <CustomerContext.Provider
      value={{
        customer,
        token,
        loading,
        orders,
        offerStatus,
        cartSummary,
        authModalOpen,
        setAuthModalOpen,
        authModalMode,
        setAuthModalMode,
        unlockModalOpen: authModalOpen,
        setUnlockModalOpen: setAuthModalOpen,
        pendingProduct,
        setPendingProduct,
        cartDrawerOpen,
        setCartDrawerOpen,
        openUnlockWholesale,
        setSession,
        login,
        register,
        logout,
        refreshCustomer,
        refreshOrders,
        toggleSaved,
        addToCart,
        addManyToCart,
        updateCartQty,
        updateCartItemNote,
        removeFromCart,
        placeOrder,
        confirmStripeOrder,
        isInList,
      }}
    >
      {children}
    </CustomerContext.Provider>
  );
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    throw new Error("useCustomer must be used inside CustomerProvider");
  }
  return ctx;
}