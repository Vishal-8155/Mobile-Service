import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { assertPortalPageEnabled, getCurrentUser } from "@/backend/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { Store } from "lucide-react";
import "./login.css";
import { LoginForm } from "@/frontend/components/LoginForm";
import { TradeWordmark } from "@/frontend/components/TradeWordmark";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage() {
  assertPortalPageEnabled("user");
  const user = await getCurrentUser();
  if (user && user.accountType === "USER") {
    redirect("/");
  }

  return (
    <main className="shop-login-page">
      <div className="shop-login-studio">
        <Image src="/images/trade-studio.webp" alt="" fill preload className="shop-login-art" />
        <div className="shop-login-brand">
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <path d="M3 11h23l-6-6M33 25H10l6 6" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M13 18h10" stroke="#74efb2" strokeWidth="4.5" strokeLinecap="round" />
          </svg>
          <span><TradeWordmark dark /></span>
        </div>
        <p className="shop-login-statement">The marketplace<br />for <em>phone dealers.</em></p>
      </div>
      <div className="shop-login-panel">
        <div className="shop-login-content">
          <p className="shop-login-eyebrow"><Store size={17} aria-hidden="true" /> Dealer portal</p>
          <h1>Welcome back</h1>
          <p className="shop-login-intro">Sign in to your TRADe shop account.</p>
          <LoginForm portal="user" />
        </div>
        <footer className="shop-login-legal">
          By signing in, you agree to our <Link href="/privacy">Privacy Policy</Link> and{" "}
          <Link href="/terms">Terms of Service</Link>.
        </footer>
      </div>
    </main>
  );
}
