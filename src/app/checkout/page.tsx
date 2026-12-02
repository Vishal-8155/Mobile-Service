"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import {
  ShieldCheck,
  CreditCard,
  Banknote,
  Lock,
  CheckCircle2,
  MapPin,
  AlertTriangle,
} from "lucide-react";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/format";

interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, cartItems, cartSummary, refreshCart, showToast } = useStore();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Gujarat");
  const [pincode, setPincode] = useState("");
  const [saveAddress, setSaveAddress] = useState(true);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);

  const [paymentMethod, setPaymentMethod] = useState<"RAZORPAY" | "UPI" | "CARD" | "NETBANKING" | "COD">("COD");
  const [couponCode, setCouponCode] = useState(searchParams.get("coupon") ?? "");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [codEnabled, setCodEnabled] = useState(true);
  const [codFee, setCodFee] = useState(99);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    totalAmount: number;
    paymentMethod: string;
  } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (user) {
        setFullName((prev) => prev || user.name);
        setEmail((prev) => prev || user.email);
        setPhone((prev) => prev || user.phone || "");
        fetch("/api/account/addresses")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.addresses) setSavedAddresses(d.addresses);
          })
          .catch(() => {});
      }
      fetch("/api/settings/public")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.settings) {
            setCodEnabled(Boolean(d.settings.codEnabled));
            setCodFee(Number(d.settings.codFee ?? 99));
          }
        })
        .catch(() => {});
    }, 0);
    return () => clearTimeout(t);
  }, [user]);

  useEffect(() => {
    if (couponCode && cartSummary.subtotal > 0) {
      fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponCode,
          subtotal: cartSummary.subtotal,
          productIds: cartItems.map((i) => i.productId),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.coupon) setDiscountAmount(d.coupon.discountAmount);
        })
        .catch(() => {});
    }
  }, [couponCode, cartSummary.subtotal, cartItems]);

  const applySavedAddress = (addr: SavedAddress) => {
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 ?? "");
    setCity(addr.city);
    setState(addr.state);
    setPincode(addr.pincode);
  };

  const extraCod = paymentMethod === "COD" ? codFee : 0;
  const totalPayable = Math.max(
    0,
    cartSummary.subtotal - discountAmount + cartSummary.shippingFee + extraCod
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          email,
          line1,
          line2,
          city,
          state,
          pincode,
          paymentMethod,
          couponCode,
          saveAddress: Boolean(user && saveAddress),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Checkout failed", "error");
        return;
      }

      if (!data.paymentRequired) {
        await refreshCart();
        setConfirmedOrder({
          orderNumber: data.order.orderNumber,
          totalAmount: data.order.totalAmount,
          paymentMethod: data.order.paymentMethod,
        });
        return;
      }

      // Open Razorpay Checkout Modal
      if (!window.Razorpay) {
        showToast("Razorpay SDK failed to load. Please refresh.", "error");
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        name: "VeriCell",
        description: `Order ${data.order.orderNumber}`,
        order_id: data.razorpay.orderId,
        prefill: {
          name: fullName,
          email: email || undefined,
          contact: phone,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: data.order.id,
              ...response,
            }),
          });
          const verifyData = await verifyRes.json();
          if (verifyRes.ok && verifyData.verified) {
            await refreshCart();
            setConfirmedOrder({
              orderNumber: data.order.orderNumber,
              totalAmount: data.order.totalAmount,
              paymentMethod: data.order.paymentMethod,
            });
          } else {
            showToast(verifyData.error || "Payment verification failed", "error");
          }
        },
        modal: {
          ondismiss: async () => {
            await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: data.order.id,
                failed: true,
                reason: "Payment modal closed by customer",
              }),
            });
            showToast("Payment cancelled and reserved stock released.", "error");
          },
        },
      });
      rzp.open();
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-zinc-200 bg-white p-8 sm:p-10 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-zinc-950">Order Confirmed!</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Thank you for shopping with us. Your order number is{" "}
            <strong className="font-mono text-zinc-950">{confirmedOrder.orderNumber}</strong>.
          </p>
          <div className="mt-6 rounded-2xl bg-zinc-50 border border-zinc-200 p-4 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-zinc-500">Total Payable</span>
              <span className="font-bold text-zinc-950 tabular-nums">
                {formatINR(confirmedOrder.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Payment Mode</span>
              <span className="font-semibold text-zinc-950">{confirmedOrder.paymentMethod}</span>
            </div>
          </div>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href={`/track-order?orderNumber=${encodeURIComponent(confirmedOrder.orderNumber)}`}
              className="rounded-xl bg-zinc-950 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-600"
            >
              Track Order
            </Link>
            <Link
              href="/mobiles"
              className="rounded-xl border border-zinc-200 px-5 py-3 text-sm font-bold text-zinc-800 hover:bg-zinc-50"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950">Secure Checkout</h1>
            <p className="text-sm text-zinc-500 mt-1">
              Inventory is safely reserved during payment confirmation
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Lock className="h-4 w-4" />
            <span>256-bit Encrypted</span>
          </div>
        </div>

        {cartItems.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <p className="text-sm text-zinc-600">Your cart is empty.</p>
            <button
              type="button"
              onClick={() => router.push("/mobiles")}
              className="mt-4 rounded-full bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white"
            >
              Browse Phones
            </button>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              {/* Saved Addresses */}
              {savedAddresses.length > 0 && (
                <div className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-zinc-950 mb-3 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-emerald-600" />
                    Saved Addresses
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className="text-left rounded-xl border border-zinc-200 p-3 hover:border-zinc-950 text-xs transition-colors"
                      >
                        <div className="font-bold text-zinc-950">
                          {addr.label} • {addr.fullName}
                        </div>
                        <div className="text-zinc-500 mt-0.5 line-clamp-2">
                          {addr.line1}, {addr.city}, {addr.state} – {addr.pincode}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer & Shipping Info */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-950">Delivery Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name</label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      10-Digit Mobile Number
                    </label>
                    <input
                      required
                      type="tel"
                      pattern="[6-9][0-9]{9}"
                      placeholder="9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Email Address (for Invoice &amp; Tracking)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    House / Flat No., Building, Street
                  </label>
                  <input
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Area / Landmark (Optional)
                  </label>
                  <input
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">City</label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">State</label>
                    <input
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">PIN Code</label>
                    <input
                      required
                      pattern="[0-9]{6}"
                      placeholder="380009"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
                {user && (
                  <label className="flex items-center gap-2 text-xs text-zinc-600 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={(e) => setSaveAddress(e.target.checked)}
                    />
                    <span>Save this address to my account</span>
                  </label>
                )}
              </div>

              {/* Payment Method */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-950">Payment Method</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { id: "UPI", label: "UPI (GPay / PhonePe / Paytm)", sub: "Instant via Razorpay", icon: ShieldCheck },
                    { id: "CARD", label: "Credit / Debit Card", sub: "Visa, Mastercard, RuPay", icon: CreditCard },
                    { id: "NETBANKING", label: "Net Banking", sub: "All Indian banks", icon: Lock },
                    ...(codEnabled
                      ? [{ id: "COD", label: "Cash on Delivery", sub: `Pay on doorstep (+${formatINR(codFee)})`, icon: Banknote }]
                      : []),
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id as typeof paymentMethod)}
                      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                        paymentMethod === opt.id
                          ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                          : "border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      <opt.icon className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-sm font-bold text-zinc-950">{opt.label}</div>
                        <div className="text-xs text-zinc-500">{opt.sub}</div>
                      </div>
                    </button>
                  ))}
                </div>
                {paymentMethod !== "COD" && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Online payments verify through Razorpay server-side signatures. If Razorpay keys are not yet configured in `.env`, select Cash on Delivery or configure keys first.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Summary */}
            <aside className="lg:col-span-5">
              <div className="sticky top-28 rounded-2xl border border-zinc-200 bg-white p-6 space-y-5">
                <h2 className="text-lg font-bold text-zinc-950">Order Summary</h2>
                <div className="divide-y divide-zinc-100 max-h-64 overflow-y-auto">
                  {cartItems.map((item) => (
                    <div key={item.id} className="py-3 flex items-center gap-3">
                      <img
                        src={item.product.images[0]?.url || "/samples/iphone-15-pro.svg"}
                        alt={item.product.title}
                        className="h-12 w-12 rounded-lg bg-zinc-50 object-contain p-1 border border-zinc-100"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-zinc-950 truncate">
                          {item.product.title}
                        </div>
                        <div className="text-xs text-zinc-500">
                          Qty: {item.quantity} • {item.product.storage}
                        </div>
                      </div>
                      <div className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatINR(item.lineTotal)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 border-t border-zinc-100 pt-4">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    className="flex-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch("/api/coupons/validate", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: couponCode,
                          subtotal: cartSummary.subtotal,
                          productIds: cartItems.map((i) => i.productId),
                        }),
                      });
                      const d = await res.json();
                      if (res.ok) {
                        setDiscountAmount(d.coupon.discountAmount);
                        showToast(`Applied ${d.coupon.code}`);
                      } else {
                        setDiscountAmount(0);
                        showToast(d.error || "Invalid coupon", "error");
                      }
                    }}
                    className="rounded-xl border border-zinc-200 px-3.5 py-2 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
                  >
                    Apply
                  </button>
                </div>

                <div className="space-y-2 text-sm border-t border-zinc-100 pt-4">
                  <div className="flex justify-between text-zinc-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold text-zinc-950">
                      {formatINR(cartSummary.subtotal)}
                    </span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount ({couponCode})</span>
                      <span className="tabular-nums font-semibold">-{formatINR(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-zinc-600">
                    <span>Shipping</span>
                    <span className="tabular-nums font-semibold text-zinc-950">
                      {cartSummary.shippingFee === 0 ? "FREE" : formatINR(cartSummary.shippingFee)}
                    </span>
                  </div>
                  {extraCod > 0 && (
                    <div className="flex justify-between text-zinc-600">
                      <span>COD Handling Fee</span>
                      <span className="tabular-nums font-semibold text-zinc-950">
                        {formatINR(extraCod)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-extrabold text-zinc-950 border-t border-zinc-100 pt-3">
                    <span>Total Payable</span>
                    <span className="tabular-nums">{formatINR(totalPayable)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-zinc-950 py-3.5 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {submitting
                    ? "Processing Order..."
                    : paymentMethod === "COD"
                    ? `Place COD Order (${formatINR(totalPayable)})`
                    : `Pay ${formatINR(totalPayable)} Securely`}
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>
    </>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center text-sm text-zinc-500">Loading checkout...</div>}>
          <CheckoutContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
