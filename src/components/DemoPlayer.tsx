"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  ZoomIn,
} from "lucide-react";
import type { DemoWithSteps, TooltipPlacement } from "@/lib/types";
import { clampHotspotCoord, clampZoom } from "@/lib/validation";

interface DemoPlayerProps {
  demo: DemoWithSteps;
  /** Disable analytics posting in Studio live preview mode */
  trackAnalytics?: boolean;
  /** Compact chrome when embedded inside an iframe or hero card */
  embedded?: boolean;
  /** Optional controlled step index (used in Studio preview) */
  initialStepIndex?: number;
  /** Callback when step changes */
  onStepChange?: (index: number) => void;
}

function getOrCreateSessionId(demoId: string): string {
  if (typeof window === "undefined") return "ssr_session";
  const key = `guyde_sid_${demoId}`;
  try {
    const existing = window.sessionStorage.getItem(key);
    if (existing) return existing;
    const created = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function resolveAutoPlacement(viewX: number, viewY: number): Exclude<TooltipPlacement, "auto"> {
  // Choose side with most room so tooltip never clips outside the frame
  if (viewX > 62) return "left";
  if (viewX < 34) return "right";
  if (viewY > 60) return "top";
  return "bottom";
}

function computeCameraTransform(hx: number, hy: number, zoom: number) {
  const z = clampZoom(zoom);
  const x = clampHotspotCoord(hx);
  const y = clampHotspotCoord(hy);

  if (z <= 1.001) {
    return { tx: 0, ty: 0, zoom: 1, viewX: x, viewY: y };
  }

  const minOffset = 100 * (1 - z);
  const tx = Math.min(0, Math.max(minOffset, 50 - x * z));
  const ty = Math.min(0, Math.max(minOffset, 50 - y * z));

  return {
    tx,
    ty,
    zoom: z,
    viewX: tx + x * z,
    viewY: ty + y * z,
  };
}

export function DemoPlayer({
  demo,
  trackAnalytics = true,
  embedded = false,
  initialStepIndex = 0,
  onStepChange,
}: DemoPlayerProps) {
  const totalSteps = demo.steps.length;
  const [stepIndex, setStepIndex] = useState(() =>
    Math.min(Math.max(0, initialStepIndex), Math.max(0, totalSteps - 1))
  );
  const [completed, setCompleted] = useState(false);
  const [zoomEnabled, setZoomEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionIdRef = useRef<string>("");
  const sentViewRef = useRef<boolean>(false);
  const sentStepsRef = useRef<Set<string>>(new Set());
  const sentCompleteRef = useRef<boolean>(false);

  const currentStep = demo.steps[stepIndex] ?? null;
  const accent = demo.accent_color || "#FF5A36";

  // Keep step index valid if demo steps update
  useEffect(() => {
    if (totalSteps > 0 && stepIndex >= totalSteps) {
      setStepIndex(totalSteps - 1);
    }
  }, [totalSteps, stepIndex]);

  // Fire analytics event safely
  const sendEvent = useCallback(
    (
      eventType: "view" | "step_view" | "complete" | "cta_click",
      stepId: string | null,
      idx: number
    ) => {
      if (!trackAnalytics || typeof window === "undefined") return;
      if (!sessionIdRef.current) {
        sessionIdRef.current = getOrCreateSessionId(demo.id);
      }

      const payload = JSON.stringify({
        demoId: demo.id,
        slug: demo.slug,
        stepId,
        stepIndex: idx,
        sessionId: sessionIdRef.current,
        eventType,
        referrer: document.referrer || "",
      });

      try {
        if (navigator.sendBeacon) {
          const blob = new Blob([payload], { type: "application/json" });
          navigator.sendBeacon("/api/analytics/event", blob);
        } else {
          fetch("/api/analytics/event", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: payload,
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Ignore network errors in analytics beacon
      }
    },
    [demo.id, demo.slug, trackAnalytics]
  );

  // Record initial view once
  useEffect(() => {
    if (!trackAnalytics || sentViewRef.current || totalSteps === 0) return;
    sentViewRef.current = true;
    sendEvent("view", demo.steps[0]?.id ?? null, 0);
  }, [demo.steps, sendEvent, totalSteps, trackAnalytics]);

  // Record step_view when viewing a step
  useEffect(() => {
    if (!trackAnalytics || !currentStep || completed) return;
    if (sentStepsRef.current.has(currentStep.id)) return;
    sentStepsRef.current.add(currentStep.id);
    sendEvent("step_view", currentStep.id, stepIndex);
  }, [completed, currentStep, sendEvent, stepIndex, trackAnalytics]);

  // Notify parent iframe height when embedded
  useEffect(() => {
    if (!embedded || typeof window === "undefined" || window.parent === window) return;
    const notify = () => {
      if (!containerRef.current) return;
      const h = containerRef.current.getBoundingClientRect().height;
      if (h > 200) {
        window.parent.postMessage({ type: "guyde:resize", slug: demo.slug, height: h }, "*");
      }
    };
    notify();
    const ro = new ResizeObserver(notify);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [demo.slug, embedded]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      if (totalSteps === 0) return;
      if (nextIdx >= totalSteps) {
        setCompleted(true);
        if (!sentCompleteRef.current) {
          sentCompleteRef.current = true;
          const last = demo.steps[totalSteps - 1];
          sendEvent("complete", last?.id ?? null, totalSteps - 1);
        }
        return;
      }
      const clamped = Math.max(0, Math.min(totalSteps - 1, nextIdx));
      setCompleted(false);
      setStepIndex(clamped);
      onStepChange?.(clamped);
    },
    [demo.steps, onStepChange, sendEvent, totalSteps]
  );

  const handleNext = useCallback(() => {
    if (completed) return;
    goToStep(stepIndex + 1);
  }, [completed, goToStep, stepIndex]);

  const handlePrev = useCallback(() => {
    if (completed) {
      setCompleted(false);
      setStepIndex(Math.max(0, totalSteps - 1));
      return;
    }
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  }, [completed, goToStep, stepIndex, totalSteps]);

  const handleRestart = useCallback(() => {
    setCompleted(false);
    setStepIndex(0);
    onStepChange?.(0);
  }, [onStepChange]);

  // Keyboard navigation: ArrowRight, Space, ArrowLeft, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowRight" || e.key === " ") {
        if (e.key === " ") e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "Escape") {
        if (completed) {
          handleRestart();
        } else if (zoomEnabled) {
          setZoomEnabled(false);
        } else {
          handleRestart();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [completed, handleNext, handlePrev, handleRestart, zoomEnabled]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current || typeof document === "undefined") return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen unavailable in sandboxed iframe
    }
  }, []);

  const camera = useMemo(() => {
    if (!currentStep) {
      return { tx: 0, ty: 0, zoom: 1, viewX: 50, viewY: 50 };
    }
    const activeZoom = zoomEnabled && !completed ? currentStep.zoom : 1.0;
    return computeCameraTransform(currentStep.hotspot_x, currentStep.hotspot_y, activeZoom);
  }, [completed, currentStep, zoomEnabled]);

  const resolvedPlacement = useMemo(() => {
    if (!currentStep) return "bottom" as const;
    if (currentStep.tooltip_placement && currentStep.tooltip_placement !== "auto") {
      return currentStep.tooltip_placement;
    }
    return resolveAutoPlacement(camera.viewX, camera.viewY);
  }, [camera.viewX, camera.viewY, currentStep]);

  const tooltipStyle = useMemo<React.CSSProperties>(() => {
    const x = Math.min(92, Math.max(8, camera.viewX));
    const y = Math.min(90, Math.max(10, camera.viewY));

    switch (resolvedPlacement) {
      case "left":
        return {
          left: `${Math.max(4, x - 3.5)}%`,
          top: `${Math.min(82, Math.max(18, y))}%`,
          transform: "translate(-100%, -50%)",
        };
      case "right":
        return {
          left: `${Math.min(96, x + 3.5)}%`,
          top: `${Math.min(82, Math.max(18, y))}%`,
          transform: "translate(0%, -50%)",
        };
      case "top":
        return {
          left: `${Math.min(78, Math.max(22, x))}%`,
          top: `${Math.max(8, y - 5.5)}%`,
          transform: "translate(-50%, -100%)",
        };
      case "bottom":
      default:
        return {
          left: `${Math.min(78, Math.max(22, x))}%`,
          top: `${Math.min(90, y + 5.5)}%`,
          transform: "translate(-50%, 0%)",
        };
    }
  }, [camera.viewX, camera.viewY, resolvedPlacement]);

  const progressPercent =
    totalSteps === 0 ? 0 : completed ? 100 : Math.round(((stepIndex + 1) / totalSteps) * 100);

  if (totalSteps === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#121216] p-12 text-center">
        <p className="text-sm text-[#9A9AA8]">This demo has no steps yet. Add slides in Studio.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0E0E12] shadow-[0_28px_80px_-20px_rgba(0,0,0,0.85)]"
      data-testid="guyde-player"
    >
      {/* Top Progress Bar */}
      <div className="h-[3px] w-full bg-white/[0.06]">
        <div
          className="h-full transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%`, backgroundColor: accent }}
        />
      </div>

      {/* Player Header Chrome */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#111116]/95 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]/80" />
          </div>
          <span className="truncate text-xs font-medium text-[#E5E5EC]">
            {demo.title}
          </span>
          {currentStep && !completed && currentStep.zoom > 1.05 && (
            <button
              type="button"
              onClick={() => setZoomEnabled((z) => !z)}
              title="Toggle hotspot zoom"
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-[#B8B8C6] transition hover:border-white/20 hover:text-white"
            >
              <ZoomIn className="h-3 w-3" style={{ color: accent }} />
              {zoomEnabled ? `${currentStep.zoom.toFixed(1)}x` : "1.0x"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[#8E8E9E]">
            {completed ? "Complete" : `${stepIndex + 1} / ${totalSteps}`}
          </span>
          <button
            type="button"
            onClick={handleRestart}
            aria-label="Restart demo"
            className="rounded-md p-1.5 text-[#8E8E9E] transition hover:bg-white/[0.07] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="rounded-md p-1.5 text-[#8E8E9E] transition hover:bg-white/[0.07] hover:text-white"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Stage (16:10 cinema viewport) */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#09090B] select-none">
        {/* Zoomable Slide Layer */}
        {currentStep && (
          <div
            className="absolute inset-0 will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transformOrigin: "0 0",
              transform: `translate(${camera.tx}%, ${camera.ty}%) scale(${camera.zoom})`,
            }}
          >
            <img
              src={currentStep.image_url}
              alt={currentStep.title}
              draggable={false}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        {/* Interactive Hotspot + Crisp Unscaled Tooltip Overlay */}
        {currentStep && !completed && (
          <div className="absolute inset-0 z-10">
            {/* Clickable Hotspot Pin */}
            <button
              type="button"
              onClick={handleNext}
              aria-label={`Click hotspot: ${currentStep.title}`}
              data-testid="guyde-hotspot"
              className="absolute cursor-pointer focus:outline-none"
              style={{
                left: `${camera.viewX}%`,
                top: `${camera.viewY}%`,
              }}
            >
              {/* Outer concentric pulse rings */}
              <span
                className="guyde-hotspot-ripple pointer-events-none absolute left-0 top-0 h-11 w-11 rounded-full border-2"
                style={{
                  borderColor: accent,
                  backgroundColor: `${accent}26`,
                }}
              />
              <span
                className="guyde-hotspot-ripple-delay pointer-events-none absolute left-0 top-0 h-11 w-11 rounded-full border"
                style={{
                  borderColor: accent,
                }}
              />
              {currentStep.highlight_shape === "beacon" && (
                <span
                  className="guyde-hotspot-beacon pointer-events-none absolute left-0 top-0 h-12 w-12 rounded-full border border-dashed"
                  style={{ borderColor: `${accent}cc` }}
                />
              )}
              {currentStep.highlight_shape === "ring" && (
                <span
                  className="pointer-events-none absolute left-0 top-0 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                  style={{ borderColor: accent }}
                />
              )}
              {/* Core Breathing Dot */}
              <span
                className="guyde-hotspot-core relative block h-5 w-5 rounded-full border-2 border-white shadow-lg"
                style={{ backgroundColor: accent }}
              />
            </button>

            {/* Smart Positioned Tooltip Callout */}
            <div
              style={tooltipStyle}
              className="absolute z-20 w-[268px] sm:w-[310px] rounded-xl border border-white/15 bg-[#121218]/95 p-4 text-left shadow-[0_20px_50px_rgba(0,0,0,0.75)] backdrop-blur-md transition-all duration-500 ease-out"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
                  style={{
                    backgroundColor: `${accent}22`,
                    color: accent,
                  }}
                >
                  Step {stepIndex + 1} of {totalSteps}
                </span>
                <span className="font-mono text-[10px] text-[#7D7D8F]">
                  Click pin or →
                </span>
              </div>

              <h3 className="text-[14px] font-semibold leading-snug text-white">
                {currentStep.title}
              </h3>
              {currentStep.description && (
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#B2B2C2]">
                  {currentStep.description}
                </p>
              )}

              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={stepIndex === 0}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#9A9AA8] transition hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
                  style={{ backgroundColor: accent }}
                >
                  {stepIndex === totalSteps - 1 ? "Finish" : "Next"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Completion CTA End-Card Overlay */}
        {completed && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#09090D]/80 p-6 backdrop-blur-md">
            <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#13131A] p-7 text-center shadow-2xl">
              <div
                className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: `${accent}22`, color: accent }}
              >
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#9A9AA8]">
                Walkthrough Complete
              </p>
              <h3 className="mt-2 text-xl font-bold tracking-tight text-white">
                {demo.cta_title || "Ready to try it yourself?"}
              </h3>
              {demo.cta_description && (
                <p className="mt-2 text-sm leading-relaxed text-[#A3A3B3]">
                  {demo.cta_description}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {demo.cta_url && (
                  <a
                    href={demo.cta_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      sendEvent("cta_click", demo.steps[totalSteps - 1]?.id ?? null, totalSteps - 1)
                    }
                    className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
                    style={{ backgroundColor: accent }}
                  >
                    {demo.cta_button_label || "Get Started"}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-[#E5E5EC] transition hover:bg-white/[0.1]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Replay
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Viral "Made with Guyde" Badge (removable in Cloud Pro / ee/) */}
        {demo.show_watermark && (
          <Link
            href="/"
            target={embedded ? "_blank" : undefined}
            className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0E0E13]/85 px-2.5 py-1 text-[11px] font-medium text-[#C8C8D4] backdrop-blur-md transition hover:border-white/25 hover:text-white"
          >
            <Sparkles className="h-3 w-3 text-[#FF5A36]" />
            Made with Guyde
          </Link>
        )}
      </div>

      {/* Bottom Step Navigation Bar */}
      <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-[#111116] px-4 py-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
          {demo.steps.map((s, idx) => {
            const isActive = !completed && idx === stepIndex;
            const isPast = completed || idx < stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(idx)}
                title={`Step ${idx + 1}: ${s.title}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  isActive ? "w-7" : "w-2 hover:w-3.5"
                }`}
                style={{
                  backgroundColor: isActive
                    ? accent
                    : isPast
                    ? `${accent}70`
                    : "rgba(255,255,255,0.16)",
                }}
                aria-label={`Go to step ${idx + 1}`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#7F7F90]">
          <span className="hidden md:inline font-mono">
            ← → Space · Esc
          </span>
          <button
            type="button"
            onClick={handlePrev}
            disabled={!completed && stepIndex === 0}
            className="rounded-md border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-[#D2D2DE] transition hover:bg-white/[0.08] disabled:opacity-35"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={completed ? handleRestart : handleNext}
            className="rounded-md px-2.5 py-1 text-xs font-semibold text-white transition hover:brightness-110"
            style={{ backgroundColor: accent }}
          >
            {completed ? "Replay" : stepIndex === totalSteps - 1 ? "Finish" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
