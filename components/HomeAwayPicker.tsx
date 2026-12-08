"use client";

// Elegir si el equipo juega de local (casa) o de visitante. "Sin definir" lo deja vacío.
const OPTIONS: { value: "home" | "away" | ""; label: string }[] = [
  { value: "home", label: "Local (casa)" },
  { value: "away", label: "Visitante" },
  { value: "", label: "Sin definir" },
];

export default function HomeAwayPicker({
  value,
  onChange,
  small = false,
}: {
  value: "home" | "away" | "";
  onChange: (v: "home" | "away" | "") => void;
  small?: boolean;
}) {
  return (
    <div>
      {!small && <label className="block text-xs font-bold text-muted mb-1.5">¿Jugamos de local o visitante?</label>}
      <div className="flex gap-1.5 flex-wrap">
        {OPTIONS.map((o) => (
          <button
            type="button"
            key={o.value || "none"}
            onClick={() => onChange(o.value)}
            className={`rounded-full ${small ? "px-3 py-1.5" : "px-4 py-2"} text-xs font-bold ${
              value === o.value ? "bg-gold text-bg" : "bg-bg border border-border text-muted"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
