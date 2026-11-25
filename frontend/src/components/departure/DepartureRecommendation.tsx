"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { AlertTriangle, ArrowLeft, Clock3, Info, Ship } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useDepartureRecommendation } from "@/hooks/use-departure-recommendation";
import { DepartureForm } from "./DepartureForm";
import { DepartureResult } from "./DepartureResult";

function LoadingResult() {
  return <Card aria-hidden="true"><CardContent className="space-y-5"><Skeleton className="h-24 rounded-xl motion-reduce:animate-none" /><div className="grid gap-3 sm:grid-cols-3">{[1, 2, 3].map(key => <Skeleton key={key} className="h-28 rounded-xl motion-reduce:animate-none" />)}</div><Skeleton className="h-64 rounded-xl motion-reduce:animate-none" /></CardContent></Card>;
}
function Workspace({ account }: { account: string }) {
  const state = useDepartureRecommendation(account);
  const errorHeading = useRef<HTMLDivElement>(null);
  const hasFieldErrors = Object.keys(state.fields).length > 0;
  useEffect(() => { if (state.error && !hasFieldErrors) errorHeading.current?.focus(); }, [state.error, hasFieldErrors]);
  return <div className="min-w-0 space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div className="max-w-2xl space-y-2"><h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight"><Ship aria-hidden="true" className="size-6 shrink-0 text-primary" />Departure Recommendation</h1><p className="text-sm leading-relaxed text-muted-foreground">Will your road journey reach the terminal before the ferry cutoff? Compare your estimated arrival with a recorded sailing.</p></div><Badge variant="outline" className="gap-1.5"><Clock3 aria-hidden="true" className="size-3.5" />All planning times in WIB</Badge></header>
    <Alert role="note" className="border-primary/15 bg-primary/5"><Info aria-hidden="true" /><AlertTitle>Plan with the data available</AlertTitle><AlertDescription>Calculated results use synthetic congestion estimates. A recorded sailing still needs verified dates, cutoff and service permission. This is a planning estimate, with no boarding guarantee.</AlertDescription></Alert>
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(20rem,0.85fr)_minmax(0,1.4fr)]">
      <DepartureForm form={state.form} fields={state.fields} loading={state.loading} expired={state.expired} account={account} update={state.update} calculate={() => void state.calculate()} stop={state.stop} />
      <div className="min-w-0 space-y-4" aria-busy={state.loading}>
        <p role="status" aria-live="polite" className={state.loading || state.notice ? "text-sm text-muted-foreground" : "sr-only"}>{state.loading ? "Calculating… Use Stop to cancel." : state.notice || (state.result ? `${state.result.status}: ${state.result.reason}` : "")}</p>
        {state.error && !hasFieldErrors && <Alert variant="destructive" ref={errorHeading} tabIndex={-1} className="outline-offset-4"><AlertTriangle aria-hidden="true" /><AlertTitle>{state.expired ? "Sign in to continue" : "Your recommendation could not be calculated"}</AlertTitle><AlertDescription className="space-y-3"><p>{state.error}</p>{state.expired ? <Link href="/login" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Sign in again</Link> : <Button className="min-h-11" variant="outline" onClick={() => void state.calculate()}>Retry recommendation</Button>}</AlertDescription></Alert>}
        {state.result ? <DepartureResult result={state.result} onUseRoadTime={state.useRoadTime} choose={id => void state.calculate(id)} revise={state.revise} /> : state.loading ? <LoadingResult /> : <div className="flex min-h-80 flex-col items-center justify-center gap-5 rounded-2xl border border-dashed p-6 text-center sm:p-10">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10"><Ship aria-hidden="true" className="size-8 text-primary" /></span>
          <div className="max-w-sm space-y-2"><h2 className="text-base font-semibold">{state.expired ? "Sign in to calculate a new plan" : state.error ? "Review your plan and try again" : "Ready to check your departure?"}</h2><p className="text-sm leading-relaxed text-muted-foreground">Choose your starting location, ferry service and road departure time. Your result will explain the arrival estimate, cutoff and time available.</p></div>
          <p className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex"><ArrowLeft aria-hidden="true" className="size-4" />Start with your departure plan</p>
        </div>}
      </div>
    </div>
  </div>;
}
export function DepartureRecommendation() {
  const { user, session, loading } = useAuth();
  if (loading) return <div className="space-y-4"><p role="status">Loading departure planning…</p><LoadingResult /></div>;
  if (!user || !session) return <Alert><Ship aria-hidden="true" /><AlertTitle>Sign in to plan a departure</AlertTitle><AlertDescription><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href="/login">Sign in</Link></AlertDescription></Alert>;
  // An identity change unmounts all form/results, requests and catalog state.
  return <Workspace key={user.id} account={user.id} />;
}
