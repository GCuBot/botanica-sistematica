"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

export default function HerbariumVisit() {
  useEffect(() => {
    let last = 0;
    async function visit() {
      if (document.hidden || Date.now() - last < 600000) return;
      last = Date.now();
      await supabase.rpc("herbarium_visit");
    }
    void visit();
    const events = ["pointerdown", "keydown", "visibilitychange"] as const;
    for (const event of events) document.addEventListener(event, visit);
    return () => {
      for (const event of events) document.removeEventListener(event, visit);
    };
  }, []);
  return null;
}
