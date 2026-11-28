"use client";
import { useEffect } from "react";

/** Registers the offline service worker and asks the browser to keep saved data. */
export default function Pwa() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sw.js`).catch(() => undefined);
    }
    navigator.storage?.persist?.().catch(() => undefined);
  }, []);
  return null;
}
