"use client";
/* KTmorgan: net worth band, Bolsa (B3 portfolio + market) and Câmbio (currencies, converter, foreign spending). */
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ArrowDownRight, ArrowRightLeft, ArrowUpRight, ChartCandlestick, Coins, DollarSign, Info, Landmark, Pencil, Plus, RefreshCw, Search, Settings2, Trash2, Wallet } from "lucide-react";
import { newId, parseAmount, sanitizeSettings, todayISO, monthKey, shiftMonth, type FinanceData, type FinanceMeta, type ForeignCurrency, type Holding, type Settings, type Transaction } from "@/lib/finance";
import { fetchFxHistory, fetchStockHistory, fxNames, fxPairs, portfolioTotals, searchStocks, brapiFreeTickers, type HistoryRange, type Market, type StockQuote } from "@/lib/market";
import { Counter, Dialog, Metric, Panel, brl, brlRound, int, signed, curve } from "./finance-dashboard";

/* ───────── Styles ───────── */

export const marketStyles = `
.gd-net { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 18px 28px; align-items: center; padding: 18px 20px; }
.gd-net-label { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 780; color: var(--gd-muted); }
.gd-net-label svg { width: 15px; height: 15px; }
.gd-net-value { display: block; font-size: clamp(34px, 4.6vw, 60px); font-weight: 830; letter-spacing: -.07em; line-height: 1.02; margin-block: 6px 8px; white-space: nowrap; }
.gd-net-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; font-size: 11px; color: var(--gd-muted); }
.gd-net-sub b { color: var(--gd-ink); }
.gd-net-bar { display: flex; block-size: 12px; border-radius: 999px; overflow: hidden; background: var(--gd-track); gap: 2px; }
.gd-net-bar i { display: block; background: var(--gd-series); min-inline-size: 3px; transform-origin: left center; }
.gd-net-parts { display: grid; gap: 8px; margin-top: 12px; }
.gd-net-parts button { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; align-items: center; border: 0; background: transparent; padding: 4px 6px; border-radius: 8px; text-align: start; font-size: 12px; }
.gd-net-parts button:hover { background: var(--gd-inner); }
.gd-net-parts strong { font-weight: 830; white-space: nowrap; }
.gd-net-parts small { color: var(--gd-muted); font-size: 10.5px; display: block; }
.gd-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.gd-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border-radius: 999px; background: var(--gd-inner); border: 1px solid var(--gd-line); font-size: 11px; font-weight: 760; white-space: nowrap; }
.gd-chip b { font-weight: 850; }
.gd-up { color: var(--gd-accent); }
.gd-down { color: var(--gd-coral); }
.gd-market-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; color: var(--gd-muted); font-size: 11px; }
.gd-market-meta .gd-mini { inline-size: 30px; block-size: 30px; }
.gd-market-meta .gd-mini[data-spin="true"] svg { animation: gd-spin 1s linear infinite; }
@keyframes gd-spin { to { rotate: 360deg; } }
.gd-asset { display: flex; align-items: center; gap: 9px; min-inline-size: 0; }
.gd-asset img, .gd-asset .gd-asset-mark { inline-size: 26px; block-size: 26px; border-radius: 8px; flex: none; background: var(--gd-raised); object-fit: contain; }
.gd-asset .gd-asset-mark { display: grid; place-items: center; font-size: 9px; font-weight: 850; color: var(--gd-muted); }
.gd-asset strong { display: block; font-size: 12px; font-weight: 830; }
.gd-asset small { display: block; font-size: 10px; color: var(--gd-muted); max-inline-size: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gd-move-list { display: grid; gap: 2px; }
.gd-move { display: grid; grid-template-columns: minmax(0, 1fr) auto auto 32px; gap: 10px; align-items: center; padding: 6px 4px; border-radius: 9px; }
.gd-move + .gd-move { border-top: 1px solid var(--gd-line); }
.gd-move > strong { font-size: 12px; font-weight: 820; white-space: nowrap; text-align: end; }
.gd-pct { font-size: 11px; font-weight: 850; white-space: nowrap; min-inline-size: 56px; text-align: end; }
.gd-alloc { display: grid; gap: 9px; }
.gd-alloc-row { display: grid; grid-template-columns: minmax(70px, .7fr) minmax(0, 1.4fr) auto; gap: 10px; align-items: center; font-size: 11px; }
.gd-alloc-row strong { font-weight: 850; white-space: nowrap; text-align: end; }
.gd-alloc-head { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-bottom: 12px; }
.gd-fx-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
.gd-fx-card .gd-metric-value { font-size: clamp(20px, 2vw, 28px); }
.gd-fx-range { font-size: 10px; color: var(--gd-muted); }
.gd-calc { display: grid; gap: 12px; }
.gd-calc-out { display: grid; gap: 6px; padding: 12px; border-radius: 14px; background: var(--gd-inner); border: 1px solid var(--gd-line); }
.gd-calc-out p { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; }
.gd-calc-out p span { color: var(--gd-muted); }
.gd-calc-out .gd-calc-total { padding-top: 8px; border-top: 1px solid var(--gd-line); font-size: 15px; font-weight: 850; }
.gd-calc-out .gd-calc-total span { color: var(--gd-ink); }
.gd-conv { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 8px; align-items: end; }
.gd-conv-result { font-size: clamp(26px, 3vw, 38px); font-weight: 830; letter-spacing: -.05em; margin-top: 12px; overflow-wrap: anywhere; }
.gd-note { display: flex; gap: 6px; align-items: flex-start; color: var(--gd-muted); font-size: 11px; line-height: 1.45; margin-top: 10px; }
.gd-note svg { width: 13px; height: 13px; margin-top: 1px; }
.gd-kv { display: grid; gap: 8px; }
.gd-kv p { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; }
.gd-kv p span { color: var(--gd-muted); }
.gd-kv p b { font-weight: 830; white-space: nowrap; }
.gd-chart-msg { display: grid; place-items: center; text-align: center; min-block-size: 200px; color: var(--gd-muted); font-size: 12px; padding: 16px; line-height: 1.5; }
.gd-suggest { display: grid; gap: 4px; max-block-size: 230px; overflow: auto; }
.gd-suggest button { display: flex; justify-content: space-between; align-items: center; gap: 10px; border: 1px solid var(--gd-line); background: var(--gd-inner); border-radius: 10px; padding: 7px 9px; text-align: start; }
.gd-suggest button[aria-pressed="true"] { border-color: var(--gd-accent); background: color-mix(in srgb, var(--gd-accent) 10%, var(--gd-inner)); }
.gd-tabs { display: inline-flex; padding: 3px; border-radius: 999px; border: 1px solid var(--gd-rim); background: var(--gd-inner); }
.gd-tabs button { min-block-size: 30px; border: 0; border-radius: 999px; background: transparent; padding: 0 10px; font-size: 11px; font-weight: 760; white-space: nowrap; }
.gd-tabs button[aria-pressed="true"] { background: var(--gd-primary); color: var(--gd-primary-ink); }
.gd-fx-tag { display: block; font-size: 10px; color: var(--gd-muted); font-weight: 700; }
@media (max-width: 1060px) { .gd-net { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 760px) { .gd-conv { grid-template-columns: minmax(0, 1fr); } .gd-conv .gd-mini { justify-self: center; rotate: 90deg; } .gd-hide-md { display: none; } }
`;

/* ───────── Formatting ───────── */

const usdFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "USD" }).format;
const eurFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "EUR" }).format;
export const money = (v: number, cur: string) => cur === "USD" ? usdFmt(v) : cur === "EUR" ? eurFmt(v) : cur === "BRL" ? brl(v)
  : `${v.toLocaleString("pt-BR", { maximumFractionDigits: v < 1 ? 8 : 4 })} ${cur}`;
const rateFmt = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: v >= 1000 ? 0 : 4, maximumFractionDigits: v >= 1000 ? 0 : 4 })}`;
const priceFmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 });
const qtyFmt = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 8 });
const timeFmt = (ms?: number) => ms ? new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(ms) : "—";
const dateTimeFmt = (ms?: number) => ms ? new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(ms) : "—";
const Pct = ({ v }: { v?: number }) => v === undefined || !Number.isFinite(v) ? <span className="gd-pct">—</span>
  : <span className={`gd-pct ${v > 0 ? "gd-up" : v < 0 ? "gd-down" : ""}`}>{signed(v)}</span>;
const num0 = (s: string) => { const v = parseAmount(s); return Number.isFinite(v) ? v : NaN; };

const classColors: Record<string, string> = { "Ações": "#3d6fe0", "FIIs": "#e0793d", "ETFs": "#2a9d8f", "BDRs": "#9b5de5", "Cripto": "#c9a227" };
const knownEtfs = ["BOVA11", "IVVB11", "SMAL11", "HASH11", "XINA11", "GOLD11", "SPXI11", "NASD11", "DIVO11", "BOVV11"];
function assetClass(h: Holding, market: Market) {
  if (h.kind === "cripto") return "Cripto";
  const st = market.stocks[h.ticker]?.subType;
  if (st === "fii") return "FIIs";
  if (st === "etf" || knownEtfs.includes(h.ticker)) return "ETFs";
  if (st === "bdr" || /3[2-5]$/.test(h.ticker)) return "BDRs";
  if (!st && /11$/.test(h.ticker)) return "FIIs";
  return "Ações";
}
const assetColors = ["#3d6fe0", "#e0793d", "#2a9d8f", "#d64f6e", "#9b5de5", "#c9a227", "#4aa3df", "#a1735f", "#7a8b99", "#5f9e4f"];

/* ───────── Net worth ───────── */

export function netWorthOf(data: FinanceData, market: Market) {
  const today = todayISO();
  let account = data.settings.openingBalance;
  for (const t of data.transactions) if (t.date <= today) account += t.type === "income" ? t.amount : -t.amount;
  const port = portfolioTotals(data.holdings, market);
  const usd = market.rate("USD"), eur = market.rate("EUR");
  const fxCash = data.settings.cashUSD * (usd ?? 0) + data.settings.cashEUR * (eur ?? 0);
  const fxDay = data.settings.cashUSD * (market.fx.USD?.varBid ?? 0) + data.settings.cashEUR * (market.fx.EUR?.varBid ?? 0);
  const total = account + port.value + fxCash;
  return { account, invest: port.value, investResult: port.result, fxCash, total, day: port.dayChange + fxDay, usd, fxMissing: (data.settings.cashUSD > 0 && !usd) || (data.settings.cashEUR > 0 && !eur) };
}

export function NetWorthPanel({ data, market, open, editSettings }: { data: FinanceData; market: Market; open: (v: "investimentos" | "cambio" | "transacoes") => void; editSettings: () => void }) {
  const nw = netWorthOf(data, market);
  const parts = [
    { key: "conta", label: "Saldo em conta", detail: "saldo inicial + receitas − despesas", value: nw.account, color: "var(--gd-hero-from)", go: "transacoes" as const },
    { key: "invest", label: "Investimentos", detail: `${data.holdings.length} ${data.holdings.length === 1 ? "ativo" : "ativos"} a preço de mercado`, value: nw.invest, color: "#2a9d8f", go: "investimentos" as const },
    { key: "fx", label: "Moeda estrangeira", detail: [data.settings.cashUSD ? usdFmt(data.settings.cashUSD) : "", data.settings.cashEUR ? eurFmt(data.settings.cashEUR) : ""].filter(Boolean).join(" + ") || "nenhuma reserva", value: nw.fxCash, color: "#c9a227", go: "cambio" as const },
  ];
  const positive = parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1;
  const chips: { label: string; value: string; pct?: number }[] = [];
  if (market.fx.USD) chips.push({ label: "Dólar", value: rateFmt(market.fx.USD.bid), pct: market.fx.USD.pctChange });
  if (market.fx.EUR) chips.push({ label: "Euro", value: rateFmt(market.fx.EUR.bid), pct: market.fx.EUR.pctChange });
  if (market.ibov) chips.push({ label: "Ibovespa", value: int(Math.round(market.ibov.points)), pct: market.ibov.changePct });
  else if (market.stocks.BOVA11) chips.push({ label: "BOVA11", value: priceFmt(market.stocks.BOVA11.price), pct: market.stocks.BOVA11.changePct });
  if (market.fx.BTC) chips.push({ label: "Bitcoin", value: brlRound(market.fx.BTC.bid), pct: market.fx.BTC.pctChange });
  return <section className="gd-panel gd-net" data-gd-enter aria-label="Patrimônio líquido">
    <div>
      <span className="gd-net-label"><Landmark aria-hidden="true" />Patrimônio líquido total
        <button type="button" className="gd-mini" aria-label="Ajustar saldo inicial e reservas" title="Ajustar saldo inicial e reservas" onClick={editSettings}><Settings2 aria-hidden="true" /></button></span>
      <strong className="gd-net-value"><Counter value={nw.total} /></strong>
      <div className="gd-net-sub">
        {nw.day !== 0 && <span><b className={nw.day > 0 ? "gd-up" : "gd-down"}>{nw.day > 0 ? "+" : "−"}{brl(Math.abs(nw.day))}</b> hoje com o mercado</span>}
        {nw.usd ? <span>≈ <b>{usdFmt(nw.total / nw.usd)}</b> em dólar</span> : null}
        {market.fxAt && <span>cotações de {timeFmt(market.fxAt)}</span>}
      </div>
      {chips.length > 0 && <div className="gd-chips">{chips.map(c => <span className="gd-chip" key={c.label}>{c.label} <b>{c.value}</b><Pct v={c.pct} /></span>)}</div>}
    </div>
    <div>
      <div className="gd-net-bar" role="img" aria-label={parts.map(p => `${p.label}: ${brl(p.value)}`).join(", ")}>
        {parts.filter(p => p.value > 0).map(p => <i key={p.key} className="gd-fill" style={{ width: `${p.value / positive * 100}%`, "--gd-series": p.color } as CSSProperties} />)}
      </div>
      <div className="gd-net-parts">
        {parts.map(p => <button type="button" key={p.key} onClick={() => open(p.go)}>
          <i className="gd-dot" style={{ "--gd-series": p.color } as CSSProperties} aria-hidden="true" />
          <span><span>{p.label}</span><small>{p.detail}</small></span>
          <strong className={p.value < 0 ? "gd-down" : ""}>{brl(p.value)}</strong>
        </button>)}
      </div>
    </div>
  </section>;
}

/* ───────── Time-series chart ───────── */

function SeriesChart({ points, format, label, tone = "accent", empty }: { points: { t: number; v: number }[]; format: (v: number) => string; label: (t: number) => string; tone?: "accent" | "coral"; empty?: ReactNode }) {
  const fillId = `gd-sfill-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return <div className="gd-chart-msg">{empty ?? "Sem dados para o gráfico."}</div>;
  const H = 204, W = 600;
  const vals = points.map(p => p.v);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * .12 || hi * .02 || 1;
  lo -= pad; hi += pad;
  const xy = points.map((p, i) => [i * W / (points.length - 1), H - (p.v - lo) / (hi - lo) * H] as [number, number]);
  const line = curve(xy);
  const ticks = [hi, lo + (hi - lo) * .5, lo];
  const up = points[points.length - 1].v >= points[0].v;
  const color = tone === "accent" ? (up ? "var(--gd-accent)" : "var(--gd-coral)") : "var(--gd-coral)";
  const zones = Math.min(points.length, 60);
  const idxFor = (z: number) => Math.round(z * (points.length - 1) / (zones - 1));
  const labels = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  return <figure aria-label="Gráfico de preço">
    <div className="gd-line-main">
      <div className="gd-chart-y" aria-hidden="true">{ticks.map((v, i) => <span key={i}>{format(v)}</span>)}</div>
      <div className="gd-line-plot" onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".26" /><stop offset="1" stopColor={color} stopOpacity=".02" /></linearGradient></defs>
          {[0, 1, 2].map(i => <line className="gd-grid-line" key={i} x1="0" x2={W} y1={H * i / 2} y2={H * i / 2} />)}
          <g className="gd-line-reveal">
            <path d={`${line} L ${W} ${H} H 0 Z`} fill={`url(#${fillId})`} />
            <path className="gd-chart-path" d={line} style={{ "--gd-series": color } as CSSProperties} />
          </g>
          {active !== null && <g>
            <line className="gd-line-cursor" x1={xy[active][0]} x2={xy[active][0]} y1="0" y2={H} />
            <circle cx={xy[active][0]} cy={xy[active][1]} r="4" fill={color} />
          </g>}
        </svg>
        <div className="gd-chart-zones">
          {Array.from({ length: zones }, (_, z) => { const i = idxFor(z); return <button type="button" key={z} aria-label={`${label(points[i].t)}: ${format(points[i].v)}`}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)} onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />; })}
        </div>
        {active !== null && <div className="gd-line-tooltip" style={{ "--gd-tooltip-x": `${active / (points.length - 1) * 100}%` } as CSSProperties}>
          <strong>{label(points[active].t)}</strong><span>Preço <b>{format(points[active].v)}</b></span>
        </div>}
      </div>
    </div>
    <div className="gd-chart-axis" aria-hidden="true" style={{ textTransform: "none" }}>{labels.map(i => <span key={i}>{label(points[i].t)}</span>)}</div>
  </figure>;
}
const dayLabel = (t: number) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(t).replace(".", "");

function MarketMeta({ at, error, refreshing, refresh, source }: { at?: number; error?: string; refreshing: boolean; refresh: () => void; source: ReactNode }) {
  return <div className="gd-market-meta" role="status">
    <span>{error ? error : at ? `Atualizado ${dateTimeFmt(at)}` : refreshing ? "Buscando cotações…" : "Sem cotações ainda"}</span>
    <span>{source}</span>
    <button type="button" className="gd-mini" data-spin={refreshing} aria-label="Atualizar agora" title="Atualizar agora" onClick={refresh}><RefreshCw aria-hidden="true" /></button>
  </div>;
}

function AssetCell({ ticker, quote, kind }: { ticker: string; quote?: StockQuote; kind: Holding["kind"] }) {
  const [broken, setBroken] = useState(false);
  return <span className="gd-asset">
    {quote?.logo && !broken
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={quote.logo} alt="" loading="lazy" onError={() => setBroken(true)} />
      : <span className="gd-asset-mark" aria-hidden="true">{ticker.slice(0, 4)}</span>}
    <span><strong>{ticker}</strong><small>{kind === "cripto" ? fxNames[ticker as keyof typeof fxNames] ?? "Cripto" : quote?.name ?? "B3"}</small></span>
  </span>;
}

/* ───────── Bolsa ───────── */

export function InvestmentsView({ data, market, editHolding, addHolding, editSettings }: {
  data: FinanceData; market: Market; editHolding: (h: Holding) => void; addHolding: (ticker?: string) => void; editSettings: () => void;
}) {
  const { holdings, settings } = data;
  const totals = portfolioTotals(holdings, market);
  const [selected, setSelected] = useState<string>(() => holdings.find(h => h.kind === "b3")?.ticker ?? "PETR4");
  const [range, setRange] = useState<HistoryRange>("3mo");
  const [tab, setTab] = useState<"gainers" | "losers" | "active">("gainers");
  const [hist, setHist] = useState<{ key: string; points: { t: number; v: number }[]; error?: string; loading: boolean }>({ key: "", points: [], loading: true });
  const selHolding = holdings.find(h => h.ticker === selected);
  const selKind = selHolding?.kind ?? (fxPairs.includes(selected as never) ? "cripto" : "b3");
  const histKey = `${selected}|${range}|${settings.brapiToken ? 1 : 0}`;

  useEffect(() => {
    const ctrl = new AbortController();
    setHist(h => ({ ...h, key: histKey, loading: true, error: undefined }));
    const days = { "1mo": 30, "3mo": 90, "6mo": 180, "1y": 360 }[range];
    const job = selKind === "cripto"
      ? fetchFxHistory(selected, days, ctrl.signal).then(points => ({ points }))
      : fetchStockHistory(selected, range, settings.brapiToken, ctrl.signal);
    job.then(r => setHist({ key: histKey, points: r.points, loading: false }))
      .catch(e => { if (!ctrl.signal.aborted) setHist({ key: histKey, points: [], loading: false, error: (e as { code?: string }).code === "MISSING_TOKEN" || (e as { status?: number }).status === 401 ? "token" : "erro" }); });
    return () => ctrl.abort();
  }, [histKey, range, selKind, selected, settings.brapiToken]);

  const byClass = new Map<string, number>();
  const rows = holdings.map(h => {
    const price = market.priceOf(h), value = h.quantity * (price ?? h.avgPrice), cost = h.quantity * h.avgPrice;
    const cls = assetClass(h, market);
    byClass.set(cls, (byClass.get(cls) ?? 0) + value);
    return { h, price, value, cost, result: value - cost, resultPct: cost ? (value - cost) / cost * 100 : 0, day: market.changeOf(h) };
  }).sort((a, b) => b.value - a.value);
  const ibov = market.ibov ? { label: "Ibovespa", value: market.ibov.points, pct: market.ibov.changePct, fmt: "number" as const }
    : market.stocks.BOVA11 ? { label: "BOVA11 (Ibovespa)", value: market.stocks.BOVA11.price, pct: market.stocks.BOVA11.changePct, fmt: "brl" as const } : undefined;
  const movers = market.movers?.[tab] ?? [];
  const owned = new Set(holdings.map(h => h.ticker));

  return <div className="gd-stack-v">
    <div className="gd-metric-grid">
      <Metric title="Valor da carteira" icon={<Wallet />} value={totals.value} tone="accent" detail={totals.unpriced ? `${totals.unpriced} sem cotação (usando preço médio)` : `${holdings.length} ${holdings.length === 1 ? "ativo" : "ativos"}`} />
      <Metric title="Resultado total" icon={totals.result >= 0 ? <ArrowUpRight /> : <ArrowDownRight />} value={totals.result} change={totals.resultPct} detail="sobre o preço médio" />
      <Metric title="Variação hoje" icon={<ChartCandlestick />} value={totals.dayChange} change={totals.value ? totals.dayChange / (totals.value - totals.dayChange) * 100 : null} detail="na carteira" />
      <Metric title={ibov?.label ?? "Ibovespa"} icon={<Landmark />} value={ibov?.value ?? 0} format={ibov?.fmt ?? "number"} change={ibov?.pct ?? null} detail={ibov ? "hoje" : "aguardando cotação"} />
    </div>

    <Panel title="Minha carteira" subtitle="Preços da B3 e cripto atualizados automaticamente"
      action={<div className="gd-table-tools">
        <MarketMeta at={market.stocksAt} error={market.stocksError} refreshing={market.refreshing} refresh={market.refresh} source="brapi.dev · B3 com atraso de até 15 min" />
        <button type="button" className="gd-primary" onClick={() => addHolding()}><Plus aria-hidden="true" />Adicionar ativo</button>
      </div>}>
      {rows.length ? <div className="gd-table-scroll"><table>
        <thead><tr><th scope="col">Ativo</th><th scope="col" className="gd-num gd-hide-md">Qtd.</th><th scope="col" className="gd-num gd-hide-sm">Preço médio</th>
          <th scope="col" className="gd-num">Atual</th><th scope="col" className="gd-num">Dia</th><th scope="col" className="gd-num">Valor</th>
          <th scope="col" className="gd-num gd-hide-sm">Resultado</th><th scope="col"><span className="gd-sr">Ações</span></th></tr></thead>
        <tbody>{rows.map(({ h, price, value, result, resultPct, day }) => <tr key={h.id} onClick={() => setSelected(h.ticker)} style={{ cursor: "pointer" }} aria-selected={selected === h.ticker}>
          <td><AssetCell ticker={h.ticker} quote={market.stocks[h.ticker]} kind={h.kind} /></td>
          <td className="gd-num gd-hide-md">{qtyFmt(h.quantity)}</td>
          <td className="gd-num gd-hide-sm">{priceFmt(h.avgPrice)}</td>
          <td className="gd-num">{price !== undefined ? priceFmt(price) : <span title="Sem cotação">—</span>}</td>
          <td className="gd-num"><Pct v={day} /></td>
          <td className="gd-num">{brl(value)}</td>
          <td className="gd-num gd-hide-sm"><span className={result >= 0 ? "gd-up" : "gd-down"}>{result >= 0 ? "+" : "−"}{brl(Math.abs(result))}</span><span className="gd-fx-tag">{signed(resultPct)}</span></td>
          <td><button type="button" className="gd-mini" aria-label={`Editar ${h.ticker}`} onClick={e => { e.stopPropagation(); editHolding(h); }}><Pencil aria-hidden="true" /></button></td>
        </tr>)}</tbody>
      </table></div> : <p className="gd-empty">Você ainda não cadastrou investimentos. Use “Adicionar ativo” para colocar ações, FIIs, ETFs ou cripto que você tem.</p>}
    </Panel>

    <div className="gd-grid-2">
      <Panel title={`Gráfico · ${selected}`} subtitle={selKind === "cripto" ? `${fxNames[selected as keyof typeof fxNames] ?? selected} em reais` : market.stocks[selected]?.name ?? "B3"}
        action={<div className="gd-tabs" role="group" aria-label="Período">{(["1mo", "3mo", "6mo", "1y"] as HistoryRange[]).map(r =>
          <button type="button" key={r} aria-pressed={range === r} onClick={() => setRange(r)}>{{ "1mo": "1M", "3mo": "3M", "6mo": "6M", "1y": "1A" }[r]}</button>)}</div>}>
        {hist.loading && hist.key !== histKey || hist.loading ? <div className="gd-chart-msg">Carregando histórico…</div>
          : hist.error === "token" ? <div className="gd-chart-msg"><span>O histórico de {selected} pede uma chave gratuita da brapi.<br />Sem chave dá para ver {brapiFreeTickers.join(", ")} e cripto.<br />
            <button type="button" className="gd-link" onClick={editSettings} style={{ marginTop: 8 }}>Adicionar chave grátis</button></span></div>
          : hist.error ? <div className="gd-chart-msg">Não foi possível carregar o histórico agora.</div>
          : <SeriesChart points={hist.points} format={v => v >= 1000 ? brlRound(v) : priceFmt(v)} label={dayLabel} />}
        <p className="gd-note"><Info aria-hidden="true" />Clique num ativo da carteira para ver o gráfico dele.</p>
      </Panel>
      <Panel title="Alocação" subtitle="Quanto cada ativo pesa na carteira">
        {rows.length ? <>
          <div className="gd-alloc-head">{[...byClass.entries()].sort((a, b) => b[1] - a[1]).map(([cls, v]) =>
            <span className="gd-chip" key={cls}><i className="gd-dot" style={{ "--gd-series": classColors[cls] } as CSSProperties} aria-hidden="true" />{cls} <b>{Math.round(v / (totals.value || 1) * 100)}%</b></span>)}</div>
          <div className="gd-alloc">{rows.map(({ h, value }, i) => <div className="gd-alloc-row" key={h.id}>
            <span className="gd-tag"><i className="gd-dot" style={{ "--gd-series": assetColors[i % assetColors.length] } as CSSProperties} aria-hidden="true" />{h.ticker}</span>
            <span className="gd-track" aria-hidden="true"><i className="gd-fill" style={{ width: `${value / (rows[0].value || 1) * 100}%`, "--gd-series": assetColors[i % assetColors.length] } as CSSProperties} /></span>
            <strong>{(value / (totals.value || 1) * 100).toFixed(1).replace(".", ",")}%</strong>
          </div>)}</div>
        </> : <p className="gd-empty">A alocação aparece quando você adicionar ativos.</p>}
      </Panel>
    </div>

    <Panel title="Mercado hoje · B3" subtitle="Ações com bom volume de negociação"
      action={<div className="gd-tabs" role="group" aria-label="Lista">
        <button type="button" aria-pressed={tab === "gainers"} onClick={() => setTab("gainers")}>Maiores altas</button>
        <button type="button" aria-pressed={tab === "losers"} onClick={() => setTab("losers")}>Maiores baixas</button>
        <button type="button" aria-pressed={tab === "active"} onClick={() => setTab("active")}>Mais negociadas</button>
      </div>}>
      {movers.length ? <div className="gd-move-list">{movers.map(s => <div className="gd-move" key={s.symbol}>
        <button type="button" className="gd-link" style={{ color: "inherit", textAlign: "start" }} onClick={() => setSelected(s.symbol)}><AssetCell ticker={s.symbol} quote={s} kind="b3" /></button>
        <strong>{priceFmt(s.price)}</strong>
        <Pct v={s.changePct} />
        {owned.has(s.symbol) ? <span aria-hidden="true" /> : <button type="button" className="gd-mini" aria-label={`Adicionar ${s.symbol} à carteira`} title="Adicionar à carteira" onClick={() => addHolding(s.symbol)}><Plus aria-hidden="true" /></button>}
      </div>)}</div> : <p className="gd-empty">{market.stocksError ?? "Carregando o mercado…"}</p>}
      <p className="gd-note"><Info aria-hidden="true" />Fonte: brapi.dev. As cotações da B3 têm atraso de até 15 minutos e não são recomendação de investimento.</p>
    </Panel>
  </div>;
}

/* ───────── Câmbio ───────── */

export function FxView({ data, market, saveMeta, addForeignTx }: {
  data: FinanceData; market: Market; saveMeta: (m: FinanceMeta) => Promise<boolean>;
  addForeignTx: (prefill: Partial<Transaction>) => void;
}) {
  const { settings } = data;
  const [histCode, setHistCode] = useState<string>("USD");
  const [days, setDays] = useState(30);
  const [hist, setHist] = useState<{ points: { t: number; v: number }[]; loading: boolean; error?: boolean }>({ points: [], loading: true });
  useEffect(() => {
    const ctrl = new AbortController();
    setHist(h => ({ ...h, loading: true, error: false }));
    fetchFxHistory(histCode, days, ctrl.signal).then(points => setHist({ points, loading: false })).catch(() => { if (!ctrl.signal.aborted) setHist({ points: [], loading: false, error: true }); });
    return () => ctrl.abort();
  }, [histCode, days]);

  // Converter
  const units = ["BRL", ...fxPairs] as const;
  const [convAmount, setConvAmount] = useState("100");
  const [from, setFrom] = useState<string>("USD");
  const [to, setTo] = useState<string>("BRL");
  const rf = market.rate(from), rt = market.rate(to);
  const convValue = num0(convAmount);
  const converted = rf && rt && Number.isFinite(convValue) ? convValue * rf / rt : undefined;

  // International purchase calculator
  const [calcCur, setCalcCur] = useState<ForeignCurrency>("USD");
  const [calcAmount, setCalcAmount] = useState("100");
  const [spread, setSpread] = useState(String(settings.spread).replace(".", ","));
  const [iof, setIof] = useState(String(settings.iof).replace(".", ","));
  const base = market.rate(calcCur);
  const amt = num0(calcAmount), sp = num0(spread), io = num0(iof);
  const valid = base && amt > 0 && sp >= 0 && io >= 0;
  const withSpread = valid ? base * (1 + sp / 100) : 0;
  const finalRate = valid ? withSpread * (1 + io / 100) : 0;
  const total = valid ? amt * finalRate : 0;
  const ratesChanged = Number.isFinite(sp) && Number.isFinite(io) && (sp !== settings.spread || io !== settings.iof);

  // Foreign spending
  const curMonth = monthKey(todayISO());
  const foreign = data.transactions.filter(t => t.type === "expense" && t.currency && t.originalAmount);
  const since12 = shiftMonth(curMonth, -11);
  const sumBy = (list: Transaction[]) => {
    const r: Record<string, { orig: number; brl: number; iof: number; n: number }> = {};
    for (const t of list) {
      const k = t.currency!;
      const e = r[k] ??= { orig: 0, brl: 0, iof: 0, n: 0 };
      e.orig += t.originalAmount!; e.brl += t.amount; e.n++;
      e.iof += t.amount - t.amount / (1 + settings.iof / 100);
    }
    return r;
  };
  const month = sumBy(foreign.filter(t => monthKey(t.date) === curMonth));
  const year = sumBy(foreign.filter(t => monthKey(t.date) >= since12));
  const recent = [...foreign].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const usd = market.rate("USD");
  const monthExpense = data.transactions.filter(t => t.type === "expense" && monthKey(t.date) === curMonth).reduce((s, t) => s + t.amount, 0);
  const monthIncome = data.transactions.filter(t => t.type === "income" && monthKey(t.date) === curMonth).reduce((s, t) => s + t.amount, 0);
  const nw = netWorthOf(data, market);

  // Reserve
  const [cashUSD, setCashUSD] = useState(String(settings.cashUSD).replace(".", ","));
  const [cashEUR, setCashEUR] = useState(String(settings.cashEUR).replace(".", ","));
  const cu = num0(cashUSD), ce = num0(cashEUR);
  const reserveDirty = Number.isFinite(cu) && Number.isFinite(ce) && cu >= 0 && ce >= 0 && (cu !== settings.cashUSD || ce !== settings.cashEUR);

  const fxCards = fxPairs.map(code => market.fx[code]).filter(Boolean);
  return <div className="gd-stack-v">
    <div className="gd-fx-grid">
      {fxCards.length ? fxCards.map((q, i) => <article className="gd-metric gd-fx-card" key={q.code} data-tone={i === 0 ? "accent" : undefined} data-gd-enter>
        <div className="gd-metric-head"><span>{q.name} · {q.code}</span><span className="gd-metric-icon" aria-hidden="true">{q.code === "USD" ? <DollarSign /> : <Coins />}</span></div>
        <strong className="gd-metric-value"><Counter value={q.bid} format={q.bid >= 1000 ? "brlRound" : "rate"} /></strong>
        <div className="gd-metric-caption"><span className="gd-delta" data-bad={q.pctChange < 0}>{q.pctChange < 0 ? <ArrowDownRight aria-hidden="true" /> : <ArrowUpRight aria-hidden="true" />}{signed(q.pctChange)}</span>
          <span className="gd-fx-range">mín {q.low >= 1000 ? brlRound(q.low) : rateFmt(q.low)} · máx {q.high >= 1000 ? brlRound(q.high) : rateFmt(q.high)} · {timeFmt(q.time)}</span></div>
      </article>) : <p className="gd-empty">{market.fxError ?? "Buscando cotações…"}</p>}
    </div>
    <MarketMeta at={market.fxAt} error={market.fxError} refreshing={market.refreshing} refresh={market.refresh} source="AwesomeAPI · atualiza a cada minuto" />

    <div className="gd-grid-2">
      <Panel title={`Histórico · ${fxNames[histCode as keyof typeof fxNames]}`} subtitle="Cotação de fechamento em reais"
        action={<div className="gd-table-tools">
          <div className="gd-tabs" role="group" aria-label="Moeda">{fxPairs.map(c => <button type="button" key={c} aria-pressed={histCode === c} onClick={() => setHistCode(c)}>{c}</button>)}</div>
          <div className="gd-tabs" role="group" aria-label="Período">{[7, 30, 90, 180].map(d => <button type="button" key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{d}d</button>)}</div>
        </div>}>
        {hist.loading ? <div className="gd-chart-msg">Carregando histórico…</div> : hist.error ? <div className="gd-chart-msg">Não foi possível carregar o histórico agora.</div>
          : <SeriesChart points={hist.points} format={v => v >= 1000 ? brlRound(v) : rateFmt(v)} label={dayLabel} />}
      </Panel>
      <Panel title="Conversor" subtitle="Pela cotação comercial do momento">
        <div className="gd-conv">
          <label className="gd-field"><span>De</span><select className="gd-input" value={from} onChange={e => setFrom(e.target.value)}>{units.map(u => <option key={u} value={u}>{u === "BRL" ? "Real (BRL)" : `${fxNames[u]} (${u})`}</option>)}</select></label>
          <button type="button" className="gd-mini" aria-label="Inverter moedas" onClick={() => { setFrom(to); setTo(from); }}><ArrowRightLeft aria-hidden="true" /></button>
          <label className="gd-field"><span>Para</span><select className="gd-input" value={to} onChange={e => setTo(e.target.value)}>{units.map(u => <option key={u} value={u}>{u === "BRL" ? "Real (BRL)" : `${fxNames[u]} (${u})`}</option>)}</select></label>
        </div>
        <label className="gd-field" style={{ marginTop: 10 }}><span>Valor em {from}</span><input className="gd-input" inputMode="decimal" value={convAmount} onChange={e => setConvAmount(e.target.value)} aria-invalid={!Number.isFinite(convValue)} /></label>
        <p className="gd-conv-result" aria-live="polite">{converted !== undefined ? money(converted, to) : "—"}</p>
        {rf && rt && <p className="gd-note"><Info aria-hidden="true" />1 {from} = {money(rf / rt, to)}. Bancos e cartões cobram spread e IOF; use a calculadora abaixo para o custo real.</p>}
      </Panel>
    </div>

    <div className="gd-grid-2b">
      <Panel title="Calculadora de compra no exterior" subtitle="Quanto uma compra em moeda estrangeira custa de verdade no cartão">
        <div className="gd-calc">
          <div className="gd-form-row">
            <label className="gd-field"><span>Valor da compra</span><input className="gd-input" inputMode="decimal" value={calcAmount} onChange={e => setCalcAmount(e.target.value)} aria-invalid={!(amt > 0)} /></label>
            <div className="gd-field"><span>Moeda</span><div className="gd-seg" data-full role="group" aria-label="Moeda">
              {(["USD", "EUR"] as ForeignCurrency[]).map(c => <button type="button" key={c} aria-pressed={calcCur === c} onClick={() => setCalcCur(c)}>{c === "USD" ? "US$ Dólar" : "€ Euro"}</button>)}</div></div>
          </div>
          <div className="gd-form-row">
            <label className="gd-field"><span>Spread do banco (%)</span><input className="gd-input" inputMode="decimal" value={spread} onChange={e => setSpread(e.target.value)} aria-invalid={!(sp >= 0)} /></label>
            <label className="gd-field"><span>IOF (%)</span><input className="gd-input" inputMode="decimal" value={iof} onChange={e => setIof(e.target.value)} aria-invalid={!(io >= 0)} /></label>
          </div>
          <div className="gd-calc-out" aria-live="polite">
            {valid ? <>
              <p><span>Cotação comercial</span><b>{rateFmt(base)}</b></p>
              <p><span>+ spread de {String(sp).replace(".", ",")}%</span><b>{rateFmt(withSpread)}</b></p>
              <p><span>+ IOF de {String(io).replace(".", ",")}%</span><b>{rateFmt(finalRate)}</b></p>
              <p><span>Só de spread e IOF você paga</span><b>{brl(total - amt * base)}</b></p>
              <p className="gd-calc-total"><span>Total em reais</span><b>{brl(total)}</b></p>
            </> : <p><span>{base ? "Preencha valores válidos." : "Aguardando a cotação…"}</span></p>}
          </div>
          <div className="gd-start-actions" style={{ marginTop: 0 }}>
            <button type="button" className="gd-primary" disabled={!valid} onClick={() => addForeignTx({ currency: calcCur, originalAmount: amt, fxRate: Math.round(finalRate * 10000) / 10000, amount: Math.round(total * 100) / 100, type: "expense", method: "Cartão de crédito" })}>
              <Plus aria-hidden="true" />Registrar como despesa</button>
            {ratesChanged && <button type="button" className="gd-secondary" onClick={() => saveMeta({ holdings: data.holdings, settings: { ...settings, spread: sp, iof: io } })}>Usar sempre estes %</button>}
          </div>
          <p className="gd-note"><Info aria-hidden="true" />IOF padrão de 3,5% para compras internacionais no cartão e spread típico de 4% a 6%. Confira os valores do seu banco.</p>
        </div>
      </Panel>
      <Panel title="Seus gastos em moeda estrangeira" subtitle="Compras registradas em dólar ou euro">
        <div className="gd-kv">
          {(["USD", "EUR"] as ForeignCurrency[]).map(c => year[c] && <p key={c}><span>Últimos 12 meses em {c}</span><b>{money(year[c].orig, c)} = {brl(year[c].brl)}</b></p>)}
          {(["USD", "EUR"] as ForeignCurrency[]).map(c => month[c] && <p key={`m${c}`}><span>Este mês em {c}</span><b>{money(month[c].orig, c)} = {brl(month[c].brl)}</b></p>)}
          {Object.keys(year).length > 0 && <p><span>IOF pago (estimado, 12 meses)</span><b className="gd-down">{brl(Object.values(year).reduce((s, e) => s + e.iof, 0))}</b></p>}
          {!Object.keys(year).length && <p><span>Nenhuma compra em moeda estrangeira registrada.</span></p>}
          {usd && <>
            <p><span>Seus gastos do mês em dólar</span><b>{usdFmt(monthExpense / usd)}</b></p>
            <p><span>Sua renda do mês em dólar</span><b>{usdFmt(monthIncome / usd)}</b></p>
            <p><span>Seu patrimônio em dólar</span><b>{usdFmt(nw.total / usd)}</b></p>
          </>}
        </div>
        {recent.length > 0 && <div className="gd-table-scroll" style={{ marginTop: 12 }}><table>
          <thead><tr><th scope="col">Data</th><th scope="col">Compra</th><th scope="col" className="gd-num">Original</th><th scope="col" className="gd-num">Em reais</th></tr></thead>
          <tbody>{recent.map(t => <tr key={t.id}><td className="gd-nowrap">{t.date.slice(8, 10)}/{t.date.slice(5, 7)}</td><td className="gd-desc">{t.description}</td>
            <td className="gd-num">{money(t.originalAmount!, t.currency!)}</td><td className="gd-num">{brl(t.amount)}</td></tr>)}</tbody>
        </table></div>}
      </Panel>
    </div>

    <Panel title="Minha reserva em moeda estrangeira" subtitle="Dinheiro que você guarda em dólar ou euro (entra no patrimônio)"
      action={reserveDirty ? <button type="button" className="gd-primary" onClick={() => saveMeta({ holdings: data.holdings, settings: { ...settings, cashUSD: Math.round(cu * 100) / 100, cashEUR: Math.round(ce * 100) / 100 } })}>Salvar reserva</button> : undefined}>
      <div className="gd-form-row">
        <div className="gd-field"><span>Dólares (US$)</span><label className="gd-money-input"><span>US$</span><input inputMode="decimal" aria-label="Reserva em dólar" value={cashUSD} onChange={e => setCashUSD(e.target.value)} aria-invalid={!(cu >= 0)} /></label>
          <span className="gd-fx-tag">{market.rate("USD") && cu >= 0 ? `= ${brl(cu * market.rate("USD")!)} hoje` : ""}</span></div>
        <div className="gd-field"><span>Euros (€)</span><label className="gd-money-input"><span>€</span><input inputMode="decimal" aria-label="Reserva em euro" value={cashEUR} onChange={e => setCashEUR(e.target.value)} aria-invalid={!(ce >= 0)} /></label>
          <span className="gd-fx-tag">{market.rate("EUR") && ce >= 0 ? `= ${brl(ce * market.rate("EUR")!)} hoje` : ""}</span></div>
      </div>
    </Panel>
  </div>;
}

/* ───────── Dialogs ───────── */

export function HoldingDialog({ holding, ticker: presetTicker, market, close, save, remove }: {
  holding?: Holding; ticker?: string; market: Market; close: () => void;
  save: (h: Holding) => Promise<boolean>; remove: (id: string) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<Holding["kind"]>(holding?.kind ?? (presetTicker && fxPairs.includes(presetTicker as never) ? "cripto" : "b3"));
  const [query, setQuery] = useState(holding?.ticker ?? presetTicker ?? "");
  const [ticker, setTicker] = useState(holding?.ticker ?? presetTicker ?? "");
  const [quantity, setQuantity] = useState(holding ? String(holding.quantity).replace(".", ",") : "");
  const [avg, setAvg] = useState(holding ? String(holding.avgPrice).replace(".", ",") : "");
  const [results, setResults] = useState<StockQuote[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const closeDialog = () => ref.current?.closest("dialog")?.close();

  useEffect(() => {
    if (kind !== "b3" || holding) return;
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearching(true);
      searchStocks(q, 8, ctrl.signal).then(r => { setResults(r); setSearching(false); }).catch(() => { if (!ctrl.signal.aborted) { setResults([]); setSearching(false); } });
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query, kind, holding]);

  const price = ticker ? market.priceOf({ ticker, kind }) ?? results.find(r => r.symbol === ticker)?.price : undefined;
  useEffect(() => { if (!holding && price && !avg) setAvg(price.toFixed(2).replace(".", ",")); }, [price, holding, avg]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = (kind === "b3" ? ticker || query : ticker).trim().toUpperCase();
    const q = num0(quantity), a = num0(avg);
    if (!/^[A-Z0-9]{4,8}$/.test(t)) return setError(kind === "b3" ? "Escolha um ativo da lista (ex.: PETR4, HGLG11)." : "Escolha a cripto.");
    if (!(q > 0)) return setError("Informe a quantidade, como 100 ou 0,05.");
    if (!(a >= 0) || !Number.isFinite(a)) return setError("Informe o preço médio pago por unidade.");
    setBusy(true);
    const ok = await save({ id: holding?.id ?? newId(), ticker: t, kind, quantity: q, avgPrice: a });
    setBusy(false);
    if (ok) closeDialog(); else setError("Não foi possível salvar. Tente de novo.");
  };

  return <Dialog title={holding ? `Editar ${holding.ticker}` : "Adicionar ativo"} close={close}>
    <div ref={ref}>
      <form className="gd-form" onSubmit={submit} noValidate>
        {!holding && <div className="gd-seg" data-full role="group" aria-label="Tipo de ativo">
          <button type="button" aria-pressed={kind === "b3"} onClick={() => { setKind("b3"); setTicker(""); setQuery(""); }}>Bolsa (B3)</button>
          <button type="button" aria-pressed={kind === "cripto"} onClick={() => { setKind("cripto"); setTicker("BTC"); }}>Cripto</button>
        </div>}
        {kind === "b3" ? <>
          <label className="gd-field"><span>Ativo</span>
            <span className="gd-search" style={{ minBlockSize: 44 }}><Search aria-hidden="true" />
              <input id="gd-h-ticker" data-autofocus placeholder="Busque por código ou nome: PETR4, Itaú, HGLG11…" value={query} disabled={!!holding} style={{ fontSize: 16 }}
                onChange={e => { setQuery(e.target.value); setTicker(""); setError(""); }} /></span></label>
          {!holding && (searching ? <p className="gd-empty">Buscando…</p> : results.length > 0 && <div className="gd-suggest" role="listbox" aria-label="Resultados">
            {results.map(r => <button type="button" key={r.symbol} aria-pressed={ticker === r.symbol} onClick={() => { setTicker(r.symbol); setQuery(r.symbol); }}>
              <AssetCell ticker={r.symbol} quote={r} kind="b3" /><span><strong>{priceFmt(r.price)}</strong> <Pct v={r.changePct} /></span>
            </button>)}</div>)}
        </> : <label className="gd-field"><span>Cripto</span>
          <select className="gd-input" value={ticker} disabled={!!holding} onChange={e => setTicker(e.target.value)}>
            <option value="BTC">Bitcoin (BTC)</option><option value="ETH">Ethereum (ETH)</option></select></label>}
        <div className="gd-form-row">
          <label className="gd-field"><span>Quantidade</span><input id="gd-h-qty" className="gd-input" inputMode="decimal" placeholder={kind === "cripto" ? "0,05" : "100"} value={quantity} onChange={e => { setQuantity(e.target.value); setError(""); }} /></label>
          <label className="gd-field"><span>Preço médio (R$ por unidade)</span><input id="gd-h-avg" className="gd-input" inputMode="decimal" placeholder="0,00" value={avg} onChange={e => { setAvg(e.target.value); setError(""); }} /></label>
        </div>
        {price !== undefined && <p className="gd-note"><Info aria-hidden="true" />Preço atual: {priceFmt(price)}{num0(quantity) > 0 ? ` · posição de ${brl(num0(quantity) * price)}` : ""}</p>}
        {error && <p className="gd-error" role="alert">{error}</p>}
        <div className="gd-form-actions">
          {holding && (confirmDelete
            ? <button type="button" className="gd-danger" disabled={busy} onClick={async () => { setBusy(true); const ok = await remove(holding.id); setBusy(false); if (ok) closeDialog(); }}><Trash2 aria-hidden="true" />Confirmar exclusão</button>
            : <button type="button" className="gd-danger" onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" />Remover</button>)}
          <div>
            <button type="button" className="gd-secondary" onClick={closeDialog}>Cancelar</button>
            <button type="submit" className="gd-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
          </div>
        </div>
      </form>
    </div>
  </Dialog>;
}

export function SettingsDialog({ settings, close, save }: { settings: Settings; close: () => void; save: (s: Settings) => Promise<boolean> }) {
  const [opening, setOpening] = useState(String(settings.openingBalance).replace(".", ","));
  const [usd, setUsd] = useState(String(settings.cashUSD).replace(".", ","));
  const [eur, setEur] = useState(String(settings.cashEUR).replace(".", ","));
  const [token, setToken] = useState(settings.brapiToken ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const closeDialog = () => ref.current?.closest("dialog")?.close();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const o = opening.trim().startsWith("-") ? -num0(opening.trim().slice(1)) : num0(opening), u = num0(usd || "0"), r = num0(eur || "0");
    if (!Number.isFinite(o)) return setError("Saldo inicial inválido. Use, por exemplo, 5.000,00 ou -200.");
    if (!(u >= 0) || !(r >= 0)) return setError("As reservas em moeda estrangeira precisam ser 0 ou mais.");
    if (token.trim() && !/^[A-Za-z0-9_-]{4,80}$/.test(token.trim())) return setError("Essa chave da brapi não parece válida.");
    setBusy(true);
    const ok = await save(sanitizeSettings({ ...settings, openingBalance: o, cashUSD: u, cashEUR: r, brapiToken: token.trim() || undefined }));
    setBusy(false);
    if (ok) closeDialog(); else setError("Não foi possível salvar.");
  };
  return <Dialog title="Patrimônio e mercado" close={close}>
    <div ref={ref}>
      <form className="gd-form" onSubmit={submit} noValidate>
        <label className="gd-field"><span>Saldo em conta antes da primeira transação (R$)</span>
          <input id="gd-s-opening" className="gd-input" inputMode="decimal" data-autofocus value={opening} onChange={e => setOpening(e.target.value)} /></label>
        <div className="gd-form-row">
          <label className="gd-field"><span>Reserva em dólar (US$)</span><input id="gd-s-usd" className="gd-input" inputMode="decimal" value={usd} onChange={e => setUsd(e.target.value)} /></label>
          <label className="gd-field"><span>Reserva em euro (€)</span><input id="gd-s-eur" className="gd-input" inputMode="decimal" value={eur} onChange={e => setEur(e.target.value)} /></label>
        </div>
        <label className="gd-field"><span>Chave grátis da brapi (opcional)</span>
          <input id="gd-s-token" className="gd-input" autoComplete="off" spellCheck={false} placeholder="Deixe vazio para usar sem chave" value={token} onChange={e => setToken(e.target.value)} /></label>
        <p className="gd-note"><Info aria-hidden="true" />Sem chave você já vê preço e variação de qualquer ativo da B3. A chave (grátis em brapi.dev) libera o índice Ibovespa e o gráfico histórico de todos os ativos. Ela fica salva só neste aparelho.</p>
        <p className="gd-note"><Info aria-hidden="true" />Investimentos você cadastra na ala Bolsa.</p>
        {error && <p className="gd-error" role="alert">{error}</p>}
        <div className="gd-form-actions"><div>
          <button type="button" className="gd-secondary" onClick={closeDialog}>Cancelar</button>
          <button type="submit" className="gd-primary" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
        </div></div>
      </form>
    </div>
  </Dialog>;
}

/** Shared state for the foreign-currency part of the transaction dialog. */
export function useForeignInput(tx: Partial<Transaction> | undefined, market: Market, settings: Settings) {
  const [currency, setCurrency] = useState<"BRL" | ForeignCurrency>(tx?.currency ?? "BRL");
  const [original, setOriginal] = useState(tx?.originalAmount ? String(tx.originalAmount).replace(".", ",") : "");
  const liveRate = (c: ForeignCurrency) => { const b = market.rate(c); return b ? Math.round(b * (1 + settings.spread / 100) * (1 + settings.iof / 100) * 10000) / 10000 : undefined; };
  const [rate, setRate] = useState(tx?.fxRate ? String(tx.fxRate).replace(".", ",") : "");
  const live = currency !== "BRL" ? liveRate(currency) : undefined;
  useEffect(() => {
    if (live && !rate) setRate(String(live).replace(".", ",")); // fill the rate once quotes arrive
  }, [live, rate]);
  const o = num0(original), r = num0(rate);
  const brlAmount = currency !== "BRL" && o > 0 && r > 0 ? Math.round(o * r * 100) / 100 : undefined;
  const switchTo = (c: "BRL" | ForeignCurrency) => { setCurrency(c); if (c !== "BRL") { const lr = liveRate(c); setRate(lr ? String(lr).replace(".", ",") : ""); } };
  return { currency, switchTo, original, setOriginal, rate, setRate, brlAmount, o, r, liveRate };
}

export { usdFmt, eurFmt, rateFmt };
