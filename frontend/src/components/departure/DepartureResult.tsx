"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, Info, MapPin, Ship, Timer, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { signedBuffer, wib } from "@/lib/departure-form";
import { terminalLabels, serviceLabels } from "@/lib/departure-display";
import type { DepartureResult as Result, DepartureStatus } from "@/types/departure";

const presentation: Record<DepartureStatus, { title: string; action: string; icon: typeof Info; theme: string }> = {
  SAFE: { title: "Estimated buffer meets the threshold", action: "Review the recorded sailing and planning limits. Recalculate whenever your plan changes.", icon: CheckCircle2, theme: "border-emerald-600/30 bg-emerald-600/10 text-emerald-950 dark:text-emerald-200" },
  RISKY: { title: "Limited buffer before cutoff", action: "Consider an earlier road time or an evaluated alternative, then recalculate. Neither choice guarantees boarding.", icon: AlertTriangle, theme: "border-amber-600/30 bg-amber-500/10 text-amber-950 dark:text-amber-200" },
  MISSED: { title: "Estimated arrival is after cutoff", action: "Your selected sailing is retained. Review an evaluated alternative, if available, or revise your road plan and recalculate.", icon: XCircle, theme: "border-rose-600/30 bg-rose-600/10 text-rose-950 dark:text-rose-200" },
  UNAVAILABLE: { title: "This plan cannot be assessed yet", action: "Review the missing or unverified information below. Correct the plan or reload recorded sailings if appropriate, then calculate again.", icon: Info, theme: "border-border bg-muted/50 text-foreground" },
};
function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return <dl className="grid min-w-0 gap-4 text-sm sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl>;
}
function PlanTime({ value, large = false }: { value: string | null; large?: boolean }) {
  if (value === null) return <span className="text-base font-medium text-muted-foreground">Unavailable</span>;
  const [date, clock] = wib(value).split(", ");
  return <time dateTime={value} className="block" title={wib(value)}><span className={`block font-semibold tabular-nums ${large ? "text-xl tracking-tight sm:text-2xl" : "text-sm"}`}>{clock?.replace(" WIB", "") || date}</span><span className="mt-1 block text-xs text-muted-foreground">{clock ? date : ""} WIB</span></time>;
}
function BufferFact({ value }: { value: number | null }) {
  return <><span className="block break-words text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">{signedBuffer(value)}</span><span className="mt-2 block text-xs leading-relaxed text-muted-foreground">{value === null ? "Required data is unavailable." : value < 0 ? "Estimated arrival is after the recorded cutoff." : value === 0 ? "Estimated arrival is exactly at cutoff; no buffer remains." : "Estimated time remaining before the recorded cutoff."}</span></>;
}
function JourneyTimeline({ result }: { result: Result }) {
  const milestones = [
    { label: "Road departure", at: result.planned_departure_at, icon: MapPin },
    { label: "Estimated terminal arrival", at: result.estimated_arrival_at, icon: MapPin },
    { label: "Recorded cutoff", at: result.selected_schedule?.cutoff_at ?? null, icon: Timer },
    { label: "Ferry departure", at: result.selected_schedule?.departure_at ?? null, icon: Ship },
  ].filter((item): item is typeof item & { at: string } => item.at !== null).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return <section aria-label="Journey timeline" className="space-y-3"><h3 className="text-sm font-semibold">Your journey, in time order</h3><p className="text-xs leading-relaxed text-muted-foreground">The cutoff is the recorded terminal deadline, before ferry departure. Only known timestamps returned for this plan are shown; their source limits still apply.</p>
    <ol className="space-y-0">{milestones.map(({ label, at, icon: Icon }, index) => <li key={label} className="relative flex min-w-0 gap-3 pb-5 last:pb-0">
      {index < milestones.length - 1 && <span aria-hidden="true" className="absolute left-4 top-8 bottom-0 border-l border-dashed" />}
      <span className="z-0 flex size-8 shrink-0 items-center justify-center rounded-full border bg-background"><Icon aria-hidden="true" className="size-3.5 text-muted-foreground" /></span>
      <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1"><p className="pt-1.5 text-sm font-medium">{label}</p><PlanTime value={at} /></div>
    </li>)}</ol>
  </section>;
}
export function DepartureResult({ result, onUseRoadTime, choose, revise }: { result: Result; onUseRoadTime: (at: string) => void; choose: (id: string) => void; revise: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [result]);
  const view = presentation[result.status], Icon = view.icon;
  return <section aria-label="Departure recommendation" className="min-w-0 space-y-5">
    <Card className="min-w-0 gap-5">
      <CardHeader className="gap-4">
        <div className={`space-y-3 rounded-2xl border p-4 ${view.theme}`}>
          <div className="flex items-center gap-2"><Icon aria-hidden="true" className="size-6 shrink-0" /><h2 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-offset-4">{result.status}</h2></div>
          <p className="text-lg font-semibold leading-snug">{view.title}</p><p className="text-sm leading-relaxed">{result.reason}</p>
          <p className="text-xs leading-relaxed">Configured simulation safety buffer: <strong>{result.safety_buffer_min} min</strong>. Meeting this threshold is an estimate, not a boarding guarantee.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{result.selection.mode === "selected" ? "Explicit target retained" : "Automatic selection"}</Badge><Badge variant="secondary">{serviceLabels[result.plan.service_kind]}</Badge></div>
        <CardTitle><h3 className="flex flex-wrap items-center gap-x-2 gap-y-1"><span>{terminalLabels[result.plan.terminal]}</span><ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /><span className="break-words">{result.plan.ferry_destination}</span></h3></CardTitle>
        <CardDescription>Ferry service date: {result.plan.service_date} WIB</CardDescription>
      </CardHeader>
      <CardContent className="min-w-0 space-y-6">
        <dl className="grid min-w-0 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
          <div className="min-w-0 rounded-xl border p-3"><dt className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MapPin aria-hidden="true" className="size-3.5 shrink-0" />Estimated terminal arrival</dt><dd><PlanTime value={result.estimated_arrival_at} large /></dd></div>
          <div className="min-w-0 rounded-xl border p-3"><dt className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Timer aria-hidden="true" className="size-3.5 shrink-0" />Recorded cutoff</dt><dd><PlanTime value={result.selected_schedule?.cutoff_at ?? null} large /></dd></div>
          <div className="min-w-0 rounded-xl border bg-muted/30 p-3"><dt className="mb-3 text-xs font-medium text-muted-foreground">Signed cutoff buffer</dt><dd><BufferFact value={result.buffer_min} /></dd></div>
        </dl>
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground"><p>Buffer = recorded cutoff − estimated arrival. A negative value means arrival after cutoff. Zero leaves no safety buffer.</p>{result.buffer_min !== null && <p>Status is supplied by the backend before display rounding. Buffer display uses two decimals; subminute boundaries can round to zero or the threshold without changing status.</p>}</div>
        <Alert role="note"><Info aria-hidden="true" /><AlertTitle>{result.data_status === "simulation" ? "Planning simulation · synthetic congestion · no boarding guarantee" : "Data unavailable · no calculated safety claim"}</AlertTitle><AlertDescription>{result.sources.schedule === "synthetic_fixture" && <p>Synthetic sailing scenario · not a real sailing.</p>}<p>{result.disclaimer}</p></AlertDescription></Alert>
        {result.warnings.length > 0 && <Alert role="note"><AlertTriangle aria-hidden="true" /><AlertTitle>Important planning limitations</AlertTitle><AlertDescription><ul className="list-inside list-disc space-y-1">{result.warnings.map((warning, index) => <li key={index}>{warning.message}</li>)}</ul></AlertDescription></Alert>}
        {result.selection.truncated && <Alert role="status"><AlertTriangle aria-hidden="true" /><AlertTitle>Comparison is incomplete</AlertTitle><AlertDescription>Candidate limit reached. Comparison is incomplete; alternatives are withheld. No exhaustive earliest-sailing claim is available.</AlertDescription></Alert>}
        <JourneyTimeline result={result} />
        <p className="flex items-center gap-2 text-sm"><Clock3 aria-hidden="true" className="size-4 text-muted-foreground" /><span>Estimated travel duration: <strong>{result.travel_time_min === null ? "Unavailable" : `${result.travel_time_min} min`}</strong></span></p>
        <Separator />
        <section aria-label="Next steps" className="space-y-3"><h3 className="text-sm font-semibold">What to do next</h3><p className="text-sm leading-relaxed text-muted-foreground">{result.status === "MISSED" && result.selection.mode === "automatic" ? "Review the evaluated sailing below. Consider an evaluated alternative, if available, or revise your road plan and recalculate." : view.action}</p>
          {result.latest_departure_estimate_at && <div className="space-y-3 rounded-xl border bg-muted/30 p-4"><p className="text-sm font-medium">Estimated latest road departure</p><PlanTime value={result.latest_departure_estimate_at} /><p className="text-xs leading-relaxed text-muted-foreground">Fixed-duration estimate using this plan’s travel time. It can be in the past. Recalculate for the proposed traffic period after copying this time.</p><Button className="min-h-11 w-full whitespace-normal sm:w-auto" variant="outline" onClick={() => onUseRoadTime(result.latest_departure_estimate_at!)}>Use this road time</Button></div>}
          <Button className="min-h-11 w-full sm:w-auto" variant={result.status === "SAFE" ? "outline" : "default"} onClick={revise}>Revise plan</Button>
        </section>
        {result.status === "UNAVAILABLE" && result.route_estimate && <Alert role="note" className="border-dashed"><Info aria-hidden="true" /><AlertTitle>Route-only estimate · unavailable for decisions</AlertTitle><AlertDescription><p>{result.route_estimate.final_time_min} min · approximate arrival {wib(result.route_estimate.estimated_arrival_at)}</p><p>{result.route_estimate.routing_source} / {result.route_estimate.congestion_status || "congestion unverified"} / context {result.route_estimate.context_verified ? "verified" : "unverified"}. This does not establish a cutoff buffer or safety status.</p></AlertDescription></Alert>}
      </CardContent>
    </Card>

    {result.status !== "UNAVAILABLE" && <section aria-label="Other evaluated sailings" className="space-y-3">
      <div className="space-y-1"><h2 className="text-lg font-semibold">Other evaluated sailings</h2><p className="text-xs leading-relaxed text-muted-foreground">Service date {result.plan.service_date} WIB only · at most 3 · {result.selection.excluded_count} candidates excluded. Choosing a sailing preserves your road departure date and time.</p></div>
      {result.alternatives.length === 0 ? <div className="space-y-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground"><p>No evaluated feasible alternatives on this service date.</p>{result.selection.excluded_count > 0 && <p>Unknown or incompatible records were excluded; review the source limitations.</p>}</div> : <div className="grid min-w-0 gap-4 2xl:grid-cols-2">{result.alternatives.map(alternative => {
        const AlternativeIcon = presentation[alternative.status].icon;
        return <Card key={alternative.schedule.schedule_id} className="min-w-0 gap-4"><CardHeader><div className="flex flex-wrap items-center justify-between gap-2"><Badge variant="outline" className={`gap-1.5 ${presentation[alternative.status].theme}`}><AlternativeIcon aria-hidden="true" className="size-3.5" />{alternative.status}</Badge><span className="text-sm font-semibold tabular-nums">{signedBuffer(alternative.buffer_min)}</span></div><CardTitle>{alternative.schedule.destination || "Destination unverified"}</CardTitle><CardDescription>{alternative.reason}</CardDescription></CardHeader>
          <CardContent className="space-y-4"><Facts rows={[["Ferry departure", <PlanTime key="departure" value={alternative.schedule.departure_at} />], ["Recorded cutoff", <PlanTime key="cutoff" value={alternative.schedule.cutoff_at} />], ["Estimated terminal arrival", <PlanTime key="arrival" value={alternative.estimated_arrival_at} />], ["Terminal", alternative.schedule.terminal ? terminalLabels[alternative.schedule.terminal] : "Not verified"]]} /><p className="text-xs leading-relaxed text-muted-foreground">{alternative.schedule.source === "synthetic_fixture" ? "Simulation sailing · " : ""}Fixed-duration estimate; recalculate for another traffic period.</p><Button className="min-h-11 w-full whitespace-normal" variant="outline" onClick={() => choose(alternative.schedule.schedule_id!)}>Choose and recalculate</Button><details className="text-xs"><summary className="flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4">Sailing identity and sources</summary><div className="space-y-2 break-words"><p>{alternative.schedule.schedule_id}</p><p>Signed buffer: {signedBuffer(alternative.buffer_min)}</p><p>Fixed-duration latest estimate: {wib(alternative.latest_departure_estimate_at)}</p><p>Verification / source: {wib(alternative.schedule.verified_at)} / {alternative.schedule.source || "Not verified"}</p></div></details></CardContent>
        </Card>;
      })}</div>}
    </section>}

    <details className="min-w-0 rounded-2xl border bg-card p-4 text-sm" data-departure-sources>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-medium underline underline-offset-4">Sources, verification and limitations<Info aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /></summary>
      <div className="mt-4 space-y-4 break-words"><Facts rows={[["Reason code", result.reason_code], ["Sailing UUID", result.selected_schedule?.schedule_id || "Not verified"], ["Schedule source", result.sources.schedule || "Not verified"], ["Cutoff source", result.sources.cutoff || "Not verified"], ["Route source", result.sources.route || "Not verified"], ["Congestion source", result.sources.congestion || "Not verified"], ["Source timezone", result.selected_schedule?.source_timezone || "Not verified"], ["Schedule verification", wib(result.selected_schedule?.verified_at ?? null)], ["Original departure / cutoff", `${result.selected_schedule?.source_departure_at || "Not verified"} / ${result.selected_schedule?.source_cutoff_at || "Not verified"}`], ["Calculated at", wib(result.calculated_at)]]} />
        {result.assumptions.length > 0 && <div><h3 className="mb-2 font-medium">Calculation assumptions</h3><ul className="list-inside list-disc space-y-2">{result.assumptions.map((assumption, index) => <li key={index}>{assumption}</li>)}</ul></div>}
        {result.warnings.map((warning, index) => <p key={index}>{warning.code}: {warning.message}</p>)}
        <p>{result.selection.examined_count} examined; {result.selection.excluded_count} excluded; candidate limit {result.selection.candidate_limit}. Counts describe the bounded set, not all records.</p>
        {result.exclusions.length > 0 && <ul className="space-y-1">{result.exclusions.map((exclusion, index) => <li key={index}>{exclusion.schedule_id || "Unidentified record"}: {exclusion.reason_code}</li>)}</ul>}
      </div>
    </details>
  </section>;
}
