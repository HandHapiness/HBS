// src/pages/admin/studio.js
import Head from "next/head";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_CONFIG, sanitizeGridConfig } from "@/components/grid/gridConfig";

const ShoeGrid = dynamic(() => import("@/components/grid/ShoeGrid"), {
  ssr: false,
});

export default function AdminGridStudio() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initialConfig, setInitialConfig] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const fullContentRef = useRef(null);
  const statusTimerRef = useRef(null);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
    if (!token) {
      router.replace("/admin/login");
      return;
    }

    let cancelled = false;
    Promise.all([
      fetch("/api/admin/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      }),
      fetch("/api/admin/content", { cache: "no-store" }).then((res) =>
        res.ok ? res.json() : {}
      ),
    ])
      .then(([, contentData]) => {
        if (cancelled) return;
        fullContentRef.current = contentData && typeof contentData === "object" ? contentData : {};
        setInitialConfig(sanitizeGridConfig(contentData?.grid, DEFAULT_CONFIG));
        setAuthorized(true);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        localStorage.removeItem("admin_token");
        router.replace("/admin/login");
      });

    return () => {
      cancelled = true;
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, [router]);

  const showToast = useCallback((type, message) => {
    setSaveStatus({ type, message });
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => {
      setSaveStatus(null);
    }, 3500);
  }, []);

  const handleSaveConfig = useCallback(
    async (gridConfig) => {
      const token = localStorage.getItem("admin_token");
      if (!token) {
        router.replace("/admin/login");
        return false;
      }
      setSaving(true);
      setSaveStatus(null);
      try {
        // Fetch latest content right before PUT so parallel CMS edits are preserved
        const latestRes = await fetch("/api/admin/content", { cache: "no-store" });
        const latest = latestRes.ok ? await latestRes.json() : fullContentRef.current || {};
        const payload = {
          ...latest,
          grid: sanitizeGridConfig(gridConfig, DEFAULT_CONFIG),
        };
        const res = await fetch("/api/admin/content", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to save settings");
        }
        fullContentRef.current = data.content || payload;
        showToast("success", "Saved permanently to live site!");
        return true;
      } catch (err) {
        showToast("error", err.message || "Save failed");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [router, showToast]
  );

  if (loading || !authorized || !initialConfig) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#f5f5f5",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          fontSize: "14px",
        }}
      >
        Loading 3D Grid & Motion Studio...
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>3D Grid & Motion Studio - handmadebestseller</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <ShoeGrid
        adminStudioMode={true}
        initialConfig={initialConfig}
        onSaveConfig={handleSaveConfig}
        savingConfig={saving}
        saveStatus={saveStatus}
      />
    </>
  );
}
