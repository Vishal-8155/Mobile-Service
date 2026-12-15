"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Info, Sparkles, Upload, Video, X } from "lucide-react";
import { uploadImageFile, uploadMediaFile } from "@/frontend/lib/image-compress";
import { calculateOrderFees, PLATFORM_FEE, formatINR } from "@/backend/lib/format";
import { CustomSelect } from "./CustomSelect";

function isValidImeiLuhnClient(digits: string): boolean {
  if (!/^\d{15}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(digits[i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

interface BrandOption {
  id: string;
  name: string;
}

interface SpecSuggestion {
  modelName: string;
  ramOptions: string[];
  storageOptions: string[];
  specifications: string;
}

export interface InitialListingData {
  id: string;
  brandId: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  networkType?: "3G" | "4G" | "5G";
  price: number;
  condition: string;
  description: string;
  specifications: string;
  images: string[];
  videos?: string[];
}

export function SellForm({
  brands,
  initialListing,
  mode = "seller",
}: {
  brands: BrandOption[];
  initialListing?: InitialListingData;
  mode?: "seller" | "admin";
}) {
  const router = useRouter();
  const isEdit = Boolean(initialListing);
  const isAdminMode = mode === "admin";
  const [brandId, setBrandId] = useState(
    initialListing?.brandId || brands[0]?.id || ""
  );
  const [title, setTitle] = useState(initialListing?.title || "");
  const [modelName, setModelName] = useState(initialListing?.modelName || "");
  const [ram, setRam] = useState(initialListing?.ram || "");
  const [storage, setStorage] = useState(initialListing?.storage || "");
  const [networkType, setNetworkType] = useState<"3G" | "4G" | "5G">(
    initialListing?.networkType || "5G"
  );
  const [usageDuration, setUsageDuration] = useState("");
  const [buyingDate, setBuyingDate] = useState("");
  const [manufacturingDate, setManufacturingDate] = useState("");
  const [hasBilling, setHasBilling] = useState(false);
  const [billNumber, setBillNumber] = useState("");
  const [billingPhoto, setBillingPhoto] = useState("");
  const [uploadingBill, setUploadingBill] = useState(false);
  const [imei, setImei] = useState("");
  const [portalPin, setPortalPin] = useState("");
  const [price, setPrice] = useState(
    initialListing ? String(initialListing.price) : ""
  );
  const [condition, setCondition] = useState(
    initialListing?.condition || "EXCELLENT"
  );
  const [description, setDescription] = useState(
    initialListing?.description || ""
  );
  const [specifications, setSpecifications] = useState(
    initialListing?.specifications || ""
  );
  const [specsEditedManually, setSpecsEditedManually] = useState(
    Boolean(initialListing?.specifications)
  );
  const [matchedSpec, setMatchedSpec] = useState<SpecSuggestion | null>(null);
  const [images, setImages] = useState<string[]>(initialListing?.images || []);
  const [videos, setVideos] = useState<string[]>(initialListing?.videos || []);
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupQuery = (title || modelName).trim();
  const activeSpec = lookupQuery.length >= 2 ? matchedSpec : null;

  useEffect(() => {
    if (lookupQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (brandId) params.set("brandId", brandId);
        params.set("q", lookupQuery);
        const res = await fetch(`/api/specs?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { specs?: SpecSuggestion[] };
        const best = json.specs?.[0] ?? null;
        setMatchedSpec(best);
        if (best && !specsEditedManually) {
          setSpecifications(best.specifications);
        }
      } catch {
        // Ignore aborted or transient lookup errors
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [brandId, lookupQuery, specsEditedManually]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    setUploading(true);
    try {
      const nextUrls: string[] = [];
      for (const rawFile of Array.from(files)) {
        if (images.length + nextUrls.length >= 10) break;
        const { url } = await uploadImageFile(rawFile, "catalog");
        nextUrls.push(url);
      }
      setImages((prev) => [...prev, ...nextUrls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleVideoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    setUploadingVideo(true);
    try {
      const nextUrls: string[] = [];
      for (const rawFile of Array.from(files)) {
        if (videos.length + nextUrls.length >= 2) break;
        const { url } = await uploadMediaFile(rawFile, "catalog");
        nextUrls.push(url);
      }
      setVideos((prev) => [...prev, ...nextUrls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Video upload failed");
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (images.length === 0) {
      setError("Please upload at least 1 image (max 10).");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isAdminMode
        ? initialListing
          ? `/api/admin/listings/${initialListing.id}`
          : "/api/admin/listings"
        : initialListing
          ? `/api/seller/listings/${initialListing.id}`
          : "/api/seller/listings";
      const method = initialListing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          title,
          modelName,
          ram,
          storage,
          networkType,
          usageDuration: usageDuration.trim() || "Used",
          buyingDate: buyingDate || undefined,
          manufacturingDate: manufacturingDate || undefined,
          hasBilling,
          billNumber: hasBilling ? billNumber.trim() || undefined : undefined,
          billingPhoto: hasBilling ? billingPhoto || undefined : undefined,
          imei: imei.trim() || undefined,
          portalPin: portalPin.trim() || undefined,
          price: Number(price),
          condition,
          description,
          specifications: specifications.trim() || undefined,
          images,
          videos: videos.map((v) => v.trim()).filter(Boolean),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(
          json.error ||
            (isEdit ? "Failed to update listing" : "Failed to publish listing")
        );
        return;
      }
      router.push(
        isAdminMode
          ? "/admin/listings"
          : isEdit
            ? `/product/${json.product.slug}`
            : "/account?listing=submitted#my-listings"
      );
      router.refresh();
    } catch {
      setError(
        isEdit
          ? "Network error while updating listing"
          : "Network error while publishing listing"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sell-brand" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Brand
          </label>
          <CustomSelect
            id="sell-brand"
            name="brandId"
            ariaLabel="Brand"
            value={brandId}
            required
            onChange={(val) => setBrandId(val)}
            options={brands.map((b) => ({ value: b.id, label: b.name }))}
          />
        </div>

        <div>
          <label htmlFor="sell-condition" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Condition
          </label>
          <CustomSelect
            id="sell-condition"
            name="condition"
            ariaLabel="Condition"
            value={condition}
            required
            onChange={(val) => setCondition(val)}
            options={[
              { value: "LIKE_NEW", label: "Like New" },
              { value: "EXCELLENT", label: "Excellent" },
              { value: "GOOD", label: "Good" },
              { value: "FAIR", label: "Fair" },
            ]}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Listing Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Apple iPhone 15 Pro"
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Model Name / Number
          </label>
          <input
            type="text"
            required
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            placeholder="e.g. SM1678YWH"
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            RAM
          </label>
          <input
            type="text"
            required
            value={ram}
            onChange={(e) => setRam(e.target.value)}
            placeholder="e.g. 8GB"
            className="input"
          />
          {activeSpec && activeSpec.ramOptions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {activeSpec.ramOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRam(opt)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    ram === opt
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Storage
          </label>
          <input
            type="text"
            required
            value={storage}
            onChange={(e) => setStorage(e.target.value)}
            placeholder="e.g. 256GB"
            className="input"
          />
          {activeSpec && activeSpec.storageOptions.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {activeSpec.storageOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStorage(opt)}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                    storage === opt
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="sell-network" className="mb-1.5 block text-xs font-medium text-zinc-700">
            Network Support (Main Focus) *
          </label>
          <CustomSelect
            id="sell-network"
            name="networkType"
            ariaLabel="Network Support"
            value={networkType}
            onChange={(val) => setNetworkType(val as "3G" | "4G" | "5G")}
            options={[
              { value: "5G", label: "5G" },
              { value: "4G", label: "4G" },
              { value: "3G", label: "3G" },
            ]}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            How Much Phone Used *
          </label>
          <input
            type="text"
            required={!isEdit}
            value={usageDuration}
            onChange={(e) => setUsageDuration(e.target.value)}
            placeholder="e.g. 6 months / 1 year"
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Buying Date
          </label>
          <input
            type="date"
            value={buyingDate}
            onChange={(e) => setBuyingDate(e.target.value)}
            className="input"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-700">
            <span>Manufacturing Date</span>
            <span
              title="Shop Owner / Admin only — hidden in Customer View"
              aria-label="Shop Owner / Admin only — hidden in Customer View"
              className="inline-flex cursor-help items-center text-zinc-400 hover:text-zinc-600"
            >
              <Info className="h-3.5 w-3.5" />
            </span>
          </label>
          <input
            type="date"
            value={manufacturingDate}
            onChange={(e) => setManufacturingDate(e.target.value)}
            className="input"
          />
        </div>

        <div className="sm:col-span-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-800">
            <input
              type="checkbox"
              checked={hasBilling}
              onChange={(e) => setHasBilling(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-emerald-600"
            />
            Billing / Original Invoice Available
          </label>
          {hasBilling && (
            <div className="mt-3 space-y-2.5 border-t border-zinc-200 pt-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                  Bill / Invoice Number
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder="Enter bill or invoice number (e.g. INV-2025-1042)"
                  className="input bg-white font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingBill
                    ? "Uploading Bill..."
                    : billingPhoto
                      ? "Replace Bill Photo"
                      : "Upload / Capture Bill Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={uploadingBill}
                    onChange={async (e) => {
                      const rawFile = e.target.files?.[0];
                      if (!rawFile) return;
                      setError(null);
                      setUploadingBill(true);
                      try {
                        const { url } = await uploadImageFile(rawFile, "evidence");
                        setBillingPhoto(url);
                      } catch (err) {
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Bill photo upload failed"
                        );
                      } finally {
                        setUploadingBill(false);
                        e.target.value = "";
                      }
                    }}
                    className="hidden"
                  />
                </label>

                {billingPhoto && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={billingPhoto}
                      alt="Uploaded bill"
                      className="h-7 w-7 rounded object-cover"
                    />
                    <span className="font-medium">Bill attached</span>
                    <button
                      type="button"
                      aria-label="Remove bill photo"
                      onClick={() => setBillingPhoto("")}
                      className="text-zinc-500 hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Selling Price (₹)
          </label>
          <input
            type="number"
            required
            min={500}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g. 45000"
            className="input"
          />
          {!isAdminMode && Number(price) >= 500 && (
            <p className="mt-1.5 text-xs text-zinc-600">
              Seller Receivable after deductions (-{formatINR(PLATFORM_FEE)} Platform Fee):{" "}
              <strong className="text-emerald-700">
                {formatINR(calculateOrderFees(Number(price)).sellerPayout)}
              </strong>
            </p>
          )}
        </div>

        {!isEdit && (
          <div className="sm:col-span-2">
            <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-700">
              <span>Device IMEI (15 digits — dial *#06# to check)</span>
              {imei.length === 15 && (
                <span
                  className={
                    isValidImeiLuhnClient(imei)
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }
                >
                  {isValidImeiLuhnClient(imei)
                    ? "Valid IMEI"
                    : "Invalid IMEI checksum"}
                </span>
              )}
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={15}
              value={imei}
              onChange={(e) => setImei(e.target.value.replace(/\D/g, ""))}
              placeholder="Optional for now — 15-digit IMEI (hashed on save, last 4 shown)"
              className="input font-mono"
            />
          </div>
        )}

        {!isEdit && !isAdminMode && (
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-zinc-700">
              Portal PIN (required if PIN is enabled)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={portalPin}
              onChange={(e) => setPortalPin(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter 4–6 digit Portal PIN"
              className="input font-mono"
            />
          </div>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-zinc-700">
          Description
        </label>
        <textarea
          rows={3}
          required
          minLength={10}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe battery health, repairs, accessories included, and overall condition..."
          className="input"
        />
      </div>

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-medium text-zinc-700">
            Technical Specifications (auto-filled when available, editable)
          </label>
          {activeSpec && (
            <button
              type="button"
              onClick={() => {
                setSpecifications(activeSpec.specifications);
                setSpecsEditedManually(false);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
            >
              <Sparkles className="h-3 w-3" />
              Fill {activeSpec.modelName} specs
            </button>
          )}
        </div>
        <textarea
          rows={4}
          value={specifications}
          onChange={(e) => {
            setSpecifications(e.target.value);
            setSpecsEditedManually(true);
          }}
          placeholder={"Display: 6.1\" OLED\nProcessor: ...\nBattery: ..."}
          className="input font-mono text-xs"
        />
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <label className="text-xs font-medium text-zinc-700">
            Product Images ({images.length}/10)
          </label>
          <span className="text-[11px] text-zinc-500">
            Up to 10 photos • JPG, PNG, WebP up to 5MB
          </span>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40">
          <Upload className="h-6 w-6 text-emerald-600" />
          <span className="mt-2 text-sm font-medium text-zinc-700">
            {uploading
              ? "Uploading..."
              : "Click to upload device photos (up to 10 photos)"}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || images.length >= 10}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {images.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {images.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Upload ${idx + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setImages((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute right-1.5 top-1.5 rounded-full bg-zinc-900/75 p-1 text-white hover:bg-zinc-900"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <label className="text-xs font-medium text-zinc-700">
            Product Videos ({videos.length}/2) — Optional
          </label>
          <span className="text-[11px] text-zinc-500">
            Up to 2 videos • MP4, WebM, MOV (max 25MB cloud / 4MB local)
          </span>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 p-5 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40">
          <Video className="h-6 w-6 text-emerald-600" />
          <span className="mt-2 text-sm font-medium text-zinc-700">
            {uploadingVideo
              ? "Uploading video..."
              : "Click to upload device inspection video (up to 2 videos)"}
          </span>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            multiple
            disabled={uploadingVideo || videos.length >= 2}
            onChange={handleVideoChange}
            className="hidden"
          />
        </label>

        {videos.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {videos.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative overflow-hidden rounded-xl border border-zinc-200 bg-black"
              >
                <video
                  src={url}
                  controls
                  playsInline
                  preload="metadata"
                  className="aspect-video w-full object-contain"
                />
                <button
                  type="button"
                  aria-label={`Remove video ${idx + 1}`}
                  onClick={() =>
                    setVideos((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="absolute right-2 top-2 rounded-full bg-zinc-900/80 p-1 text-white hover:bg-zinc-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting || uploading || uploadingVideo}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {submitting
          ? isEdit
            ? "Saving Changes..."
            : "Publishing Listing..."
          : isEdit
            ? "Save Listing Changes"
            : isAdminMode ? "Publish Smartphone" : "Submit for Review"}
      </button>
    </form>
  );
}
