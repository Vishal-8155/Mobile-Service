"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductForm, ProductFormInitial } from "@/components/admin/ProductForm";
import { useStore } from "@/components/store/StoreProvider";
import { PERMISSIONS } from "@/lib/permissions";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const { user } = useStore();
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [initial, setInitial] = useState<ProductFormInitial | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/products").then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/admin/products/${params.id}`).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([meta, detail]) => {
        if (meta) {
          setBrands(meta.brands ?? []);
          setCategories(meta.categories ?? []);
        }
        if (detail?.product) {
          setInitial(detail.product);
        }
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  const canSeePurchase =
    user?.accountType === "OWNER" ||
    Boolean(user?.permissions?.includes(PERMISSIONS.VIEW_PURCHASE_PRICES));

  return (
    <AdminShell title="Edit Smartphone" subtitle={initial?.title ?? "Update product & QC report"}>
      {loading || !initial ? (
        <div className="p-8 text-sm text-zinc-500">Loading product details...</div>
      ) : (
        <ProductForm
          brands={brands}
          categories={categories}
          initial={initial}
          canSeePurchase={canSeePurchase}
        />
      )}
    </AdminShell>
  );
}
