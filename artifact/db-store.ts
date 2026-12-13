/* FinanceStore backed by the claude.ai artifact `db` capability.
   Data lives in the viewer's private subtree data/users/<id>/…, one document per month. */
import { defaultBudgets, defaultSettings, isHolding, isTx, monthKey, sanitizeSettings, type Budgets, type FinanceData, type FinanceMeta, type FinanceStore, type StoreStatus, type Transaction } from "@/lib/finance";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Claude = { use(name: string): Promise<any> };

export async function createDbStore(): Promise<FinanceStore | null> {
  const claude = (window as unknown as { claude?: Claude }).claude;
  if (!claude?.use) return null;
  const [db, user, downloads] = await Promise.all([claude.use("db"), claude.use("user"), claude.use("downloads")]);
  if (!db || !user) return null;
  const uid: string | null = await user.id();
  if (!uid) return null;
  const canWrite: boolean | null = await user.can?.("data.write") ?? null;
  if (canWrite === false) return null;

  const months = db.collection(`data/users/${uid}/finance/months`);
  const budgetsDoc = db.doc(`data/users/${uid}/budgets`);
  const metaDoc = db.doc(`data/users/${uid}/meta`);
  let meta: FinanceMeta = { holdings: [], settings: { ...defaultSettings } };
  const byMonth = new Map<string, Transaction[]>();
  let budgets: Budgets = { ...defaultBudgets };
  const listeners = new Set<(d: FinanceData) => void>();
  let queue: Promise<unknown> = Promise.resolve();

  const snapshot = (): FinanceData => ({ transactions: [...byMonth.values()].flat(), budgets, ...meta });
  const emit = () => { const d = snapshot(); listeners.forEach(fn => fn(d)); };
  /** Writes run one after another, so each document gets one write at a time. */
  const enqueue = <T,>(fn: () => Promise<T>) => { const p = queue.then(fn); queue = p.catch(() => undefined); return p; };
  const writeMonth = (key: string) => enqueue(async () => {
    const items = byMonth.get(key) ?? [];
    if (items.length) await months.doc(key).set({ items });
    else await months.doc(key).delete();
  });
  const findMonth = (id: string) => [...byMonth.entries()].find(([, items]) => items.some(t => t.id === id))?.[0];

  return {
    label: "Salvo na sua conta (privado)",
    subscribe(onData, onStatus) {
      listeners.add(onData);
      let gotMonths = false, gotBudgets = false, failed = false;
      const timer = setTimeout(() => { if (!failed) onStatus("stale"); }, 10000);
      const settle = () => { if (gotMonths && gotBudgets && !failed) { clearTimeout(timer); onStatus("ready"); } };
      const fail = (e: { code?: string }) => { failed = true; clearTimeout(timer); onStatus(e?.code === "revoked" ? "readonly" : "error" as StoreStatus); };
      const unMonths = months.onSnapshot((snap: any) => {
        byMonth.clear();
        for (const doc of snap.docs) {
          const items = (doc.data()?.items ?? []) as unknown[];
          byMonth.set(doc.id, items.filter(isTx));
        }
        emit();
        if (!snap.metadata.fromCache) { gotMonths = true; settle(); }
      }, fail);
      const unBudgets = budgetsDoc.onSnapshot((snap: any) => {
        const limits = snap.exists ? snap.data()?.limits : null;
        budgets = { ...defaultBudgets, ...(limits && typeof limits === "object" ? limits : {}) };
        emit();
        if (!snap.metadata.fromCache) { gotBudgets = true; settle(); }
      }, fail);
      const unMeta = metaDoc.onSnapshot((snap: any) => {
        const d = snap.exists ? snap.data() : null;
        meta = { holdings: Array.isArray(d?.holdings) ? d.holdings.filter(isHolding) : [], settings: sanitizeSettings(d?.settings) };
        emit();
      }, () => undefined);
      return () => { clearTimeout(timer); unMonths(); unBudgets(); unMeta(); listeners.delete(onData); };
    },
    async upsertTransaction(tx) {
      const oldKey = findMonth(tx.id), newKey = monthKey(tx.date);
      if (oldKey) byMonth.set(oldKey, byMonth.get(oldKey)!.filter(t => t.id !== tx.id));
      byMonth.set(newKey, [...(byMonth.get(newKey) ?? []), tx]);
      emit();
      if (oldKey && oldKey !== newKey) await writeMonth(oldKey);
      await writeMonth(newKey);
    },
    async deleteTransaction(id) {
      const key = findMonth(id);
      if (!key) return;
      byMonth.set(key, byMonth.get(key)!.filter(t => t.id !== id));
      emit();
      await writeMonth(key);
    },
    async saveBudgets(next) {
      budgets = next;
      emit();
      await enqueue(() => budgetsDoc.set({ limits: next }));
    },
    async saveMeta(next) {
      meta = { holdings: next.holdings, settings: sanitizeSettings(next.settings) };
      emit();
      await enqueue(() => metaDoc.set(JSON.parse(JSON.stringify(meta))));
    },
    async replaceAll(next) {
      const oldKeys = [...byMonth.keys()];
      byMonth.clear();
      for (const tx of next.transactions) {
        const k = monthKey(tx.date);
        byMonth.set(k, [...(byMonth.get(k) ?? []), tx]);
      }
      budgets = next.budgets;
      emit();
      for (const k of new Set([...oldKeys, ...byMonth.keys()])) await writeMonth(k);
      await enqueue(() => budgetsDoc.set({ limits: next.budgets }));
      meta = { holdings: next.holdings ?? [], settings: sanitizeSettings(next.settings) };
      emit();
      await enqueue(() => metaDoc.set(JSON.parse(JSON.stringify(meta))));
    },
    saveFile: downloads ? async (filename, content) => { await downloads.save({ filename, data: filename.endsWith(".csv") ? "\ufeff" + content : content }); } : undefined,
  };
}
