"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Star,
  Plus,
  CheckCircle2,
  Eye,
  Save,
  Send,
} from "lucide-react";
import { useStore } from "@/components/store/StoreProvider";
import { formatINR } from "@/lib/format";

interface BrandOption {
  id: string;
  name: string;
}

interface CategoryOption {
  id: string;
  name: string;
}

interface ImageItem {
  url: string;
  altText?: string;
  angle: "FRONT" | "BACK" | "SIDE" | "SCREEN" | "DEFECT" | "OTHER";
  isPrimary: boolean;
}

interface FunctionalTestItem {
  check: string;
  status: "PASS" | "WARN" | "FAIL";
}

export interface ProductFormInitial {
  id?: string;
  title?: string;
  modelName?: string;
  brandId?: string;
  categoryId?: string | null;
  sku?: string;
  ram?: string;
  storage?: string;
  color?: string;
  networkType?: string;
  os?: string;
  processor?: string | null;
  displaySize?: string | null;
  cameraSpecs?: string | null;
  purchasePrice?: number;
  sellingPrice?: number;
  mrp?: number | null;
  promoPrice?: number | null;
  taxRate?: number;
  conditionGrade?: string;
  batteryHealth?: number | null;
  warrantyMonths?: number;
  warrantySummary?: string | null;
  returnDays?: number;
  returnEligible?: boolean;
  accessoriesIncluded?: string[];
  description?: string;
  isVerified?: boolean;
  status?: "DRAFT" | "PUBLISHED" | "OUT_OF_STOCK" | "ARCHIVED";
  isFeatured?: boolean;
  isTrending?: boolean;
  isBestSeller?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  images?: ImageItem[];
  inspection?: {
    inspectorName?: string | null;
    displayCondition?: string;
    bodyCondition?: string;
    backPanelCondition?: string;
    cameraCondition?: string;
    speakerMicCondition?: string;
    chargingPortCondition?: string;
    biometricCondition?: string;
    networkCondition?: string;
    scratchesDents?: string | null;
    repairedComponents?: string | null;
    replacedComponents?: string | null;
    knownDefects?: string | null;
    repairHistory?: string | null;
    notes?: string | null;
    functionalTests?: FunctionalTestItem[];
  } | null;
}

const DEFAULT_TESTS: FunctionalTestItem[] = [
  { check: "Display Touch & Dead Pixel Test", status: "PASS" },
  { check: "Cellular 5G / Call Audio", status: "PASS" },
  { check: "Rear & Front Camera Optics", status: "PASS" },
  { check: "Speaker, Mic & Charging Port", status: "PASS" },
  { check: "Face ID / Fingerprint Sensor", status: "PASS" },
  { check: "Battery Load & IMEI Verification", status: "PASS" },
];

const STEPS = [
  "1. Basic Details",
  "2. Specifications",
  "3. Device Condition",
  "4. Images",
  "5. Pricing & Margin",
  "6. Warranty & Stock",
  "7. Preview & Publish",
];

export function ProductForm({
  brands,
  categories,
  initial,
  canSeePurchase = true,
}: {
  brands: BrandOption[];
  categories: CategoryOption[];
  initial?: ProductFormInitial;
  canSeePurchase?: boolean;
}) {
  const router = useRouter();
  const { showToast } = useStore();
  const isEdit = Boolean(initial?.id);
  const [step, setStep] = useState(0);

  // Form State
  const [title, setTitle] = useState(initial?.title ?? "");
  const [modelName, setModelName] = useState(initial?.modelName ?? "");
  const [brandId, setBrandId] = useState(initial?.brandId ?? brands[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [sku, setSku] = useState(initial?.sku ?? "");

  const [ram, setRam] = useState(initial?.ram ?? "8GB");
  const [storage, setStorage] = useState(initial?.storage ?? "128GB");
  const [color, setColor] = useState(initial?.color ?? "Midnight Black");
  const [networkType, setNetworkType] = useState(initial?.networkType ?? "5G");
  const [os, setOs] = useState(initial?.os ?? "Android");
  const [processor, setProcessor] = useState(initial?.processor ?? "");
  const [displaySize, setDisplaySize] = useState(initial?.displaySize ?? "");
  const [cameraSpecs, setCameraSpecs] = useState(initial?.cameraSpecs ?? "");

  const [conditionGrade, setConditionGrade] = useState(initial?.conditionGrade ?? "Excellent");
  const [batteryHealth, setBatteryHealth] = useState(
    initial?.batteryHealth ? String(initial.batteryHealth) : "90"
  );
  const [isVerified, setIsVerified] = useState(initial?.isVerified ?? false);
  const [inspectorName, setInspectorName] = useState(
    initial?.inspection?.inspectorName ?? ""
  );
  const [displayCondition, setDisplayCondition] = useState(
    initial?.inspection?.displayCondition ?? "Clean display, zero dead pixels"
  );
  const [bodyCondition, setBodyCondition] = useState(
    initial?.inspection?.bodyCondition ?? "Clean frame with minimal wear"
  );
  const [backPanelCondition, setBackPanelCondition] = useState(
    initial?.inspection?.backPanelCondition ?? "Clean rear glass/panel"
  );
  const [cameraCondition, setCameraCondition] = useState(
    initial?.inspection?.cameraCondition ?? "All lenses clear, autofocus verified"
  );
  const [speakerMicCondition, setSpeakerMicCondition] = useState(
    initial?.inspection?.speakerMicCondition ?? "Loud & clear audio"
  );
  const [chargingPortCondition, setChargingPortCondition] = useState(
    initial?.inspection?.chargingPortCondition ?? "Fast charging verified"
  );
  const [biometricCondition, setBiometricCondition] = useState(
    initial?.inspection?.biometricCondition ?? "Verified working"
  );
  const [networkCondition, setNetworkCondition] = useState(
    initial?.inspection?.networkCondition ?? "5G, Wi-Fi, Bluetooth & GPS verified"
  );
  const [scratchesDents, setScratchesDents] = useState(
    initial?.inspection?.scratchesDents ?? ""
  );
  const [repairedComponents, setRepairedComponents] = useState(
    initial?.inspection?.repairedComponents ?? ""
  );
  const [replacedComponents, setReplacedComponents] = useState(
    initial?.inspection?.replacedComponents ?? ""
  );
  const [knownDefects, setKnownDefects] = useState(
    initial?.inspection?.knownDefects ?? ""
  );
  const [repairHistory, setRepairHistory] = useState(
    initial?.inspection?.repairHistory ?? ""
  );
  const [functionalTests, setFunctionalTests] = useState<FunctionalTestItem[]>(
    Array.isArray(initial?.inspection?.functionalTests) &&
      initial.inspection.functionalTests.length > 0
      ? initial.inspection.functionalTests
      : DEFAULT_TESTS
  );

  const [images, setImages] = useState<ImageItem[]>(initial?.images ?? []);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [purchasePrice, setPurchasePrice] = useState(
    initial?.purchasePrice !== undefined ? String(initial.purchasePrice) : ""
  );
  const [sellingPrice, setSellingPrice] = useState(
    initial?.sellingPrice !== undefined ? String(initial.sellingPrice) : ""
  );
  const [mrp, setMrp] = useState(initial?.mrp ? String(initial.mrp) : "");
  const [promoPrice, setPromoPrice] = useState(
    initial?.promoPrice ? String(initial.promoPrice) : ""
  );
  const [taxRate, setTaxRate] = useState(
    initial?.taxRate !== undefined ? String(initial.taxRate) : "18"
  );

  const [warrantyMonths, setWarrantyMonths] = useState(
    initial?.warrantyMonths !== undefined ? String(initial.warrantyMonths) : "6"
  );
  const [warrantySummary, setWarrantySummary] = useState(initial?.warrantySummary ?? "");
  const [returnDays, setReturnDays] = useState(
    initial?.returnDays !== undefined ? String(initial.returnDays) : "7"
  );
  const [returnEligible, setReturnEligible] = useState(initial?.returnEligible ?? true);
  const [accessoriesText, setAccessoriesText] = useState(
    (initial?.accessoriesIncluded ?? ["USB-C Cable", "SIM Ejector Pin"]).join(", ")
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [isTrending, setIsTrending] = useState(initial?.isTrending ?? false);
  const [isBestSeller, setIsBestSeller] = useState(initial?.isBestSeller ?? false);
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seoDescription ?? "");

  // Initial Inventory Unit (when adding new product)
  const [imei, setImei] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [unitConditionNotes, setUnitConditionNotes] = useState("");

  const [saving, setSaving] = useState(false);

  // Autosave draft to localStorage for new products
  useEffect(() => {
    if (!isEdit && title) {
      localStorage.setItem(
        "vericell_product_draft",
        JSON.stringify({ title, modelName, sellingPrice, description })
      );
    }
  }, [isEdit, title, modelName, sellingPrice, description]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImg(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const d = await res.json();
        if (!res.ok) {
          showToast(d.error || "Upload failed", "error");
          continue;
        }
        setImages((prev) => [
          ...prev,
          {
            url: d.url,
            angle: prev.length === 0 ? "FRONT" : "BACK",
            isPrimary: prev.length === 0,
          },
        ]);
      }
      showToast("Image(s) uploaded");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmit = async (targetStatus: "DRAFT" | "PUBLISHED") => {
    if (!title.trim() || !modelName.trim() || !brandId || !sellingPrice) {
      showToast("Please complete Title, Model Name, Brand, and Selling Price.", "error");
      return;
    }
    if (!isEdit && targetStatus === "PUBLISHED" && !imei.trim()) {
      showToast("Please enter an IMEI in Step 6 before publishing live stock.", "error");
      setStep(5);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        modelName: modelName.trim(),
        brandId,
        categoryId: categoryId || null,
        sku: sku.trim() || undefined,
        ram,
        storage,
        color,
        networkType,
        os,
        processor: processor || null,
        displaySize: displaySize || null,
        cameraSpecs: cameraSpecs || null,
        purchasePrice: purchasePrice ? Number(purchasePrice) : 0,
        sellingPrice: Number(sellingPrice),
        mrp: mrp ? Number(mrp) : null,
        promoPrice: promoPrice ? Number(promoPrice) : null,
        taxRate: Number(taxRate || 18),
        conditionGrade,
        batteryHealth: batteryHealth ? Number(batteryHealth) : null,
        warrantyMonths: Number(warrantyMonths || 6),
        warrantySummary: warrantySummary || null,
        returnDays: Number(returnDays || 7),
        returnEligible,
        accessoriesIncluded: accessoriesText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        description:
          description.trim() || `${title} (${storage}, ${color}) in ${conditionGrade} condition.`,
        isVerified,
        status: targetStatus,
        isFeatured,
        isTrending,
        isBestSeller,
        seoTitle: seoTitle || null,
        seoDescription: seoDescription || null,
        images,
        inspection: {
          inspectorName: inspectorName || undefined,
          displayCondition,
          bodyCondition,
          backPanelCondition,
          cameraCondition,
          speakerMicCondition,
          chargingPortCondition,
          biometricCondition,
          networkCondition,
          scratchesDents: scratchesDents || null,
          repairedComponents: repairedComponents || null,
          replacedComponents: replacedComponents || null,
          knownDefects: knownDefects || null,
          repairHistory: repairHistory || null,
          functionalTests,
        },
        ...(!isEdit && imei.trim()
          ? {
              initialUnit: {
                imei: imei.trim(),
                serialNumber: serialNumber.trim() || null,
                supplierName: supplierName.trim() || null,
                conditionNotes: unitConditionNotes.trim() || null,
              },
            }
          : {}),
      };

      const res = await fetch(
        isEdit ? `/api/admin/products/${initial!.id}` : "/api/admin/products",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Could not save product", "error");
        return;
      }
      localStorage.removeItem("vericell_product_draft");
      showToast(
        targetStatus === "PUBLISHED"
          ? "Product published to storefront!"
          : "Saved as draft"
      );
      router.push("/admin/products");
    } finally {
      setSaving(false);
    }
  };

  const profitPreview =
    Number(sellingPrice || 0) - Number(purchasePrice || 0);
  const marginPct =
    Number(sellingPrice) > 0
      ? Math.round((profitPreview / Number(sellingPrice)) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Stepper Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              step === idx
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-5">
        {step === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Product Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Apple iPhone 15 Pro"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Brand *</label>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm bg-white"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Model Name *</label>
              <input
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="e.g. iPhone 15 Pro (A3102)"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Category</label>
              <select
                value={categoryId ?? ""}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Product SKU (Auto-generated if blank)
              </label>
              <input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="VC-APL-15P-256"
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Complete Description (Condition notes, highlights, important buyer info)
              </label>
              <textarea
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe this smartphone clearly..."
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">RAM</label>
              <input value={ram} onChange={(e) => setRam(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Storage</label>
              <input value={storage} onChange={(e) => setStorage(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Colour</label>
              <input value={color} onChange={(e) => setColor(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Operating System</label>
              <select value={os} onChange={(e) => setOs(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
                <option value="Android">Android</option>
                <option value="iOS">iOS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Network Type</label>
              <select value={networkType} onChange={(e) => setNetworkType(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm bg-white">
                <option value="5G">5G</option>
                <option value="4G LTE">4G LTE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Processor</label>
              <input value={processor ?? ""} onChange={(e) => setProcessor(e.target.value)} placeholder="Snapdragon 8 Gen 3" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Display Size &amp; Type</label>
              <input value={displaySize ?? ""} onChange={(e) => setDisplaySize(e.target.value)} placeholder='6.7" LTPO AMOLED 120Hz' className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Camera Specs</label>
              <input value={cameraSpecs ?? ""} onChange={(e) => setCameraSpecs(e.target.value)} placeholder="50MP OIS + 12MP UW" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm" />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Overall Condition Label (Customizable)
                </label>
                <input
                  list="condition-presets"
                  value={conditionGrade}
                  onChange={(e) => setConditionGrade(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
                <datalist id="condition-presets">
                  <option value="Like New" />
                  <option value="Excellent" />
                  <option value="Good" />
                  <option value="Fair" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Battery Health (%)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={batteryHealth}
                  onChange={(e) => setBatteryHealth(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  QC Technician Name
                </label>
                <input
                  value={inspectorName ?? ""}
                  onChange={(e) => setInspectorName(e.target.value)}
                  placeholder="Technician name"
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs font-semibold text-emerald-950 cursor-pointer">
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
              />
              <span>
                Mark device as Lab QC Verified (only enable after physical inspection is complete)
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                ["Display Condition", displayCondition, setDisplayCondition],
                ["Body & Frame Condition", bodyCondition, setBodyCondition],
                ["Back Panel Condition", backPanelCondition, setBackPanelCondition],
                ["Camera Condition", cameraCondition, setCameraCondition],
                ["Speaker & Microphone", speakerMicCondition, setSpeakerMicCondition],
                ["Charging Port", chargingPortCondition, setChargingPortCondition],
                ["Face ID / Fingerprint", biometricCondition, setBiometricCondition],
                ["Network & Connectivity", networkCondition, setNetworkCondition],
              ].map(([lbl, val, setter]) => (
                <div key={lbl as string}>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {lbl as string}
                  </label>
                  <input
                    value={val as string}
                    onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Scratches or Dents</label>
                <textarea rows={2} value={scratchesDents ?? ""} onChange={(e) => setScratchesDents(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Known Defects (if any)</label>
                <textarea rows={2} value={knownDefects ?? ""} onChange={(e) => setKnownDefects(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Repaired Components</label>
                <input value={repairedComponents ?? ""} onChange={(e) => setRepairedComponents(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Replaced Components</label>
                <input value={replacedComponents ?? ""} onChange={(e) => setReplacedComponents(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Repair History Notes</label>
                <input value={repairHistory ?? ""} onChange={(e) => setRepairHistory(e.target.value)} placeholder="Previous service / calibration history if known" className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-700">Functional Test Checklist</span>
                <button
                  type="button"
                  onClick={() =>
                    setFunctionalTests((p) => [...p, { check: "New Hardware Check", status: "PASS" }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Test
                </button>
              </div>
              <div className="space-y-2">
                {functionalTests.map((ft, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      value={ft.check}
                      onChange={(e) =>
                        setFunctionalTests((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, check: e.target.value } : x))
                        )
                      }
                      className="flex-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={ft.status}
                      onChange={(e) =>
                        setFunctionalTests((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, status: e.target.value as "PASS" | "WARN" | "FAIL" } : x
                          )
                        )
                      }
                      className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value="PASS">PASS</option>
                      <option value="WARN">WARN</option>
                      <option value="FAIL">FAIL</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-950">Device Photos</h3>
                <p className="text-xs text-zinc-500">
                  Upload front, back, side, screen, and close-up scratch photos (JPG/PNG/WebP, max 5MB).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-bold text-white cursor-pointer hover:bg-emerald-600">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingImg ? "Uploading..." : "Upload Photos"}</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>

            {images.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-500">
                No photos uploaded yet. Upload device photos above or paste a URL below.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {images.map((img, idx) => (
                  <div key={idx} className="rounded-xl border border-zinc-200 p-3 space-y-2">
                    <img
                      src={img.url}
                      alt={img.altText || "Device"}
                      className="h-40 w-full object-contain rounded-lg bg-zinc-50"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={img.angle}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, angle: e.target.value as ImageItem["angle"] } : x
                            )
                          )
                        }
                        className="rounded-lg border border-zinc-200 px-2 py-1 text-xs bg-white"
                      >
                        <option value="FRONT">Front</option>
                        <option value="BACK">Back</option>
                        <option value="SIDE">Side</option>
                        <option value="SCREEN">Screen</option>
                        <option value="DEFECT">Defect Close-up</option>
                        <option value="OTHER">Other</option>
                      </select>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.map((x, i) => ({ ...x, isPrimary: i === idx }))
                            )
                          }
                          title="Set Primary"
                          className={`rounded-lg p-1.5 border ${
                            img.isPrimary
                              ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                              : "border-zinc-200 text-zinc-400"
                          }`}
                        >
                          <Star className="h-3.5 w-3.5" />
                        </button>
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...images];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              setImages(copy);
                            }}
                            className="rounded-lg p-1.5 border border-zinc-200 text-zinc-500"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {idx < images.length - 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...images];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              setImages(copy);
                            }}
                            className="rounded-lg p-1.5 border border-zinc-200 text-zinc-500"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-lg p-1.5 border border-red-200 text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Selling Price (₹ INR) *
              </label>
              <input
                type="number"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Original MRP (₹ INR, Optional)
              </label>
              <input
                type="number"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Promotional Sale Price (₹ INR, Optional)
              </label>
              <input
                type="number"
                value={promoPrice}
                onChange={(e) => setPromoPrice(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                GST Tax Rate (%)
              </label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            {canSeePurchase && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Purchase Price (₹ Internal Only)
                  </label>
                  <input
                    type="number"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="rounded-2xl bg-zinc-50 border border-zinc-200 p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-zinc-500">Estimated Margin (Internal)</div>
                    <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                      {formatINR(profitPreview)} ({marginPct}%)
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Warranty Duration (Months)
                </label>
                <input
                  type="number"
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Return Window (Days)
                </label>
                <input
                  type="number"
                  value={returnDays}
                  onChange={(e) => setReturnDays(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={returnEligible}
                    onChange={(e) => setReturnEligible(e.target.checked)}
                  />
                  <span>Eligible for returns</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Warranty Summary (Optional)
              </label>
              <input
                value={warrantySummary ?? ""}
                onChange={(e) => setWarrantySummary(e.target.value)}
                placeholder="e.g. Covers motherboard, display touch & charging IC"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Accessories Included (comma-separated)
              </label>
              <input
                value={accessoriesText}
                onChange={(e) => setAccessoriesText(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-6 text-xs font-semibold text-zinc-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                <span>Featured Product</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isTrending} onChange={(e) => setIsTrending(e.target.checked)} />
                <span>Trending</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} />
                <span>Best Seller</span>
              </label>
            </div>

            {!isEdit && (
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 space-y-3">
                <h3 className="text-sm font-bold text-zinc-950">
                  Initial Physical Inventory Unit (Private IMEI)
                </h3>
                <p className="text-xs text-zinc-500">
                  Every smartphone unit is tracked individually. IMEI numbers are kept strictly private and never shown to customers.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={imei}
                    onChange={(e) => setImei(e.target.value)}
                    placeholder="15-digit IMEI Number *"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-mono"
                  />
                  <input
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="Serial Number (Optional)"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-mono"
                  />
                  <input
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="Supplier / Seller Name (Internal)"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
                  />
                  <input
                    value={unitConditionNotes}
                    onChange={(e) => setUnitConditionNotes(e.target.value)}
                    placeholder="Unit Condition Note"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <input
                value={seoTitle ?? ""}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="SEO Title (optional)"
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
              <input
                value={seoDescription ?? ""}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="SEO Meta Description (optional)"
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-6 flex flex-col sm:flex-row gap-6">
              <img
                src={images[0]?.url || "/samples/iphone-15-pro.svg"}
                alt={title || "Preview"}
                className="h-40 w-40 object-contain rounded-xl bg-white p-3 border border-zinc-200"
              />
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <Eye className="h-4 w-4" /> Storefront Card Preview
                </div>
                <h3 className="text-xl font-extrabold text-zinc-950">{title || "Untitled Smartphone"}</h3>
                <p className="text-sm text-zinc-600">
                  {ram} • {storage} • {color} • {conditionGrade} • {batteryHealth}% Battery
                </p>
                <div className="text-2xl font-extrabold text-zinc-950 tabular-nums">
                  {formatINR(Number(promoPrice || sellingPrice || 0))}
                </div>
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>
                    {isVerified ? "Lab QC Verified" : "Pending QC Verification"} • {warrantyMonths}M Warranty
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-bold text-zinc-700"
            >
              ← Previous
            </button>
          )}
          {step < STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="rounded-xl border border-zinc-950 bg-white px-4 py-2.5 text-xs font-bold text-zinc-950"
            >
              Next Step →
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit("DRAFT")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save as Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit("PUBLISHED")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{saving ? "Saving..." : isEdit ? "Update & Publish" : "Publish Product"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
