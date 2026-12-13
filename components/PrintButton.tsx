"use client";

// components/PrintButton.tsx
//
// Botón "Descargar PDF" / "Imprimir". En iPhone y iPad hay dos casos que fallan en silencio:
//  - Chrome, Firefox y Edge de iPhone/iPad NO pueden imprimir desde una página web (solo Safari).
//  - Cuando la app está agregada a la pantalla de inicio, tampoco abre la impresión.
// En esos casos se muestra una explicación en vez de no hacer nada.

import { useState } from "react";

function printHelp(): string | null {
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIOS) return null;
  if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) {
    return "Este navegador no puede imprimir en iPhone/iPad. Abre esta misma página en Safari y vuelve a tocar el botón.";
  }
  const standalone = (navigator as any).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches;
  if (standalone) {
    return "Desde la app de la pantalla de inicio no se puede imprimir. Abre la página en Safari y vuelve a tocar el botón.";
  }
  return null;
}

export default function PrintButton({
  label = "Descargar PDF",
  className = "bg-gold text-bg rounded-lg px-5 py-2.5 text-sm font-extrabold",
}: {
  label?: string;
  className?: string;
}) {
  const [help, setHelp] = useState<string | null>(null);

  function onClick() {
    const h = printHelp();
    if (h) {
      setHelp(h);
      return;
    }
    setHelp(null);
    try {
      window.print();
    } catch {
      setHelp("No se pudo abrir la impresión. Prueba desde Safari o desde una computadora.");
    }
  }

  return (
    <span className="no-print inline-flex flex-col items-end gap-1">
      <button type="button" onClick={onClick} className={`no-print ${className}`}>
        {label}
      </button>
      {help && <span className="text-[11px] text-red font-bold max-w-[260px] text-right leading-snug">{help}</span>}
    </span>
  );
}
