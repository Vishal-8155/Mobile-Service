"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Upload, X } from "lucide-react";
import { compressImageFile } from "@/lib/image-compress";

interface BrandOption {
  id: string;
  name: string;
}

export function SellForm({ brands }: { brands: BrandOption[] }) {
  const router = useRouter();
  const [brandId, setBrandId] = useState(brands[0]?.id || "");
  const [title, setTitle] = useState("");
  const [modelName, setModelName] = useState("");
  const [ram, setRam] = useState("");
  const [storage, setStorage] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState("EXCELLENT");
  const [description, setDescription] = useState("");
  const [specifications, setSpecifications] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    setUploading(true);
    try {
      const nextUrls: string[] = [];
      for (const rawFile of Array.from(files)) {
        if (images.length + nextUrls.length >= 10) break;
        const file = await compressImageFile(rawFile);
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Upload failed");
        }
        nextUrls.push(json.url);
      }
      setImages((prev) => [...prev, ...nextUrls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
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
      const res = await fetch("/api/seller/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandId,
          title,
          modelName,
          ram,
          storage,
          price: Number(price),
          condition,
          description,
          specifications: specifications.trim() || undefined,
          images,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to publish listing");
        return;
      }
      router.push(`/product/${json.product.slug}`);
      router.refresh();
    } catch {
      setError("Network error while publishing listing");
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
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Brand
          </label>
          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            required
            className="input"
          >
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Condition
          </label>
          <select
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            required
            className="input"
          >
            <option value="LIKE_NEW">Like New</option>
            <option value="EXCELLENT">Excellent</option>
            <option value="GOOD">Good</option>
            <option value="FAIR">Fair</option>
          </select>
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
            placeholder="e.g. A3102 (Natural Titanium)"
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
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-zinc-700">
            Selling Price (₹)
          </label>
          <input
            type="number"
            required
            min={100}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="e.g. 45000"
            className="input"
          />
        </div>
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
        <label className="mb-1.5 block text-xs font-medium text-zinc-700">
          Technical Specifications (manual entry, optional)
        </label>
        <textarea
          rows={4}
          value={specifications}
          onChange={(e) => setSpecifications(e.target.value)}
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

      <button
        type="submit"
        disabled={submitting || uploading}
        className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {submitting ? "Publishing Listing..." : "Publish Smartphone"}
      </button>
    </form>
  );
}
