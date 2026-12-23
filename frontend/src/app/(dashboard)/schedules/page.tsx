"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, Calendar, Ship, RefreshCw, Anchor, Search } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

interface Schedule {
  id: string;
  terminal_id: string;
  terminal_name: string;
  destination: string;
  departure_time: string;
  cutoff_time: string;
  vessel_type: string;
  cargo_capacity_tons: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8080";

export default function FerrySchedulesPage() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTerminal, setSelectedTerminal] = useState("all");

  const [search, setSearch] = useState("");
  const [selectedDestination, setSelectedDestination] = useState("all");

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/schedules`);
      const data = await res.json();
      setSchedules(data.schedules || []);
    } catch (error) {
      console.error("Failed to fetch schedules", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, []);

  const destinations = [...new Set(schedules.map(s => s.destination))].sort();
  const keyword = search.trim().toLowerCase();

  const filteredSchedules = schedules.filter(s =>
    (selectedTerminal === "all" || s.terminal_id.toLowerCase() === selectedTerminal.toLowerCase()) &&
    (selectedDestination === "all" || s.destination === selectedDestination) &&
    [s.terminal_name, s.destination, s.vessel_type, s.departure_time]
      .some(value => (value ?? "").toLowerCase().includes(keyword))
  );

  const resetFilters = () => {
    setSearch("");
    setSelectedTerminal("all");
    setSelectedDestination("all");
  };

  const terminals = [
    { id: "all", name: "All Terminals" },
    { id: "TM001", name: "Batu Ampar Port" },
    { id: "TM002", name: "Batam Center Ferry Terminal" },
    { id: "TM003", name: "Sekupang Ferry Terminal" }
  ];

  return (
    <div className="flex min-w-0 flex-col">
      {/* Header */}
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight text-foreground">Ferry Schedules</h1>
          <p className="text-sm text-[#5E6470]">Recorded departure times and cargo capacity.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={fetchSchedules} variant="outline" className="rounded-lg px-4 h-10 bg-white border-[#E2E8F0] text-[#5E6470] hover:bg-slate-50 shadow-sm font-medium">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Sync Now
          </Button>
        </div>
      </div>

      <div>
          <Card className="w-full gap-0 overflow-hidden rounded-[16px] border-[#E2E8F0] bg-white py-0 shadow-sm">
            
            <Tabs defaultValue="all" value={selectedTerminal} onValueChange={setSelectedTerminal} className="flex w-full flex-col">
              
              <div className="flex flex-col items-start justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8F9FB]/50 p-4 xl:flex-row xl:items-center">
                <div className="w-full min-w-0 overflow-x-auto overflow-y-hidden xl:w-auto">
                <TabsList className="w-max bg-transparent space-x-2">
                  {terminals.map(term => (
                    <TabsTrigger 
                      key={term.id} 
                      value={term.id}
                      className="rounded-lg px-4 py-2 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-[#2563EB] text-[#5E6470]"
                    >
                      {term.name}
                    </TabsTrigger>
                  ))}
                </TabsList>
                </div>
                
                <div className="flex items-center bg-white px-4 py-2 rounded-lg border border-[#E2E8F0]">
                  <Calendar className="w-4 h-4 text-[#5E6470] mr-2" />
                  <span className="text-xs font-medium text-[#1A1D27]">{new Date().toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 sm:flex-row sm:items-center">
                <label className="relative flex-1">
                  <span className="sr-only">Search schedules</span>
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="search"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search terminal, destination, vessel, or time"
                    className="h-10 w-full rounded-lg border border-[#E2E8F0] bg-white pl-9 pr-3 text-sm text-[#1A1D27]"
                  />
                </label>
                <select
                  aria-label="Filter by destination"
                  value={selectedDestination}
                  onChange={e => setSelectedDestination(e.target.value)}
                  className="h-10 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#1A1D27]"
                >
                  <option value="all">All destinations</option>
                  {destinations.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <span className="text-xs text-[#5E6470]" aria-live="polite">
                  {loading ? "Loading" : `${filteredSchedules.length} of ${schedules.length} schedules`}
                </span>
              </div>

              <div className="w-full [&>[data-slot=table-container]]:max-h-[max(12rem,calc(100dvh-24rem))] [&>[data-slot=table-container]]:overflow-auto">
                {loading ? (
                  <div className="flex min-h-[300px] items-center justify-center text-[#5E6470]">
                    <RefreshCw className="w-6 h-6 animate-spin mr-2" />
                    Loading schedules...
                  </div>
                ) : filteredSchedules.length > 0 ? (
                  <Table>
                    <TableHeader className="sticky top-0 z-10 bg-white">
                      <TableRow className="border-b border-[#E2E8F0] hover:bg-transparent">
                        <TableHead className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest px-6 py-4">Departure</TableHead>
                        <TableHead className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest px-6 py-4">Port Cut-off</TableHead>
                        <TableHead className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest px-6 py-4">Vessel / Terminal</TableHead>
                        <TableHead className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest px-6 py-4">Destination</TableHead>
                        <TableHead className="text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest px-6 py-4">Capacity</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSchedules.map((schedule) => (
                        <TableRow key={schedule.id} className="border-b border-[#E2E8F0] hover:bg-[#F8F9FB] transition-colors">
                          
                          <TableCell className="px-6 py-4">
                            <span className="text-sm font-bold text-[#1A1D27]">{schedule.departure_time.substring(0, 5)}</span>
                          </TableCell>
                          
                          <TableCell className="px-6 py-4">
                            <Badge variant="outline" className="bg-[#FEF2F2] text-[#EF4444] border-transparent font-bold rounded-md">
                              {schedule.cutoff_time?.substring(0, 5) ?? "-"}
                            </Badge>
                          </TableCell>
                          
                          <TableCell className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-md bg-[#F1F5F9] flex items-center justify-center shrink-0">
                                <Ship className="w-4 h-4 text-[#64748B]" />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-[#1A1D27]">{schedule.vessel_type}</p>
                                <div className="flex items-center gap-1 text-[11px] text-[#94A3B8] mt-0.5">
                                  <Anchor className="w-3 h-3" /> {schedule.terminal_name}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          
                          <TableCell className="px-6 py-4">
                            <p className="text-sm font-medium text-[#1A1D27] flex items-center gap-2">
                              <MapPin className="w-3.5 h-3.5 text-[#94A3B8]" />
                              {schedule.destination}
                            </p>
                          </TableCell>
                          
                          <TableCell className="px-6 py-4">
                            <Badge variant="secondary" className="font-semibold bg-[#F1F5F9] text-[#475569]">
                              {schedule.cargo_capacity_tons} Tons
                            </Badge>
                          </TableCell>
                          

                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="flex min-h-[300px] flex-col items-center justify-center p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-[#F1F5F9] flex items-center justify-center mb-4">
                      <Ship className="w-8 h-8 text-[#94A3B8]" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#1A1D27] mb-1">No schedules found</h3>
                    <p className="text-sm text-[#64748B] max-w-[250px] mb-4">
                      No schedules match your search or filters.
                    </p>
                    <Button onClick={resetFilters} variant="outline" className="rounded-lg border-[#E2E8F0]">
                      Clear filters
                    </Button>
                  </div>
                )}
              </div>
            </Tabs>
          </Card>
      </div>
    </div>
  );
}