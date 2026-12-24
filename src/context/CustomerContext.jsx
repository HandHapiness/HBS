// src/context/CustomerContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { summarizeCart, getWholesaleOfferStatus, getProductKey } from "@/lib/wholesale";

const CustomerContext = createContext(null);
const TOKEN_KEY = "hbs_customer_token";
const GUEST_CART_KEY = "hbs_guest_cart_v1";
const GUEST_CART_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function slugGuestNote(note) {
  return String(note || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\u0600-\u06ff\-_]/g, "")
    .slice(0, 32);
}

function resolveGuestItemKey(input) {
  if (!input) return "";
  if (typeof input === "string") return input.trim().toLowerCase();
  if (input.key && String(input.key).trim()) {
    return String(input.key).trim().toLowerCase();
  }
  const baseKey = getProductKey(input);
  if (!baseKey) return "";
  const size = String(input.selectedSize || "").trim().toLowerCase();
  const color = String(input.selectedColor || "").trim().toLowerCase();
  const noteKey = slugGuestNote(input.note);
  if (!size && !color && !noteKey) return baseKey;
  if (!noteKey) return `${baseKey}__s:${size}__c:${color}`;
  return `${baseKey}__s:${size}__c:${color}__n:${noteKey}`;
}

function makeGuestSnapshot(product, qty = 1) {
  const safeQty = Math.min(999, Math.max(1, parseInt(qty, 10) || 1));
  return {
    key: resolveGuestItemKey({ ...product, key: undefined }),
    title: product.title || "",
    sku: product.sku || "",
    price: product.price || "$0",
    retailPrice: product.retailPrice || product.price || "$0",
    image_url: product.image_url || "",
    product_url: product.product_url || "",
    brand: product.brand || "",
    selectedSize: String(product.selectedSize || "").trim().slice(0, 60),
    selectedColor: String(product.selectedColor || "").trim().slice(0, 60),
    note: String(product.note || "").trim().slice(0, 300),
    qty: safeQty,
  };
}

function mergeGuestItem(cart, rawProduct, rawQty = 1) {
  if (!rawProduct || !rawProduct.title) return cart;
  const cleanProduct = { ...rawProduct };
  delete cleanProduct.key;
  const key = resolveGuestItemKey(cleanProduct);
  if (!key) return cart;
  const addQty = Math.min(999, Math.max(1, parseInt(rawQty ?? rawProduct.qty, 10) || 1));
  const next = cart.slice();
  const existingIdx = next.findIndex((item) => resolveGuestItemKey(item) === key);
  if (existingIdx !== -1) {
    const existing = next[existingIdx];
    next[existingIdx] = {
      ...existing,
      key,
      qty: Math.min(999, Math.max(1, (parseInt(existing.qty, 10) || 1) + addQty)),
      ...(cleanProduct.note && String(cleanProduct.note).trim()
        ? { note: String(cleanProduct.note).trim().slice(0, 300) }
        : {}),
      ...(cleanProduct.price ? { price: cleanProduct.price, retailPrice: cleanProduct.retailPrice || cleanProduct.price } : {}),
    };
  } else {
    next.push(makeGuestSnapshot(cleanProduct, addQty));
  }
  return next;
}

function readGuestCart() {
  if (typeof window === "undefined") return { items: [], expiresAt: null };
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return { items: [], expiresAt: null };
    const parsed = JSON.parse(raw);
    const expiresAt = Number(parsed?.expiresAt || 0);
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    if (!expiresAt || expiresAt <= Date.now() || items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
      return { items: [], expiresAt: null };
    }
    return { items, expiresAt };
  } catch {
    try {
      localStorage.removeItem(GUEST_CART_KEY);
    } catch {}
    return { items: [], expiresAt: null };
  }
}

function writeGuestCart(items) {
  if (typeof window === "undefined") return { items: [], expiresAt: null };
  const clean = Array.isArray(items) ? items.filter(Boolean).slice(0, 50) : [];
  if (clean.length === 0) {
    try {
      localStorage.removeItem(GUEST_CART_KEY);
    } catch {}
    return { items: [], expiresAt: null };
  }
  const expiresAt = Date.now() + GUEST_CART_TTL_MS;
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify({ items: clean, expiresAt }));
  } catch {}
  return { items: clean, expiresAt };
}

function clearGuestCartStorage() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(GUEST_CART_KEY);
  } catch {}
}

export function CustomerProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState("register");
  const [pendingProduct, setPendingProduct] = useState(null);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [guestCart, setGuestCart] = useState([]);
  const [guestCartExpiresAt, setGuestCartExpiresAt] = useState(null);
  const [openCartAfterAuth, setOpenCartAfterAuth] = useState(false);
  const [wholesaleConfig, setWholesaleConfig] = useState({ minOrder: 100, standardMinOrder: 100 });
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60000);
    fetch("/api/public/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.wholesale && Number(data.wholesale.minOrder) >= 1) {
          setWholesaleConfig({
            minOrder: Number(data.wholesale.minOrder),
            standardMinOrder:
              Number(data.wholesale.standardMinOrder) >= 1
                ? Number(data.wholesale.standardMinOrder)
                : Number(data.wholesale.minOrder),
          });
        }
      })
      .catch(() => {});
    return () => window.clearInterval(timer);
  }, []);

  const getStoredToken = () =>
    typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;

  const syncGuestCartFromStorage = useCallback(() => {
    const { items, expiresAt } = readGuestCart();
    setGuestCart(items);
    setGuestCartExpiresAt(expiresAt);
    return items;
  }, []);

  // Hydrate guest cart on mount and auto-expire every 60s
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      syncGuestCartFromStorage();
    });
    const timer = window.setInterval(() => {
      syncGuestCartFromStorage();
    }, 60 * 1000);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(timer);
    };
  }, [syncGuestCartFromStorage]);

  // Also prune expired guest items when the cart drawer opens
  useEffect(() => {
    if (!cartDrawerOpen || customer) return;
    const rafId = window.requestAnimationFrame(() => {
      syncGuestCartFromStorage();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [cartDrawerOpen, customer, syncGuestCartFromStorage]);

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
    const rafId = window.requestAnimationFrame(() => {
      refreshCustomer().then((cust) => {
        if (cust) refreshOrders();
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [refreshCustomer, refreshOrders]);

  // Helper to merge temporary guest cart into authenticated server cart
  const mergeGuestCartIntoServer = useCallback(async (authToken, currentCustomer) => {
    const { items: guestItems } = readGuestCart();
    if (!authToken || guestItems.length === 0) return currentCustomer;
    try {
      const res = await fetch("/api/customer/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action: "add_many", items: guestItems }),
      });
      const data = await res.json();
      const nextCart = Array.isArray(data.cart)
        ? data.cart
        : Array.isArray(data.customer?.cart)
        ? data.customer.cart
        : null;
      if (res.ok && nextCart) {
        clearGuestCartStorage();
        setGuestCart([]);
        setGuestCartExpiresAt(null);
        return { ...(currentCustomer || {}), cart: nextCart };
      }
    } catch (e) {
      console.error("Failed to merge guest cart:", e);
    }
    return currentCustomer;
  }, []);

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

      let shouldOpenCart = openCartAfterAuth;
      if (newToken) {
        const hadGuestItems = readGuestCart().items.length > 0;
        if (hadGuestItems) {
          updatedCustomer = await mergeGuestCartIntoServer(newToken, updatedCustomer);
          setCustomer(updatedCustomer);
          shouldOpenCart = true;
        }
      }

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
        shouldOpenCart = true;
      }

      if (openCartAfterAuth) {
        setOpenCartAfterAuth(false);
      }
      if (shouldOpenCart) {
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
    [pendingProduct, openCartAfterAuth, mergeGuestCartIntoServer]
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
    const mergedCustomer = await mergeGuestCartIntoServer(data.token, data.customer);
    setCustomer(mergedCustomer);
    await refreshOrders();
    return mergedCustomer;
  }, [refreshOrders, mergeGuestCartIntoServer]);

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
    const mergedCustomer = await mergeGuestCartIntoServer(data.token, data.customer);
    setCustomer(mergedCustomer);
    await refreshOrders();
    return mergedCustomer;
  }, [refreshOrders, mergeGuestCartIntoServer]);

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
    if (!product) return null;
    const t = getStoredToken();
    if (!t) {
      const current = readGuestCart().items;
      const merged = mergeGuestItem(current, product, qty);
      const saved = writeGuestCart(merged);
      setGuestCart(saved.items);
      setGuestCartExpiresAt(saved.expiresAt);
      return saved.items;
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
      let current = readGuestCart().items;
      for (const entry of validItems.slice(0, 50)) {
        const entryProduct = entry?.product || entry;
        const entryQty = entry?.qty ?? entryProduct?.qty ?? 1;
        current = mergeGuestItem(current, entryProduct, entryQty);
      }
      const saved = writeGuestCart(current);
      setGuestCart(saved.items);
      setGuestCartExpiresAt(saved.expiresAt);
      return saved.items;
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
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = resolveGuestItemKey(product);
    const t = getStoredToken();
    if (!t) {
      const targetQty = parseInt(qty, 10);
      const current = readGuestCart().items;
      const next =
        isNaN(targetQty) || targetQty <= 0
          ? current.filter((item) => resolveGuestItemKey(item) !== key)
          : current.map((item) =>
              resolveGuestItemKey(item) === key
                ? { ...item, qty: Math.min(999, targetQty) }
                : item
            );
      const saved = writeGuestCart(next);
      setGuestCart(saved.items);
      setGuestCartExpiresAt(saved.expiresAt);
      return saved.items;
    }
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "update", key: product?.key || getProductKey(product), product, qty }),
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
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = resolveGuestItemKey(product);
    const t = getStoredToken();
    if (!t) {
      const current = readGuestCart().items;
      const next = current.filter((item) => resolveGuestItemKey(item) !== key);
      const saved = writeGuestCart(next);
      setGuestCart(saved.items);
      setGuestCartExpiresAt(saved.expiresAt);
      return saved.items;
    }
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "remove", key: product?.key || getProductKey(product), product }),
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
    const product =
      typeof productOrKey === "string" ? { key: productOrKey } : productOrKey;
    const key = resolveGuestItemKey(product);
    const cleanNote = String(note ?? product?.note ?? "").trim().slice(0, 300);
    const t = getStoredToken();
    if (!t) {
      const current = readGuestCart().items;
      const next = current.map((item) =>
        resolveGuestItemKey(item) === key ? { ...item, note: cleanNote } : item
      );
      const saved = writeGuestCart(next);
      setGuestCart(saved.items);
      setGuestCartExpiresAt(saved.expiresAt);
      return saved.items;
    }
    const res = await fetch("/api/customer/cart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ action: "update_note", key: product?.key || getProductKey(product), product, note }),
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

  const openAuthForCheckout = useCallback((mode = "register") => {
    setOpenCartAfterAuth(true);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  // Redirect to Stripe Checkout for Wholesale Orders
  const placeOrder = useCallback(async ({ shippingAddress = "", notes = "", acceptedPolicies = false, currency = "USD" } = {}) => {
    const t = getStoredToken();
    if (!t) throw new Error("Please sign in first.");
    const res = await fetch("/api/customer/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${t}`,
      },
      body: JSON.stringify({ shippingAddress, notes, acceptedPolicies, currency }),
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

  const activeCart = customer ? (customer.cart || []) : guestCart;
  const isGuestCart = !customer;
  const rawOffer = getWholesaleOfferStatus(customer, nowMs, wholesaleConfig);
  const offerStatus = {
    ...rawOffer,
    daysLeft: Math.max(0, Math.ceil((rawOffer.remainingMs || 0) / (24 * 60 * 60 * 1000))),
  };
  const cartSummary = summarizeCart(activeCart, offerStatus);

  return (
    <CustomerContext.Provider
      value={{
        customer,
        token,
        loading,
        orders,
        offerStatus,
        cart: activeCart,
        isGuestCart,
        guestCartExpiresAt,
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
        openAuthForCheckout,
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