// Etiqueta pequeña LOCAL / VISITA. No muestra nada si el partido no lo tiene definido.
export default function HomeAwayBadge({ value, className = "" }: { value?: string | null; className?: string }) {
  if (value !== "home" && value !== "away") return null;
  return (
    <span
      className={`inline-block align-middle text-[10px] font-extrabold tracking-wider rounded-full px-2 py-0.5 ${
        value === "home" ? "bg-gold text-bg" : "border border-borderMuted text-muted"
      } ${className}`}
    >
      {value === "home" ? "LOCAL" : "VISITA"}
    </span>
  );
}
