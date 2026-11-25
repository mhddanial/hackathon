import type { RecordedSailing, ServiceKind, Terminal } from "@/types/departure";

export const terminalLabels: Record<Terminal, string> = { batu_ampar: "Batu Ampar", batam_center: "Batam Center", sekupang: "Sekupang" };
export const serviceLabels: Record<ServiceKind, string> = { cargo: "Cargo", passenger_hand_carry: "Passenger / hand carry" };

// Raw catalog clocks are source values, never inferred WIB occurrences.
export function sailingLabel(row: RecordedSailing): string {
  return `${row.synthetic ? "Simulation · " : ""}${row.destination} · ${row.serviceDate || "Date unverified"} · ${row.departure ? `Source ${row.departure}` : "Departure unverified"} · Cutoff ${row.cutoff || "unverified"} · Ref ${row.id.slice(-6)}`;
}
