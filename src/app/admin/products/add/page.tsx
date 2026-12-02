"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";
import { useStore } from "@/components/store/StoreProvider";
import { PERMISSIONS } from "@/lib/permissions";

export default function AddProductPage() {
  const { user } = useStore();
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/admin/products")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBrands(d.brands ?? []);
          setCategories(d.categories ?? []);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  const canSeePurchase =
    user?.accountType === "OWNER" ||
    Boolean(user?.permissions?.includes(PERMISSIONS.VIEW_PURCHASE_PRICES));

  return (
    <AdminShell
      title="Add New Smartphone"
      subtitle="Step-by-step listing with condition grading, photos, and private IMEI"
    >
      {!loaded ? (
        <div className="p-8 text-sm text-zinc-500">Loading product builder...</div>
      ) : (
        <ProductForm
          brands={brands}
          categories={categories}
          canSeePurchase={canSeePurchase}
        />
      )}
    </AdminShell>
  );
}
