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
}

/** Monthly limit per expense category. */
export type Budgets = Record<string, number>;

export interface FinanceData {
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

function sanitize(raw: unknown): FinanceData {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<FinanceData>;
  const transactions = Array.isArray(obj.transactions) ? obj.transactions.filter(isTx) : [];
  const budgets = obj.budgets && typeof obj.budgets === "object" ? { ...defaultBudgets, ...obj.budgets } : { ...defaultBudgets };
  return { transactions, budgets };
}

export function isTx(t: unknown): t is Transaction {
  const x = t as Transaction;
  return !!x && typeof x.id === "string" && (x.type === "expense" || x.type === "income")
    && typeof x.amount === "number" && Number.isFinite(x.amount) && typeof x.date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && typeof x.category === "string";
}

/** Stores everything in this browser's localStorage. */
export function createLocalStore(key = "ktmorgan-finance"): FinanceStore {
  let data: FinanceData = { transactions: [], budgets: { ...defaultBudgets } };
  const listeners = new Set<(d: FinanceData) => void>();
  let loaded = false;
  let storageOk = true;

  const load = () => {
    if (loaded) return;
    loaded = true;
    try { data = sanitize(JSON.parse(localStorage.getItem(key) ?? "null")); } catch { storageOk = false; }
  };
  const commit = async (next: FinanceData) => {
    data = next;
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { storageOk = false; }
    listeners.forEach(fn => fn(data));
  };

  return {
    label: "Salvo neste navegador",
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

/** Six months of believable example data ending today. */
export function sampleData(today = new Date()): FinanceData {
  let seed = 20261128;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const between = (a: number, b: number) => Math.round((a + rand() * (b - a)) * 100) / 100;
  const txs: Transaction[] = [];
  const pad = (n: number) => String(n).padStart(2, "0");
  const add = (y: number, m: number, d: number, type: TxType, amount: number, description: string, category: string, method: string) => {
    const date = new Date(y, m, d);
    if (date > today || date.getMonth() !== ((m % 12) + 12) % 12) return;
    txs.push({ id: newId() + txs.length, type, amount, description, category, method,
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` });
  };

  for (let back = 5; back >= 0; back--) {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const y = first.getFullYear(), m = first.getMonth();
    add(y, m, 5, "income", 7800, "Salário", "salario", "Transferência");
    if (rand() > .35) add(y, m, 12 + Math.floor(rand() * 10), "income", between(900, 2600), "Projeto freelance", "freelance", "Pix");
    add(y, m, 20, "income", between(60, 140), "Rendimento CDB", "investimentos", "Transferência");
    add(y, m, 10, "expense", 2200, "Aluguel", "moradia", "Boleto");
    add(y, m, 10, "expense", 380, "Condomínio", "moradia", "Boleto");
    add(y, m, 8, "expense", between(140, 260), "Conta de luz", "contas", "Pix");
    add(y, m, 9, "expense", 119.9, "Internet", "contas", "Cartão de crédito");
    add(y, m, 15, "expense", 69.9, "Plano de celular", "contas", "Cartão de crédito");
    add(y, m, 3, "expense", 55.9, "Netflix", "assinaturas", "Cartão de crédito");
    add(y, m, 3, "expense", 21.9, "Spotify", "assinaturas", "Cartão de crédito");
    add(y, m, 18, "expense", 39.9, "iCloud + apps", "assinaturas", "Cartão de crédito");
    add(y, m, 7, "expense", 129.9, "Academia", "saude", "Cartão de débito");
    add(y, m, 6, "expense", 289, "Curso online", "educacao", "Cartão de crédito");
    for (const d of [2, 9, 16, 23, 29]) add(y, m, d, "expense", between(180, 420), "Supermercado", "alimentacao", "Cartão de débito");
    for (let i = 0; i < 6; i++) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(28, 140), ["iFood", "Restaurante", "Padaria", "Almoço trabalho"][i % 4], "alimentacao", i % 2 ? "Pix" : "Cartão de crédito");
    for (let i = 0; i < 7; i++) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(14, 48), "Uber", "transporte", "Cartão de crédito");
    add(y, m, 4, "expense", between(220, 320), "Gasolina", "transporte", "Cartão de crédito");
    add(y, m, 19, "expense", between(180, 280), "Gasolina", "transporte", "Cartão de crédito");
    for (let i = 0; i < 3; i++) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(40, 220), ["Cinema", "Bar com amigos", "Show"][i], "lazer", "Pix");
    for (let i = 0; i < 2; i++) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(60, 480), ["Roupas", "Eletrônicos", "Casa e decoração"][Math.floor(rand() * 3)], "compras", "Cartão de crédito");
    if (rand() > .5) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(35, 190), "Farmácia", "saude", "Cartão de débito");
    if (rand() > .6) add(y, m, 1 + Math.floor(rand() * 28), "expense", between(30, 160), "Presente", "outros", "Pix");
  }
  return { transactions: txs, budgets: { ...defaultBudgets } };
}
