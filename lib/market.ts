"use client";
/* Live market data for KTmorgan: currencies/crypto (AwesomeAPI) and B3 stocks (brapi.dev).
   Both are free, called straight from the browser, refreshed while the tab is visible,
   and the last values are cached so the site still shows something offline. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Holding } from "./finance";

export interface FxQuote {
  code: string;
  name: string;
  bid: number;
  ask: number;
  high: number;
  low: number;
  pctChange: number;
  varBid: number;
  /** ms epoch of the quote */
  time: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
  volume: number;
  logo?: string;
  sector?: string;
  subType?: string;
}

export const fxPairs = ["USD", "EUR", "GBP", "BTC", "ETH"] as const;
export type FxCode = typeof fxPairs[number];
export const fxNames: Record<FxCode, string> = { USD: "Dólar", EUR: "Euro", GBP: "Libra", BTC: "Bitcoin", ETH: "Ethereum" };

const FX_URL = "https://economia.awesomeapi.com.br/json";
const BRAPI = "https://brapi.dev/api";
const CACHE_KEY = "ktmorgan-market-v1";
/** Assets brapi serves in full (history included) without a key. */
export const brapiFreeTickers = ["PETR4", "VALE3", "ITUB4", "MGLU3"];

const num = (v: unknown) => { const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN; return Number.isFinite(n) ? n : NaN; };

async function getJson(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal, cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.message || `HTTP ${res.status}`), { code: body?.code, status: res.status });
  return body;
}

export async function fetchFx(signal?: AbortSignal): Promise<Record<string, FxQuote>> {
  const body = await getJson(`${FX_URL}/last/${fxPairs.map(c => `${c}-BRL`).join(",")}`, signal);
  const out: Record<string, FxQuote> = {};
  for (const code of fxPairs) {
    const q = body?.[`${code}BRL`];
    if (!q) continue;
    const bid = num(q.bid);
    if (!(bid > 0)) continue;
    out[code] = { code, name: fxNames[code], bid, ask: num(q.ask) || bid, high: num(q.high) || bid, low: num(q.low) || bid,
      pctChange: num(q.pctChange) || 0, varBid: num(q.varBid) || 0, time: (num(q.timestamp) || Date.now() / 1000) * 1000 };
  }
  if (!Object.keys(out).length) throw new Error("Resposta sem cotações");
  return out;
}

/** Daily closes, oldest first. */
export async function fetchFxHistory(code: string, days: number, signal?: AbortSignal) {
  const body = await getJson(`${FX_URL}/daily/${code}-BRL/${days}`, signal);
  if (!Array.isArray(body)) throw new Error("Histórico indisponível");
  return body.map((d: { bid: string; timestamp: string }) => ({ t: num(d.timestamp) * 1000, v: num(d.bid) }))
    .filter(p => p.v > 0 && p.t > 0).sort((a, b) => a.t - b.t);
}

type ListItem = { stock: string; name: string; close: number; change: number; volume: number; logo?: string; sector?: string | null; subType?: string };
const toQuote = (s: ListItem): StockQuote => ({ symbol: s.stock, name: s.name, price: num(s.close), changePct: num(s.change) || 0, volume: num(s.volume) || 0,
  logo: typeof s.logo === "string" && s.logo.startsWith("https://") ? s.logo : undefined, sector: s.sector ?? undefined, subType: s.subType });

/** Search B3 assets by code or name (works without a key). */
export async function searchStocks(query: string, limit = 8, signal?: AbortSignal): Promise<StockQuote[]> {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const body = await getJson(`${BRAPI}/quote/list?search=${encodeURIComponent(q)}&limit=${limit}`, signal);
  return (Array.isArray(body?.stocks) ? body.stocks : []).map(toQuote).filter((s: StockQuote) => s.price > 0);
}

/** Latest price for each ticker (one search per ticker, in parallel). */
export async function fetchStockQuotes(tickers: string[], signal?: AbortSignal): Promise<Record<string, StockQuote>> {
  const out: Record<string, StockQuote> = {};
  const results = await Promise.allSettled(tickers.map(async t => {
    const list = await searchStocks(t, 5, signal);
    const hit = list.find(s => s.symbol === t);
    if (hit) out[t] = hit;
  }));
  if (tickers.length && !Object.keys(out).length) {
    const failed = results.find(r => r.status === "rejected") as PromiseRejectedResult | undefined;
    throw failed?.reason ?? new Error("Sem cotações");
  }
  return out;
}

export interface Movers { gainers: StockQuote[]; losers: StockQuote[]; active: StockQuote[] }

/** Biggest daily moves among liquid stocks, and the most traded ones. */
export async function fetchMovers(signal?: AbortSignal): Promise<Movers> {
  const list = (sort: string, order: string, limit: number) =>
    getJson(`${BRAPI}/quote/list?type=stock&sortBy=${sort}&sortOrder=${order}&limit=${limit}`, signal)
      .then(b => (Array.isArray(b?.stocks) ? b.stocks : []).map(toQuote) as StockQuote[]);
  const liquid = (s: StockQuote) => s.volume >= 1_000_000 && s.price >= 1;
  const [up, down, active] = await Promise.all([list("change", "desc", 120), list("change", "asc", 120), list("volume", "desc", 10)]);
  return { gainers: up.filter(liquid).slice(0, 6), losers: down.filter(liquid).slice(0, 6), active: active.slice(0, 8) };
}

export type HistoryRange = "1mo" | "3mo" | "6mo" | "1y";

/** Daily closes for a B3 asset (needs a key except for the brapi free tickers). */
export async function fetchStockHistory(ticker: string, range: HistoryRange, token?: string, signal?: AbortSignal) {
  const qs = new URLSearchParams({ range, interval: "1d" });
  if (token) qs.set("token", token);
  const body = await getJson(`${BRAPI}/quote/${encodeURIComponent(ticker)}?${qs}`, signal);
  const r = body?.results?.[0];
  const hist = Array.isArray(r?.historicalDataPrice) ? r.historicalDataPrice : [];
  return {
    points: hist.map((d: { date: number; close: number }) => ({ t: num(d.date) * 1000, v: num(d.close) })).filter((p: { v: number }) => p.v > 0),
    quote: r ? { price: num(r.regularMarketPrice), changePct: num(r.regularMarketChangePercent), name: String(r.longName ?? r.shortName ?? ticker),
      high52: num(r.fiftyTwoWeekHigh), low52: num(r.fiftyTwoWeekLow), pe: num(r.priceEarnings), time: Date.parse(r.regularMarketTime) || Date.now() } : null,
  };
}

/** Ibovespa needs a brapi key; without one the BOVA11 ETF (which tracks it) stands in. */
export async function fetchIbovespa(token: string, signal?: AbortSignal) {
  const body = await getJson(`${BRAPI}/quote/%5EBVSP?token=${encodeURIComponent(token)}`, signal);
  const r = body?.results?.[0];
  if (!r) throw new Error("Ibovespa indisponível");
  return { points: num(r.regularMarketPrice), changePct: num(r.regularMarketChangePercent) };
}

/* ───────── Hook ───────── */

interface Cache { fx: Record<string, FxQuote>; fxAt?: number; stocks: Record<string, StockQuote>; stocksAt?: number; movers?: Movers; moversAt?: number; ibov?: { points: number; changePct: number } }

function readCache(): Cache {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null"); if (c && typeof c === "object") return { fx: c.fx ?? {}, stocks: c.stocks ?? {}, ...c }; } catch { /* ignore */ }
  return { fx: {}, stocks: {} };
}
function writeCache(c: Cache) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* ignore */ } }

export interface Market {
  fx: Record<string, FxQuote>;
  stocks: Record<string, StockQuote>;
  movers?: Movers;
  ibov?: { points: number; changePct: number };
  fxAt?: number;
  stocksAt?: number;
  fxError?: string;
  stocksError?: string;
  refreshing: boolean;
  refresh: () => void;
  /** Price in BRL of one unit of a holding, or undefined when no quote has been seen yet. */
  priceOf: (h: Pick<Holding, "ticker" | "kind">) => number | undefined;
  changeOf: (h: Pick<Holding, "ticker" | "kind">) => number | undefined;
  /** BRL per unit of a currency (USD, EUR…), commercial rate. */
  rate: (code: string) => number | undefined;
}

const FX_EVERY = 60_000;
const STOCKS_EVERY = 120_000;

export function useMarket(holdings: Holding[], token?: string, wantMovers = false): Market {
  const [cache, setCache] = useState<Cache>({ fx: {}, stocks: {} });
  const [fxError, setFxError] = useState<string>();
  const [stocksError, setStocksError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const cacheRef = useRef(cache);
  const tickers = useMemo(() => [...new Set(holdings.filter(h => h.kind === "b3").map(h => h.ticker))].sort().join(","), [holdings]);
  const [tick, setTick] = useState(0);

  useEffect(() => { const c = readCache(); cacheRef.current = c; setCache(c); }, []);

  const update = useCallback((patch: Partial<Cache>) => {
    const next = { ...cacheRef.current, ...patch };
    cacheRef.current = next;
    setCache(next);
    writeCache(next);
  }, []);

  const loadFx = useCallback(async (signal: AbortSignal) => {
    try { update({ fx: await fetchFx(signal), fxAt: Date.now() }); setFxError(undefined); }
    catch (e) { if (!signal.aborted) setFxError(navigator.onLine ? "Não foi possível atualizar as cotações agora." : "Offline: mostrando as últimas cotações salvas."); void e; }
  }, [update]);

  const loadStocks = useCallback(async (signal: AbortSignal) => {
    const list = tickers ? tickers.split(",") : [];
    const jobs: Promise<unknown>[] = [];
    // BOVA11 always, as the Ibovespa stand-in.
    const all = [...new Set([...list, "BOVA11"])];
    jobs.push(fetchStockQuotes(all, signal).then(stocks => update({ stocks: { ...cacheRef.current.stocks, ...stocks }, stocksAt: Date.now() })));
    if (wantMovers) jobs.push(fetchMovers(signal).then(movers => update({ movers, moversAt: Date.now() })));
    if (token) jobs.push(fetchIbovespa(token, signal).then(ibov => update({ ibov })).catch(() => undefined));
    const res = await Promise.allSettled(jobs);
    if (signal.aborted) return;
    setStocksError(res.some(r => r.status === "rejected") ? (navigator.onLine ? "Não foi possível atualizar a bolsa agora." : "Offline: mostrando os últimos preços salvos.") : undefined);
  }, [tickers, token, wantMovers, update]);

  useEffect(() => {
    const ctrl = new AbortController();
    let fxTimer: ReturnType<typeof setInterval> | undefined, stTimer: ReturnType<typeof setInterval> | undefined;
    const run = async () => {
      setRefreshing(true);
      await Promise.all([loadFx(ctrl.signal), loadStocks(ctrl.signal)]);
      if (!ctrl.signal.aborted) setRefreshing(false);
    };
    const start = () => {
      clearInterval(fxTimer); clearInterval(stTimer);
      if (document.hidden) return;
      fxTimer = setInterval(() => loadFx(ctrl.signal), FX_EVERY);
      stTimer = setInterval(() => loadStocks(ctrl.signal), STOCKS_EVERY);
    };
    const onVisible = () => { if (!document.hidden) run(); start(); };
    run();
    start();
    document.addEventListener("visibilitychange", onVisible);
    addEventListener("online", run);
    return () => { ctrl.abort(); clearInterval(fxTimer); clearInterval(stTimer); document.removeEventListener("visibilitychange", onVisible); removeEventListener("online", run); };
  }, [loadFx, loadStocks, tick]);

  const priceOf = useCallback((h: Pick<Holding, "ticker" | "kind">) => {
    const q = h.kind === "cripto" ? cache.fx[h.ticker]?.bid : cache.stocks[h.ticker]?.price;
    return q && q > 0 ? q : undefined;
  }, [cache]);
  const changeOf = useCallback((h: Pick<Holding, "ticker" | "kind">) => h.kind === "cripto" ? cache.fx[h.ticker]?.pctChange : cache.stocks[h.ticker]?.changePct, [cache]);
  const rate = useCallback((code: string) => code === "BRL" ? 1 : cache.fx[code]?.bid, [cache]);

  return { fx: cache.fx, stocks: cache.stocks, movers: cache.movers, ibov: cache.ibov, fxAt: cache.fxAt, stocksAt: cache.stocksAt,
    fxError, stocksError, refreshing, refresh: () => setTick(t => t + 1), priceOf, changeOf, rate };
}

/** Value and result of a list of holdings at current prices (falls back to cost when unpriced). */
export function portfolioTotals(holdings: Holding[], market: Pick<Market, "priceOf" | "changeOf">) {
  let value = 0, cost = 0, dayChange = 0, unpriced = 0;
  for (const h of holdings) {
    const price = market.priceOf(h);
    const c = h.quantity * h.avgPrice;
    const v = price !== undefined ? h.quantity * price : c;
    if (price === undefined) unpriced++;
    const pct = market.changeOf(h);
    if (price !== undefined && pct !== undefined && Number.isFinite(pct)) dayChange += v - v / (1 + pct / 100);
    value += v; cost += c;
  }
  return { value, cost, result: value - cost, resultPct: cost ? (value - cost) / cost * 100 : 0, dayChange, unpriced };
}
