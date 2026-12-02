"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BatteryCharging,
  CheckCircle2,
  AlertTriangle,
  Heart,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
  RefreshCcw,
  MessageCircle,
  ZoomIn,
  X,
  Star,
  BadgeCheck,
  Zap,
  Send,
  Loader2,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { useStore } from "./StoreProvider";
import { notifyNavigationStart } from "./NavigationLoader";
import { ProductCardData } from "./ProductCard";
import { ProductSectionGrid } from "./ProductSectionGrid";
import { buildWhatsAppLink } from "@/lib/integrations";

export interface ProductDetailData {
  id: string;
  slug: string;
  sku: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  color: string;
  networkType: string;
  os: string;
  processor: string | null;
  displaySize: string | null;
  cameraSpecs: string | null;
  mrp: number | null;
  sellingPrice: number;
  promoPrice: number | null;
  conditionGrade: string;
  batteryHealth: number | null;
  warrantyMonths: number;
  warrantySummary: string | null;
  returnDays: number;
  returnEligible: boolean;
  accessoriesIncluded: string[];
  description: string;
  isVerified: boolean;
  isSampleData: boolean;
  ratingAvg: number;
  reviewCount: number;
  availableStock: number;
  discountPercent: number;
  brand: { id: string; name: string; slug: string };
  images: Array<{ id: string; url: string; altText: string | null; angle: string }>;
  unitSummaries: Array<{
    id: string;
    unitCode: string;
    batteryHealth: number | null;
    conditionNotes: string | null;
  }>;
  inspection: {
    inspectorName: string | null;
    inspectedAt: string | null;
    displayCondition: string;
    bodyCondition: string;
    backPanelCondition: string;
    cameraCondition: string;
    speakerMicCondition: string;
    chargingPortCondition: string;
    biometricCondition: string;
    networkCondition: string;
    functionalTests: Array<{ check: string; status: string; notes?: string }>;
    scratchesDents: string | null;
    repairedComponents: string | null;
    replacedComponents: string | null;
    knownDefects: string | null;
    repairHistory: string | null;
    notes: string | null;
  } | null;
  reviews: Array<{
    id: string;
    rating: number;
    title: string | null;
    comment: string;
    isVerifiedBuyer: boolean;
    adminReply: string | null;
    createdAt: string;
    customer: { name: string };
  }>;
}

type TabId =
  | "overview"
  | "specs"
  | "condition"
  | "inspection"
  | "warranty"
  | "reviews";

export function ProductDetailClient({
  product,
  relatedProducts,
  whatsappNumber,
  warrantyPolicyText,
  returnPolicyText,
}: {
  product: ProductDetailData;
  relatedProducts: ProductCardData[];
  whatsappNumber: string;
  warrantyPolicyText: string;
  returnPolicyText: string;
}) {
  const router = useRouter();
  const { addToCart, toggleWishlist, wishlistIds, showToast, user } = useStore();
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<ProductCardData[]>([]);
  const [addingToCart, setAddingToCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  // Enquiry state
  const [enqName, setEnqName] = useState(user?.name ?? "");
  const [enqPhone, setEnqPhone] = useState(user?.phone ?? "");
  const [enqMsg, setEnqMsg] = useState(
    `Hi, I am interested in ${product.title} (${product.storage}, ${product.conditionGrade}). Is it available?`
  );
  const [enqSubmitting, setEnqSubmitting] = useState(false);

  // Review state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revSubmitting, setRevSubmitting] = useState(false);

  const images = useMemo(
    () =>
      product.images.length > 0
        ? product.images
        : [{ id: "fallback", url: "/samples/iphone-15-pro.svg", altText: product.title, angle: "FRONT" }],
    [product.images, product.title]
  );

  const activeImage = images[selectedImageIdx] ?? images[0];
  const effectivePrice = product.promoPrice ?? product.sellingPrice;
  const isWishlisted = wishlistIds.includes(product.id);

  // Persist & read recently viewed
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const key = "vericell_recently_viewed";
        const raw = localStorage.getItem(key);
        const parsed: ProductCardData[] = raw ? JSON.parse(raw) : [];
        setRecentlyViewed(parsed.filter((p) => p.id !== product.id).slice(0, 4));

        const currentCard: ProductCardData = {
          id: product.id,
          slug: product.slug,
          title: product.title,
          ram: product.ram,
          storage: product.storage,
          color: product.color,
          conditionGrade: product.conditionGrade,
          batteryHealth: product.batteryHealth,
          mrp: product.mrp,
          sellingPrice: product.sellingPrice,
          promoPrice: product.promoPrice,
          warrantyMonths: product.warrantyMonths,
          isVerified: product.isVerified,
          isSampleData: product.isSampleData,
          availableStock: product.availableStock,
          discountPercent: product.discountPercent,
          brand: { name: product.brand.name, slug: product.brand.slug },
          images: [{ url: images[0].url, altText: images[0].altText }],
        };
        const updated = [currentCard, ...parsed.filter((p) => p.id !== product.id)].slice(0, 8);
        localStorage.setItem(key, JSON.stringify(updated));
      } catch {
        // ignore localStorage failures
      }
    }, 0);
    return () => clearTimeout(t);
  }, [product, images]);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.title, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    showToast("Product link copied to clipboard");
  };

  const handleAddToCart = async () => {
    setAddingToCart(true);
    try {
      await addToCart(product.id, 1);
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    setBuyingNow(true);
    try {
      const ok = await addToCart(product.id, 1);
      if (ok) {
        notifyNavigationStart();
        router.push("/checkout");
      }
    } finally {
      setBuyingNow(false);
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnqSubmitting(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: enqName,
          phone: enqPhone,
          interestedModel: `${product.title} (${product.storage})`,
          productId: product.id,
          message: enqMsg,
          source: "PRODUCT_PAGE",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not submit enquiry", "error");
        return;
      }
      showToast(`Enquiry ${data.enquiry.enquiryNumber} received! Our specialist will call you shortly.`);
      setEnquiryOpen(false);
    } finally {
      setEnqSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Please sign in to submit a review", "error");
      router.push(`/login?redirect=/product/${product.slug}`);
      return;
    }
    setRevSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to submit review", "error");
        return;
      }
      showToast(data.message || "Review submitted for moderation");
      setRevTitle("");
      setRevComment("");
    } finally {
      setRevSubmitting(false);
    }
  };

  const waProductLink = buildWhatsAppLink(
    whatsappNumber,
    `Hi, I want to enquire about ${product.title} (${product.ram}/${product.storage}, ${product.color}) priced at ${formatINR(effectivePrice)} on VeriCell.`
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        <Link href="/" className="hover:text-zinc-950 shrink-0">Home</Link>
        <span>/</span>
        <Link href="/mobiles" className="hover:text-zinc-950 shrink-0">Smartphones</Link>
        <span>/</span>
        <Link href={`/brand/${product.brand.slug}`} className="hover:text-zinc-950 shrink-0">
          {product.brand.name}
        </Link>
        <span>/</span>
        <span className="text-zinc-950 font-medium truncate max-w-full">{product.title}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-square rounded-3xl border border-zinc-200 bg-white overflow-hidden group">
            <img
              src={activeImage.url}
              alt={activeImage.altText || product.title}
              className="h-full w-full object-contain p-4 sm:p-8 transition-transform duration-300 group-hover:scale-105 cursor-zoom-in"
              onClick={() => setZoomOpen(true)}
            />
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Zoom product image"
              className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-xs hover:text-zinc-950"
            >
              <ZoomIn className="h-3.5 w-3.5" />
              <span>Zoom</span>
            </button>
            {product.isSampleData && (
              <span className="absolute left-4 top-4 rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-600 border border-zinc-200">
                Sample Development Listing
              </span>
            )}
          </div>

          {/* Thumbnails */}
          <div className="flex gap-3 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelectedImageIdx(idx)}
                className={`relative h-20 w-20 shrink-0 rounded-2xl border bg-white p-2 overflow-hidden transition-all ${
                  selectedImageIdx === idx
                    ? "border-zinc-950 ring-2 ring-zinc-950/10"
                    : "border-zinc-200 hover:border-zinc-400"
                }`}
              >
                <img
                  src={img.url}
                  alt={img.altText || product.title}
                  className="h-full w-full object-contain"
                />
                <span className="sr-only">View image {idx + 1}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Summary & Actions */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/brand/${product.brand.slug}`}
                className="text-xs font-bold uppercase tracking-wider text-emerald-700 hover:underline"
              >
                {product.brand.name}
              </Link>
              <span className="text-zinc-300">•</span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                Condition: {product.conditionGrade}
              </span>
              {product.isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  QC Verified
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Pending QC Verification
                </span>
              )}
            </div>

            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight">
              {product.title}
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Model {product.modelName} • {product.ram} RAM • {product.storage} • {product.color} • {product.networkType}
            </p>
          </div>

          {/* Pricing Block */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-zinc-950 tabular-nums">
                {formatINR(effectivePrice)}
              </span>
              {product.mrp && product.mrp > effectivePrice && (
                <>
                  <span className="text-base text-zinc-400 line-through tabular-nums">
                    {formatINR(product.mrp)}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    {product.discountPercent}% OFF
                  </span>
                </>
              )}
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Inclusive of GST • Free insured delivery above ₹10,000
            </p>

            {/* Key Specs Pills */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-2.5">
                <div className="text-zinc-400">Battery Health</div>
                <div className="mt-0.5 font-bold text-zinc-900 flex items-center gap-1">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                  {product.batteryHealth ? `${product.batteryHealth}%` : "Tested"}
                </div>
              </div>
              <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-2.5">
                <div className="text-zinc-400">Warranty</div>
                <div className="mt-0.5 font-bold text-zinc-900">
                  {product.warrantyMonths} Months
                </div>
              </div>
              <div className="rounded-xl bg-zinc-50 border border-zinc-100 p-2.5">
                <div className="text-zinc-400">Availability</div>
                <div className="mt-0.5 font-bold text-zinc-900">
                  {product.availableStock > 0
                    ? `${product.availableStock} In Stock`
                    : "Out of Stock"}
                </div>
              </div>
            </div>
          </div>

          {/* Individual Unit Stock Notice */}
          {product.unitSummaries.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                Available Individual Units ({product.unitSummaries.length})
              </div>
              <div className="space-y-1.5">
                {product.unitSummaries.slice(0, 3).map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between text-xs text-zinc-700 bg-zinc-50 rounded-lg px-3 py-2"
                  >
                    <span className="font-mono font-semibold">{u.unitCode}</span>
                    <span className="text-zinc-500 truncate max-w-[200px]">
                      {u.conditionNotes || "Lab inspected"}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {u.batteryHealth ? `${u.batteryHealth}% Batt` : "Ready"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Purchase & Enquiry Buttons */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={product.availableStock <= 0 || addingToCart || buyingNow}
                onClick={handleAddToCart}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-950 bg-white px-5 py-3.5 text-sm font-bold text-zinc-950 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer transition-colors"
              >
                {addingToCart ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingBag className="h-4 w-4" />
                )}
                <span>{addingToCart ? "Adding..." : "Add to Cart"}</span>
              </button>
              <button
                type="button"
                disabled={product.availableStock <= 0 || addingToCart || buyingNow}
                onClick={handleBuyNow}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-3.5 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-40 cursor-pointer transition-colors"
              >
                {buyingNow ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4" />
                )}
                <span>
                  {buyingNow
                    ? "Processing..."
                    : product.availableStock > 0
                    ? "Buy Now"
                    : "Sold Out"}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  isWishlisted
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isWishlisted ? "fill-rose-600" : ""}`} />
                <span>{isWishlisted ? "Wishlisted" : "Wishlist"}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enquire / Request Callback</span>
              </button>

              <a
                href={waProductLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Delivery & Returns Assurance */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-zinc-600 border-t border-zinc-200 pt-4">
            <div className="flex items-start gap-2.5">
              <Truck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-zinc-900">Express Insured Shipping</div>
                <div>Estimated delivery in 2–4 business days across India</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <RefreshCcw className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-zinc-900">
                  {product.returnEligible ? `${product.returnDays}-Day Return Policy` : "Final Sale"}
                </div>
                <div>Easy replacement if condition differs from report</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Tabs Section */}
      <section className="mt-14">
        <div className="flex gap-2 overflow-x-auto border-b border-zinc-200 pb-px">
          {[
            { id: "overview", label: "Overview" },
            { id: "specs", label: "Specifications" },
            { id: "condition", label: "Device Condition" },
            { id: "inspection", label: "Quality Inspection" },
            { id: "warranty", label: "Warranty & Returns" },
            { id: "reviews", label: `Customer Reviews (${product.reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as TabId)}
              className={`shrink-0 px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === tab.id
                  ? "border-zinc-950 text-zinc-950"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-8">
          {activeTab === "overview" && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h2 className="text-lg font-bold text-zinc-950 mb-2">About This Device</h2>
                <p className="text-sm leading-relaxed text-zinc-700 whitespace-pre-line">
                  {product.description}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-950 mb-2">Accessories Included in Box</h3>
                {product.accessoriesIncluded.length > 0 ? (
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-zinc-700">
                    {product.accessoriesIncluded.map((acc) => (
                      <li key={acc} className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{acc}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-zinc-500">Phone unit only (unless specified).</p>
                )}
              </div>
            </div>
          )}

          {activeTab === "specs" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {[
                ["Brand", product.brand.name],
                ["Model", product.modelName],
                ["SKU", product.sku],
                ["RAM", product.ram],
                ["Internal Storage", product.storage],
                ["Colour", product.color],
                ["Operating System", product.os],
                ["Network", product.networkType],
                ["Processor", product.processor || "Manufacturer Standard"],
                ["Display", product.displaySize || "Manufacturer Standard"],
                ["Camera Setup", product.cameraSpecs || "Manufacturer Standard"],
                ["Battery Health", product.batteryHealth ? `${product.batteryHealth}%` : "Tested"],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between border-b border-zinc-100 py-2.5"
                >
                  <span className="text-zinc-500">{label}</span>
                  <span className="font-semibold text-zinc-950 text-right">{val}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "condition" && (
            <div className="space-y-6">
              {product.inspection ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      ["Display", product.inspection.displayCondition],
                      ["Frame & Body", product.inspection.bodyCondition],
                      ["Back Panel", product.inspection.backPanelCondition],
                      ["Cameras", product.inspection.cameraCondition],
                      ["Speaker & Mic", product.inspection.speakerMicCondition],
                      ["Charging Port", product.inspection.chargingPortCondition],
                      ["Face ID / Fingerprint", product.inspection.biometricCondition],
                      ["5G / Wi-Fi / Network", product.inspection.networkCondition],
                    ].map(([area, report]) => (
                      <div key={area} className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          {area}
                        </div>
                        <div className="mt-1 text-sm font-medium text-zinc-900">{report}</div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-sm">
                    <div className="rounded-xl border border-zinc-200 p-4">
                      <div className="font-bold text-zinc-950 mb-1">Scratches, Dents &amp; Known Defects</div>
                      <p className="text-zinc-600">
                        {product.inspection.scratchesDents || "No significant scratches reported."}
                      </p>
                      {product.inspection.knownDefects && (
                        <p className="mt-2 flex items-start gap-2 text-amber-800 bg-amber-50 rounded-lg p-2.5 text-xs font-medium">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>{product.inspection.knownDefects}</span>
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border border-zinc-200 p-4">
                      <div className="font-bold text-zinc-950 mb-1">Repair &amp; Replacement History</div>
                      <p className="text-zinc-600">
                        Repaired: {product.inspection.repairedComponents || "None"}
                      </p>
                      <p className="text-zinc-600 mt-1">
                        Replaced: {product.inspection.replacedComponents || "All original parts"}
                      </p>
                      {product.inspection.repairHistory && (
                        <p className="text-zinc-500 mt-1 text-xs">{product.inspection.repairHistory}</p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-zinc-500">
                  Condition details have not been published by the inspection desk yet.
                </p>
              )}
            </div>
          )}

          {activeTab === "inspection" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                <div>
                  <h3 className="text-base font-bold text-zinc-950">
                    Functional Diagnostic Checklist
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Technician: {product.inspection?.inspectorName || "Pending Assignment"}
                  </p>
                </div>
                {product.isVerified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <ShieldCheck className="h-4 w-4" /> Verified Passed
                  </span>
                )}
              </div>

              {Array.isArray(product.inspection?.functionalTests) &&
              product.inspection.functionalTests.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {product.inspection.functionalTests.map((t, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-xl border border-zinc-200 px-4 py-3 text-sm"
                    >
                      <span className="font-medium text-zinc-800">{t.check}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          t.status === "PASS"
                            ? "bg-emerald-50 text-emerald-700"
                            : t.status === "WARN"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500">
                  No functional test checklist items logged for this unit yet.
                </p>
              )}
            </div>
          )}

          {activeTab === "warranty" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
              <div>
                <h3 className="text-base font-bold text-zinc-950 mb-2">
                  Warranty ({product.warrantyMonths} Months)
                </h3>
                <p className="text-zinc-600 whitespace-pre-line leading-relaxed">
                  {product.warrantySummary ? `${product.warrantySummary}\n\n` : ""}
                  {warrantyPolicyText}
                </p>
              </div>
              <div>
                <h3 className="text-base font-bold text-zinc-950 mb-2">
                  Returns ({product.returnDays} Days)
                </h3>
                <p className="text-zinc-600 whitespace-pre-line leading-relaxed">
                  {returnPolicyText}
                </p>
              </div>
            </div>
          )}

          {activeTab === "reviews" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <h3 className="text-base font-bold text-zinc-950">Customer Reviews</h3>
                {product.reviews.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    No approved reviews yet for this model. Verified buyers can submit a review after delivery.
                  </p>
                ) : (
                  product.reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-zinc-200 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 text-amber-500">
                          {Array.from({ length: rev.rating }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-amber-500" />
                          ))}
                        </div>
                        {rev.isVerifiedBuyer && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <BadgeCheck className="h-3.5 w-3.5" /> Verified Buyer
                          </span>
                        )}
                      </div>
                      {rev.title && (
                        <div className="mt-2 text-sm font-bold text-zinc-950">{rev.title}</div>
                      )}
                      <p className="mt-1 text-sm text-zinc-600">{rev.comment}</p>
                      <div className="mt-2 text-xs text-zinc-400">By {rev.customer.name}</div>
                      {rev.adminReply && (
                        <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700 border border-zinc-100">
                          <strong>Store Reply:</strong> {rev.adminReply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleReviewSubmit}
                className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 space-y-3 h-fit"
              >
                <h3 className="text-sm font-bold text-zinc-950">Write a Review</h3>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Rating</label>
                  <select
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Title</label>
                  <input
                    type="text"
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    placeholder="Summary of your experience"
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 mb-1">Review</label>
                  <textarea
                    required
                    rows={3}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Share condition, battery backup, and delivery feedback..."
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="w-full rounded-xl bg-zinc-950 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  {revSubmitting ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-bold text-zinc-950 mb-5">Related Smartphones</h2>
          <ProductSectionGrid products={relatedProducts} />
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-zinc-950 mb-5">Recently Viewed</h2>
          <ProductSectionGrid products={recentlyViewed} />
        </section>
      )}

      {/* Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute right-5 top-5 rounded-full bg-white p-2 text-zinc-950"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activeImage.url}
            alt={product.title}
            className="max-h-[85vh] max-w-[90vw] rounded-2xl bg-white p-6 object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Enquiry Modal */}
      {enquiryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-zinc-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-zinc-950">Ask About This Phone</h3>
              <button
                type="button"
                onClick={() => setEnquiryOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:text-zinc-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEnquirySubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Your Name</label>
                <input
                  required
                  type="text"
                  value={enqName}
                  onChange={(e) => setEnqName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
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
                  value={enqPhone}
                  onChange={(e) => setEnqPhone(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Message</label>
                <textarea
                  required
                  rows={3}
                  value={enqMsg}
                  onChange={(e) => setEnqMsg(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={enqSubmitting}
                className="w-full rounded-xl bg-zinc-950 py-2.5 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                {enqSubmitting ? "Sending..." : "Submit Enquiry"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
