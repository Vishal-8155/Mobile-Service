import { getBusinessSettings } from "@/lib/settings";
import { Navbar } from "@/components/store/Navbar";
import { Footer } from "@/components/store/Footer";

export const dynamic = "force-dynamic";

export default async function ReturnPolicyPage() {
  const settings = await getBusinessSettings();
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA]">
      <Navbar businessName={settings.businessName} />
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-3xl border border-zinc-200 bg-white p-8 sm:p-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 mb-6">
            Return &amp; Replacement Policy
          </h1>
          <div className="text-sm leading-relaxed text-zinc-700 whitespace-pre-line">
            {settings.returnPolicyText}
          </div>
        </div>
      </main>
      <Footer businessName={settings.businessName} />
    </div>
  );
}
