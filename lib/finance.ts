/* Data model, categories, storage adapters and sample data for the KTmorgan finance app. */

export type TxType = "expense" | "income";

export interface Transaction {
  id: string;
  type: TxType;
  /** Always positive; `type` gives the sign. */
  amount: number;
  description: string;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  method: string;
  /** Foreign purchase: original currency, amount in that currency and the BRL rate used (incl. spread + IOF in `amount`). */
  currency?: ForeignCurrency;
  originalAmount?: number;
  fxRate?: number;
}

export type ForeignCurrency = "USD" | "EUR";
export const foreignCurrencies: ForeignCurrency[] = ["USD", "EUR"];

/** An investment position. `ticker` is a B3 code (PETR4, HGLG11, BOVA11…) or a crypto code (BTC, ETH). */
export interface Holding {
  id: string;
  ticker: string;
  kind: "b3" | "cripto";
  quantity: number;
  /** Average purchase price per unit, in BRL. */
  avgPrice: number;
}

export interface Settings {
  /** Account balance before the first recorded transaction. */
  openingBalance: number;
  /** Money kept in foreign currency. */
  cashUSD: number;
  cashEUR: number;
  /** IOF on international purchases (%). */
  iof: number;
  /** Bank spread over the commercial rate (%). */
  spread: number;
  /** Optional free brapi.dev key: unlocks the Ibovespa index and price history for any asset. */
  brapiToken?: string;
}

export const defaultSettings: Settings = { openingBalance: 0, cashUSD: 0, cashEUR: 0, iof: 3.5, spread: 4 };

export interface FinanceMeta {
  holdings: Holding[];
  settings: Settings;
}

/** Monthly limit per expense category. */
export type Budgets = Record<string, number>;

export interface FinanceData extends FinanceMeta {
  transactions: Transaction[];
  budgets: Budgets;
}

export type StoreStatus = "loading" | "ready" | "stale" | "error" | "readonly";

/** Where the app keeps its data. Swap it for an API, a database, etc. */
export interface FinanceStore {
  /** Short text shown in the footer, e.g. "Salvo neste navegador". */
  label: string;
  subscribe(onData: (data: FinanceData) => void, onStatus: (status: StoreStatus) => void): () => void;
  upsertTransaction(tx: Transaction): Promise<void>;
  deleteTransaction(id: string): Promise<void>;
  saveBudgets(budgets: Budgets): Promise<void>;
  /** Investments and settings. */
  saveMeta(meta: FinanceMeta): Promise<void>;
  replaceAll(data: FinanceData): Promise<void>;
  /** Offer a generated file to the user (CSV export). */
  saveFile?(filename: string, content: string): Promise<void>;
}

export interface Category {
  id: string;
  label: string;
  color: string;
  type: TxType;
}

export const expenseCategories: Category[] = [
  { id: "moradia", label: "Moradia", color: "#3d6fe0", type: "expense" },
  { id: "alimentacao", label: "Alimentação", color: "#e0793d", type: "expense" },
  { id: "transporte", label: "Transporte", color: "#2a9d8f", type: "expense" },
  { id: "saude", label: "Saúde", color: "#d64f6e", type: "expense" },
  { id: "lazer", label: "Lazer", color: "#9b5de5", type: "expense" },
  { id: "compras", label: "Compras", color: "#c9a227", type: "expense" },
  { id: "educacao", label: "Educação", color: "#4aa3df", type: "expense" },
  { id: "assinaturas", label: "Assinaturas", color: "#7a8b99", type: "expense" },
  { id: "contas", label: "Contas", color: "#a1735f", type: "expense" },
  { id: "outros", label: "Outros", color: "#9a9a9a", type: "expense" },
];

export const incomeCategories: Category[] = [
  { id: "salario", label: "Salário", color: "#3d6fe0", type: "income" },
  { id: "freelance", label: "Freelance", color: "#2a9d8f", type: "income" },
  { id: "investimentos", label: "Investimentos", color: "#9b5de5", type: "income" },
  { id: "outras-receitas", label: "Outras receitas", color: "#9a9a9a", type: "income" },
];

export const allCategories = [...expenseCategories, ...incomeCategories];
export const categoryById = (id: string) =>
  allCategories.find(c => c.id === id) ?? { id, label: id, color: "#9a9a9a", type: "expense" as TxType };

export const paymentMethods = ["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro", "Boleto", "Transferência"];

export const defaultBudgets: Budgets = {
  moradia: 2500, alimentacao: 1800, transporte: 700, saude: 400, lazer: 600,
  compras: 700, educacao: 300, assinaturas: 150, contas: 450, outros: 300,
};

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** "1.234,56" | "1234.56" | "R$ 12,5" -> number (NaN if invalid). */
export function parseAmount(input: string) {
  let s = input.replace(/\s|R\$/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // "1.000" = mil
  return s === "" ? NaN : Number(s);
}

export const monthKey = (date: string) => date.slice(0, 7);

export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isHolding(h: unknown): h is Holding {
  const x = h as Holding;
  return !!x && typeof x.id === "string" && typeof x.ticker === "string" && /^[A-Z0-9^.]{2,12}$/.test(x.ticker)
    && (x.kind === "b3" || x.kind === "cripto") && Number.isFinite(x.quantity) && x.quantity > 0 && Number.isFinite(x.avgPrice) && x.avgPrice >= 0;
}

export function sanitizeSettings(raw: unknown): Settings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<Settings>;
  const num = (v: unknown, d: number) => typeof v === "number" && Number.isFinite(v) ? v : d;
  return {
    openingBalance: num(o.openingBalance, 0), cashUSD: Math.max(0, num(o.cashUSD, 0)), cashEUR: Math.max(0, num(o.cashEUR, 0)),
    iof: Math.min(30, Math.max(0, num(o.iof, defaultSettings.iof))), spread: Math.min(30, Math.max(0, num(o.spread, defaultSettings.spread))),
    brapiToken: typeof o.brapiToken === "string" && /^[A-Za-z0-9_-]{4,80}$/.test(o.brapiToken) ? o.brapiToken : undefined,
  };
}

function sanitize(raw: unknown): FinanceData {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<FinanceData>;
  const transactions = Array.isArray(obj.transactions) ? obj.transactions.filter(isTx) : [];
  const budgets = obj.budgets && typeof obj.budgets === "object" ? { ...defaultBudgets, ...obj.budgets } : { ...defaultBudgets };
  const holdings = Array.isArray(obj.holdings) ? obj.holdings.filter(isHolding) : [];
  return { transactions, budgets, holdings, settings: sanitizeSettings(obj.settings) };
}

export function isTx(t: unknown): t is Transaction {
  const x = t as Transaction;
  return !!x && typeof x.id === "string" && (x.type === "expense" || x.type === "income")
    && typeof x.amount === "number" && Number.isFinite(x.amount) && typeof x.date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && typeof x.category === "string";
}

/** Stores everything in this browser's localStorage. `seed` fills it the first time (nothing saved yet). */
export function createLocalStore(key = "ktmorgan-finance", options: { label?: string; seed?: () => FinanceData } = {}): FinanceStore {
  let data: FinanceData = { transactions: [], budgets: { ...defaultBudgets }, holdings: [], settings: { ...defaultSettings } };
  const listeners = new Set<(d: FinanceData) => void>();
  let loaded = false;
  let storageOk = true;

  const persist = () => { try { localStorage.setItem(key, JSON.stringify(data)); } catch { storageOk = false; } };
  const load = () => {
    if (loaded) return;
    loaded = true;
    let raw: string | null = null;
    try { raw = localStorage.getItem(key); } catch { storageOk = false; }
    if (raw === null && options.seed) { data = sanitize(options.seed()); persist(); return; }
    try { data = sanitize(JSON.parse(raw ?? "null")); } catch { storageOk = false; }
  };
  const commit = async (next: FinanceData) => {
    data = next;
    persist();
    listeners.forEach(fn => fn(data));
  };

  return {
    label: options.label ?? "Salvo neste navegador",
    subscribe(onData, onStatus) {
      load();
      listeners.add(onData);
      onData(data);
      onStatus(storageOk ? "ready" : "stale");
      return () => { listeners.delete(onData); };
    },
    upsertTransaction: tx => commit({ ...data, transactions: [...data.transactions.filter(t => t.id !== tx.id), tx] }),
    deleteTransaction: id => commit({ ...data, transactions: data.transactions.filter(t => t.id !== id) }),
    saveBudgets: budgets => commit({ ...data, budgets }),
    saveMeta: meta => commit(sanitize({ ...data, ...meta })),
    replaceAll: next => commit(sanitize(next)),
    async saveFile(filename, content) {
      const isCsv = filename.endsWith(".csv");
      const url = URL.createObjectURL(new Blob([isCsv ? "\ufeff" + content : content], { type: isCsv ? "text/csv;charset=utf-8" : "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    },
  };
}

/** The example account: its own storage key, filled with a year of data the first time. */
export const createDemoStore = () =>
  createLocalStore("ktmorgan-finance-demo-v2", { label: "Conta de exemplo (salva neste navegador)", seed: () => sampleData() });

/** Placeholder that stays in "loading" while the real store is chosen. */
export const pendingStore: FinanceStore = {
  label: "Conectando…",
  subscribe: (_onData, onStatus) => { onStatus("loading"); return () => {}; },
  upsertTransaction: async () => {}, deleteTransaction: async () => {}, saveBudgets: async () => {}, saveMeta: async () => {}, replaceAll: async () => {},
};

export const demoBudgets: Budgets = {
  moradia: 2900, alimentacao: 2200, transporte: 1100, saude: 750, lazer: 800,
  compras: 900, educacao: 400, assinaturas: 220, contas: 650, outros: 450,
};

/** Twelve months of believable example data ending today (about 700 entries, every category, seasonal events). */
export function sampleData(today = new Date()): FinanceData {
  let seed = 20261128;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a: number, b: number) => Math.round((a + rand() * (b - a)) * 100) / 100;
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const day = () => 1 + Math.floor(rand() * 28);
  const txs: Transaction[] = [];
  const pad = (n: number) => String(n).padStart(2, "0");
  let y = 0, m = 0;
  const add = (d: number, type: TxType, amount: number, description: string, category: string, method: string) => {
    const date = new Date(y, m, d);
    if (date > today || date.getMonth() !== ((m % 12) + 12) % 12) return;
    txs.push({ id: `ex${txs.length.toString(36)}${Math.floor(rand() * 1e6).toString(36)}`, type, amount: Math.round(amount * 100) / 100, description, category, method,
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` });
  };
  const exp = (d: number, amount: number, description: string, category: string, method = "Cartão de crédito") => add(d, "expense", amount, description, category, method);
  const inc = (d: number, amount: number, description: string, category: string, method = "Transferência") => add(d, "income", amount, description, category, method);

  for (let back = 11; back >= 0; back--) {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
    y = first.getFullYear(); m = first.getMonth();
    const month = m + 1;
    const salary = back <= 5 ? 8400 : 7800;

    // Receitas
    inc(5, salary, back === 5 ? "Salário (com reajuste)" : "Salário", "salario");
    if (month === 11) inc(28, salary / 2, "13º salário (1ª parcela)", "salario");
    if (month === 12) inc(18, salary / 2, "13º salário (2ª parcela)", "salario");
    if (month === 7) inc(1, 2800, "1/3 de férias", "salario");
    for (let i = 0, n = Math.floor(rand() * 3); i < n; i++) inc(day(), between(600, 3200), pick(["Projeto freelance", "Site para cliente", "Consultoria", "Design de logo"]), "freelance", "Pix");
    inc(20, between(70, 170), "Rendimento CDB", "investimentos");
    inc(15, between(45, 95), "Dividendos FIIs", "investimentos");
    if (rand() > .7) inc(day(), between(80, 650), pick(["Venda no OLX", "Venda de roupas usadas", "Venda de bicicleta"]), "outras-receitas", "Pix");
    if (rand() > .75) inc(day(), between(40, 320), "Reembolso da empresa", "outras-receitas");
    if (rand() > .6) inc(day(), between(8, 45), "Cashback do cartão", "outras-receitas");

    // Moradia
    exp(10, 2200, "Aluguel", "moradia", "Boleto");
    exp(10, 380, "Condomínio", "moradia", "Boleto");
    if (month >= 2 && month <= 11) exp(12, 168.4, `IPTU (parcela ${month - 1}/10)`, "moradia", "Boleto");
    if (rand() > .7) exp(day(), between(120, 480), pick(["Encanador", "Material de construção", "Conserto da máquina de lavar", "Chaveiro"]), "moradia", "Pix");

    // Contas
    exp(8, between(150, 290), "Conta de luz", "contas", "Pix");
    exp(8, between(70, 125), "Conta de água", "contas", "Pix");
    exp(9, 119.9, "Internet fibra", "contas");
    exp(15, 69.9, "Plano de celular", "contas");
    if (month % 2 === 0) exp(14, between(98, 128), "Botijão de gás", "contas", "Dinheiro");

    // Alimentação
    for (const d of [2, 9, 16, 23, 30]) exp(d, between(190, 460), pick(["Supermercado", "Supermercado", "Atacadão"]), "alimentacao", "Cartão de débito");
    for (const d of [6, 20]) exp(d, between(38, 92), "Feira", "alimentacao", "Dinheiro");
    for (let i = 0, n = 4 + Math.floor(rand() * 5); i < n; i++) exp(day(), between(35, 98), "iFood", "alimentacao");
    for (let i = 0, n = 2 + Math.floor(rand() * 3); i < n; i++) exp(day(), between(60, 230), pick(["Restaurante", "Pizzaria", "Japonês", "Churrascaria", "Hamburgueria"]), "alimentacao", "Pix");
    for (let i = 0, n = 3 + Math.floor(rand() * 3); i < n; i++) exp(day(), between(9, 34), pick(["Padaria", "Café", "Almoço no trabalho"]), "alimentacao", "Cartão de débito");

    // Transporte
    for (let i = 0, n = 5 + Math.floor(rand() * 5); i < n; i++) exp(day(), between(14, 52), pick(["Uber", "Uber", "99"]), "transporte");
    exp(4, between(210, 330), "Gasolina", "transporte");
    exp(19, between(190, 310), "Gasolina", "transporte");
    exp(25, 189, "Seguro do carro", "transporte");
    for (let i = 0, n = Math.floor(rand() * 3); i < n; i++) exp(day(), between(15, 42), "Estacionamento", "transporte", "Pix");
    if (month >= 1 && month <= 3) exp(20, 618.5, `IPVA (parcela ${month}/3)`, "transporte", "Boleto");
    if (month === 6) exp(17, 890, "Revisão do carro", "transporte");

    // Saúde
    exp(7, 129.9, "Academia", "saude", "Cartão de débito");
    exp(3, 489, "Plano de saúde", "saude", "Boleto");
    for (let i = 0, n = Math.floor(rand() * 3); i < n; i++) exp(day(), between(28, 160), "Farmácia", "saude", "Cartão de débito");
    if (rand() > .75) exp(day(), between(220, 420), pick(["Consulta médica", "Dentista", "Exames de laboratório"]), "saude", "Pix");

    // Lazer
    for (let i = 0, n = 2 + Math.floor(rand() * 3); i < n; i++) exp(day(), between(35, 240), pick(["Cinema", "Bar com amigos", "Show", "Jogo de futebol", "Boliche", "Parque"]), "lazer", "Pix");
    if (month === 7) { exp(3, 1240, "Passagens aéreas (férias)", "lazer"); exp(12, 1860, "Hotel (férias)", "lazer"); exp(14, 420, "Passeios na viagem", "lazer"); }
    if (month === 12) { exp(24, 380, "Ceia de Natal", "lazer", "Pix"); exp(31, 450, "Réveillon", "lazer", "Pix"); }
    if (month === 2) exp(day(), 260, "Carnaval", "lazer", "Pix");

    // Compras
    for (let i = 0, n = 1 + Math.floor(rand() * 3); i < n; i++) exp(day(), between(60, 520), pick(["Roupas", "Tênis", "Casa e decoração", "Utensílios de cozinha", "Eletrônicos"]), "compras");
    if (month === 11) { exp(27, 2899, "Smart TV (Black Friday)", "compras"); exp(27, 349, "Fone bluetooth (Black Friday)", "compras"); }
    if (month === 12) for (const [d, v, who] of [[15, 180, "mãe"], [16, 150, "pai"], [18, 120, "irmã"], [19, 90, "amigo secreto"]] as const) exp(d, v, `Presente de Natal (${who})`, "compras");

    // Educação
    exp(6, 289, "Curso de inglês", "educacao");
    if (rand() > .5) exp(day(), between(39, 120), pick(["Livro", "E-book", "Curso online"]), "educacao");

    // Assinaturas
    exp(3, 55.9, "Netflix", "assinaturas");
    exp(3, 21.9, "Spotify", "assinaturas");
    exp(11, 14.9, "iCloud", "assinaturas");
    exp(14, 19.9, "Amazon Prime", "assinaturas");
    exp(22, 24.9, "YouTube Premium", "assinaturas");
    if (back <= 3) exp(17, 43.9, "Disney+", "assinaturas");

    // Compras no exterior (dólar/euro), convertidas com spread + IOF
    const usd = 5.45 + rand() * .45, eur = 5.95 + rand() * .45;
    const fx = (d: number, cur: ForeignCurrency, orig: number, description: string, category: string) => {
      const rate = (cur === "USD" ? usd : eur) * 1.04 * 1.035;
      const before = txs.length;
      exp(d, orig * rate, description, category);
      if (txs.length > before) Object.assign(txs[txs.length - 1], { currency: cur, originalAmount: orig, fxRate: Math.round(rate * 10000) / 10000 });
    };
    fx(9, "USD", 20, "Assinatura de software", "assinaturas");
    if (rand() > .4) fx(day(), "USD", Math.round(between(25, 140)), pick(["Amazon US", "Steam", "App Store (US)", "Curso na Udemy"]), pick(["compras", "lazer", "educacao"]));
    if (month === 7) { fx(13, "EUR", 1120, "Hotel em Lisboa", "lazer"); fx(15, "EUR", 340, "Restaurantes em Lisboa", "alimentacao"); fx(16, "EUR", 180, "Passeios em Sintra", "lazer"); }
    if (month === 11) fx(26, "USD", 199, "Black Friday na Amazon US", "compras");

    // Outros
    exp(13, 175, "Ração do cachorro", "outros", "Cartão de débito");
    exp(day(), 60, "Cabeleireiro", "outros", "Pix");
    if (rand() > .65) exp(day(), between(150, 380), "Veterinário", "outros", "Pix");
    if (rand() > .7) exp(day(), between(40, 150), pick(["Presente de aniversário", "Doação", "Lavanderia"]), "outros", "Pix");
  }
  const holdings: Holding[] = [
    ["PETR4", "b3", 300, 34.8], ["VALE3", "b3", 120, 63.4], ["ITUB4", "b3", 400, 30.15], ["MGLU3", "b3", 600, 11.2],
    ["ITSA4", "b3", 900, 10.05], ["BOVA11", "b3", 40, 121.5], ["HGLG11", "b3", 35, 156.2], ["IVVB11", "b3", 25, 298],
    ["BTC", "cripto", 0.035, 241000], ["ETH", "cripto", 0.6, 13900],
  ].map(([ticker, kind, quantity, avgPrice], i) => ({ id: `h${i}`, ticker, kind, quantity, avgPrice }) as Holding);
  return {
    transactions: txs, budgets: { ...demoBudgets }, holdings,
    settings: { ...defaultSettings, openingBalance: 18500, cashUSD: 2400, cashEUR: 650 },
  };
}
