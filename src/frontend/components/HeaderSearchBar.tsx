"use client";

import Link from "next/link";
import { ListingPhoto } from "./ListingPhoto";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { formatINR } from "@/backend/lib/format";

interface SearchResultItem {
  id: string;
  slug: string;
  title: string;
  modelName: string;
  ram: string;
  storage: string;
  networkType: string;
  price: number;
  brandName: string;
  imageUrl: string | null;
}

export function HeaderSearchBar({
  initialQuery = "",
  searchAction = "/mobiles",
  hidePrice = false,
}: {
  initialQuery?: string;
  searchAction?: string;
  hidePrice?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isCatalogPage = pathname === "/" || pathname === "/mobiles";

  const [value, setValue] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();
  const [fetching, setFetching] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastCommittedRef = useRef(initialQuery);

  // Sync if URL query changes externally (e.g. Clear Filters)
  const urlQ = searchParams.get("q") || "";
  useEffect(() => {
    if (urlQ !== lastCommittedRef.current) {
      lastCommittedRef.current = urlQ;
      setValue(urlQ);
    }
  }, [urlQ]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Live debounced search as user types
  useEffect(() => {
    const trimmed = value.trim();

    if (isCatalogPage) {
      if (trimmed === lastCommittedRef.current) return;
      const timer = setTimeout(() => {
        lastCommittedRef.current = trimmed;
        const params = new URLSearchParams(searchParams.toString());
        if (trimmed) {
          params.set("q", trimmed);
        } else {
          params.delete("q");
        }
        params.delete("page");
        const qs = params.toString();
        startTransition(() => {
          router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
        });
      }, 180);
      return () => clearTimeout(timer);
    }

    // Non-catalog pages: live instant dropdown from /api/catalog/search
    if (!trimmed) {
      setResults([]);
      setDropdownOpen(false);
      setFetching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setFetching(true);
      try {
        const res = await fetch(
          `/api/catalog/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        setResults(Array.isArray(json.items) ? json.items : []);
        setDropdownOpen(true);
      } catch {
        // Ignore aborted requests
      } finally {
        setFetching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, isCatalogPage, pathname, router, searchParams]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    setDropdownOpen(false);
    if (isCatalogPage) {
      lastCommittedRef.current = trimmed;
      const params = new URLSearchParams(searchParams.toString());
      if (trimmed) params.set("q", trimmed);
      else params.delete("q");
      params.delete("page");
      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    } else {
      const target = trimmed
        ? `${searchAction}?q=${encodeURIComponent(trimmed)}`
        : searchAction;
      startTransition(() => {
        router.push(target);
      });
    }
  }

  function handleClear() {
    setValue("");
    setResults([]);
    setDropdownOpen(false);
    if (isCatalogPage) {
      lastCommittedRef.current = "";
      const params = new URLSearchParams(searchParams.toString());
      params.delete("q");
      params.delete("page");
      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    }
  }

  const cardBase = hidePrice ? "/display" : "/product";

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative w-full">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        <input
          aria-label="Search phones"
          type="search"
          name="q"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => {
            if (!isCatalogPage && results.length > 0) setDropdownOpen(true);
          }}
          placeholder="Search mobile, brand, model, 128GB, 8GB..."
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
        {(isPending || fetching) && (
          <Loader2 className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-emerald-600" />
        )}
        {!isPending && !fetching && value.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>

      {!isCatalogPage && dropdownOpen && value.trim().length > 0 && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-xs text-zinc-500">
              No matching phones found for &ldquo;{value.trim()}&rdquo;.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {results.map((item) => (
                <Link
                  key={item.id}
                  href={`${cardBase}/${item.slug}`}
                  onClick={() => setDropdownOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-zinc-50"
                >
                  {item.imageUrl ? (
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-zinc-200">
                      <ListingPhoto compact src={item.imageUrl} alt="" className="h-full w-full object-contain" />
                    </div>
                  ) : (
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-zinc-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-zinc-900">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500">
                      {item.brandName} • {item.modelName} • {item.ram}/{item.storage} • {item.networkType}
                    </p>
                  </div>
                  {!hidePrice && (
                    <span className="shrink-0 tabular-nums text-xs font-bold text-emerald-700">
                      {formatINR(item.price)}
                    </span>
                  )}
                </Link>
              ))}
              <Link
                href={`${searchAction}?q=${encodeURIComponent(value.trim())}`}
                onClick={() => setDropdownOpen(false)}
                className="block bg-zinc-50 px-3 py-2 text-center text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                View all results for &ldquo;{value.trim()}&rdquo;
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
