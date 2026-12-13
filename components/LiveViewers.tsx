"use client";

// components/LiveViewers.tsx
//
// "N viendo ahora" en la pantalla pública de la transmisión. Usa la presencia en tiempo real de
// Supabase (Realtime Presence): cada pantalla abierta se anota en un canal de ese partido y el
// número es cuántas hay conectadas en este momento. No guarda nada ni identifica a nadie.
// Si Realtime no está disponible, simplemente no se muestra.

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LiveViewers({ streamId }: { streamId: string }) {
  const [count, setCount] = useState<number | null>(null);
  const peakSent = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const key =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const channel = supabase.channel(`live-viewers:${streamId}`, { config: { presence: { key } } });
    channel
      .on("presence", { event: "sync" }, () => {
        const n = Object.keys(channel.presenceState()).length;
        setCount(n);
        // Guarda el máximo del juego (el servidor solo lo sube). Se espera 5 s para no mandar un aviso por cada persona que entra.
        if (n > peakSent.current) {
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            if (n <= peakSent.current) return;
            peakSent.current = n;
            fetch("/api/live-streams/pico", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ streamId, count: n }),
              keepalive: true,
            }).catch(() => {});
          }, 5000);
        }
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          try {
            await channel.track({ at: Date.now() });
          } catch {
            /* sin presencia: no se muestra el contador */
          }
        }
      });

    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [streamId]);

  if (count === null || count < 1) return null;

  return (
    <div className="inline-flex items-center gap-1.5 bg-panel border border-border rounded-full px-3 py-1 text-xs font-bold">
      <span className="w-2 h-2 rounded-full bg-red animate-pulse" />
      {count} {count === 1 ? "persona viendo ahora" : "personas viendo ahora"}
    </div>
  );
}
