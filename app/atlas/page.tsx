"use client";
import { useEffect, useState } from "react";
import GlassyDashboard, { glassyPresets } from "@/components/ui/glassy-dashboard";

/** The original ATLAS interface (from the pasted component), rebranded KTmorgan with the blue palette. */
export default function AtlasPage() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return <GlassyDashboard workspaceName="KTmorgan" panelFrost={12} colors={glassyPresets.blue} initialTheme={dark ? "dark" : "light"} />;
}
