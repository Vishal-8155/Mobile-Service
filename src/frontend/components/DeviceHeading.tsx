import type { ProductStatus } from "@prisma/client";
import { formatINR } from "@/backend/lib/format";
import { PRODUCT_STATUS_STYLES } from "./status";

type DeviceHeadingProps = {
  product: {
    title: string;
    modelName: string;
    brand: { name: string };
    status: ProductStatus;
    networkType: string;
  };
  dealerPrice?: number;
};

export function DeviceHeading({ product, dealerPrice }: DeviceHeadingProps) {
  const status = PRODUCT_STATUS_STYLES[product.status];
  return (
    <div className="min-w-0 [overflow-wrap:anywhere] lg:col-start-2 lg:row-start-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-xs font-bold uppercase tracking-wider text-emerald-800">{product.brand.name}</span>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${status.badgeClass}`}>{status.label}</span>
        <span className={`rounded-md px-2 py-1 text-xs font-bold text-white ${product.networkType === "5G" ? "bg-[#0142fc]" : "bg-zinc-800"}`}>
          {product.networkType}
        </span>
      </div>
      <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#0a2e23] sm:text-4xl">{product.title}</h1>
      <p className="mt-1 font-mono text-xs text-zinc-600">{product.modelName}</p>
      {dealerPrice !== undefined && (
        <p className="mt-3 text-2xl font-bold tracking-tight text-emerald-800 tabular-nums sm:text-3xl">{formatINR(dealerPrice)}</p>
      )}
    </div>
  );
}
