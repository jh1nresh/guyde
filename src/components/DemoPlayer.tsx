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
  /** Surface palette: ink for landing/standalone, graphite for Studio */
  tone?: "ink" | "graphite";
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
  tone = "ink",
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
  const accent = demo.accent_color || "#38BDF8";

  const isGraphite = tone === "graphite";
  const frameBg = isGraphite ? "bg-[#19191B]" : "bg-[#11141C]";
  const stageBg = isGraphite ? "bg-[#0F0F10]" : "bg-[#07080D]";
  const raisedBg = isGraphite ? "bg-[#232325]" : "bg-[#1A1E28]";
  const hairline = isGraphite
    ? "border-[rgba(237,237,237,0.08)]"
    : "border-[rgba(238,240,245,0.08)]";
  const hairlineStrong = isGraphite
    ? "border-[rgba(237,237,237,0.14)]"
    : "border-[rgba(238,240,245,0.14)]";
  const textPrimary = isGraphite ? "text-[#EDEDED]" : "text-[#EEF0F5]";
  const textSecondary = isGraphite ? "text-[#A1A1A6]" : "text-[#A3A9B8]";
  const textMuted = isGraphite ? "text-[#85858B]" : "text-[#7A8296]";
  const primaryBtn = isGraphite
    ? "bg-[#EDEDED] text-[#0F0F10] hover:bg-white"
    : "bg-[#EEF0F5] text-[#07080D] hover:bg-white";
  const keycapClass = isGraphite ? "guyde-keycap-graphite" : "guyde-keycap";

  useEffect(() => {
    if (totalSteps > 0 && stepIndex >= totalSteps) {
      setStepIndex(totalSteps - 1);
    }
  }, [totalSteps, stepIndex]);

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

  useEffect(() => {
    if (!trackAnalytics || sentViewRef.current || totalSteps === 0) return;
    sentViewRef.current = true;
    sendEvent("view", demo.steps[0]?.id ?? null, 0);
  }, [demo.steps, sendEvent, totalSteps, trackAnalytics]);

  useEffect(() => {
    if (!trackAnalytics || !currentStep || completed) return;
    if (sentStepsRef.current.has(currentStep.id)) return;
    sentStepsRef.current.add(currentStep.id);
    sendEvent("step_view", currentStep.id, stepIndex);
  }, [completed, currentStep, sendEvent, stepIndex, trackAnalytics]);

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
          left: `${Math.max(4, x - 4.5)}%`,
          top: `${Math.min(80, Math.max(22, y))}%`,
          transform: "translate(-100%, -50%)",
        };
      case "right":
        return {
          left: `${Math.min(96, x + 4.5)}%`,
          top: `${Math.min(80, Math.max(22, y))}%`,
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

  const progressRatio =
    totalSteps === 0 ? 0 : completed ? 1 : (stepIndex + 1) / totalSteps;

  if (totalSteps === 0) {
    return (
      <div className={`rounded-2xl border ${hairline} ${frameBg} p-12 text-center`}>
        <p className={`text-[14px] ${textSecondary}`}>
          This demo has no steps yet. Add slides in Studio.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col overflow-hidden rounded-2xl border ${hairline} ${frameBg} shadow-[0_24px_64px_-20px_rgba(0,0,0,0.72)]`}
      data-testid="guyde-player"
    >
      {/* Top Optical Progress Line */}
      <div className="h-[2px] w-full bg-[rgba(238,240,245,0.06)]">
        <div
          className="h-full w-full origin-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `scaleX(${progressRatio})`,
            backgroundColor: accent,
          }}
        />
      </div>

      {/* Player Header Chrome */}
      <div className={`flex h-11 items-center justify-between gap-4 border-b ${hairline} px-4`}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(238,240,245,0.14)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(238,240,245,0.14)]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[rgba(238,240,245,0.14)]" />
          </div>
          <span className={`truncate text-[13px] font-medium ${textPrimary}`}>
            {demo.title}
          </span>
          {currentStep && !completed && currentStep.zoom > 1.05 && (
            <button
              type="button"
              onClick={() => setZoomEnabled((z) => !z)}
              title="Toggle hotspot zoom"
              className={`hidden h-6 items-center gap-1.5 rounded-md border ${hairline} ${raisedBg} px-2 font-mono text-[11px] tabular-nums ${textSecondary} transition-colors duration-150 hover:${textPrimary} sm:inline-flex`}
            >
              <ZoomIn className="h-3.5 w-3.5" style={{ color: zoomEnabled ? accent : undefined }} strokeWidth={1.5} />
              <span>{zoomEnabled ? `${currentStep.zoom.toFixed(2)}x` : "1.00x"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {currentStep && !completed && (
            <span
              className={`hidden font-mono text-[12px] tabular-nums ${textMuted} sm:inline`}
              title="Active hotspot coordinates"
            >
              {Math.round(currentStep.hotspot_x)}% · {Math.round(currentStep.hotspot_y)}%
            </span>
          )}
          <span className={`font-mono text-[12px] tabular-nums ${textSecondary}`}>
            {completed ? "Complete" : `${stepIndex + 1} / ${totalSteps}`}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart demo"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md ${textMuted} transition-colors duration-150 hover:bg-[rgba(238,240,245,0.06)] hover:${textPrimary} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50`}
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md ${textMuted} transition-colors duration-150 hover:bg-[rgba(238,240,245,0.06)] hover:${textPrimary} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/50`}
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Maximize2 className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Stage (16:10 optical viewport) */}
      <div className={`relative aspect-[16/10] w-full overflow-hidden ${stageBg} select-none`}>
        {/* Zoomable Slide Layer */}
        {currentStep && (
          <div
            className="absolute inset-0 will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
            {/* Clickable Optical Hotspot Pin */}
            <button
              type="button"
              onClick={handleNext}
              aria-label={`Click hotspot: ${currentStep.title}`}
              data-testid="guyde-hotspot"
              className="absolute cursor-pointer focus-visible:outline-none"
              style={{
                left: `${camera.viewX}%`,
                top: `${camera.viewY}%`,
              }}
            >
              {/* Single restrained optical ring strictly on active interactive hotspot */}
              <span
                className="guyde-hotspot-ring pointer-events-none absolute left-0 top-0 h-10 w-10 rounded-full border"
                style={{
                  borderColor: accent,
                }}
              />
              {currentStep.highlight_shape === "ring" && (
                <span
                  className="pointer-events-none absolute left-0 top-0 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border"
                  style={{ borderColor: accent }}
                />
              )}
              {currentStep.highlight_shape === "beacon" && (
                <span
                  className="pointer-events-none absolute left-0 top-0 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed"
                  style={{ borderColor: `${accent}99` }}
                />
              )}
              {/* Core Optical Target Dot */}
              <span
                className="relative block h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#EEF0F5] transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95"
                style={{ backgroundColor: accent }}
              />
            </button>

            {/* Smart Positioned Tooltip Callout */}
            <div
              style={tooltipStyle}
              className={`absolute z-20 w-[272px] rounded-xl border ${hairlineStrong} ${frameBg} p-4 text-left shadow-[0_18px_48px_rgba(0,0,0,0.72)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[308px]`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span
                  className="font-mono text-[12px] font-normal tabular-nums"
                  style={{ color: accent }}
                >
                  Step {stepIndex + 1} of {totalSteps}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-[12px] ${textMuted}`}>
                  <span>Click pin or</span>
                  <kbd className={keycapClass}>→</kbd>
                </span>
              </div>

              <h3 className={`text-[14px] font-medium leading-5 ${textPrimary}`}>
                {currentStep.title}
              </h3>
              {currentStep.description && (
                <p className={`mt-1.5 text-[13px] leading-5 ${textSecondary}`}>
                  {currentStep.description}
                </p>
              )}

              <div className={`mt-4 flex items-center justify-between gap-2 border-t ${hairline} pt-3`}>
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={stepIndex === 0}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium ${textSecondary} transition-colors duration-150 hover:bg-[rgba(238,240,245,0.06)] hover:${textPrimary} disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${primaryBtn}`}
                >
                  <span>{stepIndex === totalSteps - 1 ? "Finish" : "Next"}</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Completion CTA End-Card Overlay */}
        {completed && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07080D]/82 p-6 backdrop-blur-sm">
            <div className={`w-full max-w-md rounded-2xl border ${hairlineStrong} ${frameBg} p-8 text-center shadow-[0_24px_64px_rgba(0,0,0,0.7)]`}>
              <div className={`mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg border ${hairline} ${raisedBg}`}>
                <CheckCircle2 className="h-4 w-4 text-[#4CC38A]" strokeWidth={1.5} />
              </div>
              <p className={`font-mono text-[12px] ${textMuted}`}>
                Walkthrough complete
              </p>
              <h3 className={`mt-2 text-[20px] font-medium leading-snug ${textPrimary}`}>
                {demo.cta_title || "Ready to try it yourself"}
              </h3>
              {demo.cta_description && (
                <p className={`mt-2 text-[14px] leading-6 ${textSecondary}`}>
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
                    className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[14px] font-medium transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${primaryBtn}`}
                  >
                    <span>{demo.cta_button_label || "Get started"}</span>
                    <ExternalLink className="h-4 w-4" strokeWidth={1.5} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleRestart}
                  className={`inline-flex h-10 items-center gap-2 rounded-lg border ${hairlineStrong} ${raisedBg} px-4 text-[14px] font-medium ${textPrimary} transition-colors duration-150 hover:bg-[rgba(238,240,245,0.08)] active:scale-[0.98]`}
                >
                  <RotateCcw className={`h-4 w-4 ${textMuted}`} strokeWidth={1.5} />
                  <span>Replay</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiet "Made with Guyde" Badge (removable in Cloud Pro / ee/) */}
        {demo.show_watermark && (
          <Link
            href="/"
            target={embedded ? "_blank" : undefined}
            className={`absolute bottom-3 left-3 z-20 inline-flex h-7 items-center gap-1.5 rounded-md border ${hairline} bg-[#0B0D14]/88 px-2.5 text-[12px] font-normal ${textSecondary} backdrop-blur-sm transition-colors duration-150 hover:border-[rgba(238,240,245,0.18)] hover:${textPrimary}`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className={textPrimary}
            >
              <path
                d="M11 19A8 8 0 1 1 19 11"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="11" cy="11" r="2.5" fill="#38BDF8" />
              <path
                d="M14.25 14.25L16.6 22.25L18.4 18.4L22.25 16.6L14.25 14.25Z"
                fill="currentColor"
              />
            </svg>
            <span>Made with Guyde</span>
          </Link>
        )}
      </div>

      {/* Bottom Step Navigation Bar */}
      <div className={`flex h-12 items-center justify-between gap-4 border-t ${hairline} px-4`}>
        <div className="flex items-center gap-1.5 overflow-x-auto py-1">
          {demo.steps.map((s, idx) => {
            const isActive = !completed && idx === stepIndex;
            const isPast = completed || idx < stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(idx)}
                title={`Step ${idx + 1}: ${s.title}`}
                className={`h-1.5 rounded-full transition-colors duration-150 ${
                  isActive ? "w-6" : "w-2"
                }`}
                style={{
                  backgroundColor: isActive
                    ? accent
                    : isPast
                    ? `${accent}66`
                    : "rgba(238,240,245,0.16)",
                }}
                aria-label={`Go to step ${idx + 1}`}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 md:flex" aria-label="Keyboard shortcuts">
            <kbd className={keycapClass}>←</kbd>
            <kbd className={keycapClass}>→</kbd>
            <kbd className={keycapClass}>Space</kbd>
            <kbd className={keycapClass}>Esc</kbd>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              disabled={!completed && stepIndex === 0}
              className={`inline-flex h-8 items-center rounded-lg border ${hairline} ${raisedBg} px-3 text-[13px] font-medium ${textSecondary} transition-colors duration-150 hover:${textPrimary} disabled:cursor-not-allowed disabled:opacity-35`}
            >
              Prev
            </button>
            <button
              type="button"
              onClick={completed ? handleRestart : handleNext}
              className={`inline-flex h-8 items-center rounded-lg px-3 text-[13px] font-medium transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${primaryBtn}`}
            >
              {completed ? "Replay" : stepIndex === totalSteps - 1 ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
