"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  Chrome,
  Code2,
  Crosshair,
  ExternalLink,
  Eye,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ApiTokenSummary,
  DemoFunnelAnalytics,
  DemoStep,
  DemoSummary,
  DemoWithSteps,
  HighlightShape,
  TooltipPlacement,
} from "@/lib/types";
import { clampHotspotCoord, clampZoom } from "@/lib/validation";
import { GuydeLogo } from "./GuydeLogo";
import { DemoPlayer } from "./DemoPlayer";
import { CopyButton } from "./CopyButton";

const SAMPLE_SLIDES = [
  { label: "01 · Edge Console", url: "/samples/slide-1.svg" },
  { label: "02 · Connect Repo", url: "/samples/slide-2.svg" },
  { label: "03 · Region Map", url: "/samples/slide-3.svg" },
  { label: "04 · Step Funnel", url: "/samples/slide-4.svg" },
  { label: "05 · Embed Code", url: "/samples/slide-5.svg" },
];

const ACCENT_PRESETS = [
  "#FF5A36",
  "#FFB020",
  "#10B981",
  "#38BDF8",
  "#F43F5E",
  "#E5E5EC",
];

type InspectorTab = "step" | "settings" | "analytics" | "embed";

interface StudioWorkspaceProps {
  initialDemos: DemoSummary[];
  initialActiveDemo: DemoWithSteps | null;
  initialAnalytics: DemoFunnelAnalytics | null;
  appOrigin: string;
}

export function StudioWorkspace({
  initialDemos,
  initialActiveDemo,
  initialAnalytics,
  appOrigin,
}: StudioWorkspaceProps) {
  const router = useRouter();
  const [demos, setDemos] = useState<DemoSummary[]>(initialDemos);
  const [demo, setDemo] = useState<DemoWithSteps | null>(initialActiveDemo);
  const [selectedStepId, setSelectedStepId] = useState<string>(
    initialActiveDemo?.steps[0]?.id ?? ""
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("step");
  const [canvasMode, setCanvasMode] = useState<"edit" | "preview">("edit");
  const [analytics, setAnalytics] = useState<DemoFunnelAnalytics | null>(initialAnalytics);
  const [tokens, setTokens] = useState<ApiTokenSummary[]>([]);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [newTokenName, setNewTokenName] = useState("Chrome Extension");

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [studioPassword, setStudioPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [canRemoveWatermark, setCanRemoveWatermark] = useState(false);

  // UI feedback
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showNewDemoModal, setShowNewDemoModal] = useState(false);
  const [newDemoTitle, setNewDemoTitle] = useState("");
  const [newDemoSlug, setNewDemoSlug] = useState("");

  // Hotspot dragging
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addStepFileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Editable demo settings buffer
  const [settingsForm, setSettingsForm] = useState({
    title: initialActiveDemo?.title ?? "",
    slug: initialActiveDemo?.slug ?? "",
    description: initialActiveDemo?.description ?? "",
    accent_color: initialActiveDemo?.accent_color ?? "#FF5A36",
    cta_title: initialActiveDemo?.cta_title ?? "",
    cta_description: initialActiveDemo?.cta_description ?? "",
    cta_button_label: initialActiveDemo?.cta_button_label ?? "",
    cta_url: initialActiveDemo?.cta_url ?? "",
  });

  const activeStep: DemoStep | null =
    demo?.steps.find((s) => s.id === selectedStepId) ?? demo?.steps[0] ?? null;

  const flashStatus = useCallback((msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const flashError = useCallback((msg: string) => {
    setStatusMessage(null);
    setErrorMessage(msg);
  }, []);

  // Sync settings form when active demo changes
  useEffect(() => {
    if (!demo) return;
    setSettingsForm({
      title: demo.title,
      slug: demo.slug,
      description: demo.description,
      accent_color: demo.accent_color,
      cta_title: demo.cta_title,
      cta_description: demo.cta_description,
      cta_button_label: demo.cta_button_label,
      cta_url: demo.cta_url,
    });
    if (!demo.steps.some((s) => s.id === selectedStepId)) {
      setSelectedStepId(demo.steps[0]?.id ?? "");
    }
  }, [demo, selectedStepId]);

  // Bootstrap Studio session cookie cleanly
  useEffect(() => {
    let cancelled = false;
    async function initSession() {
      try {
        const res = await fetch("/api/auth/session");
        const data = await res.json();
        if (cancelled) return;
        setCanRemoveWatermark(Boolean(data.features?.removeWatermark));

        if (data.authenticated) {
          setAuthReady(true);
          return;
        }
        if (data.passwordRequired) {
          setNeedsPassword(true);
          return;
        }
        // Auto-mint same-origin local studio session cookie
        const postRes = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!cancelled && postRes.ok) {
          setAuthReady(true);
        }
      } catch {
        if (!cancelled) setAuthReady(true);
      }
    }
    initSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadTokens = useCallback(async () => {
    try {
      const res = await fetch("/api/tokens");
      if (res.ok) {
        const data = await res.json();
        setTokens(data.tokens ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (authReady && inspectorTab === "embed") {
      loadTokens();
    }
  }, [authReady, inspectorTab, loadTokens]);

  const refreshAnalytics = useCallback(async () => {
    if (!demo) return;
    try {
      const res = await fetch(`/api/demos/${demo.id}/analytics`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data.analytics ?? null);
      }
    } catch {
      // ignore
    }
  }, [demo]);

  useEffect(() => {
    if (inspectorTab === "analytics") {
      refreshAnalytics();
    }
  }, [inspectorTab, refreshAnalytics]);

  const refreshDemoList = useCallback(async () => {
    const res = await fetch("/api/demos", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDemos(data.demos ?? []);
    }
  }, []);

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: studioPassword }),
    });
    if (res.ok) {
      setNeedsPassword(false);
      setAuthReady(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setAuthError(data.error || "Invalid password.");
    }
  };

  // Persist step update
  const persistStepPatch = useCallback(
    async (stepId: string, patch: Partial<DemoStep>, quiet = false) => {
      if (!demo) return;
      setSaving(true);
      try {
        const res = await fetch(`/api/demos/${demo.id}/steps/${stepId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok) {
          flashError(data.error || "Failed to update step.");
          return;
        }
        setDemo((prev) =>
          prev
            ? {
                ...prev,
                steps: prev.steps.map((s) => (s.id === stepId ? data.step : s)),
              }
            : prev
        );
        if (!quiet) flashStatus("Step saved");
      } finally {
        setSaving(false);
      }
    },
    [demo, flashError, flashStatus]
  );

  // Local optimistic update for smooth dragging/typing
  const patchStepLocal = useCallback((stepId: string, patch: Partial<DemoStep>) => {
    setDemo((prev) =>
      prev
        ? {
            ...prev,
            steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
          }
        : prev
    );
  }, []);

  const computeCoordsFromPointer = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = clampHotspotCoord(((clientX - rect.left) / rect.width) * 100);
    const y = clampHotspotCoord(((clientY - rect.top) / rect.height) * 100);
    return { x, y };
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (canvasMode !== "edit" || !activeStep) return;
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    if (!coords) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !activeStep) return;
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    if (!coords) return;
    patchStepLocal(activeStep.id, { hotspot_x: coords.x, hotspot_y: coords.y });
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !activeStep) return;
    setDragging(false);
    const coords = computeCoordsFromPointer(e.clientX, e.clientY);
    const finalX = coords ? coords.x : activeStep.hotspot_x;
    const finalY = coords ? coords.y : activeStep.hotspot_y;
    patchStepLocal(activeStep.id, { hotspot_x: finalX, hotspot_y: finalY });
    persistStepPatch(activeStep.id, { hotspot_x: finalX, hotspot_y: finalY });
  };

  const uploadScreenshotFile = async (file: File): Promise<string | null> => {
    setUploading(true);
    setErrorMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Upload failed.");
        return null;
      }
      return data.url as string;
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceSlideUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activeStep) return;
    const url = await uploadScreenshotFile(file);
    if (url) {
      patchStepLocal(activeStep.id, { image_url: url });
      await persistStepPatch(activeStep.id, { image_url: url });
      flashStatus("Screenshot uploaded");
    }
  };

  const handleAddStepWithImage = async (imageUrl: string, title?: string) => {
    if (!demo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/demos/${demo.id}/steps`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || `Step ${demo.steps.length + 1}: Highlight key action`,
          description: "Click anywhere on this slide to place the hotspot pin.",
          image_url: imageUrl,
          hotspot_x: 50,
          hotspot_y: 50,
          zoom: 1.2,
          tooltip_placement: "auto",
          highlight_shape: "pulse",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to add step.");
        return;
      }
      setDemo((prev) => (prev ? { ...prev, steps: [...prev.steps, data.step] } : prev));
      setSelectedStepId(data.step.id);
      flashStatus("Step added");
      refreshDemoList();
    } finally {
      setSaving(false);
    }
  };

  const handleAddStepFromUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = await uploadScreenshotFile(file);
    if (url) {
      const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 80);
      await handleAddStepWithImage(url, cleanTitle || undefined);
    }
  };

  const handleDeleteStep = async (stepId: string) => {
    if (!demo || demo.steps.length <= 1) {
      flashError("A demo must have at least one step.");
      return;
    }
    const res = await fetch(`/api/demos/${demo.id}/steps/${stepId}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      flashError(data.error || "Could not delete step.");
      return;
    }
    const remaining = demo.steps
      .filter((s) => s.id !== stepId)
      .map((s, idx) => ({ ...s, position: idx }));
    setDemo({ ...demo, steps: remaining });
    if (selectedStepId === stepId) {
      setSelectedStepId(remaining[0]?.id ?? "");
    }
    flashStatus("Step deleted");
    refreshDemoList();
  };

  const handleMoveStep = async (index: number, direction: -1 | 1) => {
    if (!demo) return;
    const target = index + direction;
    if (target < 0 || target >= demo.steps.length) return;
    const reordered = [...demo.steps];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const stepIds = reordered.map((s) => s.id);

    setDemo({
      ...demo,
      steps: reordered.map((s, idx) => ({ ...s, position: idx })),
    });

    const res = await fetch(`/api/demos/${demo.id}/steps`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepIds }),
    });
    if (res.ok) {
      const data = await res.json();
      setDemo((prev) => (prev ? { ...prev, steps: data.steps } : prev));
      flashStatus("Order saved");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demo) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/demos/${demo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to save settings.");
        return;
      }
      setDemo(data.demo);
      flashStatus("Demo settings saved");
      refreshDemoList();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDemoTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/demos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newDemoTitle.trim(),
          slug: newDemoSlug.trim() || undefined,
          use_sample_slides: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        flashError(data.error || "Failed to create demo.");
        return;
      }
      setShowNewDemoModal(false);
      setNewDemoTitle("");
      setNewDemoSlug("");
      setDemo(data.demo);
      setSelectedStepId(data.demo.steps[0]?.id ?? "");
      await refreshDemoList();
      router.push(`/studio/${data.demo.id}`);
      flashStatus("New demo created");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDemo = async () => {
    if (!demo) return;
    const res = await fetch(`/api/demos/${demo.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      flashError(data.error || "Failed to delete demo.");
      return;
    }
    const nextList = demos.filter((d) => d.id !== demo.id);
    setDemos(nextList);
    if (nextList[0]) {
      router.push(`/studio/${nextList[0].id}`);
    } else {
      setDemo(null);
    }
    flashStatus("Demo deleted");
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTokenName.trim() || "Chrome Extension" }),
    });
    const data = await res.json();
    if (!res.ok) {
      flashError(data.error || "Could not create API token.");
      return;
    }
    setNewlyCreatedToken(data.rawToken);
    setTokens((prev) => [data.token, ...prev]);
    flashStatus("API token minted");
  };

  const handleDeleteToken = async (tokenId: string) => {
    const res = await fetch(`/api/tokens/${tokenId}`, { method: "DELETE" });
    if (res.ok) {
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
      flashStatus("Token revoked");
    }
  };

  if (needsPassword) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0A0C] p-6">
        <form
          onSubmit={handlePasswordUnlock}
          className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#121216] p-7 shadow-2xl"
        >
          <div className="mb-5 flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-[#FF5A36]" />
            <h1 className="text-lg font-semibold text-white">Unlock Guyde Studio</h1>
          </div>
          <p className="mb-4 text-xs text-[#9A9AA8]">
            This self-hosted instance is protected by <code className="text-white">GUYDE_STUDIO_PASSWORD</code>.
          </p>
          <input
            type="password"
            value={studioPassword}
            onChange={(e) => setStudioPassword(e.target.value)}
            placeholder="Studio password"
            className="w-full rounded-lg border border-white/12 bg-[#0A0A0C] px-3 py-2 text-sm text-white focus:border-[#FF5A36] focus:outline-none"
          />
          {authError && <p className="mt-2 text-xs text-rose-400">{authError}</p>}
          <button
            type="submit"
            className="mt-4 w-full rounded-lg bg-[#FF5A36] py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  const cleanOrigin = appOrigin.replace(/\/$/, "");
  const iframeSnippet = demo
    ? `<iframe\n  src="${cleanOrigin}/embed/${demo.slug}"\n  title="${demo.title.replace(/"/g, "&quot;")}"\n  width="100%"\n  height="620"\n  style="border:0;border-radius:14px;overflow:hidden;"\n  allow="clipboard-write; fullscreen"\n  loading="lazy"\n></iframe>`
    : "";
  const scriptSnippet = demo
    ? `<div data-guyde-demo="${demo.slug}" data-guyde-height="620"></div>\n<script src="${cleanOrigin}/embed.js" async></script>`
    : "";

  return (
    <div className="flex min-h-screen flex-col bg-[#0A0A0C] text-[#F5F5F7]">
      {/* Studio Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0D0D11]/95 px-4 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="shrink-0">
            <GuydeLogo size={24} />
          </Link>
          <span className="h-4 w-px bg-white/10" />

          {/* Demo Selector */}
          <select
            aria-label="Select demo"
            value={demo?.id ?? ""}
            onChange={(e) => {
              if (e.target.value) router.push(`/studio/${e.target.value}`);
            }}
            className="max-w-[230px] truncate rounded-lg border border-white/10 bg-[#15151B] px-2.5 py-1.5 text-xs font-medium text-white focus:border-[#FF5A36] focus:outline-none"
          >
            {demos.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title} ({item.step_count} steps)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewDemoModal(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-[#D6D6E2] transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5 text-[#FF5A36]" />
            New Demo
          </button>
        </div>

        {/* Center Edit / Preview Switch */}
        <div className="hidden sm:flex items-center rounded-lg border border-white/10 bg-[#14141A] p-0.5">
          <button
            type="button"
            onClick={() => setCanvasMode("edit")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              canvasMode === "edit"
                ? "bg-[#22222C] text-white shadow-sm"
                : "text-[#8E8E9E] hover:text-white"
            }`}
          >
            <Crosshair className="h-3.5 w-3.5 text-[#FF5A36]" />
            Hotspot Canvas
          </button>
          <button
            type="button"
            onClick={() => setCanvasMode("preview")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              canvasMode === "preview"
                ? "bg-[#22222C] text-white shadow-sm"
                : "text-[#8E8E9E] hover:text-white"
            }`}
          >
            <Eye className="h-3.5 w-3.5 text-emerald-400" />
            Live Player
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          {statusMessage && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <Check className="h-3 w-3" />
              {statusMessage}
            </span>
          )}
          {errorMessage && (
            <span className="hidden md:inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300">
              {errorMessage}
            </span>
          )}
          {demo && (
            <>
              <button
                type="button"
                onClick={() => setInspectorTab("embed")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#E5E5EC] transition hover:bg-white/[0.09]"
              >
                <Code2 className="h-3.5 w-3.5 text-[#FFB020]" />
                Embed
              </button>
              <Link
                href={`/d/${demo.slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5A36] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
              >
                Open Player
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Main 3-Column Studio Body */}
      {!demo ? (
        <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
          <p className="text-sm text-[#9A9AA8]">No demos found in your workspace.</p>
          <button
            type="button"
            onClick={() => setShowNewDemoModal(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#FF5A36] px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Create Your First Demo
          </button>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-[260px_1fr_340px]">
          {/* LEFT RAIL: Steps Filmstrip */}
          <aside className="flex flex-col border-b border-white/[0.07] bg-[#0D0D11] lg:border-b-0 lg:border-r">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9A9AA8]">
                <Layers className="h-3.5 w-3.5 text-[#FF5A36]" />
                Steps ({demo.steps.length})
              </div>
              <div className="flex items-center gap-1">
                <input
                  ref={addStepFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAddStepFromUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => addStepFileInputRef.current?.click()}
                  disabled={uploading}
                  title="Upload screenshot as new step"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-[#D6D6E2] transition hover:border-white/20 hover:text-white"
                >
                  <Upload className="h-3 w-3" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleAddStepWithImage(
                      SAMPLE_SLIDES[demo.steps.length % SAMPLE_SLIDES.length].url
                    )
                  }
                  title="Add sample slide step"
                  className="inline-flex items-center gap-1 rounded-md bg-[#FF5A36]/15 px-2 py-1 text-[11px] font-semibold text-[#FF7B5C] transition hover:bg-[#FF5A36]/25"
                >
                  <Plus className="h-3 w-3" />
                  Slide
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3 max-h-[320px] lg:max-h-[calc(100vh-112px)]">
              {demo.steps.map((step, idx) => {
                const isSelected = activeStep?.id === step.id;
                return (
                  <div
                    key={step.id}
                    onClick={() => setSelectedStepId(step.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedStepId(step.id);
                    }}
                    className={`group cursor-pointer rounded-xl border p-2 transition ${
                      isSelected
                        ? "border-[#FF5A36]/70 bg-[#171720] shadow-[0_0_0_1px_rgba(255,90,54,0.25)]"
                        : "border-white/[0.07] bg-[#111116] hover:border-white/15"
                    }`}
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-[#09090B]">
                      <img
                        src={step.image_url}
                        alt={step.title}
                        className="h-full w-full object-cover"
                      />
                      {/* Mini hotspot indicator */}
                      <span
                        className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white shadow"
                        style={{
                          left: `${step.hotspot_x}%`,
                          top: `${step.hotspot_y}%`,
                          backgroundColor: demo.accent_color,
                        }}
                      />
                      <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {step.zoom > 1.05 && (
                        <span className="absolute right-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-[#FFB020]">
                          {step.zoom.toFixed(1)}x
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-1.5">
                      <p className="truncate text-xs font-medium text-[#E5E5EC]">
                        {step.title}
                      </p>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveStep(idx, -1);
                          }}
                          disabled={idx === 0}
                          aria-label="Move step up"
                          className="rounded p-1 text-[#8E8E9E] hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveStep(idx, 1);
                          }}
                          disabled={idx === demo.steps.length - 1}
                          aria-label="Move step down"
                          className="rounded p-1 text-[#8E8E9E] hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteStep(step.id);
                          }}
                          aria-label="Delete step"
                          className="rounded p-1 text-[#8E8E9E] hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* CENTER STAGE: Interactive Hotspot Canvas or Live Player */}
          <section className="flex flex-col bg-[#09090C] bg-studio-grid p-4 sm:p-6">
            {canvasMode === "preview" ? (
              <div className="mx-auto w-full max-w-4xl">
                <DemoPlayer
                  demo={demo}
                  trackAnalytics={false}
                  initialStepIndex={Math.max(
                    0,
                    demo.steps.findIndex((s) => s.id === activeStep?.id)
                  )}
                />
              </div>
            ) : activeStep ? (
              <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
                {/* Stage Coordinate HUD */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#121217]/90 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-2.5 text-[#B4B4C4]">
                    <Crosshair className="h-3.5 w-3.5 text-[#FF5A36]" />
                    <span>Click or drag anywhere on the slide to place the hotspot pin</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="rounded bg-white/[0.05] px-2 py-0.5 text-white">
                      X: {activeStep.hotspot_x.toFixed(1)}%
                    </span>
                    <span className="rounded bg-white/[0.05] px-2 py-0.5 text-white">
                      Y: {activeStep.hotspot_y.toFixed(1)}%
                    </span>
                    <span className="rounded bg-[#FF5A36]/15 px-2 py-0.5 text-[#FF8C72]">
                      Zoom: {activeStep.zoom.toFixed(2)}x
                    </span>
                  </div>
                </div>

                {/* Click-to-place Slide Stage */}
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  data-testid="studio-canvas"
                  className="relative aspect-[16/10] w-full cursor-crosshair overflow-hidden rounded-2xl border border-white/12 bg-[#0D0D12] shadow-[0_24px_70px_-20px_rgba(0,0,0,0.85)] select-none touch-none"
                >
                  <img
                    src={activeStep.image_url}
                    alt={activeStep.title}
                    draggable={false}
                    className="pointer-events-none h-full w-full object-cover"
                  />

                  {/* Subtle guide lines while dragging */}
                  {dragging && (
                    <>
                      <div
                        className="pointer-events-none absolute inset-y-0 w-px bg-[#FF5A36]/55"
                        style={{ left: `${activeStep.hotspot_x}%` }}
                      />
                      <div
                        className="pointer-events-none absolute inset-x-0 h-px bg-[#FF5A36]/55"
                        style={{ top: `${activeStep.hotspot_y}%` }}
                      />
                    </>
                  )}

                  {/* Draggable Hotspot Marker */}
                  <div
                    className="pointer-events-none absolute z-10"
                    style={{
                      left: `${activeStep.hotspot_x}%`,
                      top: `${activeStep.hotspot_y}%`,
                    }}
                  >
                    <span
                      className="guyde-hotspot-ripple absolute left-0 top-0 h-11 w-11 rounded-full border-2"
                      style={{
                        borderColor: demo.accent_color,
                        backgroundColor: `${demo.accent_color}28`,
                      }}
                    />
                    <span
                      className="guyde-hotspot-core relative block h-5 w-5 rounded-full border-2 border-white shadow-lg"
                      style={{ backgroundColor: demo.accent_color }}
                    />
                  </div>

                  {/* Live Tooltip Preview Card */}
                  <div
                    className="pointer-events-none absolute bottom-4 right-4 z-10 max-w-[270px] rounded-xl border border-white/15 bg-[#121218]/92 p-3.5 shadow-xl backdrop-blur-md"
                  >
                    <p
                      className="font-mono text-[10px] font-semibold uppercase tracking-wider"
                      style={{ color: demo.accent_color }}
                    >
                      Tooltip Preview · {activeStep.tooltip_placement}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-white">{activeStep.title}</p>
                    {activeStep.description && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#A2A2B4]">
                        {activeStep.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Sample Slide Switcher Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#111116] px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-medium text-[#8E8E9E]">
                      Quick slide:
                    </span>
                    {SAMPLE_SLIDES.map((sample) => (
                      <button
                        key={sample.url}
                        type="button"
                        onClick={() => {
                          patchStepLocal(activeStep.id, { image_url: sample.url });
                          persistStepPatch(activeStep.id, { image_url: sample.url });
                        }}
                        className={`rounded-md px-2 py-1 text-[11px] transition ${
                          activeStep.image_url === sample.url
                            ? "bg-[#FF5A36]/20 text-[#FF8C72]"
                            : "bg-white/[0.04] text-[#9A9AA8] hover:bg-white/[0.08] hover:text-white"
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleReplaceSlideUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-white/[0.1]"
                  >
                    <Upload className="h-3 w-3 text-[#FF5A36]" />
                    {uploading ? "Uploading..." : "Replace Image"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* RIGHT INSPECTOR PANEL */}
          <aside className="flex flex-col border-t border-white/[0.07] bg-[#0D0D11] lg:border-l lg:border-t-0">
            {/* Inspector Tabs */}
            <div className="grid grid-cols-4 border-b border-white/[0.07] bg-[#111116]">
              {(
                [
                  { id: "step", label: "Step", icon: Sliders },
                  { id: "settings", label: "Demo", icon: Settings },
                  { id: "analytics", label: "Funnel", icon: BarChart3 },
                  { id: "embed", label: "Embed", icon: Code2 },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInspectorTab(id)}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition border-b-2 ${
                    inspectorTab === id
                      ? "border-[#FF5A36] bg-white/[0.03] text-white"
                      : "border-transparent text-[#858596] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 max-h-[calc(100vh-112px)]">
              {/* TAB 1: STEP EDITOR */}
              {inspectorTab === "step" && activeStep && (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Tooltip Title
                    </label>
                    <input
                      type="text"
                      value={activeStep.title}
                      onChange={(e) => patchStepLocal(activeStep.id, { title: e.target.value })}
                      onBlur={() => persistStepPatch(activeStep.id, { title: activeStep.title })}
                      className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Tooltip Description
                    </label>
                    <textarea
                      rows={3}
                      value={activeStep.description}
                      onChange={(e) =>
                        patchStepLocal(activeStep.id, { description: e.target.value })
                      }
                      onBlur={() =>
                        persistStepPatch(activeStep.id, { description: activeStep.description })
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs leading-relaxed text-white focus:border-[#FF5A36] focus:outline-none"
                    />
                  </div>

                  {/* Zoom Slider */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#121218] p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                        Zoom on Hotspot
                      </label>
                      <span className="font-mono text-xs font-semibold text-[#FF7B5C]">
                        {activeStep.zoom.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="3"
                      step="0.05"
                      value={activeStep.zoom}
                      onChange={(e) => {
                        const z = clampZoom(parseFloat(e.target.value));
                        patchStepLocal(activeStep.id, { zoom: z });
                      }}
                      onMouseUp={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      onTouchEnd={() => persistStepPatch(activeStep.id, { zoom: activeStep.zoom })}
                      className="w-full accent-[#FF5A36]"
                    />
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[#6F6F80]">
                      <span>1.0x Full</span>
                      <span>1.6x Focus</span>
                      <span>3.0x Macro</span>
                    </div>
                  </div>

                  {/* Coordinates Direct Inputs */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#9A9AA8]">
                        Hotspot X (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={activeStep.hotspot_x}
                        onChange={(e) => {
                          const x = clampHotspotCoord(parseFloat(e.target.value));
                          patchStepLocal(activeStep.id, { hotspot_x: x });
                        }}
                        onBlur={() =>
                          persistStepPatch(activeStep.id, { hotspot_x: activeStep.hotspot_x })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[#9A9AA8]">
                        Hotspot Y (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={activeStep.hotspot_y}
                        onChange={(e) => {
                          const y = clampHotspotCoord(parseFloat(e.target.value));
                          patchStepLocal(activeStep.id, { hotspot_y: y });
                        }}
                        onBlur={() =>
                          persistStepPatch(activeStep.id, { hotspot_y: activeStep.hotspot_y })
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-2.5 py-1.5 font-mono text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Tooltip Placement */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Tooltip Placement
                    </label>
                    <div className="grid grid-cols-5 gap-1">
                      {(["auto", "top", "bottom", "left", "right"] as TooltipPlacement[]).map(
                        (placement) => (
                          <button
                            key={placement}
                            type="button"
                            onClick={() => {
                              patchStepLocal(activeStep.id, { tooltip_placement: placement });
                              persistStepPatch(activeStep.id, { tooltip_placement: placement });
                            }}
                            className={`rounded-md py-1.5 text-[11px] font-medium capitalize transition ${
                              activeStep.tooltip_placement === placement
                                ? "bg-[#FF5A36] text-white"
                                : "border border-white/10 bg-[#14141B] text-[#9A9AA8] hover:text-white"
                            }`}
                          >
                            {placement}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Hotspot Animation Style */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Hotspot Style
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["pulse", "ring", "beacon"] as HighlightShape[]).map((shape) => (
                        <button
                          key={shape}
                          type="button"
                          onClick={() => {
                            patchStepLocal(activeStep.id, { highlight_shape: shape });
                            persistStepPatch(activeStep.id, { highlight_shape: shape });
                          }}
                          className={`rounded-lg py-1.5 text-xs font-medium capitalize transition ${
                            activeStep.highlight_shape === shape
                              ? "border border-[#FF5A36] bg-[#FF5A36]/15 text-white"
                              : "border border-white/10 bg-[#14141B] text-[#9A9AA8] hover:text-white"
                          }`}
                        >
                          {shape}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      persistStepPatch(activeStep.id, {
                        title: activeStep.title,
                        description: activeStep.description,
                        hotspot_x: activeStep.hotspot_x,
                        hotspot_y: activeStep.hotspot_y,
                        zoom: activeStep.zoom,
                        tooltip_placement: activeStep.tooltip_placement,
                        highlight_shape: activeStep.highlight_shape,
                      })
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/[0.08] py-2 text-xs font-semibold text-white transition hover:bg-white/[0.14]"
                  >
                    <Save className="h-3.5 w-3.5 text-[#FF5A36]" />
                    {saving ? "Saving..." : "Save Step Changes"}
                  </button>
                </div>
              )}

              {/* TAB 2: DEMO SETTINGS & CTA */}
              {inspectorTab === "settings" && (
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Demo Title
                    </label>
                    <input
                      type="text"
                      value={settingsForm.title}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, title: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Public Slug (/d/slug)
                    </label>
                    <input
                      type="text"
                      value={settingsForm.slug}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 font-mono text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#9A9AA8]">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      {ACCENT_PRESETS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setSettingsForm((f) => ({ ...f, accent_color: hex }))}
                          aria-label={`Set accent ${hex}`}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            settingsForm.accent_color.toLowerCase() === hex.toLowerCase()
                              ? "scale-110 border-white"
                              : "border-transparent"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <input
                        type="text"
                        value={settingsForm.accent_color}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, accent_color: e.target.value }))
                        }
                        className="ml-auto w-20 rounded-md border border-white/10 bg-[#14141B] px-2 py-1 font-mono text-[11px] text-white"
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/[0.07] pt-3">
                    <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#FF7B5C]">
                      Completion End-Card CTA
                    </p>
                    <div className="space-y-3">
                      <input
                        type="text"
                        placeholder="End-card headline"
                        value={settingsForm.cta_title}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_title: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        placeholder="End-card subtext"
                        value={settingsForm.cta_description}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_description: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="CTA button label"
                        value={settingsForm.cta_button_label}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_button_label: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                      <input
                        type="url"
                        placeholder="https://yourproduct.com/signup"
                        value={settingsForm.cta_url}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, cta_url: e.target.value }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#14141B] px-3 py-2 font-mono text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Open-Core Watermark Boundary */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#121218] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                        <Sparkles className="h-3.5 w-3.5 text-[#FFB020]" />
                        Remove Guyde Badge
                      </div>
                      <span className="rounded-full border border-[#FFB020]/30 bg-[#FFB020]/10 px-2 py-0.5 font-mono text-[10px] text-[#FFB020]">
                        {canRemoveWatermark ? "Pro Active" : "Cloud Pro"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#8E8E9E]">
                      {canRemoveWatermark
                        ? "Enterprise license detected via ee/ boundary."
                        : "Community AGPL-3.0 shows a subtle badge. Upgrade to Cloud Pro ($25/mo) or set GUYDE_LICENSE_KEY to white-label."}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A36] py-2.5 text-xs font-semibold text-white transition hover:brightness-110"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? "Saving..." : "Save Demo Settings"}
                  </button>

                  <div className="border-t border-white/[0.07] pt-3">
                    <button
                      type="button"
                      onClick={handleDeleteDemo}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Demo
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: LIVE STEP FUNNEL ANALYTICS */}
              {inspectorTab === "analytics" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9A9AA8]">
                      Step Funnel Metrics
                    </h3>
                    <button
                      type="button"
                      onClick={refreshAnalytics}
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-[#C8C8D6] hover:text-white"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Refresh
                    </button>
                  </div>

                  {analytics ? (
                    <>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-white/[0.08] bg-[#13131A] p-3">
                          <p className="text-[11px] text-[#8E8E9E]">Unique Views</p>
                          <p className="mt-1 font-mono text-xl font-bold text-white">
                            {analytics.totalViews}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/[0.08] bg-[#13131A] p-3">
                          <p className="text-[11px] text-[#8E8E9E]">Completion Rate</p>
                          <p className="mt-1 font-mono text-xl font-bold text-emerald-400">
                            {analytics.completionRate.toFixed(1)}%
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/[0.08] bg-[#13131A] p-3">
                          <p className="text-[11px] text-[#8E8E9E]">Completions</p>
                          <p className="mt-1 font-mono text-lg font-semibold text-white">
                            {analytics.completions}
                          </p>
                        </div>
                        <div className="rounded-xl border border-white/[0.08] bg-[#13131A] p-3">
                          <p className="text-[11px] text-[#8E8E9E]">CTA Clicks</p>
                          <p className="mt-1 font-mono text-lg font-semibold text-[#FFB020]">
                            {analytics.ctaClicks} ({analytics.ctaClickRate.toFixed(1)}%)
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#121218] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A9AA8]">
                          Per-Step Retention &amp; Drop-off
                        </p>
                        {analytics.steps.map((entry) => (
                          <div key={entry.stepId} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-[#E5E5EC]">
                                {entry.stepIndex + 1}. {entry.title}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-[#B0B0C0]">
                                {entry.reachedCount} ({entry.retentionRate}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${entry.retentionRate}%`,
                                  backgroundColor: demo.accent_color,
                                }}
                              />
                            </div>
                            {entry.dropOffCount > 0 && (
                              <p className="font-mono text-[10px] text-[#FFB020]">
                                -{entry.dropOffCount} dropped ({entry.dropOffRate}% step drop-off)
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#8E8E9E]">Loading analytics...</p>
                  )}
                </div>
              )}

              {/* TAB 4: EMBED SNIPPETS & CHROME EXTENSION */}
              {inspectorTab === "embed" && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9A9AA8]">
                        Script Embed (Auto-Resize)
                      </span>
                      <CopyButton text={scriptSnippet} label="Copy Script" />
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#08080A] p-3 font-mono text-[11px] leading-relaxed text-[#D8D8E6]">
                      {scriptSnippet}
                    </pre>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9A9AA8]">
                        Responsive Iframe
                      </span>
                      <CopyButton text={iframeSnippet} label="Copy Iframe" />
                    </div>
                    <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#08080A] p-3 font-mono text-[11px] leading-relaxed text-[#D8D8E6]">
                      {iframeSnippet}
                    </pre>
                  </div>

                  {/* Chrome Extension Capture Setup */}
                  <div className="space-y-3 rounded-xl border border-white/[0.09] bg-[#121218] p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Chrome className="h-4 w-4 text-[#FF5A36]" />
                      Chrome Extension Capture
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-4 text-[11.5px] leading-relaxed text-[#A3A3B3]">
                      <li>
                        Open <code className="text-white">chrome://extensions</code> and enable{" "}
                        <strong className="text-white">Developer mode</strong>.
                      </li>
                      <li>
                        Click <strong className="text-white">Load unpacked</strong> and pick the{" "}
                        <code className="text-white">/extension</code> folder in this repo.
                      </li>
                      <li>
                        Mint an API token below and paste it with{" "}
                        <code className="text-white">{cleanOrigin}</code> into the popup.
                      </li>
                      <li>
                        Click <strong className="text-white">Start Recording</strong> on any tab —
                        clicks &amp; screenshots import to{" "}
                        <code className="text-white">/api/demos/import-capture</code>.
                      </li>
                    </ol>

                    <form onSubmit={handleCreateToken} className="flex gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newTokenName}
                        onChange={(e) => setNewTokenName(e.target.value)}
                        placeholder="Token label"
                        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0A0A0D] px-2.5 py-1.5 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#FF5A36] px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Mint Token
                      </button>
                    </form>

                    {newlyCreatedToken && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                        <p className="text-[11px] font-medium text-emerald-300">
                          Copy now — shown once:
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <code className="truncate font-mono text-[11px] text-white">
                            {newlyCreatedToken}
                          </code>
                          <CopyButton text={newlyCreatedToken} label="Copy" />
                        </div>
                      </div>
                    )}

                    {tokens.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {tokens.map((tok) => (
                          <div
                            key={tok.id}
                            className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0B0B0F] px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#E5E5EC]">{tok.name}</p>
                              <p className="font-mono text-[10px] text-[#7D7D8E]">
                                {tok.token_prefix}…
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteToken(tok.id)}
                              className="rounded p-1 text-[#8E8E9E] hover:bg-rose-500/20 hover:text-rose-300"
                              aria-label="Revoke token"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* New Demo Modal */}
      {showNewDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateDemo}
            className="w-full max-w-md rounded-2xl border border-white/12 bg-[#13131A] p-6 shadow-2xl"
          >
            <h2 className="text-base font-semibold text-white">Create Interactive Demo</h2>
            <p className="mt-1 text-xs text-[#9A9AA8]">
              Starts with 2 ready-to-edit slides so you can place hotspots or upload screenshots immediately.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B8B8C8]">Title</label>
                <input
                  type="text"
                  required
                  value={newDemoTitle}
                  onChange={(e) => setNewDemoTitle(e.target.value)}
                  placeholder="e.g. Onboarding Flow Walkthrough"
                  className="w-full rounded-lg border border-white/12 bg-[#0A0A0D] px-3 py-2 text-sm text-white focus:border-[#FF5A36] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#B8B8C8]">
                  Custom Slug (optional)
                </label>
                <input
                  type="text"
                  value={newDemoSlug}
                  onChange={(e) => setNewDemoSlug(e.target.value.toLowerCase())}
                  placeholder="onboarding-flow"
                  className="w-full rounded-lg border border-white/12 bg-[#0A0A0D] px-3 py-2 font-mono text-sm text-white focus:border-[#FF5A36] focus:outline-none"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewDemoModal(false)}
                className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-[#B8B8C8] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#FF5A36] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                {saving ? "Creating..." : "Create Demo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
