"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { AlertTriangle, Settings2, ChartCandlestick, DollarSign, ArrowDownRight, ArrowDownToLine, ArrowUpFromLine, CloudOff, ArrowLeftRight, ArrowUpRight, Bell, ChevronLeft, ChevronRight, Filter, LayoutDashboard, Moon, PiggyBank, Pencil, Plus, Search, Sun, Target, Trash2, TrendingUp, Wallet, X } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import "@fontsource-variable/manrope";
import {
  categoryById, createLocalStore, expenseCategories, incomeCategories, isTx, monthKey, newId, parseAmount, paymentMethods,
  sampleData, shiftMonth, todayISO, defaultSettings, type Budgets, type FinanceData, type FinanceMeta, type FinanceStore, type Holding, type Settings,
  type StoreStatus, type Transaction, type TxType, isHolding, sanitizeSettings,
} from "@/lib/finance";
import { useMarket, type Market } from "@/lib/market";
import { FxView, HoldingDialog, InvestmentsView, NetWorthPanel, SettingsDialog, marketStyles, money, rateFmt, useForeignInput } from "./finance-market";

/* ───────────────────────── Palette (customizable) ───────────────────────── */

/** Every key is optional; omitted keys use the built-in blue palette. Any CSS color works. */
export interface FinancePalette {
  /** Brand color: income, positive changes, healthy budgets, meters. */
  accent?: string;
  /** Gradient start of the highlighted card (monthly balance). */
  heroFrom?: string;
  /** Gradient end of the highlighted card. */
  heroTo?: string;
  /** Expenses, overspending, negative changes. */
  attention?: string;
  /** Budgets close to the limit. */
  warning?: string;
  /** Primary buttons and the selected toggle. */
  primary?: string;
  primaryInk?: string;
  /** Focus ring. */
  focus?: string;
  /** Solid color behind the background image. */
  backdrop?: string;
}

/** Shared keys apply to both themes; `light` / `dark` override one theme. */
export type FinanceColors = FinancePalette & { light?: FinancePalette; dark?: FinancePalette };

export const financePresets = {
  blue: {
    light: { accent: "#1f4fb5", heroFrom: "#2557c4", heroTo: "#0a2463", focus: "#1a3f8a" },
    dark: { accent: "#8db6ff", heroFrom: "#2557c4", heroTo: "#0a2463" },
  },
  teal: {
    light: { accent: "#09644f", heroFrom: "#1e7461", heroTo: "#08443a", focus: "#194b48" },
    dark: { accent: "#75dac0", heroFrom: "#1e7461", heroTo: "#08443a" },
  },
  violet: {
    light: { accent: "#5b3cc4", heroFrom: "#6a45d6", heroTo: "#2a1670", focus: "#43308f" },
    dark: { accent: "#bba6ff", heroFrom: "#6a45d6", heroTo: "#2a1670" },
  },
} satisfies Record<string, FinanceColors>;

const paletteVars: Record<keyof FinancePalette, string> = {
  accent: "--gd-accent", heroFrom: "--gd-hero-from", heroTo: "--gd-hero-to", attention: "--gd-coral",
  warning: "--gd-ochre", primary: "--gd-primary", primaryInk: "--gd-primary-ink", focus: "--gd-focus", backdrop: "--gd-backdrop",
};

function paletteStyle(colors: FinanceColors | undefined, theme: "light" | "dark") {
  const { light, dark, ...shared } = colors ?? {};
  const merged: FinancePalette = { ...shared, ...(theme === "light" ? light : dark) };
  const style: Record<string, string> = {};
  (Object.keys(merged) as (keyof FinancePalette)[]).forEach(key => { const v = merged[key]; if (v) style[paletteVars[key]] = v; });
  return style;
}

export interface FinanceDashboardProps {
  /** Where data is kept. Defaults to this browser's localStorage. */
  store?: FinanceStore;
  workspaceName?: string;
  workspaceLabel?: string;
  logo?: ReactNode;
  backgroundImage?: string;
  backgroundCredit?: { label: string; href: string };
  panelFrost?: number;
  initialTheme?: "light" | "dark";
  colors?: FinanceColors;
  /** Shows the example-account banner and a "Restaurar exemplo" action. */
  demo?: boolean;
  /** Link that opens the example account (shown on the empty state and in the footer). */
  demoHref?: string;
  /** Link that leaves the example account. */
  exitDemoHref?: string;
}

const studioPhoto = "https://cdn.21st.dev/assets/mirror/ea/ea9270b3b7246283219ac52fa77a1213e9d1efb285d76348d3620609ba6cefa7.jpg";

/* ───────────────────────── Styles ───────────────────────── */

const styles = `
.gd-app {
  --gd-ink: #25201e; --gd-muted: #423731; --gd-line: rgb(74 49 33 / 15%); --gd-grid: rgb(74 49 33 / 19%);
  --gd-rim: rgb(255 253 246 / 51%); --gd-edge-light: rgb(255 254 247 / 84%); --gd-edge-shade: rgb(57 40 28 / 19%);
  --gd-gloss: rgb(255 251 242 / 45%); --gd-frame: rgb(247 234 219 / 23%); --gd-rail: rgb(241 222 206 / 48%);
  --gd-card: rgb(250 242 232 / 46%); --gd-card-light: rgb(255 251 245 / 34%); --gd-raised: rgb(255 249 243 / 81%);
  --gd-inner: rgb(255 250 245 / 37%); --gd-surface: #f6ece2; --gd-track: rgb(81 49 32 / 14%);
  --gd-primary: #261e1b; --gd-primary-ink: #fffaf5; --gd-pick: #fff9f3; --gd-pick-ink: #241b17;
  --gd-coral: #a43c27; --gd-accent: #1f4fb5; --gd-hero-from: #2557c4; --gd-hero-to: #0a2463; --gd-ochre: #8f5c00;
  --gd-graph-ink: #40332d; --gd-focus: #1a3f8a; --gd-backdrop: #ab8e76; --gd-dark-shadow: 35 21 14;
  inline-size: 100%; min-inline-size: 0; flex: 1 1 100%; position: relative; isolation: isolate; min-block-size: 100svh;
  background: var(--gd-backdrop); color: var(--gd-ink); color-scheme: light;
  font-family: "Manrope Variable", Manrope, system-ui, sans-serif; font-size: 13px; font-weight: 550; font-variant-numeric: tabular-nums;
}
.gd-app[data-theme="dark"] {
  --gd-ink: #fff6e9; --gd-muted: #e5d5c7; --gd-line: rgb(243 221 198 / 19%); --gd-grid: rgb(243 221 198 / 19%);
  --gd-rim: rgb(255 236 212 / 31%); --gd-edge-light: rgb(255 242 225 / 49%); --gd-edge-shade: rgb(11 6 5 / 30%);
  --gd-gloss: rgb(255 237 213 / 13%); --gd-frame: rgb(42 31 29 / 52%); --gd-rail: rgb(45 32 30 / 59%);
  --gd-card: rgb(47 36 34 / 53%); --gd-card-light: rgb(106 88 81 / 30%); --gd-raised: rgb(80 67 61 / 82%);
  --gd-inner: rgb(78 61 56 / 49%); --gd-surface: #3b302c; --gd-track: rgb(245 226 212 / 16%);
  --gd-primary: #f3ddca; --gd-primary-ink: #231a16; --gd-pick: #f9eee0; --gd-pick-ink: #241b17;
  --gd-coral: #ff9177; --gd-accent: #8db6ff; --gd-ochre: #f1be58; --gd-graph-ink: #e7d9cd; --gd-focus: #f9bf9b;
  --gd-backdrop: #40322b; --gd-dark-shadow: 10 4 3; color-scheme: dark;
}
.gd-app *, .gd-app *::before, .gd-app *::after { box-sizing: border-box; }
.gd-app :where(button, input, select) { color: inherit; font: inherit; }
.gd-app :where(button, a, input, select):focus-visible { outline: 2px solid var(--gd-focus); outline-offset: 3px; }
.gd-app a { color: inherit; text-decoration: none; }
.gd-app button { cursor: pointer; }
.gd-app :where(h1, h2, h3, p, figure) { margin: 0; }
.gd-app svg { flex: none; }
.gd-sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

.gd-background, .gd-app::before { position: fixed; z-index: -2; inset: 0; inline-size: 100%; block-size: 100%; pointer-events: none; }
.gd-background { object-fit: cover; object-position: center 60%; filter: sepia(.22) saturate(.78) brightness(.86); }
.gd-app::before { content: ""; z-index: -1; background: linear-gradient(116deg, rgb(73 48 37 / 35%), transparent 43%, rgb(162 101 63 / 24%) 76%, transparent 100%), linear-gradient(0deg, rgb(53 33 25 / 34%), transparent 58%); }
.gd-app[data-theme="dark"] .gd-background { filter: sepia(.15) saturate(.75) brightness(.61); }
.gd-surround { inline-size: min(calc(100% - 100px), 1380px); margin-inline: auto; padding-block: 24px 8px; }
.gd-top, .gd-dock {
  border: 1px solid var(--gd-rim);
  background: linear-gradient(165deg, var(--gd-gloss), transparent 32% 73%, var(--gd-gloss)), var(--gd-rail);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade), inset 0 -2px 5px var(--gd-gloss), 0 7px 20px rgb(var(--gd-dark-shadow) / 17%);
  backdrop-filter: blur(15px) saturate(1.35); -webkit-backdrop-filter: blur(15px) saturate(1.35);
}
.gd-top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(240px, 400px) minmax(0, 1fr); align-items: center; gap: 12px; min-block-size: 60px; border-radius: 999px; padding: 6px 9px 6px 13px; }
.gd-brand { display: flex; align-items: center; gap: 10px; min-inline-size: 0; padding-inline-start: 3px; }
.gd-logo { inline-size: 35px; block-size: 35px; display: grid; place-items: center; border-radius: 50%; background: var(--gd-pick); color: var(--gd-pick-ink); box-shadow: inset 0 0 0 1px var(--gd-gloss), 0 2px 7px rgb(var(--gd-dark-shadow) / 12%); }
.gd-logo svg { width: 22px; height: 22px; }
.gd-brand strong { display: block; font-size: 12px; letter-spacing: .17em; line-height: 1.1; font-weight: 850; }
.gd-brand small { display: block; margin-block-start: 3px; font-size: 10px; color: var(--gd-muted); }
.gd-ask { display: flex; align-items: center; gap: 10px; min-block-size: 43px; max-inline-size: 100%; border: 1px solid var(--gd-line); border-radius: 999px; background: var(--gd-inner); box-shadow: inset 0 1px 0 var(--gd-gloss); padding: 4px 13px 4px 6px; text-align: start; }
.gd-ask:hover, .gd-icon-button:hover { background: var(--gd-raised); }
.gd-add-orb { flex: none; display: grid; place-items: center; inline-size: 31px; block-size: 31px; border-radius: 50%; color: #fff; background: radial-gradient(ellipse at 30% 25%, color-mix(in srgb, var(--gd-hero-from) 60%, white), var(--gd-hero-from) 55%, var(--gd-hero-to)); box-shadow: inset 0 0 0 .75px rgb(255 255 255 / 55%), 0 2px 8px color-mix(in srgb, var(--gd-hero-to) 40%, transparent); }
.gd-add-orb svg { width: 16px; height: 16px; stroke-width: 2.4; }
.gd-ask span:nth-child(2) { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12px; font-weight: 750; }
.gd-ask kbd { margin-inline-start: auto; font: inherit; font-size: 10px; color: var(--gd-muted); border: 1px solid var(--gd-line); border-radius: 6px; padding: 1px 6px; }
.gd-top-actions { display: flex; justify-content: flex-end; gap: 6px; }
.gd-icon-button { position: relative; min-inline-size: 44px; min-block-size: 44px; display: inline-grid; place-items: center; border-radius: 999px; border: 1px solid var(--gd-line); padding: 0; background: var(--gd-inner); }
.gd-icon-button svg { width: 17px; height: 17px; stroke-width: 1.75; }
.gd-notices { background: var(--gd-raised); }
.gd-notices i { position: absolute; block-size: 6px; inline-size: 6px; inset: 9px 9px auto auto; border-radius: 50%; background: var(--gd-coral); box-shadow: 0 0 0 2px var(--gd-surface); }
.gd-mini { inline-size: 32px; block-size: 32px; display: inline-grid; place-items: center; border-radius: 9px; border: 1px solid transparent; background: transparent; padding: 0; color: var(--gd-muted); }
.gd-mini:hover { background: var(--gd-raised); border-color: var(--gd-line); color: var(--gd-ink); }
.gd-mini svg { width: 14px; height: 14px; }

.gd-stage-wrap { position: relative; margin-block: 11px 0; }
.gd-stage {
  color: var(--gd-ink); border: 1px solid var(--gd-rim); border-radius: 34px;
  background: linear-gradient(148deg, var(--gd-gloss), transparent 19% 77%, color-mix(in srgb, var(--gd-gloss) 48%, transparent)), var(--gd-frame);
  box-shadow: inset 1px 1px 1px var(--gd-edge-light), inset -1px -1px 1px var(--gd-edge-shade), inset 0 0 7px var(--gd-gloss), 0 1px 3px rgb(var(--gd-dark-shadow) / 17%), 0 22px 72px rgb(var(--gd-dark-shadow) / 22%);
  backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24); -webkit-backdrop-filter: blur(var(--gd-panel-frost, 12px)) saturate(1.24);
}
.gd-stage-scroll { block-size: max(605px, min(865px, calc(100svh - 165px))); overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--gd-line) transparent; border-radius: inherit; padding: clamp(19px, 2.15vw, 35px) clamp(25px, 3.2vw, 49px) 48px; }
.gd-view-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 22px; margin-block-end: 19px; }
.gd-view-head h1 { font-size: clamp(29px, 3.35vw, 49px); font-weight: 760; line-height: 1.03; letter-spacing: -.062em; }
.gd-view-head p { color: var(--gd-muted); font-size: 13px; margin-block-start: 8px; }
.gd-view-actions { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
.gd-month { display: inline-flex; align-items: center; padding: 3px; border-radius: 999px; border: 1px solid var(--gd-rim); background: var(--gd-inner); box-shadow: inset 0 1px 0 var(--gd-gloss); }
.gd-month button { inline-size: 35px; block-size: 35px; display: grid; place-items: center; border: 0; border-radius: 999px; background: transparent; padding: 0; }
.gd-month button:hover:not(:disabled) { background: var(--gd-raised); }
.gd-month button:disabled { opacity: .35; cursor: default; }
.gd-month button svg { width: 16px; height: 16px; }
.gd-month strong { min-inline-size: 132px; text-align: center; font-size: 12px; font-weight: 800; }
.gd-seg { display: inline-flex; align-items: center; padding: 3px; border-radius: 999px; border: 1px solid var(--gd-rim); background: var(--gd-inner); }
.gd-seg button { min-block-size: 35px; min-inline-size: 56px; border: 0; border-radius: 999px; background: transparent; padding: 0 12px; font-size: 11.5px; font-weight: 750; white-space: nowrap; }
.gd-seg button[aria-pressed="true"] { background: var(--gd-primary); color: var(--gd-primary-ink); }

.gd-primary, .gd-secondary, .gd-danger { display: inline-flex; justify-content: center; align-items: center; gap: 7px; min-block-size: 40px; padding: 7px 14px; font-size: 11.5px; font-weight: 790; line-height: 1.2; border-radius: 999px; border: 1px solid transparent; white-space: nowrap; }
.gd-primary { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-secondary { background: var(--gd-raised); border-color: var(--gd-rim); color: var(--gd-ink); }
.gd-danger { background: transparent; border-color: color-mix(in srgb, var(--gd-coral) 45%, transparent); color: var(--gd-coral); }
.gd-primary:hover { filter: brightness(1.17); }
.gd-secondary:hover { background: var(--gd-surface); }
.gd-danger:hover { background: color-mix(in srgb, var(--gd-coral) 10%, transparent); }
.gd-primary svg, .gd-secondary svg, .gd-danger svg { width: 14px; height: 14px; }
.gd-link { border: 0; background: none; padding: 0; color: var(--gd-accent); font-weight: 800; font-size: 11px; display: inline-flex; align-items: center; gap: 3px; }
.gd-link svg { width: 13px; height: 13px; }

.gd-content { min-inline-size: 0; }
.gd-stack-v, .gd-metric-grid, .gd-grid-2, .gd-grid-2b { display: grid; gap: 12px; }
.gd-grid-2 { grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); }
.gd-grid-2b { grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); }
.gd-metric-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.gd-panel, .gd-metric {
  min-inline-size: 0; border: 1px solid var(--gd-rim); border-radius: 20px;
  background: linear-gradient(144deg, var(--gd-card-light), transparent 66%), var(--gd-card);
  box-shadow: inset 0 1px 1px var(--gd-edge-light), inset 0 -1px 1px var(--gd-edge-shade), 0 6px 18px rgb(var(--gd-dark-shadow) / 9%);
}
.gd-panel { padding: 15px 16px; container-type: inline-size; }
.gd-panel-fill { display: flex; flex-direction: column; }
.gd-panel-fill > figure { flex: 1; display: flex; flex-direction: column; }
.gd-panel-fill .gd-pair-plot { flex: 1; block-size: auto; min-block-size: 196px; }
.gd-panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 7px 12px; margin-block-end: 12px; }
.gd-panel-head h2 { font-size: 14px; font-weight: 810; letter-spacing: -.024em; }
.gd-panel-head p { font-size: 11px; color: var(--gd-muted); margin-block-start: 3px; }
.gd-metric { display: flex; flex-direction: column; justify-content: space-between; min-block-size: 112px; padding: 11px 12px; }
.gd-metric[data-tone="accent"] {
  --gd-coral: #ffc8b8; --gd-accent: color-mix(in srgb, white 74%, var(--gd-hero-from)); --gd-muted: color-mix(in srgb, white 88%, var(--gd-hero-from));
  color: #fff; border-color: color-mix(in srgb, color-mix(in srgb, white 65%, var(--gd-hero-from)) 55%, transparent);
  background: radial-gradient(ellipse at 5% -20%, color-mix(in srgb, var(--gd-hero-from) 72%, white), transparent 68%), linear-gradient(145deg, var(--gd-hero-from), var(--gd-hero-to));
  box-shadow: inset 0 1px 2px color-mix(in srgb, color-mix(in srgb, white 80%, var(--gd-hero-from)) 45%, transparent), 0 6px 14px color-mix(in srgb, var(--gd-hero-to) 17%, transparent);
}
.gd-metric-head { display: flex; justify-content: space-between; align-items: center; gap: 4px; min-inline-size: 0; font-size: 11px; font-weight: 740; }
.gd-metric-icon { display: grid; place-items: center; flex: none; inline-size: 28px; block-size: 28px; border-radius: 10px; background: var(--gd-inner); box-shadow: inset 0 1px 0 var(--gd-gloss); }
.gd-metric-icon svg { width: 14px; height: 14px; }
.gd-metric[data-tone="accent"] .gd-metric-icon { background: rgb(255 255 255 / 16%); }
.gd-metric-value { display: block; font-size: clamp(21px, 2.25vw, 33px); line-height: 1.05; margin-block: 3px 7px; letter-spacing: -.052em; font-weight: 815; white-space: nowrap; }
.gd-metric-caption { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--gd-muted); font-size: 10px; font-weight: 680; }
.gd-delta { display: inline-flex; align-items: center; gap: 2px; color: var(--gd-accent); font-weight: 850; border-radius: 6px; padding: 2px 4px; background: color-mix(in srgb, var(--gd-accent) 12%, transparent); white-space: nowrap; }
.gd-delta[data-bad="true"] { color: var(--gd-coral); background: color-mix(in srgb, var(--gd-coral) 11%, transparent); }
.gd-delta svg { width: 11px; height: 11px; stroke-width: 2.4; }

.gd-app [data-tone="ink"] { --gd-series: var(--gd-graph-ink); }
.gd-app [data-tone="coral"] { --gd-series: var(--gd-coral); }
.gd-app [data-tone="accent"] { --gd-series: var(--gd-accent); }
.gd-legend { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; color: var(--gd-muted); }
.gd-legend span { display: inline-flex; align-items: center; gap: 5px; font-size: 10px; font-weight: 740; }
.gd-legend i, .gd-dot { inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--gd-series); flex: none; display: inline-block; }
.gd-chart-meta { display: flex; justify-content: space-between; align-items: center; min-block-size: 20px; gap: 4px; flex-wrap: wrap; }
.gd-chart-readout { font-size: 10px; font-weight: 830; white-space: nowrap; }
.gd-pair-plot { display: grid; grid-template-columns: repeat(var(--gd-n), minmax(0, 1fr)); gap: 4px; block-size: 196px; margin-top: 6px; }
.gd-pair-col { display: flex; flex-direction: column; align-items: center; min-inline-size: 0; border: 0; border-radius: 8px; background: transparent; padding: 4px 0 0; }
.gd-pair-col:is(:focus-visible, :hover, [aria-pressed="true"]) { background: var(--gd-inner); }
.gd-pair-track { display: flex; justify-content: center; align-items: end; gap: 3px; flex: 1; inline-size: 100%; border-bottom: 1px solid var(--gd-line); }
.gd-pair-track i { display: block; inline-size: min(30%, 20px); min-block-size: 2px; border-radius: 5px 5px 2px 2px; background: var(--gd-series); transform-origin: center bottom; }
.gd-pair-label { font-size: 10px; color: var(--gd-muted); margin-top: 7px; white-space: nowrap; text-transform: capitalize; }
.gd-line-main { display: grid; grid-template-columns: 52px minmax(0, 1fr); }
.gd-chart-y { display: flex; flex-direction: column; justify-content: space-between; font-size: 10px; color: var(--gd-muted); }
.gd-line-plot { position: relative; min-inline-size: 0; block-size: 208px; }
.gd-line-plot svg { display: block; width: 100%; height: 100%; overflow: visible; }
.gd-grid-line { stroke: var(--gd-grid); stroke-dasharray: 3 4; vector-effect: non-scaling-stroke; }
.gd-chart-path { fill: none; stroke: var(--gd-series); stroke-width: 2.5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.gd-line-cursor { stroke: var(--gd-muted); stroke-dasharray: 2 4; vector-effect: non-scaling-stroke; }
.gd-chart-zones { position: absolute; inset: 0; display: flex; align-items: stretch; }
.gd-chart-zones button { flex: 1; min-inline-size: 0; border: 0; background: transparent; padding: 0; }
.gd-line-tooltip { pointer-events: none; position: absolute; top: 6px; left: clamp(75px, var(--gd-tooltip-x), calc(100% - 75px)); translate: -50% 0; display: grid; gap: 2px; min-inline-size: 150px; padding: 7px 8px; background: var(--gd-surface); border: 1px solid var(--gd-line); border-radius: 9px; font-size: 10px; box-shadow: 0 4px 10px rgb(var(--gd-dark-shadow) / 15%); }
.gd-line-tooltip span { display: flex; justify-content: space-between; gap: 10px; }
.gd-chart-axis { display: flex; justify-content: space-between; margin: 9px 0 0 52px; font-size: 10px; color: var(--gd-muted); text-transform: capitalize; }

.gd-donut { display: grid; gap: 12px; align-items: center; }
@container (min-width: 380px) { .gd-donut { grid-template-columns: 136px minmax(0, 1fr); } }
.gd-donut-ring { position: relative; inline-size: min(100%, 160px); aspect-ratio: 1; justify-self: center; }
.gd-donut-ring svg { display: block; inline-size: 100%; block-size: 100%; }
.gd-donut-seg { stroke: var(--gd-series); transition: opacity .2s ease; }
.gd-donut-seg[data-muted="true"] { opacity: .25; }
.gd-donut-total { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; align-items: center; pointer-events: none; text-align: center; }
.gd-donut-total strong { font-size: 16px; line-height: 1.05; letter-spacing: -.04em; font-weight: 850; }
.gd-donut-total > span { font-size: 10px; margin-top: 4px; color: var(--gd-muted); max-inline-size: 90px; line-height: 1.25; }
.gd-cat-list { display: grid; gap: 2px; }
.gd-cat-list button { display: grid; grid-template-columns: minmax(84px, 1fr) minmax(0, 1.1fr) auto; gap: 8px; align-items: center; min-block-size: 32px; text-align: start; background: transparent; border: 0; border-radius: 8px; padding: 3px 6px; }
.gd-cat-list button:is(:hover, [aria-pressed="true"]) { background: var(--gd-inner); }
.gd-cat-list button > span:first-child { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 740; min-inline-size: 0; }
.gd-cat-list strong { text-align: end; font-weight: 850; font-size: 11px; white-space: nowrap; }
.gd-track { display: block; height: 6px; border-radius: 999px; overflow: hidden; background: var(--gd-track); }
.gd-fill { display: block; block-size: 100%; border-radius: inherit; background: var(--gd-series, var(--gd-accent)); transform-origin: left center; }

.gd-table-tools { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; max-inline-size: 100%; }
.gd-search, .gd-filter { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--gd-line); border-radius: 10px; background: var(--gd-inner); min-block-size: 36px; padding: 0 8px; }
.gd-search svg, .gd-filter svg { width: 13px; height: 13px; color: var(--gd-muted); }
.gd-search input { width: 140px; flex: 1; min-inline-size: 0; border: 0; background: transparent; min-block-size: 34px; font-size: 12px; }
.gd-search input::placeholder { color: var(--gd-muted); opacity: 1; }
.gd-filter select { border: 0; background: transparent; padding: 5px 0; min-inline-size: 0; font-size: 12px; }
.gd-app select option { color: var(--gd-ink); background: var(--gd-surface); }
.gd-search:focus-within, .gd-filter:focus-within { outline: 2px solid var(--gd-focus); }
.gd-app .gd-search input:focus-visible, .gd-app .gd-filter select:focus-visible { outline: none; }
.gd-table-scroll { max-inline-size: 100%; overflow-x: auto; scrollbar-width: thin; }
.gd-table-scroll table { inline-size: 100%; border-spacing: 0; }
.gd-table-scroll th, .gd-table-scroll td { padding: 9px 10px; text-align: start; }
.gd-table-scroll th { background: var(--gd-inner); font-size: 10px; color: var(--gd-muted); font-weight: 800; white-space: nowrap; }
.gd-table-scroll th:first-child { border-radius: 8px 0 0 8px; }
.gd-table-scroll th:last-child { border-radius: 0 8px 8px 0; }
.gd-table-scroll td { font-size: 12px; }
.gd-table-scroll td.gd-desc { font-weight: 750; min-inline-size: 140px; }
.gd-table-scroll tr + tr td { border-top: 1px solid var(--gd-line); }
.gd-table-scroll .gd-num { text-align: end; white-space: nowrap; font-weight: 820; }
.gd-table-scroll .gd-nowrap { white-space: nowrap; }
.gd-table-scroll td:last-child { inline-size: 1%; white-space: nowrap; padding-inline: 4px; }
.gd-amount[data-type="income"] { color: var(--gd-accent); }
.gd-amount[data-type="expense"] { color: var(--gd-ink); }
.gd-tag { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 11px; font-weight: 740; }
.gd-table-foot { display: flex; flex-wrap: wrap; gap: 6px 16px; justify-content: space-between; margin-top: 10px; color: var(--gd-muted); font-size: 11px; }
.gd-table-foot b { color: var(--gd-ink); }
.gd-empty { padding: 14px 3px; color: var(--gd-muted); font-size: 12px; }

.gd-budget-list { display: grid; gap: 4px; }
.gd-budget-row { display: grid; grid-template-columns: minmax(110px, .9fr) minmax(0, 2fr) minmax(150px, auto) 128px; gap: 14px; align-items: center; padding: 10px 6px; border-radius: 10px; }
.gd-budget-row + .gd-budget-row { border-top: 1px solid var(--gd-line); }
.gd-budget-row .gd-tag { font-size: 12px; }
.gd-budget-row .gd-track { height: 8px; }
.gd-budget-nums { font-size: 11px; color: var(--gd-muted); white-space: nowrap; text-align: end; }
.gd-budget-nums b { color: var(--gd-ink); font-size: 12px; }
.gd-budget-nums small { display: block; margin-top: 2px; font-weight: 800; }
.gd-budget-nums small[data-state="over"] { color: var(--gd-coral); }
.gd-budget-nums small[data-state="near"] { color: var(--gd-ochre); }
.gd-budget-nums small[data-state="ok"] { color: var(--gd-accent); }
.gd-money-input { display: flex; align-items: center; gap: 4px; border: 1px solid var(--gd-line); border-radius: 10px; background: var(--gd-inner); padding: 0 8px; min-block-size: 38px; }
.gd-money-input span { color: var(--gd-muted); font-size: 11px; font-weight: 800; }
.gd-money-input input { inline-size: 100%; min-inline-size: 0; border: 0; background: transparent; font-size: 14px; font-weight: 750; text-align: end; min-block-size: 36px; }
.gd-money-input:focus-within { outline: 2px solid var(--gd-focus); }
.gd-app .gd-money-input input:focus-visible { outline: none; }
.gd-compact-budgets { display: grid; gap: 11px; }
.gd-compact-budgets div { display: grid; gap: 5px; }
.gd-compact-budgets p { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; }
.gd-compact-budgets p span:last-child { color: var(--gd-muted); white-space: nowrap; }

.gd-rank { display: grid; gap: 9px; }
.gd-rank-row { display: grid; grid-template-columns: minmax(96px, .8fr) minmax(0, 1.6fr) auto 62px; gap: 10px; align-items: center; font-size: 11px; }
.gd-rank-row > strong { white-space: nowrap; text-align: end; font-weight: 850; }
.gd-rank-row .gd-delta { justify-self: end; }
.gd-start { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; align-items: center; padding: 22px 20px; }
.gd-start-icon { display: grid; place-items: center; inline-size: 56px; block-size: 56px; border-radius: 18px; color: #fff; background: linear-gradient(145deg, var(--gd-hero-from), var(--gd-hero-to)); }
.gd-start-icon svg { width: 26px; height: 26px; }
.gd-start h2 { font-size: 20px; font-weight: 820; letter-spacing: -.035em; }
.gd-start p { color: var(--gd-muted); font-size: 13px; margin-top: 5px; max-inline-size: 60ch; line-height: 1.45; }
.gd-start-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.gd-loading { padding: 40px 4px; color: var(--gd-muted); font-size: 13px; }
.gd-demo-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px 16px; margin-block-end: 16px; padding: 9px 12px; border-radius: 12px; font-size: 12px; background: color-mix(in srgb, var(--gd-accent) 12%, var(--gd-inner)); border: 1px solid color-mix(in srgb, var(--gd-accent) 30%, transparent); }
.gd-demo-actions { display: inline-flex; gap: 14px; }
a.gd-secondary, a.gd-pill { text-decoration: none; }

.gd-dock { position: absolute; z-index: 3; display: flex; align-items: center; gap: 3px; padding: 4px; border-radius: 999px; }
.gd-dock-side { flex-direction: column; left: -24px; top: clamp(66px, 16vh, 153px); }
.gd-dock-bottom { left: 50%; bottom: -24px; translate: -50% 0; }
.gd-dock a { z-index: 1; position: relative; display: flex; gap: 6px; justify-content: center; align-items: center; min-inline-size: 44px; min-block-size: 44px; padding: 0 13px; border-radius: 999px; font-size: 11px; font-weight: 800; white-space: nowrap; }
.gd-dock-side a { padding: 0; }
.gd-dock a svg { width: 16px; height: 16px; stroke-width: 1.9; }
.gd-dock a[aria-current="page"] { color: var(--gd-pick-ink); }
.gd-dock a:not([aria-current="page"]):hover { background: var(--gd-inner); }
.gd-dock-indicator { position: absolute; inset: 0 auto auto 0; pointer-events: none; visibility: hidden; border-radius: 999px; background: var(--gd-pick); box-shadow: inset 0 1px 0 white, 0 2px 7px rgb(var(--gd-dark-shadow) / 16%); }
.gd-dock-indicator[data-ready="true"] { visibility: visible; transition: transform .36s cubic-bezier(.24, .89, .26, 1), width .36s cubic-bezier(.24, .89, .26, 1), height .36s cubic-bezier(.24, .89, .26, 1); }
.gd-dock-side .gd-dock-text, .gd-dock-short { display: none; }
.gd-dock-tip { display: none; position: absolute; left: calc(100% + 7px); z-index: 1; pointer-events: none; color: var(--gd-ink); background: var(--gd-surface); padding: 6px 9px; border: 1px solid var(--gd-rim); border-radius: 7px; box-shadow: 0 3px 8px rgb(var(--gd-dark-shadow) / 17%); }
.gd-dock-side a:is(:hover, :focus-visible) .gd-dock-tip { display: inline; }
.gd-footer { padding: 33px 3px 1px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 10px; }
.gd-footer-group { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.gd-pill { border-radius: 999px; padding: 5px 9px; color: var(--gd-ink); font-size: 10.5px; font-weight: 740; background: var(--gd-raised); min-block-size: 26px; display: inline-flex; align-items: center; gap: 6px; border: 0; }
button.gd-pill:hover { background: var(--gd-surface); }
.gd-pill svg { width: 11px; height: 11px; }
.gd-pill i { inline-size: 7px; block-size: 7px; border-radius: 50%; background: var(--gd-accent); }
.gd-pill[data-status="loading"] i, .gd-pill[data-status="stale"] i { background: var(--gd-ochre); }
.gd-pill[data-status="error"] i, .gd-pill[data-status="readonly"] i { background: var(--gd-coral); }
.gd-notice { position: fixed; z-index: 20; left: 50%; top: calc(16px + env(safe-area-inset-top, 0px)); translate: -50% 0; max-inline-size: calc(100% - 32px); padding: 10px 14px; border-radius: 12px; background: var(--gd-primary); color: var(--gd-primary-ink); font-size: 12px; font-weight: 750; box-shadow: 0 8px 24px rgb(var(--gd-dark-shadow) / 30%); }

.gd-dialog { max-inline-size: min(calc(100% - 26px), 500px); inline-size: 100%; border-radius: 23px; border: 1px solid var(--gd-rim); color: var(--gd-ink); padding: 0; background: var(--gd-surface); box-shadow: 0 20px 80px rgb(var(--gd-dark-shadow) / 38%); }
.gd-dialog::backdrop { background: rgb(30 21 17 / 43%); backdrop-filter: blur(5px); }
.gd-dialog-inner { padding: 18px; }
.gd-dialog-inner > header { display: flex; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.gd-dialog-inner h2 { font-size: 22px; font-weight: 830; letter-spacing: -.045em; }
.gd-dialog-inner p { color: var(--gd-muted); font-size: 13px; line-height: 1.45; }
.gd-form { display: grid; gap: 12px; }
.gd-form-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
.gd-field { display: grid; gap: 5px; min-inline-size: 0; }
.gd-field > span { font-size: 11px; font-weight: 780; color: var(--gd-muted); }
.gd-input { inline-size: 100%; min-block-size: 44px; border: 1px solid var(--gd-line); border-radius: 11px; background: var(--gd-inner); padding: 0 11px; font-size: 16px; }
.gd-input[aria-invalid="true"] { border-color: var(--gd-coral); }
.gd-amount-input { font-size: 24px; font-weight: 820; letter-spacing: -.03em; min-block-size: 54px; }
.gd-error { color: var(--gd-coral); font-size: 12px; font-weight: 750; }
.gd-form-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-top: 4px; }
.gd-form-actions > div { display: flex; gap: 8px; margin-inline-start: auto; }
.gd-seg[data-full] { display: flex; }
.gd-seg[data-full] button { flex: 1; }
.gd-quick-list { display: grid; gap: 6px; }
.gd-quick-list button { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px; text-align: start; border: 1px solid var(--gd-line); border-radius: 11px; background: var(--gd-inner); }
.gd-quick-list button:hover { background: var(--gd-raised); }
.gd-quick-list button > svg { width: 16px; height: 16px; color: var(--gd-coral); }
.gd-quick-list button div { flex: 1; }
.gd-quick-list strong, .gd-quick-list small { display: block; }
.gd-quick-list small { color: var(--gd-muted); margin-top: 2px; font-size: 11px; }

@media (max-width: 1060px) {
  .gd-surround { inline-size: calc(100% - 74px); }
  .gd-stage-scroll { padding-inline: 29px; }
  .gd-grid-2, .gd-grid-2b { grid-template-columns: minmax(0, 1fr); }
  .gd-metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .gd-budget-row { grid-template-columns: minmax(110px, .9fr) minmax(0, 1.4fr) auto 120px; }
}
@media (max-width: 760px) {
  .gd-surround { padding-top: 11px; padding-bottom: calc(73px + env(safe-area-inset-bottom)); inline-size: calc(100% - 32px); }
  .gd-top { grid-template-columns: minmax(0, 1fr) auto; padding: 7px 9px; gap: 6px 12px; border-radius: 21px; }
  .gd-ask { grid-area: 2 / 1 / 3 / -1; min-block-size: 44px; }
  .gd-ask kbd { display: none; }
  .gd-top-actions { grid-area: 1 / 2; }
  .gd-stage { border-radius: 23px; }
  .gd-stage-scroll { block-size: auto; padding: 15px 13px 20px; overflow: visible; }
  .gd-view-head { align-items: flex-start; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .gd-view-actions { justify-content: flex-start; }
  .gd-dock-side { display: none; }
  .gd-dock-bottom { position: fixed; inset: auto 11px calc(9px + env(safe-area-inset-bottom)); translate: none; justify-content: space-between; }
  .gd-dock-bottom a { flex: 1; flex-direction: column; gap: 2px; padding: 3px 5px; min-block-size: 47px; line-height: 1.2; font-size: 9.5px; }
  .gd-dock-bottom a svg { width: 15px; height: 15px; }
  .gd-dock-bottom .gd-dock-text { display: none; }
  .gd-dock-bottom .gd-dock-short { display: inline; }
  .gd-footer { padding-top: 12px; }
  .gd-budget-row { grid-template-columns: minmax(0, 1fr) 120px; gap: 8px 12px; }
  .gd-budget-row .gd-track { grid-column: 1 / -1; grid-row: 2; }
  .gd-budget-nums { grid-column: 1; grid-row: 3; text-align: start; }
  .gd-budget-row .gd-money-input { grid-column: 2; grid-row: 1 / 2; }
  .gd-hide-sm { display: none; }
  .gd-start { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 420px) {
  .gd-panel { padding: 12px; }
  .gd-metric { padding: 10px; min-block-size: 100px; }
  .gd-metric-value { font-size: 19px; }
  .gd-form-row { grid-template-columns: minmax(0, 1fr); }
  .gd-rank-row { grid-template-columns: minmax(80px, 1fr) minmax(0, 1fr) auto; }
  .gd-rank-row .gd-delta { display: none; }
  .gd-table-scroll th, .gd-table-scroll td { padding-inline: 6px; }
  .gd-month strong { min-inline-size: 112px; }
}
@media (prefers-reduced-motion: reduce) {
  .gd-app *, .gd-app *::before, .gd-app *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
  .gd-top, .gd-stage, .gd-dock, .gd-panel, .gd-metric { background: var(--gd-surface); backdrop-filter: none; -webkit-backdrop-filter: none; }
  .gd-metric[data-tone="accent"] { background: var(--gd-surface); color: var(--gd-ink); --gd-muted: var(--gd-ink); --gd-accent: var(--gd-ink); }
}
`;

/* ───────────────────────── Formatting ───────────────────────── */

export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format;
export const brlRound = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format;
const brlCompact = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 }).format;
export const int = new Intl.NumberFormat("pt-BR").format;
const monthLong = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  const s = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const monthShort = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(new Date(y, m - 1, 1)).replace(".", "");
};
const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const daysInMonth = (key: string) => { const [y, m] = key.split("-").map(Number); return new Date(y, m, 0).getDate(); };

export type CountFormat = "brl" | "brlRound" | "percent" | "number" | "rate";
const formatCount: Record<CountFormat, (v: number) => string> = {
  brl, brlRound, number: v => int(Math.round(v)), percent: v => `${v.toFixed(1).replace(".", ",")}%`,
  rate: v => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`,
};

export function Counter({ value, format = "brl" }: { value: number; format?: CountFormat }) {
  const text = formatCount[format](value);
  // Keyed by text so React swaps the node when the value changes (GSAP writes textContent while animating).
  return <><span key={text} data-gd-count={value} data-format={format} aria-hidden="true">{text}</span><span className="gd-sr">{text}</span></>;
}

function pctChange(current: number, previous: number) {
  if (!previous) return null;
  return (current - previous) / previous * 100;
}
export const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")}%`;

function niceMax(v: number) {
  if (v <= 0) return 100;
  const step = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v * 1.12 / (step / 2)) * (step / 2);
}

/* ───────────────────────── Derived stats ───────────────────────── */

type MonthStats = { income: number; expense: number; byCat: Record<string, number>; txs: Transaction[] };

function useStats(transactions: Transaction[]) {
  return useMemo(() => {
    const map = new Map<string, MonthStats>();
    for (const tx of transactions) {
      const key = monthKey(tx.date);
      let s = map.get(key);
      if (!s) map.set(key, s = { income: 0, expense: 0, byCat: {}, txs: [] });
      s.txs.push(tx);
      if (tx.type === "income") s.income += tx.amount;
      else { s.expense += tx.amount; s.byCat[tx.category] = (s.byCat[tx.category] ?? 0) + tx.amount; }
    }
    map.forEach(s => s.txs.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)));
    return (key: string): MonthStats => map.get(key) ?? { income: 0, expense: 0, byCat: {}, txs: [] };
  }, [transactions]);
}

/* ───────────────────────── Small pieces ───────────────────────── */

export function Panel({ title, subtitle, action, className = "", children }: { title: string; subtitle?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return <section className={`gd-panel ${className}`} data-gd-enter>
    <header className="gd-panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>
    {children}
  </section>;
}

export function Metric({ title, icon, value, format = "brl", change, changeGood = true, detail, tone }: {
  title: string; icon: ReactNode; value: number; format?: CountFormat; change?: number | null; changeGood?: boolean; detail?: string; tone?: "accent";
}) {
  const hasChange = change !== undefined && change !== null && Number.isFinite(change);
  const bad = hasChange && (changeGood ? change! < 0 : change! > 0);
  return <article className="gd-metric" data-tone={tone} data-gd-enter>
    <div className="gd-metric-head"><span>{title}</span><span className="gd-metric-icon" aria-hidden="true">{icon}</span></div>
    <strong className="gd-metric-value"><Counter value={value} format={format} /></strong>
    <div className="gd-metric-caption">
      {hasChange && <span className="gd-delta" data-bad={bad}>{change! < 0 ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}{signed(change!)}</span>}
      <span>{detail ?? "vs mês anterior"}</span>
    </div>
  </article>;
}

function CategoryTag({ id }: { id: string }) {
  const c = categoryById(id);
  return <span className="gd-tag"><i className="gd-dot" style={{ "--gd-series": c.color } as CSSProperties} aria-hidden="true" />{c.label}</span>;
}

function MonthNav({ month, setMonth, maxMonth }: { month: string; setMonth: (m: string) => void; maxMonth: string }) {
  return <div className="gd-month" role="group" aria-label="Mês">
    <button type="button" aria-label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft aria-hidden="true" /></button>
    <strong aria-live="polite">{monthLong(month)}</strong>
    <button type="button" aria-label="Próximo mês" disabled={month >= maxMonth} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight aria-hidden="true" /></button>
  </div>;
}

/* ───────────────────────── Charts ───────────────────────── */

function MonthBars({ items }: { items: { key: string; income: number; expense: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...items.flatMap(i => [i.income, i.expense])));
  const sel = active === null ? undefined : items[active];
  return <figure aria-label="Receitas e despesas por mês">
    <div className="gd-chart-meta">
      <div className="gd-legend"><span><i data-tone="accent" aria-hidden="true" />Receitas</span><span><i data-tone="coral" aria-hidden="true" />Despesas</span></div>
      {sel && <span className="gd-chart-readout">{monthShort(sel.key)} · saldo {brl(sel.income - sel.expense)}</span>}
    </div>
    <div className="gd-pair-plot" style={{ "--gd-n": items.length } as CSSProperties} onMouseLeave={() => setActive(null)}>
      {items.map((item, index) => <button type="button" key={item.key} className="gd-pair-col" aria-pressed={active === index}
        aria-label={`${monthLong(item.key)}: receitas ${brl(item.income)}, despesas ${brl(item.expense)}`}
        onFocus={() => setActive(index)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(index)} onClick={() => setActive(index)}>
        <span className="gd-pair-track" aria-hidden="true">
          <i className="gd-bar" data-tone="accent" style={{ height: `${item.income / max * 100}%` }} />
          <i className="gd-bar" data-tone="coral" style={{ height: `${item.expense / max * 100}%` }} />
        </span>
        <span className="gd-pair-label" aria-hidden="true">{monthShort(item.key)}</span>
      </button>)}
    </div>
  </figure>;
}

type Point = [number, number];
export function curve(points: Point[]) {
  return points.reduce((path, [x, y], i) => {
    if (i === 0) return `M ${x} ${y}`;
    const [px, py] = points[i - 1];
    const mid = (x + px) / 2;
    return `${path} C ${mid} ${py}, ${mid} ${y}, ${x} ${y}`;
  }, "");
}

function LineChart({ keys, income, expense }: { keys: string[]; income: number[]; expense: number[] }) {
  const fillId = `gd-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [active, setActive] = useState<number | null>(null);
  const H = 204, W = 600;
  const max = niceMax(Math.max(1, ...income, ...expense));
  const pts = (vals: number[]): Point[] => vals.map((v, i) => [i * W / Math.max(1, vals.length - 1), H - v / max * H]);
  const ip = pts(income), ep = pts(expense);
  const incomeLine = curve(ip);
  const ticks = [max, max * .75, max * .5, max * .25, 0];
  return <figure aria-label="Receitas e despesas ao longo dos meses">
    <div className="gd-line-main">
      <div className="gd-chart-y" aria-hidden="true">{ticks.map(v => <span key={v}>{v === 0 ? "0" : brlCompact(v)}</span>)}</div>
      <div className="gd-line-plot" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--gd-accent)" stopOpacity=".28" /><stop offset="1" stopColor="var(--gd-accent)" stopOpacity=".02" />
          </linearGradient></defs>
          {ticks.map((t, i) => <line className="gd-grid-line" key={t} x1="0" x2={W} y1={H * i / 4} y2={H * i / 4} />)}
          <g className="gd-line-reveal">
            <path d={`${incomeLine} L ${W} ${H} H 0 Z`} fill={`url(#${fillId})`} />
            <path className="gd-chart-path" data-tone="accent" d={incomeLine} />
            <path className="gd-chart-path" data-tone="coral" d={curve(ep)} />
          </g>
          {active !== null && <g>
            <line className="gd-line-cursor" x1={ip[active][0]} x2={ip[active][0]} y1="0" y2={H} />
            <circle cx={ip[active][0]} cy={ip[active][1]} r="4" fill="var(--gd-accent)" />
            <circle cx={ep[active][0]} cy={ep[active][1]} r="4" fill="var(--gd-coral)" />
          </g>}
        </svg>
        <div className="gd-chart-zones">
          {keys.map((k, i) => <button type="button" key={k} aria-pressed={active === i}
            aria-label={`${monthLong(k)}: receitas ${brl(income[i])}, despesas ${brl(expense[i])}`}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />)}
        </div>
        {active !== null && <div className="gd-line-tooltip" style={{ "--gd-tooltip-x": `${active / Math.max(1, keys.length - 1) * 100}%` } as CSSProperties}>
          <strong>{monthLong(keys[active])}</strong>
          <span>Receitas <b>{brl(income[active])}</b></span>
          <span>Despesas <b>{brl(expense[active])}</b></span>
          <span>Saldo <b>{brl(income[active] - expense[active])}</b></span>
        </div>}
      </div>
    </div>
    <div className="gd-chart-axis" aria-hidden="true">{keys.map(k => <span key={k}>{monthShort(k)}</span>)}</div>
  </figure>;
}

function CategoryDonut({ byCat }: { byCat: Record<string, number> }) {
  const maskId = `gd-ring-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [active, setActive] = useState<string | null>(null);
  const sorted = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const rest = sorted.slice(6).reduce((s, [, v]) => s + v, 0);
  const items: [string, number][] = rest > 0 ? [...sorted.slice(0, 5), ["_rest", sorted.slice(5).reduce((s, [, v]) => s + v, 0)]] : sorted;
  const total = items.reduce((s, [, v]) => s + v, 0);
  const meta = (id: string) => id === "_rest" ? { label: `Demais (${sorted.length - 5})`, color: "#9a9a9a" } : categoryById(id);
  let offset = 0;
  const activeValue = active ? items.find(([id]) => id === active)?.[1] ?? 0 : 0;
  return <div className="gd-donut">
    <div className="gd-donut-ring">
      <svg viewBox="0 0 124 124" aria-hidden="true">
        <defs><mask id={maskId}><circle className="gd-donut-draw" cx="62" cy="62" r="47" fill="none" stroke="white" strokeWidth="16" pathLength="100" strokeDasharray="100 0" transform="rotate(-90 62 62)" /></mask></defs>
        <circle cx="62" cy="62" r="47" fill="none" stroke="var(--gd-track)" strokeWidth="14" />
        <g mask={`url(#${maskId})`} transform="rotate(-90 62 62)">
          {items.map(([id, v]) => {
            const ratio = v / total * 100;
            const el = <circle key={id} cx="62" cy="62" r="47" pathLength="100" fill="none" strokeWidth="14" className="gd-donut-seg"
              style={{ "--gd-series": meta(id).color } as CSSProperties} data-muted={active !== null && active !== id}
              strokeDasharray={`${Math.max(0, ratio - (items.length > 1 ? .8 : 0))} 100`} strokeDashoffset={-offset} />;
            offset += ratio;
            return el;
          })}
        </g>
      </svg>
      <div className="gd-donut-total">
        <strong>{active ? brlRound(activeValue) : <Counter value={total} format="brlRound" />}</strong>
        <span>{active ? `${active === "_rest" ? "Demais" : categoryById(active).label} · ${Math.round(activeValue / total * 100)}%` : total ? "Total de gastos" : "Sem gastos no mês"}</span>
      </div>
    </div>
    <div className="gd-cat-list">
      {items.map(([id, v]) => {
        const c = meta(id);
        return <button type="button" key={id} aria-pressed={active === id} aria-label={`${c.label}: ${brl(v)}`} onClick={() => setActive(active === id ? null : id)}>
          <span><i className="gd-dot" style={{ "--gd-series": c.color } as CSSProperties} aria-hidden="true" />{c.label}</span>
          <span className="gd-track" aria-hidden="true"><i className="gd-fill" style={{ width: `${v / total * 100}%`, "--gd-series": c.color } as CSSProperties} /></span>
          <strong>{brlRound(v)}</strong>
        </button>;
      })}
    </div>
  </div>;
}

/* ───────────────────────── Tables ───────────────────────── */

function TxTable({ txs, edit, compact = false }: { txs: Transaction[]; edit: (tx: Transaction) => void; compact?: boolean }) {
  if (!txs.length) return <p className="gd-empty" role="status">Nenhuma transação encontrada.</p>;
  return <div className="gd-table-scroll">
    <table>
      <thead><tr>
        <th scope="col">Data</th><th scope="col">Descrição</th><th scope="col" className={compact ? "gd-hide-sm" : ""}>Categoria</th>
        {!compact && <th scope="col" className="gd-hide-sm">Forma</th>}
        <th scope="col" className="gd-num">Valor</th><th scope="col"><span className="gd-sr">Ações</span></th>
      </tr></thead>
      <tbody>{txs.map(tx => <tr key={tx.id}>
        <td className="gd-nowrap">{dayMonth(tx.date)}</td>
        <td className="gd-desc">{tx.description}</td>
        <td className={compact ? "gd-hide-sm" : ""}><CategoryTag id={tx.category} /></td>
        {!compact && <td className="gd-hide-sm gd-nowrap">{tx.method}</td>}
        <td className="gd-num"><span className="gd-amount" data-type={tx.type}>{tx.type === "income" ? "+ " : "− "}{brl(tx.amount)}</span>
          {tx.currency && tx.originalAmount ? <span className="gd-fx-tag">{money(tx.originalAmount, tx.currency)}</span> : null}</td>
        <td><button type="button" className="gd-mini" aria-label={`Editar ${tx.description}`} onClick={() => edit(tx)}><Pencil aria-hidden="true" /></button></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

/* ───────────────────────── Views ───────────────────────── */

type View = "overview" | "transacoes" | "orcamentos" | "relatorios" | "investimentos" | "cambio";

type ViewProps = {
  month: string;
  stats: (key: string) => MonthStats;
  budgets: Budgets;
  edit: (tx: Transaction) => void;
  addTx: () => void;
  open: (view: View) => void;
};

function budgetState(spent: number, limit: number) {
  if (!limit) return spent > 0 ? "over" : "ok";
  const r = spent / limit;
  return r > 1 ? "over" : r >= .8 ? "near" : "ok";
}
const stateColor = { over: "var(--gd-coral)", near: "var(--gd-ochre)", ok: "var(--gd-accent)" };

function OverviewView({ month, stats, budgets, edit, open }: ViewProps) {
  const cur = stats(month), prev = stats(shiftMonth(month, -1));
  const balance = cur.income - cur.expense;
  const savings = cur.income ? balance / cur.income * 100 : 0;
  const last6 = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map(key => ({ key, ...stats(key) }));
  const topBudgets = expenseCategories
    .map(c => ({ c, spent: cur.byCat[c.id] ?? 0, limit: budgets[c.id] ?? 0 }))
    .filter(b => b.limit > 0 || b.spent > 0)
    .sort((a, b) => (b.limit ? b.spent / b.limit : 9) - (a.limit ? a.spent / a.limit : 9))
    .slice(0, 5);
  return <div className="gd-stack-v">
    <div className="gd-metric-grid">
      <Metric title="Saldo do mês" icon={<Wallet />} value={balance} tone="accent" change={pctChange(balance, prev.income - prev.expense)} />
      <Metric title="Receitas" icon={<ArrowUpRight />} value={cur.income} change={pctChange(cur.income, prev.income)} />
      <Metric title="Despesas" icon={<ArrowDownRight />} value={cur.expense} change={pctChange(cur.expense, prev.expense)} changeGood={false} />
      <Metric title="Taxa de poupança" icon={<PiggyBank />} value={savings} format="percent" detail="da renda guardada" />
    </div>
    <div className="gd-grid-2">
      <Panel title="Receitas x despesas" subtitle="Últimos 6 meses" className="gd-panel-fill">
        <MonthBars items={last6} />
      </Panel>
      <Panel title="Gastos por categoria" subtitle={monthLong(month)}>
        <CategoryDonut byCat={cur.byCat} />
      </Panel>
    </div>
    <div className="gd-grid-2b">
      <Panel title="Últimas transações" action={<button type="button" className="gd-link" onClick={() => open("transacoes")}>Ver todas <ChevronRight aria-hidden="true" /></button>}>
        <TxTable txs={cur.txs.slice(0, 7)} edit={edit} compact />
      </Panel>
      <Panel title="Orçamento do mês" subtitle="Categorias mais perto do limite"
        action={<button type="button" className="gd-link" onClick={() => open("orcamentos")}>Ajustar <ChevronRight aria-hidden="true" /></button>}>
        <div className="gd-compact-budgets">
          {topBudgets.map(({ c, spent, limit }) => {
            const st = budgetState(spent, limit);
            return <div key={c.id}>
              <p><span className="gd-tag"><i className="gd-dot" style={{ "--gd-series": c.color } as CSSProperties} aria-hidden="true" />{c.label}</span>
                <span>{brlRound(spent)} de {brlRound(limit)}</span></p>
              <span className="gd-track" role="meter" aria-label={`${c.label}: ${brl(spent)} de ${brl(limit)}`} aria-valuenow={spent} aria-valuemin={0} aria-valuemax={limit || spent}>
                <i className="gd-fill" style={{ width: `${Math.min(100, limit ? spent / limit * 100 : 100)}%`, "--gd-series": stateColor[st] } as CSSProperties} />
              </span>
            </div>;
          })}
        </div>
      </Panel>
    </div>
  </div>;
}

function TransactionsView({ month, stats, edit }: ViewProps) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<"all" | TxType>("all");
  const [category, setCategory] = useState("all");
  const cur = stats(month);
  const q = query.trim().toLowerCase();
  const rows = cur.txs.filter(tx => (type === "all" || tx.type === type) && (category === "all" || tx.category === category)
    && (!q || `${tx.description} ${categoryById(tx.category).label} ${tx.method}`.toLowerCase().includes(q)));
  const inc = rows.filter(t => t.type === "income").reduce((s, t) => s + t.amount, 0);
  const exp = rows.filter(t => t.type === "expense").reduce((s, t) => s + t.amount, 0);
  const cats = type === "income" ? incomeCategories : type === "expense" ? expenseCategories : [...expenseCategories, ...incomeCategories];
  return <Panel title={`${rows.length} ${rows.length === 1 ? "transação" : "transações"}`} subtitle={monthLong(month)} action={
    <div className="gd-table-tools">
      <label className="gd-search"><Search aria-hidden="true" /><input type="search" placeholder="Buscar" aria-label="Buscar transações" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label className="gd-filter"><Filter aria-hidden="true" /><select aria-label="Tipo" value={type} onChange={e => { setType(e.target.value as "all" | TxType); setCategory("all"); }}>
        <option value="all">Todos os tipos</option><option value="expense">Despesas</option><option value="income">Receitas</option>
      </select></label>
      <label className="gd-filter"><select aria-label="Categoria" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="all">Todas as categorias</option>{cats.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select></label>
    </div>}>
    <TxTable txs={rows} edit={edit} />
    {rows.length > 0 && <div className="gd-table-foot">
      <span>Receitas <b>{brl(inc)}</b></span><span>Despesas <b>{brl(exp)}</b></span><span>Saldo <b>{brl(inc - exp)}</b></span>
    </div>}
  </Panel>;
}

function BudgetsView({ month, stats, budgets, saveBudgets }: ViewProps & { saveBudgets: (b: Budgets) => Promise<boolean> }) {
  const cur = stats(month);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const valueOf = (id: string) => draft[id] !== undefined ? parseAmount(draft[id]) : budgets[id] ?? 0;
  const dirty = Object.keys(draft).some(id => { const v = parseAmount(draft[id]); return Number.isFinite(v) && v !== (budgets[id] ?? 0); });
  const invalid = Object.values(draft).some(s => s.trim() !== "" && (!Number.isFinite(parseAmount(s)) || parseAmount(s) < 0));
  const totalLimit = expenseCategories.reduce((s, c) => s + (budgets[c.id] ?? 0), 0);
  const over = expenseCategories.filter(c => budgetState(cur.byCat[c.id] ?? 0, budgets[c.id] ?? 0) === "over").length;
  const rows = expenseCategories.map(c => ({ c, spent: cur.byCat[c.id] ?? 0, limit: budgets[c.id] ?? 0 }));
  const save = async () => {
    const next: Budgets = { ...budgets };
    for (const [id, s] of Object.entries(draft)) { const v = s.trim() === "" ? 0 : parseAmount(s); if (Number.isFinite(v) && v >= 0) next[id] = Math.round(v * 100) / 100; }
    setSaving(true);
    if (await saveBudgets(next)) setDraft({});
    setSaving(false);
  };
  return <div className="gd-stack-v">
    <div className="gd-metric-grid">
      <Metric title="Orçamento total" icon={<Target />} value={totalLimit} tone="accent" detail="limite mensal somado" />
      <Metric title="Gasto no mês" icon={<ArrowDownRight />} value={cur.expense} detail={totalLimit ? `${Math.round(cur.expense / totalLimit * 100)}% do orçamento` : "sem orçamento"} />
      <Metric title="Disponível" icon={<Wallet />} value={totalLimit - cur.expense} detail="até o fim do mês" />
      <Metric title="Acima do limite" icon={<AlertTriangle />} value={over} format="number" detail={over === 1 ? "categoria" : "categorias"} />
    </div>
    <Panel title="Limites por categoria" subtitle="Edite o valor e salve. Deixe 0 para não acompanhar a categoria."
      action={<button type="button" className="gd-primary" disabled={!dirty || invalid || saving} onClick={save} style={{ opacity: !dirty || invalid ? .5 : 1 }}>{saving ? "Salvando…" : "Salvar limites"}</button>}>
      <div className="gd-budget-list">
        {rows.map(({ c, spent, limit }) => {
          const st = budgetState(spent, limit);
          const left = limit - spent;
          const draftVal = draft[c.id];
          const bad = draftVal !== undefined && draftVal.trim() !== "" && (!Number.isFinite(parseAmount(draftVal)) || parseAmount(draftVal) < 0);
          return <div className="gd-budget-row" key={c.id}>
            <span className="gd-tag"><i className="gd-dot" style={{ "--gd-series": c.color } as CSSProperties} aria-hidden="true" />{c.label}</span>
            <span className="gd-track" aria-hidden="true"><i className="gd-fill" style={{ width: `${Math.min(100, limit ? spent / limit * 100 : spent ? 100 : 0)}%`, "--gd-series": stateColor[st] } as CSSProperties} /></span>
            <div className="gd-budget-nums"><b>{brl(spent)}</b> de {brl(valueOf(c.id) || 0)}
              <small data-state={st}>{!limit ? (spent ? "Sem limite definido" : "Não acompanhado") : left >= 0 ? `Restam ${brl(left)}` : `${brl(-left)} acima`}</small></div>
            <label className="gd-money-input"><span>R$</span>
              <input inputMode="decimal" aria-label={`Limite de ${c.label}`} aria-invalid={bad}
                value={draftVal ?? (limit ? limit.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) : "")} placeholder="0"
                onChange={e => setDraft(d => ({ ...d, [c.id]: e.target.value }))} /></label>
          </div>;
        })}
      </div>
      {invalid && <p className="gd-error" role="alert">Use apenas números positivos, como 1500 ou 1.500,50.</p>}
    </Panel>
  </div>;
}

function ReportsView({ month, stats }: ViewProps) {
  const keys = Array.from({ length: 12 }, (_, i) => shiftMonth(month, i - 11));
  const months = keys.map(stats);
  const withData = months.filter(m => m.txs.length);
  const avgExp = withData.length ? withData.reduce((s, m) => s + m.expense, 0) / withData.length : 0;
  const avgInc = withData.length ? withData.reduce((s, m) => s + m.income, 0) / withData.length : 0;
  const cur = stats(month), prev = stats(shiftMonth(month, -1));
  const biggest = cur.txs.filter(t => t.type === "expense").sort((a, b) => b.amount - a.amount);
  const today = todayISO();
  const elapsed = month === monthKey(today) ? Number(today.slice(8, 10)) : daysInMonth(month);
  const ranking = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1]);
  const maxCat = ranking[0]?.[1] ?? 1;
  return <div className="gd-stack-v">
    <div className="gd-metric-grid">
      <Metric title="Média de gastos" icon={<ArrowDownRight />} value={avgExp} tone="accent" detail={`por mês, ${withData.length} ${withData.length === 1 ? "mês" : "meses"} com dados`} />
      <Metric title="Média de receitas" icon={<ArrowUpRight />} value={avgInc} detail={`por mês, ${withData.length} ${withData.length === 1 ? "mês" : "meses"} com dados`} />
      <Metric title="Gasto médio por dia" icon={<TrendingUp />} value={cur.expense / Math.max(1, elapsed)} detail={`em ${elapsed} ${elapsed === 1 ? "dia" : "dias"}`} />
      <Metric title="Maior despesa" icon={<AlertTriangle />} value={biggest[0]?.amount ?? 0} detail={biggest[0]?.description ?? "nenhuma no mês"} />
    </div>
    <div className="gd-grid-2">
      <Panel title="Evolução de receitas e despesas" subtitle="Últimos 12 meses"
        action={<div className="gd-legend"><span><i data-tone="accent" aria-hidden="true" />Receitas</span><span><i data-tone="coral" aria-hidden="true" />Despesas</span></div>}>
        <LineChart keys={keys} income={months.map(m => m.income)} expense={months.map(m => m.expense)} />
      </Panel>
      <Panel title="Maiores despesas" subtitle={monthLong(month)}>
        {biggest.length ? <div className="gd-compact-budgets">{biggest.slice(0, 6).map(t => <div key={t.id}>
          <p><span>{t.description} <span style={{ color: "var(--gd-muted)" }}>· {dayMonth(t.date)}</span></span><b>{brl(t.amount)}</b></p>
          <span className="gd-track" aria-hidden="true"><i className="gd-fill" style={{ width: `${t.amount / biggest[0].amount * 100}%`, "--gd-series": categoryById(t.category).color } as CSSProperties} /></span>
        </div>)}</div> : <p className="gd-empty">Nenhuma despesa neste mês.</p>}
      </Panel>
    </div>
    <Panel title="Categorias no mês" subtitle="Comparado com o mês anterior">
      {ranking.length ? <div className="gd-rank">{ranking.map(([id, v]) => {
        const ch = pctChange(v, prev.byCat[id] ?? 0);
        return <div className="gd-rank-row" key={id}>
          <CategoryTag id={id} />
          <span className="gd-track" aria-hidden="true"><i className="gd-fill" style={{ width: `${v / maxCat * 100}%`, "--gd-series": categoryById(id).color } as CSSProperties} /></span>
          <strong>{brl(v)}</strong>
          {ch === null ? <span className="gd-delta" data-bad="true">novo</span>
            : <span className="gd-delta" data-bad={ch > 0}>{ch < 0 ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}{signed(ch)}</span>}
        </div>;
      })}</div> : <p className="gd-empty">Nenhuma despesa neste mês.</p>}
    </Panel>
  </div>;
}

/* ───────────────────────── Dialogs ───────────────────────── */

export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, []);
  return <dialog className="gd-dialog" ref={ref} aria-labelledby={label} onClose={close}
    onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
    <section className="gd-dialog-inner">
      <header><h2 id={label}>{title}</h2><button type="button" className="gd-icon-button" aria-label="Fechar" onClick={() => ref.current?.close()}><X aria-hidden="true" /></button></header>
      {children}
    </section>
  </dialog>;
}

function TxDialog({ tx, prefill, presetType, market, settings, close, save, remove }: {
  tx?: Transaction; prefill?: Partial<Transaction>; presetType?: TxType; market: Market; settings: Settings; close: () => void;
  save: (tx: Transaction) => Promise<boolean>; remove: (id: string) => Promise<boolean>;
}) {
  const init = tx ?? prefill;
  const [type, setType] = useState<TxType>(init?.type ?? presetType ?? "expense");
  const [amount, setAmount] = useState(init?.amount ? init.amount.toFixed(2).replace(".", ",") : "");
  const [description, setDescription] = useState(init?.description ?? "");
  const [category, setCategory] = useState(init?.category ?? (presetType === "income" ? "salario" : init?.currency ? "compras" : "alimentacao"));
  const [date, setDate] = useState(init?.date ?? todayISO());
  const [method, setMethod] = useState(init?.method ?? "Pix");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fx = useForeignInput(init, market, settings);
  const foreign = fx.currency !== "BRL";
  const cats = type === "income" ? incomeCategories : expenseCategories;
  const ref = useRef<HTMLDivElement>(null);
  const closeDialog = () => ref.current?.closest("dialog")?.close();

  const switchType = (t: TxType) => {
    setType(t);
    if (!(t === "income" ? incomeCategories : expenseCategories).some(c => c.id === category)) setCategory(t === "income" ? "salario" : "alimentacao");
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = foreign ? fx.brlAmount ?? NaN : parseAmount(amount);
    if (foreign && !(fx.o > 0)) return setError(`Informe o valor em ${fx.currency}, como 49,90.`);
    if (foreign && !(fx.r > 0)) return setError("Informe a cotação usada (R$ por unidade).");
    if (!Number.isFinite(value) || value <= 0) return setError("Informe um valor maior que zero, como 45,90.");
    if (!description.trim()) return setError("Escreva uma descrição curta.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError("Escolha uma data válida.");
    setBusy(true);
    const base: Transaction = { id: tx?.id ?? newId(), type, amount: Math.round(value * 100) / 100, description: description.trim().slice(0, 120), category, date, method };
    const ok = await save(foreign ? { ...base, currency: fx.currency as Transaction["currency"], originalAmount: Math.round(fx.o * 100) / 100, fxRate: fx.r } : base);
    setBusy(false);
    if (ok) closeDialog(); else setError("Não foi possível salvar. Tente de novo.");
  };
  const doDelete = async () => {
    if (!tx) return;
    setBusy(true);
    const ok = await remove(tx.id);
    setBusy(false);
    if (ok) closeDialog(); else setError("Não foi possível excluir. Tente de novo.");
  };
  const live = foreign ? market.rate(fx.currency) : undefined;

  return <Dialog title={tx ? "Editar transação" : "Nova transação"} close={close}>
    <div ref={ref}>
      <form className="gd-form" onSubmit={submit} noValidate>
        <div className="gd-seg" data-full role="group" aria-label="Tipo">
          <button type="button" aria-pressed={type === "expense"} onClick={() => switchType("expense")}>Despesa</button>
          <button type="button" aria-pressed={type === "income"} onClick={() => switchType("income")}>Receita</button>
        </div>
        <div className="gd-seg" data-full role="group" aria-label="Moeda">
          {(["BRL", "USD", "EUR"] as const).map(c => <button type="button" key={c} aria-pressed={fx.currency === c} onClick={() => { fx.switchTo(c); setError(""); }}>
            {c === "BRL" ? "R$ Real" : c === "USD" ? "US$ Dólar" : "€ Euro"}</button>)}
        </div>
        {foreign ? <>
          <div className="gd-form-row">
            <label className="gd-field"><span>Valor em {fx.currency}</span>
              <input id="gd-tx-original" className="gd-input gd-amount-input" inputMode="decimal" placeholder="0,00" data-autofocus value={fx.original}
                onChange={e => { fx.setOriginal(e.target.value); setError(""); }} /></label>
            <label className="gd-field"><span>Cotação final (R$)</span>
              <input id="gd-tx-rate" className="gd-input gd-amount-input" inputMode="decimal" placeholder="0,0000" value={fx.rate}
                onChange={e => { fx.setRate(e.target.value); setError(""); }} /></label>
          </div>
          <p className="gd-note" aria-live="polite"><span>{fx.brlAmount !== undefined ? <>Vai ficar <b>{brl(fx.brlAmount)}</b> na sua conta. </> : null}
            {live ? `Comercial agora: ${rateFmt(live)} + spread ${String(settings.spread).replace(".", ",")}% + IOF ${String(settings.iof).replace(".", ",")}%.` : "Aguardando a cotação ao vivo; você pode digitar a cotação da fatura."}</span></p>
        </> : <label className="gd-field"><span>Valor (R$)</span>
          <input id="gd-tx-amount" className="gd-input gd-amount-input" inputMode="decimal" placeholder="0,00" data-autofocus value={amount}
            aria-invalid={!!error && !(parseAmount(amount) > 0)} onChange={e => { setAmount(e.target.value); setError(""); }} /></label>}
        <label className="gd-field"><span>Descrição</span>
          <input id="gd-tx-description" className="gd-input" placeholder={type === "income" ? "Ex.: Salário" : foreign ? "Ex.: Amazon US" : "Ex.: Mercado"} maxLength={120} value={description}
            onChange={e => { setDescription(e.target.value); setError(""); }} /></label>
        <div className="gd-form-row">
          <label className="gd-field"><span>Categoria</span>
            <select id="gd-tx-category" className="gd-input" value={category} onChange={e => setCategory(e.target.value)}>
              {cats.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select></label>
          <label className="gd-field"><span>Data</span>
            <input id="gd-tx-date" className="gd-input" type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        </div>
        <label className="gd-field"><span>Forma de pagamento</span>
          <select id="gd-tx-method" className="gd-input" value={method} onChange={e => setMethod(e.target.value)}>
            {paymentMethods.map(m => <option key={m}>{m}</option>)}
          </select></label>
        {error && <p className="gd-error" role="alert">{error}</p>}
        <div className="gd-form-actions">
          {tx && (confirmDelete
            ? <button type="button" className="gd-danger" disabled={busy} onClick={doDelete}><Trash2 aria-hidden="true" />Confirmar exclusão</button>
            : <button type="button" className="gd-danger" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" />Excluir</button>)}
          <div>
            <button type="button" className="gd-secondary" onClick={closeDialog}>Cancelar</button>
            <button type="submit" className="gd-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
          </div>
        </div>
      </form>
    </div>
  </Dialog>;
}

function ConfirmDialog({ title, text, confirm, danger, close, run }: { title: string; text: string; confirm: string; danger?: boolean; close: () => void; run: () => Promise<boolean> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const closeDialog = () => ref.current?.closest("dialog")?.close();
  return <Dialog title={title} close={close}>
    <div ref={ref} className="gd-form">
      <p>{text}</p>
      <div className="gd-form-actions"><div>
        <button type="button" className="gd-secondary" data-autofocus onClick={closeDialog}>Cancelar</button>
        <button type="button" className={danger ? "gd-danger" : "gd-primary"} disabled={busy}
          onClick={async () => { setBusy(true); const ok = await run(); setBusy(false); if (ok) closeDialog(); }}>{busy ? "Aguarde…" : confirm}</button>
      </div></div>
    </div>
  </Dialog>;
}

/* ───────────────────────── Navigation ───────────────────────── */

const views = [
  { id: "overview", label: "Visão geral", short: "Início", icon: LayoutDashboard, description: "Seu mês em um olhar: saldo, gastos e orçamento." },
  { id: "transacoes", label: "Transações", short: "Transações", icon: ArrowLeftRight, description: "Tudo o que entrou e saiu, com busca e filtros." },
  { id: "orcamentos", label: "Orçamentos", short: "Orçamentos", icon: Target, description: "Defina limites por categoria e acompanhe o quanto falta." },
  { id: "relatorios", label: "Relatórios", short: "Relatórios", icon: TrendingUp, description: "Tendências dos últimos meses e onde o dinheiro vai." },
  { id: "investimentos", label: "Bolsa", short: "Bolsa", icon: ChartCandlestick, description: "Sua carteira a preço de mercado e a B3 ao vivo." },
  { id: "cambio", label: "Câmbio", short: "Câmbio", icon: DollarSign, description: "Dólar, euro e cripto ao vivo, conversor e gastos no exterior." },
] as const;
const routeOrder: View[] = views.map(v => v.id);
function routeFromHash(): View {
  if (typeof location === "undefined") return "overview";
  const id = location.hash.slice(1);
  return routeOrder.find(v => v === id) ?? "overview";
}

function Dock({ active, side = false, select }: { active: View; side?: boolean; select: (v: View) => void }) {
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const container = nav.current, indicator = marker.current;
    if (!container || !indicator) return;
    const adjust = () => {
      const current = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current) return;
      indicator.style.width = `${current.offsetWidth}px`;
      indicator.style.height = `${current.offsetHeight}px`;
      indicator.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`;
      indicator.dataset.ready = "true";
    };
    const observer = new ResizeObserver(adjust);
    observer.observe(container);
    container.querySelectorAll("a").forEach(link => observer.observe(link));
    adjust();
    return () => observer.disconnect();
  }, [active]);
  const onSelect = (e: MouseEvent<HTMLAnchorElement>, id: View) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    select(id);
  };
  return <nav ref={nav} className={side ? "gd-dock gd-dock-side" : "gd-dock gd-dock-bottom"} aria-label={side ? "Atalhos" : "Seções"}>
    <span ref={marker} className="gd-dock-indicator" aria-hidden="true" />
    {views.map(({ id, label, short, icon: Icon }) => (
      <a href={`#${id}`} key={id} aria-label={label} aria-current={active === id ? "page" : undefined} onClick={e => onSelect(e, id)}>
        <Icon aria-hidden="true" />
        <span className="gd-dock-text" aria-hidden="true">{label}</span>
        <span className="gd-dock-short" aria-hidden="true">{short}</span>
        {side && <span className="gd-dock-tip" aria-hidden="true">{label}</span>}
      </a>
    ))}
  </nav>;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    addEventListener("online", update);
    addEventListener("offline", update);
    return () => { removeEventListener("online", update); removeEventListener("offline", update); };
  }, []);
  return online;
}

function DefaultLogo() {
  return <svg viewBox="0 0 28 28" fill="none"><path d="M7 5h3.7v7.4L17.3 5H22l-7.1 7.7L22.4 23h-4.6l-5.5-7.6-1.6 1.7V23H7V5Z" fill="currentColor" /></svg>;
}

gsap.registerPlugin(useGSAP);

type Modal = { kind: "tx"; tx?: Transaction; prefill?: Partial<Transaction>; presetType?: TxType } | { kind: "holding"; holding?: Holding; ticker?: string } | { kind: "settings" } | { kind: "alerts" } | { kind: "clear" } | { kind: "sample" } | { kind: "restore"; data: FinanceData } | null;

const statusText: Record<StoreStatus, string> = {
  loading: "Carregando seus dados…",
  ready: "",
  stale: "Sem conexão com o armazenamento: as mudanças podem não ser salvas",
  error: "Não foi possível acessar seus dados",
  readonly: "Somente leitura: você não pode salvar aqui",
};

/* ───────────────────────── Main ───────────────────────── */

function FinanceDashboard({
  store: storeProp,
  workspaceName = "KTmorgan",
  workspaceLabel = "Finanças pessoais",
  logo,
  backgroundImage = studioPhoto,
  backgroundCredit = backgroundImage === studioPhoto ? { label: "Foto: GoodLifeConstruction", href: "https://unsplash.com/photos/e0oJLc5FYsg" } : undefined,
  panelFrost = 12,
  initialTheme = "light",
  colors,
  demo = false,
  demoHref,
  exitDemoHref,
}: FinanceDashboardProps = {}) {
  const store = useMemo(() => storeProp ?? createLocalStore(), [storeProp]);
  const [data, setData] = useState<FinanceData>({ transactions: [], budgets: {}, holdings: [], settings: { ...defaultSettings } });
  const [status, setStatus] = useState<StoreStatus>("loading");
  const [view, setView] = useState<View>("overview");
  const [active, setActive] = useState<View>("overview");
  const currentMonth = monthKey(todayISO());
  const [month, setMonth] = useState(currentMonth);
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => setTheme(initialTheme), [initialTheme]);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pending = useRef<View>("overview");
  const exit = useRef<gsap.core.Tween | null>(null);
  const reduced = useReducedMotion();
  const online = useOnline();
  const fileInput = useRef<HTMLInputElement>(null);
  const { contextSafe } = useGSAP({ scope: root });
  const stats = useStats(data.transactions);
  const loading = status === "loading";
  const market = useMarket(data.holdings, data.settings.brapiToken, view === "investimentos");

  useEffect(() => store.subscribe(setData, setStatus), [store]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  const changeView = contextSafe((next: View) => {
    if (pending.current === next) return;
    pending.current = next;
    setActive(next);
    exit.current?.kill();
    if (reduced || !content.current) { setView(next); return; }
    exit.current = gsap.to(content.current, { opacity: 0, filter: "blur(8px)", duration: .14, ease: "power1.in", onComplete: () => setView(next) });
  });

  function selectView(next: View) {
    if (location.hash !== `#${next}`) history.pushState(null, "", `#${next}`);
    changeView(next);
  }

  useEffect(() => {
    changeView(routeFromHash());
    const restore = () => changeView(routeFromHash());
    addEventListener("popstate", restore);
    addEventListener("hashchange", restore);
    return () => { removeEventListener("popstate", restore); removeEventListener("hashchange", restore); };
  }, [changeView]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || modal || target.closest("input, select, textarea")) return;
      e.preventDefault();
      setModal({ kind: "tx" });
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [modal]);

  useEffect(() => {
    scrollArea.current?.scrollTo({ top: 0 });
    if (root.current && root.current.getBoundingClientRect().top < -20) root.current.scrollIntoView({ block: "start" });
  }, [view]);

  useGSAP(() => {
    const layer = content.current;
    if (!layer) return;
    gsap.set(layer, { clearProps: "opacity,filter" });
    if (reduced || loading) return;
    const counts = layer.querySelectorAll<HTMLElement>("[data-gd-count]");
    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
    tl.fromTo(layer, { opacity: .55, filter: "blur(5px)" }, { opacity: 1, filter: "blur(0px)", clearProps: "opacity,filter", duration: .32 }, 0);
    tl.from("[data-gd-enter]", { y: 18, opacity: 0, stagger: .045, duration: .5, clearProps: "transform,opacity" }, .035);
    const bars = layer.querySelectorAll(".gd-bar");
    const line = layer.querySelector(".gd-line-reveal");
    const ring = layer.querySelector(".gd-donut-draw");
    const meters = layer.querySelectorAll(".gd-fill");
    if (bars.length) tl.from(bars, { scaleY: 0, stagger: .02, duration: .46, clearProps: "transform" }, .17);
    if (line) tl.fromTo(line, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: .74, clearProps: "clipPath" }, .14);
    if (ring) tl.fromTo(ring, { attr: { "stroke-dasharray": "0 100" } }, { attr: { "stroke-dasharray": "100 0" }, duration: .76 }, .16);
    if (meters.length) tl.from(meters, { scaleX: 0, duration: .58, stagger: .03, clearProps: "transform" }, .18);
    counts.forEach((el, i) => {
      const value = Number(el.dataset.gdCount);
      const format = formatCount[el.dataset.format as CountFormat];
      const counter = { value: 0 };
      tl.to(counter, { value, duration: .75, onUpdate: () => { el.textContent = format(counter.value); } }, .09 + i * .02);
    });
  }, { scope: content, dependencies: [view, month, reduced, loading], revertOnUpdate: true });

  /* Actions */
  const guard = async (fn: () => Promise<void>, okText: string) => {
    try { await fn(); setNotice(okText); return true; }
    catch (err) {
      const code = (err as { code?: string })?.code;
      setNotice(code === "quota_exceeded" ? "O armazenamento está cheio. Apague transações antigas para continuar."
        : code === "invalid_argument" ? "Você não tem permissão para salvar aqui." : "Não foi possível salvar. Tente de novo.");
      if (code === "invalid_argument") setStatus("readonly");
      return false;
    }
  };
  const saveTx = (tx: Transaction) => guard(() => store.upsertTransaction(tx), "Transação salva").then(ok => {
    if (ok && monthKey(tx.date) !== month) setMonth(monthKey(tx.date) > currentMonth ? currentMonth : monthKey(tx.date));
    return ok;
  });
  const removeTx = (id: string) => guard(() => store.deleteTransaction(id), "Transação excluída");
  const saveBudgets = (b: Budgets) => guard(() => store.saveBudgets(b), "Limites salvos");
  const loadSample = () => guard(() => store.replaceAll(demo ? sampleData() : { ...sampleData(), budgets: data.budgets }), demo ? "Exemplo restaurado" : "Exemplo carregado").then(ok => { if (ok) setMonth(currentMonth); return ok; });
  const clearAll = () => guard(() => store.replaceAll({ ...data, transactions: [] }), "Transações apagadas");
  const saveMeta = (meta: FinanceMeta, okText = "Salvo") => guard(() => store.saveMeta(meta), okText);
  const saveHolding = (h: Holding) => saveMeta({ holdings: [...data.holdings.filter(x => x.id !== h.id), h], settings: data.settings }, `${h.ticker} salvo na carteira`);
  const removeHolding = (id: string) => saveMeta({ holdings: data.holdings.filter(x => x.id !== id), settings: data.settings }, "Ativo removido");
  const saveSettings = (settings: Settings) => saveMeta({ holdings: data.holdings, settings }, "Patrimônio atualizado");

  const exportCsv = async () => {
    const rows = stats(month).txs;
    const cell = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
    const csv = [["Data", "Descrição", "Categoria", "Tipo", "Forma de pagamento", "Valor"].map(cell).join(";"),
      ...rows.map(t => [t.date.split("-").reverse().join("/"), t.description, categoryById(t.category).label, t.type === "income" ? "Receita" : "Despesa",
        t.method, (t.type === "income" ? t.amount : -t.amount).toFixed(2).replace(".", ",")].map(cell).join(";"))].join("\r\n");
    try { await store.saveFile?.(`${workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${month}.csv`, csv); }
    catch (err) { if ((err as { code?: string })?.code !== "declined") setNotice("Não foi possível baixar o arquivo aqui."); }
  };

  const exportBackup = async () => {
    try { await store.saveFile?.(`${workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-backup-${todayISO()}.json`, JSON.stringify({ app: "ktmorgan", version: 1, ...data }, null, 1)); setNotice("Backup salvo"); }
    catch (err) { if ((err as { code?: string })?.code !== "declined") setNotice("Não foi possível salvar o backup aqui."); }
  };
  const readBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const txs = Array.isArray(parsed?.transactions) ? parsed.transactions.filter(isTx) : [];
      if (!txs.length && !parsed?.budgets) throw new Error("empty");
      setModal({ kind: "restore", data: { transactions: txs, budgets: { ...data.budgets, ...(parsed.budgets ?? {}) },
        holdings: Array.isArray(parsed.holdings) ? parsed.holdings.filter(isHolding) : data.holdings,
        settings: parsed.settings ? sanitizeSettings({ ...parsed.settings, brapiToken: data.settings.brapiToken }) : data.settings } });
    } catch { setNotice("Esse arquivo não é um backup válido do KTmorgan."); }
    if (fileInput.current) fileInput.current.value = "";
  };
  const restore = (next: FinanceData) => guard(() => store.replaceAll(next), "Backup restaurado");

  const alerts = expenseCategories
    .map(c => ({ c, spent: stats(currentMonth).byCat[c.id] ?? 0, limit: data.budgets[c.id] ?? 0 }))
    .filter(a => a.limit > 0 && a.spent / a.limit >= .8)
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);

  const current = views.find(v => v.id === view)!;
  const isEmpty = !loading && data.transactions.length === 0 && view !== "investimentos" && view !== "cambio";
  const canWrite = status !== "readonly" && status !== "error";
  const edit = (tx: Transaction) => setModal({ kind: "tx", tx });
  const addTx = () => setModal({ kind: "tx" });
  const viewProps: ViewProps = { month, stats, budgets: data.budgets, edit, addTx, open: selectView };
  const rootStyle = { "--gd-panel-frost": Math.max(0, Math.min(36, panelFrost)) + "px", ...paletteStyle(colors, theme) } as CSSProperties;

  return <div className="gd-app" data-theme={theme} ref={root} style={rootStyle}>
    <style>{styles + marketStyles}</style>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="gd-background" src={backgroundImage} alt="" aria-hidden="true" />
    <div className="gd-surround">
      <header className="gd-top">
        <div className="gd-brand"><span className="gd-logo" aria-hidden="true">{logo ?? <DefaultLogo />}</span>
          <div><strong>{workspaceName}</strong><small>{workspaceLabel}</small></div></div>
        <button type="button" className="gd-ask" onClick={addTx} disabled={!canWrite}>
          <span className="gd-add-orb" aria-hidden="true"><Plus /></span><span>Registrar gasto ou receita</span><kbd aria-hidden="true">N</kbd>
        </button>
        <div className="gd-top-actions">
          <button type="button" className="gd-icon-button" title={theme === "light" ? "Tema escuro" : "Tema claro"}
            aria-label={theme === "light" ? "Mudar para tema escuro" : "Mudar para tema claro"} onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
            {theme === "light" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
          <button type="button" className="gd-icon-button gd-notices" aria-label={`Alertas de orçamento${alerts.length ? `: ${alerts.length}` : ""}`} onClick={() => setModal({ kind: "alerts" })}>
            <Bell aria-hidden="true" />{alerts.length > 0 && <i aria-hidden="true" />}
          </button>
        </div>
      </header>

      <div className="gd-stage-wrap">
        <Dock active={active} side select={selectView} />
        <main className="gd-stage">
          <div className="gd-stage-scroll" ref={scrollArea}>
            {demo && <div className="gd-demo-bar" role="note">
              <span><b>Conta de exemplo.</b> Dados fictícios de 12 meses, salvos só neste navegador. Pode mexer à vontade.</span>
              <span className="gd-demo-actions">
                <button type="button" className="gd-link" onClick={() => setModal({ kind: "sample" })}>Restaurar exemplo</button>
                {exitDemoHref && <a className="gd-link" href={exitDemoHref}>Usar minha conta <ChevronRight aria-hidden="true" /></a>}
              </span>
            </div>}
            <header className="gd-view-head">
              <div><h1>{current.label}</h1><p>{current.description}</p></div>
              <div className="gd-view-actions">
                {view !== "investimentos" && view !== "cambio" && <MonthNav month={month} setMonth={setMonth} maxMonth={currentMonth} />}
                {view === "investimentos" && <button type="button" className="gd-secondary" onClick={() => setModal({ kind: "settings" })}><Settings2 aria-hidden="true" />Chave da brapi</button>}
                {view === "cambio" && <button type="button" className="gd-primary" onClick={() => setModal({ kind: "tx", prefill: { currency: "USD", type: "expense", method: "Cartão de crédito" } })} disabled={!canWrite}><Plus aria-hidden="true" />Gasto em dólar</button>}
                {view === "transacoes" && <>
                  <button type="button" className="gd-secondary" onClick={exportCsv} disabled={!stats(month).txs.length || !store.saveFile}><ArrowDownToLine aria-hidden="true" />Exportar CSV</button>
                  <button type="button" className="gd-primary" onClick={addTx} disabled={!canWrite}><Plus aria-hidden="true" />Nova transação</button>
                </>}
              </div>
            </header>
            <div className="gd-content" ref={content} key={view} data-view={view}>
              {loading ? <p className="gd-loading" role="status">Carregando seus dados…</p>
                : isEmpty && view !== "orcamentos" ? <section className="gd-panel gd-start" data-gd-enter>
                  <span className="gd-start-icon" aria-hidden="true"><Wallet /></span>
                  <div>
                    <h2>Comece registrando seus gastos</h2>
                    <p>Adicione o que você recebe e o que gasta. O {workspaceName} soma tudo por mês, mostra para onde o dinheiro vai e avisa quando uma categoria passa do limite.</p>
                    <div className="gd-start-actions">
                      <button type="button" className="gd-primary" onClick={addTx} disabled={!canWrite}><Plus aria-hidden="true" />Adicionar primeira transação</button>
                      {demoHref ? <a className="gd-secondary" href={demoHref}>Abrir conta de exemplo</a>
                        : <button type="button" className="gd-secondary" onClick={() => setModal({ kind: "sample" })} disabled={!canWrite}>{demo ? "Restaurar exemplo" : "Ver com dados de exemplo"}</button>}
                    </div>
                  </div>
                </section>
                : <>
                  {view === "overview" && <div className="gd-stack-v">
                    <NetWorthPanel data={data} market={market} open={selectView} editSettings={() => setModal({ kind: "settings" })} />
                    <OverviewView {...viewProps} />
                  </div>}
                  {view === "investimentos" && <InvestmentsView data={data} market={market} editHolding={h => setModal({ kind: "holding", holding: h })}
                    addHolding={ticker => setModal({ kind: "holding", ticker })} editSettings={() => setModal({ kind: "settings" })} />}
                  {view === "cambio" && <FxView data={data} market={market} saveMeta={m => saveMeta(m, "Salvo")} addForeignTx={prefill => setModal({ kind: "tx", prefill })} />}
                  {view === "transacoes" && <TransactionsView {...viewProps} />}
                  {view === "orcamentos" && <BudgetsView {...viewProps} saveBudgets={saveBudgets} />}
                  {view === "relatorios" && <ReportsView {...viewProps} />}
                </>}
            </div>
          </div>
        </main>
        <Dock active={active} select={selectView} />
      </div>

      <footer className="gd-footer">
        <div className="gd-footer-group">
          <span className="gd-pill" data-status={status} role="status"><i aria-hidden="true" />{statusText[status] || store.label}</span>
          {!loading && <span className="gd-pill">{int(data.transactions.length)} {data.transactions.length === 1 ? "transação" : "transações"}</span>}
          {!online && <span className="gd-pill" data-status="stale"><CloudOff aria-hidden="true" />Offline: tudo continua salvo neste aparelho</span>}
        </div>
        <div className="gd-footer-group">
          {canWrite && !loading && <>
            {demo ? <button type="button" className="gd-pill" onClick={() => setModal({ kind: "sample" })}>Restaurar exemplo</button>
              : demoHref ? <a className="gd-pill" href={demoHref}>Ver conta de exemplo<ArrowUpRight aria-hidden="true" /></a>
              : <button type="button" className="gd-pill" onClick={() => setModal({ kind: "sample" })}>Carregar exemplo</button>}
            {store.saveFile && data.transactions.length > 0 && <button type="button" className="gd-pill" onClick={exportBackup}><ArrowDownToLine aria-hidden="true" />Fazer backup</button>}
            <button type="button" className="gd-pill" onClick={() => fileInput.current?.click()}><ArrowUpFromLine aria-hidden="true" />Restaurar backup</button>
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={e => readBackup(e.target.files?.[0])} />
            {data.transactions.length > 0 && <button type="button" className="gd-pill" onClick={() => setModal({ kind: "clear" })}><Trash2 aria-hidden="true" />Apagar transações</button>}
          </>}
          {backgroundCredit && <a className="gd-pill" href={backgroundCredit.href} target="_blank" rel="noreferrer">{backgroundCredit.label}<ArrowUpRight aria-hidden="true" /></a>}
        </div>
      </footer>
    </div>

    {notice && <div className="gd-notice" role="status">{notice}</div>}

    {modal?.kind === "tx" && <TxDialog key={modal.tx?.id ?? "new"} tx={modal.tx} prefill={modal.prefill} presetType={modal.presetType} market={market} settings={data.settings}
      close={() => setModal(null)} save={saveTx} remove={removeTx} />}
    {modal?.kind === "holding" && <HoldingDialog key={modal.holding?.id ?? modal.ticker ?? "new"} holding={modal.holding} ticker={modal.ticker} market={market}
      close={() => setModal(null)} save={saveHolding} remove={removeHolding} />}
    {modal?.kind === "settings" && <SettingsDialog settings={data.settings} close={() => setModal(null)} save={saveSettings} />}
    {modal?.kind === "alerts" && <Dialog title="Alertas de orçamento" close={() => setModal(null)}>
      <div className="gd-quick-list">
        {alerts.map(({ c, spent, limit }) => <button type="button" key={c.id} onClick={() => { setModal(null); setMonth(currentMonth); selectView("orcamentos"); }}>
          <AlertTriangle aria-hidden="true" />
          <div><strong>{c.label}: {Math.round(spent / limit * 100)}% do limite</strong><small>{brl(spent)} gastos de {brl(limit)} em {monthLong(currentMonth)}</small></div>
          <ChevronRight aria-hidden="true" />
        </button>)}
        {alerts.length === 0 && <p className="gd-empty">Tudo dentro do orçamento neste mês.</p>}
      </div>
    </Dialog>}
    {modal?.kind === "sample" && (demo
      ? <ConfirmDialog title="Restaurar a conta de exemplo?" close={() => setModal(null)} confirm="Restaurar exemplo" run={loadSample}
        text="Desfaz tudo o que você mudou aqui e volta para os 12 meses de dados fictícios originais, com os limites de orçamento do exemplo." />
      : <ConfirmDialog title="Carregar dados de exemplo?" close={() => setModal(null)} confirm="Carregar exemplo" run={loadSample}
        text={data.transactions.length ? `Isso substitui suas ${int(data.transactions.length)} transações por 12 meses de dados fictícios. Seus limites de orçamento continuam.` : "Isso preenche 12 meses de dados fictícios para você explorar. Você pode apagar tudo depois."} />)}
    {modal?.kind === "restore" && <ConfirmDialog title="Restaurar backup?" close={() => setModal(null)} confirm="Restaurar" run={() => restore(modal.data)}
      text={`O backup tem ${int(modal.data.transactions.length)} transações. Elas vão substituir as ${int(data.transactions.length)} que estão aqui agora.`} />}
    {modal?.kind === "clear" && <ConfirmDialog title="Apagar todas as transações?" close={() => setModal(null)} confirm="Apagar tudo" danger run={clearAll}
      text={`As ${int(data.transactions.length)} transações serão apagadas e não dá para desfazer. Seus limites de orçamento continuam.`} />}
  </div>;
}

export { FinanceDashboard };
export default FinanceDashboard;
