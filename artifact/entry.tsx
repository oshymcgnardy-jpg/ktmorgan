import { createRoot } from "react-dom/client";
import FinanceDashboard, { financePresets } from "@/components/ui/finance-dashboard";
import { createLocalStore, type FinanceStore } from "@/lib/finance";
import { createDbStore } from "./db-store";
import { useEffect, useState } from "react";

// Warm studio-like backdrop (remote photos are blocked on the artifact host).
const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000' preserveAspectRatio='xMidYMid slice'>
<defs>
<linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#c9a98c'/><stop offset='.55' stop-color='#a5826a'/><stop offset='1' stop-color='#6e5141'/></linearGradient>
<radialGradient id='a' cx='.22' cy='.18' r='.55'><stop offset='0' stop-color='#f4e3cf' stop-opacity='.95'/><stop offset='1' stop-color='#f4e3cf' stop-opacity='0'/></radialGradient>
<radialGradient id='b' cx='.85' cy='.75' r='.5'><stop offset='0' stop-color='#5c6f9e' stop-opacity='.45'/><stop offset='1' stop-color='#5c6f9e' stop-opacity='0'/></radialGradient>
<linearGradient id='w' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff4e6' stop-opacity='.55'/><stop offset='1' stop-color='#fff4e6' stop-opacity='0'/></linearGradient>
</defs>
<rect width='1600' height='1000' fill='url(#g)'/>
<rect width='1600' height='1000' fill='url(#a)'/>
<rect width='1600' height='1000' fill='url(#b)'/>
<g fill='url(#w)'><polygon points='980,0 1120,0 820,1000 600,1000'/><polygon points='1180,0 1260,0 1000,1000 880,1000'/><polygon points='1320,0 1360,0 1150,1000 1080,1000'/></g>
<rect y='760' width='1600' height='240' fill='#4a362b' opacity='.35'/>
</svg>`;
const background = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

function useHostTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(html.dataset.theme ? html.dataset.theme === "dark" : media.matches);
    const mo = new MutationObserver(update);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    media.addEventListener("change", update);
    update();
    return () => { mo.disconnect(); media.removeEventListener("change", update); };
  }, []);
  return dark;
}

/** Placeholder while the account store connects. */
const connecting: FinanceStore = {
  label: "Conectando…",
  subscribe: (_onData, onStatus) => { onStatus("loading"); return () => {}; },
  upsertTransaction: async () => {}, deleteTransaction: async () => {}, saveBudgets: async () => {}, replaceAll: async () => {},
};

function App() {
  const dark = useHostTheme();
  const [store, setStore] = useState<FinanceStore>(connecting);
  useEffect(() => {
    let alive = true;
    createDbStore().catch(() => null).then(s => {
      if (!alive) return;
      if (s) return setStore(s);
      const local = createLocalStore();
      setStore({ ...local, label: "Salvo só neste navegador" });
    });
    return () => { alive = false; };
  }, []);
  return <FinanceDashboard store={store} workspaceName="KTmorgan" colors={financePresets.blue}
    backgroundImage={background} backgroundCredit={undefined} initialTheme={dark ? "dark" : "light"} />;
}

createRoot(document.getElementById("root")!).render(<App />);
