"use client";

import { useEffect, useState } from "react";
import type { AuthUser, PlatformConfigDTO } from "../types";
import AuthScreen from "../components/AuthScreen";
import PlanPicker from "../components/PlanPicker";
import PosWorkspace from "../components/PosWorkspace";
import AdminCommander from "../components/AdminCommander";

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [platform, setPlatform] = useState<PlatformConfigDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refreshSession() {
    try {
      const r = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) {
        const suffix = data.code ? ` (Kode: ${data.code})` : "";
        throw Error((data.error || "Gagal memeriksa sesi") + suffix);
      }
      setUser(data.user || null);
      setPlatform(data.platform || null);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Koneksi terputus");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshSession();
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-box">
          <img src="/logo.svg" alt="LABA" width="124" height="29" />
          <div className="spinner" />
          <p className="muted">Menyiapkan platform LABA POS…</p>
        </div>
      </main>
    );
  }

  if (error && !user && !platform) {
    return (
      <main className="loading-screen">
        <div className="loading-box">
          <img src="/logo.svg" alt="LABA" width="124" height="29" />
          <p className="muted">{error}</p>
          <button className="primary" onClick={refreshSession}>
            Coba lagi
          </button>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        platform={platform}
        onSuccess={async () => {
          setLoading(true);
          await refreshSession();
        }}
      />
    );
  }

  if (user.role === "super_admin") {
    return <AdminCommander user={user} onLogout={handleLogout} />;
  }

  // Newly registered owners are routed straight to Basic vs Pro (Saweria) selection.
  if (!user.planSelected && user.role === "owner" && platform) {
    return (
      <PlanPicker
        mode="onboarding"
        currentPlan={user.plan}
        businessName={user.businessName || "Usaha Anda"}
        username={user.username}
        platform={platform}
        requests={[]}
        onLogout={handleLogout}
        onSelectBasic={async () => {
          const r = await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "select_plan", plan: "basic" }),
          });
          if (!r.ok) return false;
          await refreshSession();
          return true;
        }}
        onSubmitUpgrade={async (payload) => {
          const r = await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "subscription_request", ...payload }),
          });
          return r.ok;
        }}
      />
    );
  }

  return (
    <PosWorkspace
      user={user}
      onUserRefresh={refreshSession}
      onLogout={handleLogout}
    />
  );
}
