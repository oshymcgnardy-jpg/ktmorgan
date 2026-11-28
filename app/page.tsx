"use client";
import { useEffect, useState } from "react";
import FinanceDashboard, { financePresets } from "@/components/ui/finance-dashboard";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Follows the system light/dark preference (or a `dark`/`light` class on <html>). */
function useSystemTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(html.classList.contains("dark") || (!html.classList.contains("light") && media.matches));
    const mo = new MutationObserver(update);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    media.addEventListener("change", update);
    update();
    return () => { mo.disconnect(); media.removeEventListener("change", update); };
  }, []);
  return dark;
}

export default function Home() {
  const dark = useSystemTheme();
  return <FinanceDashboard workspaceName="KTmorgan" colors={financePresets.blue} initialTheme={dark ? "dark" : "light"}
    backgroundImage={`${base}/bg.svg`} backgroundCredit={undefined} />;
}
