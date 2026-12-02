"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";

export interface ClientUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  accountType: "CUSTOMER" | "EMPLOYEE" | "OWNER";
  roleName?: string | null;
  roleDisplayName?: string | null;
  permissions?: string[];
}

export interface CartItemClient {
  id: string;
  productId: string;
  quantity: number;
  availableStock: number;
  unitPrice: number;
  lineTotal: number;
  product: {
    id: string;
    slug: string;
    title: string;
    ram: string;
    storage: string;
    color: string;
    conditionGrade: string;
    mrp: number | null;
    sellingPrice: number;
    promoPrice: number | null;
    status: string;
    warrantyMonths: number;
    brand: { name: string; slug: string };
    images: Array<{ url: string }>;
  };
}

export interface CartSummary {
  subtotal: number;
  shippingFee: number;
  total: number;
  itemCount: number;
  freeShippingAbove: number;
}

interface ToastItem {
  id: string;
  type: "success" | "error";
  message: string;
}

interface StoreContextValue {
  user: ClientUser | null;
  authLoaded: boolean;
  cartItems: CartItemClient[];
  cartSummary: CartSummary;
  wishlistIds: string[];
  refreshAuth: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  addToCart: (productId: string, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  showToast: (message: string, type?: "success" | "error") => void;
}

const DEFAULT_SUMMARY: CartSummary = {
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  itemCount: 0,
  freeShippingAbove: 10000,
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [cartItems, setCartItems] = useState<CartItemClient[]>([]);
  const [cartSummary, setCartSummary] = useState<CartSummary>(DEFAULT_SUMMARY);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await fetch("/api/wishlist");
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((data.items ?? []).map((i: { productId: string }) => i.productId));
      } else {
        setWishlistIds([]);
      }
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      setUser(data.user ?? null);
      setAuthLoaded(true);

      const isAdminRoute =
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/admin");

      if (data.user && !isAdminRoute) {
        void refreshWishlist();
      } else if (!data.user) {
        setWishlistIds([]);
      }
    } catch {
      setUser(null);
      setAuthLoaded(true);
    }
  }, [refreshWishlist]);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSummary(data.summary ?? DEFAULT_SUMMARY);
      }
    } catch {
      // keep state
    }
  }, []);

  useEffect(() => {
    const isAdminRoute =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");
    const t = setTimeout(() => {
      void refreshAuth();
      if (!isAdminRoute) {
        void refreshCart();
      }
    }, 0);
    return () => clearTimeout(t);
  }, [refreshAuth, refreshCart]);

  const addToCart = useCallback(
    async (productId: string, quantity = 1) => {
      try {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, quantity }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Could not add to cart", "error");
          return false;
        }
        setCartItems(data.items ?? []);
        setCartSummary(data.summary ?? DEFAULT_SUMMARY);
        showToast("Added to your cart");
        return true;
      } catch {
        showToast("Network error adding to cart", "error");
        return false;
      }
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    async (itemId: string, quantity: number) => {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to update quantity", "error");
        return;
      }
      setCartItems(data.items ?? []);
      setCartSummary(data.summary ?? DEFAULT_SUMMARY);
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      const res = await fetch(`/api/cart?itemId=${encodeURIComponent(itemId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items ?? []);
        setCartSummary(data.summary ?? DEFAULT_SUMMARY);
        showToast("Removed from cart");
      }
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        showToast("Sign in to save phones to your wishlist", "error");
        return;
      }
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      const data = await res.json();
      if (res.ok) {
        setWishlistIds((prev) =>
          data.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        showToast(data.wishlisted ? "Saved to wishlist" : "Removed from wishlist");
      }
    },
    [user, showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoaded,
        cartItems,
        cartSummary,
        wishlistIds,
        refreshAuth,
        refreshCart,
        refreshWishlist,
        addToCart,
        updateCartQty,
        removeFromCart,
        toggleWishlist,
        showToast,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-medium text-zinc-900 shadow-lg"
          >
            {t.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-zinc-400 hover:text-zinc-700"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
