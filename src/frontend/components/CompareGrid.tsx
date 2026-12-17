"use client";

import Link from "next/link";
import { Check, Columns2, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { ListingPhoto } from "./ListingPhoto";

type Entry = {
  href: string;
  title: string;
  image: string;
  specs: Record<string, string>;
  card: ReactNode;
};

export function CompareGrid({ entries, dealer }: { entries: Entry[]; dealer: boolean }) {
  const [selected, setSelected] = useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const pair = entries.filter(item => selected.includes(item.href));

  function toggle(href: string) {
    setSelected(prev => prev.includes(href)
      ? prev.filter(id => id !== href)
      : [...prev, href].slice(-2));
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {entries.map(({ href, card, title }) => {
          const checked = selected.includes(href);
          return (
            <article key={href} className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white transition-colors ${checked ? "border-emerald-700 ring-1 ring-emerald-700" : "border-[#dfe5df] hover:border-emerald-700"}`}>
              {card}
              <button
                type="button"
                aria-label={`Compare ${title}`}
                aria-pressed={checked}
                disabled={!checked && pair.length === 2}
                onClick={() => toggle(href)}
                className="flex min-h-11 cursor-pointer items-center justify-center gap-2 border-t border-zinc-100 text-xs font-semibold text-zinc-600 hover:bg-emerald-50 focus-visible:-outline-offset-4 disabled:cursor-default disabled:opacity-50 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-900"
              >
                {checked ? <Check size={15} /> : <Columns2 size={15} />}
                {checked ? "Selected" : "Compare"}
              </button>
            </article>
          );
        })}
      </div>
      {pair.length > 0 && (
        <div className={`sticky z-20 mx-auto flex max-w-md items-center justify-between gap-2 rounded-2xl bg-[#0a3429] px-4 py-2 text-sm text-white shadow-lg ${dealer ? "bottom-24 md:bottom-4" : "bottom-4"}`}>
          <span role="status" className="text-xs font-semibold">{pair.length === 1 ? "Select one more phone" : "2 phones selected"}</span>
          {pair.length === 2 && (
            <button type="button" className="min-h-10 cursor-pointer rounded-xl bg-white px-4 font-bold text-emerald-950" onClick={() => dialog.current?.showModal()}>Compare</button>
          )}
          <button type="button" className="cursor-pointer rounded-full p-2.5 hover:bg-white/10" aria-label="Clear comparison" onClick={() => setSelected([])}><X size={18} /></button>
        </div>
      )}
      <dialog ref={dialog} aria-label="Compare phones" className="fixed inset-0 m-auto max-h-[90dvh] w-[94vw] max-w-xl rounded-3xl bg-white p-5 text-zinc-900 backdrop:bg-[#041911]/65 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl text-emerald-950">Compare phones</h2>
          <button type="button" className="cursor-pointer rounded-full bg-zinc-100 p-3" aria-label="Close comparison" onClick={() => dialog.current?.close()}><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {pair.map(item => (
            <div key={item.href} className="min-w-0">
              <div className="mb-3 h-28 overflow-hidden rounded-xl bg-stone-100 sm:h-44">
                <ListingPhoto src={item.image} alt="" className="h-full w-full object-contain" />
              </div>
              <Link href={item.href} className="text-sm font-bold text-emerald-900 underline underline-offset-4 [overflow-wrap:anywhere]">{item.title}</Link>
            </div>
          ))}
        </div>
        {pair.length === 2 && Object.keys(pair[0].specs).map(label => (
          <div key={label} className="mt-3 border-t border-zinc-200 pt-2">
            <p className="text-xs text-zinc-600">{label}</p>
            <div className="mt-1 grid grid-cols-2 gap-4 text-sm font-semibold [overflow-wrap:anywhere]">
              {pair.map(item => <span key={item.href}>{item.specs[label]}</span>)}
            </div>
          </div>
        ))}
      </dialog>
    </>
  );
}
