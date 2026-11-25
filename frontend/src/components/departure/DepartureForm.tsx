"use client";

import { useEffect, useState } from "react";
import { Clock3, MapPin, RefreshCw, Ship, Square, ArrowRight, AlertTriangle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { batamLocations } from "@/lib/locations";
import { createDepartureApi } from "@/lib/departure-api";
import { createClient } from "@/utils/supabase/client";
import { dayType } from "@/lib/departure-contract";
import { terminalLabels, serviceLabels, sailingLabel } from "@/lib/departure-display";
import type { DepartureFormValues } from "@/lib/departure-form";
import type { RecordedSailing } from "@/types/departure";

const automatic = "__automatic__", custom = "__custom__";
const labels: Record<keyof DepartureFormValues, string> = {
  origin: "Starting location", terminal: "Arrival terminal", ferry_destination: "Ferry destination", service_kind: "Required service",
  departure_date: "Road departure date · WIB", departure_time: "Road departure time · WIB", service_date: "Ferry service date · WIB", schedule_id: "Target sailing",
};
const normalized = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
function FormSection({ number, title, description, icon: Icon, children }: { number: number; title: string; description: string; icon: typeof MapPin; children: React.ReactNode }) {
  return <fieldset className="min-w-0 space-y-4">
    <legend className="mb-1 flex items-center gap-2 text-sm font-semibold"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">{number}</span><Icon aria-hidden="true" className="size-4 text-muted-foreground" />{title}</legend>
    <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>{children}
  </fieldset>;
}
export function DepartureForm({ form, fields, loading, expired, account, update, calculate, stop }: {
  form: DepartureFormValues; fields: Record<string, string>; loading: boolean; expired: boolean; account: string;
  update: (key: keyof DepartureFormValues, value: string) => void; calculate: () => void; stop: () => void;
}) {
  const [rows, setRows] = useState<RecordedSailing[]>([]);
  const [reference, setReference] = useState("Loading recorded sailings…"), [retry, setRetry] = useState(0);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [customOriginSelected, setCustomOriginSelected] = useState(false), [customDestinationSelected, setCustomDestinationSelected] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { controller.abort(); setCatalogFailed(true); setReference("Recorded sailings timed out. Retry the catalog or use automatic selection."); }, 10000);
    void (async () => {
      try {
        const data = await createDepartureApi(account, createClient().auth).sailings(controller.signal);
        if (!controller.signal.aborted) { setRows(data); setCatalogFailed(false); setReference(data.length ? `${data.length} recorded sailings loaded. Dates and permissions still need verification.` : "No selectable recorded sailings. Automatic selection can still explain missing data."); }
      } catch { if (!controller.signal.aborted) { setCatalogFailed(true); setReference("Recorded sailings are unavailable. Retry the catalog or use automatic selection."); } }
      finally { window.clearTimeout(timer); }
    })();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [account, retry]);

  const origin = batamLocations.find(row => [row.name, row.id, ...row.aliases].some(value => normalized(value) === normalized(form.origin)));
  const customOrigin = customOriginSelected || (!origin && !!form.origin);
  const destinations = [...new Set(rows.filter(row => row.terminal === form.terminal).map(row => row.destination))];
  const knownDestination = destinations.find(value => normalized(value) === normalized(form.ferry_destination));
  const customDestination = customDestinationSelected || (!knownDestination && !!form.ferry_destination);
  const options = rows.filter(row => row.terminal === form.terminal && (!form.ferry_destination.trim() || normalized(row.destination) === normalized(form.ferry_destination)) && (!row.serviceDate || row.serviceDate === form.service_date));
  const selected = rows.find(row => row.id === form.schedule_id);
  const retained = !!form.schedule_id && !options.some(row => row.id === form.schedule_id);
  let day = "All road times use Asia/Jakarta (WIB, UTC+07:00).";
  try { day = `${dayType(form.departure_date) === "weekday" ? "Weekday" : "Weekend"} · Asia/Jakarta (WIB, UTC+07:00)`; } catch { /* Incomplete form. */ }

  const accessibility = (key: keyof DepartureFormValues, hint = false) => ({
    id: `dep-${key}`, "aria-invalid": !!fields[key],
    "aria-describedby": [hint ? `dep-${key}-hint` : "", fields[key] ? `dep-${key}-error` : ""].filter(Boolean).join(" ") || undefined,
  });
  const field = (key: keyof DepartureFormValues, control: React.ReactNode, hint?: string) => <div className="min-w-0 space-y-2">
    <label htmlFor={`dep-${key}`} className="block text-sm font-medium">{labels[key]}</label>{control}
    {hint && <p id={`dep-${key}-hint`} className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    {fields[key] && <p id={`dep-${key}-error`} className="text-sm text-destructive">{fields[key]}</p>}
  </div>;
  const select = (key: keyof DepartureFormValues, value: string, choices: { value: string; label: string }[], placeholder: string, onChange: (value: string) => void, hint = false) => <Select value={value || null} onValueChange={value => { if (value !== null) onChange(value); }}>
    <SelectTrigger {...accessibility(key, hint)} className="min-h-11 w-full min-w-0" title={choices.find(choice => choice.value === value)?.label}>
      <SelectValue placeholder={placeholder}>{(value: string | null) => choices.find(choice => choice.value === value)?.label || placeholder}</SelectValue>
    </SelectTrigger>
    <SelectContent alignItemWithTrigger={false}>{choices.map(choice => <SelectItem key={choice.value} value={choice.value} className="min-h-11"><span className="min-w-0 whitespace-normal break-words">{choice.label}</span></SelectItem>)}</SelectContent>
  </Select>;
  const date = (key: "departure_date" | "service_date", hint = false) => <Input {...accessibility(key, hint)} value={form[key]} onChange={event => update(key, event.target.value)} className="min-h-11 min-w-0" type="date" />;

  return <Card className="min-w-0 gap-5">
    <CardHeader className="border-b"><CardTitle><h2>Your departure plan</h2></CardTitle><CardDescription>Choose your journey and a recorded ferry service. All planning times are in WIB.</CardDescription></CardHeader>
    <CardContent><form noValidate aria-label="Departure planning inputs" onSubmit={event => { event.preventDefault(); calculate(); }} className="min-w-0 space-y-6">
      {Object.keys(fields).length > 0 && <Alert variant="destructive"><AlertTriangle aria-hidden="true" /><AlertTitle>Review the planning fields</AlertTitle><AlertDescription><ul className="mt-2 space-y-2">{Object.entries(fields).map(([key, value]) => <li key={key}><a className="underline underline-offset-4" href={`#dep-${key}`} onClick={() => document.getElementById(`dep-${key}`)?.focus()}>{labels[key as keyof DepartureFormValues] || key}: {value}</a></li>)}</ul></AlertDescription></Alert>}
      <FormSection number={1} title="Your journey" description="Where will you start, and which terminal will you drive to?" icon={MapPin}>
        {field("origin", <>
          {select("origin", customOrigin ? custom : origin?.name || "", [...batamLocations.map(row => ({ value: row.name, label: row.name })), { value: custom, label: "Custom coordinates" }], "Choose a starting location", value => { setCustomOriginSelected(value === custom); update("origin", value === custom ? "" : value); }, true)}
          {customOrigin && <Input id="dep-origin-coordinates" aria-label="Starting coordinates" aria-invalid={!!fields.origin} aria-describedby={accessibility("origin", true)["aria-describedby"]} value={form.origin} onChange={event => update("origin", event.target.value)} className="min-h-11" placeholder="Latitude, longitude" maxLength={256} autoComplete="off" />}
        </>, "Choose a supported Batam location, or enter latitude, longitude using Custom coordinates.")}
        {field("terminal", select("terminal", form.terminal, Object.entries(terminalLabels).map(([value, label]) => ({ value, label })), "Choose a terminal", value => update("terminal", value)))}
      </FormSection>
      <Separator />
      <FormSection number={2} title="Ferry service" description="Match an existing destination, permission and service date." icon={Ship}>
        {field("ferry_destination", <>
          {select("ferry_destination", customDestination ? custom : knownDestination || "", [...destinations.map(value => ({ value, label: value })), { value: custom, label: "Enter recorded destination" }], "Choose a ferry destination", value => { setCustomDestinationSelected(value === custom); update("ferry_destination", value === custom ? "" : value); }, true)}
          {customDestination && <Input id="dep-ferry_destination-custom" aria-label="Recorded ferry destination" aria-invalid={!!fields.ferry_destination} aria-describedby={accessibility("ferry_destination", true)["aria-describedby"]} value={form.ferry_destination} onChange={event => update("ferry_destination", event.target.value)} className="min-h-11" maxLength={80} placeholder="Exact destination from your records" autoComplete="off" />}
        </>, "If the catalog cannot load, you can still enter an exact recorded destination and use automatic selection.")}
        {field("service_kind", select("service_kind", form.service_kind, Object.entries(serviceLabels).map(([value, label]) => ({ value, label })), "Choose service", value => update("service_kind", value), true), "Cargo or passenger permission must be recorded; a vessel name alone does not confirm eligibility.")}
        {field("service_date", date("service_date", true), "The ferry’s departure date in WIB. Choose the road date or following date explicitly.")}
      </FormSection>
      <Separator />
      <FormSection number={3} title="Road departure" description="When will you leave your starting location?" icon={Clock3}>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {field("departure_date", date("departure_date"))}
          {field("departure_time", <Input {...accessibility("departure_time", true)} value={form.departure_time} onChange={event => update("departure_time", event.target.value)} className="min-h-11 min-w-0" type="time" step={60} />, day)}
        </div>
        {field("schedule_id", select("schedule_id", form.schedule_id || automatic, [{ value: automatic, label: "Automatic selection" }, ...(retained ? [{ value: form.schedule_id, label: selected ? `Retained target · ${sailingLabel(selected)}` : "Retained target · details not verified" }] : []), ...options.map(row => ({ value: row.id, label: sailingLabel(row) }))], "Choose a target", value => update("schedule_id", value === automatic ? "" : value), true), "Automatic selection checks the earliest SAFE, then earliest RISKY sailing; otherwise the latest missed cutoff. A chosen target is never replaced silently.")}
        {retained && <Alert><AlertTriangle aria-hidden="true" /><AlertTitle>Your target is retained</AlertTitle><AlertDescription>Its match with the current journey or catalog is unverified. Review the terminal, destination and service date, or choose Automatic selection.</AlertDescription></Alert>}
        {selected && <div aria-label="Recorded target summary" className="space-y-2 rounded-xl border bg-muted/30 p-3 text-xs leading-relaxed">
          <Badge variant="outline">{selected.synthetic ? "Simulation sailing" : "Recorded target"}</Badge>
          <p className="font-medium">{terminalLabels[selected.terminal]} → {selected.destination}</p>
          <p>Service date: {selected.serviceDate || "Not verified"} · Source departure: {selected.departure || "Not verified"}</p>
          <p>Recorded source cutoff: {selected.cutoff || "Not verified"} · Source timezone: {selected.zone || "Not verified"}</p>
          <details><summary className="flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4">Target identity and verification</summary><dl className="space-y-2 break-words"><div><dt>Recorded target / terminal</dt><dd>{selected.id} / {terminalLabels[selected.terminal]}</dd></div><div><dt>Source timezone / verification</dt><dd>{selected.zone || "Not verified"} / {selected.verified || "Not verified"}</dd></div></dl></details>
        </div>}
      </FormSection>
      <div className="space-y-3 border-t pt-4">
        <Button className="min-h-11 w-full" type="submit" disabled={loading || expired}>{loading ? "Calculating…" : "Calculate recommendation"}<ArrowRight aria-hidden="true" className="size-4" /></Button>
        {loading && <Button className="min-h-11 w-full" variant="outline" type="button" onClick={stop}><Square aria-hidden="true" className="size-4" />Stop</Button>}
        <Button className="min-h-11 w-full" variant="ghost" type="button" onClick={() => { setRows([]); setCatalogFailed(false); setReference("Loading recorded sailings…"); setRetry(value => value + 1); }}><RefreshCw aria-hidden="true" className="size-4" />Reload recorded sailings</Button>
        {catalogFailed ? <Alert><AlertTriangle aria-hidden="true" /><AlertTitle>Catalog could not load</AlertTitle><AlertDescription>{reference}</AlertDescription></Alert> : <p role="status" className="text-xs leading-relaxed text-muted-foreground">{reference}</p>}
        <p className="text-xs leading-relaxed text-muted-foreground">Up to 100 catalog rows are inspected. Unknown date, cutoff, timezone or freshness can make a recommendation unavailable.</p>
      </div>
    </form></CardContent>
  </Card>;
}
