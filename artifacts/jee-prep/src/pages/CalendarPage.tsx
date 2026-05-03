import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronLeft, ChevronRight, Plus, X, Trash2, Clock, AlignLeft, Search, Settings } from "lucide-react";

interface CalEvent {
  id: string;
  title: string;
  description?: string;
  start: string;
  end: string;
  color: string;
  recurrence: "none" | "daily" | "weekly";
}

const EVENT_COLORS = ["#4f46e5","#0ea5e9","#10b981","#f59e0b","#ef4444","#8b5cf6"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const CELL_H = 52;

function pad(n: number) { return n.toString().padStart(2,"0"); }
function dateKey(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function isSameDay(a: Date, b: Date) { return dateKey(a) === dateKey(b); }
function toLocal(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function getEventsForDay(events: CalEvent[], day: Date): CalEvent[] {
  return events.filter(e => {
    const s = new Date(e.start);
    if (isSameDay(s, day)) return true;
    if (e.recurrence === "daily") return s <= day;
    if (e.recurrence === "weekly") return s.getDay() === day.getDay() && s <= day;
    return false;
  });
}

// ── Google-style event modal ──────────────────────────────────────────────────
function EventModal({ event, defaultDate, onSave, onDelete, onClose }: {
  event?: CalEvent; defaultDate?: Date;
  onSave: (e: CalEvent) => void; onDelete?: (id: string) => void; onClose: () => void;
}) {
  const now = defaultDate || new Date();
  const [title, setTitle] = useState(event?.title || "");
  const [description, setDescription] = useState(event?.description || "");
  const [color, setColor] = useState(event?.color || EVENT_COLORS[0]);
  const [recurrence, setRecurrence] = useState<CalEvent["recurrence"]>(event?.recurrence || "none");
  const [startVal, setStartVal] = useState(event ? toLocal(event.start) : `${dateKey(now)}T${pad(now.getHours())}:00`);
  const [endVal, setEndVal] = useState(event ? toLocal(event.end) : `${dateKey(now)}T${pad(now.getHours()+1)}:00`);

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({ id: event?.id || Date.now().toString(), title: title.trim(), description, start: new Date(startVal).toISOString(), end: new Date(endVal).toISOString(), color, recurrence });
  };

  return (
    <motion.div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md" initial={{ scale: 0.95, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 16 }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-end px-4 pt-3 pb-1">
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 rounded-full"><X className="h-4 w-4" /></Button>
        </div>
        <div className="px-6 pb-6 space-y-4">
          <input
            value={title} onChange={e => setTitle(e.target.value)}
            placeholder="Add title"
            className="w-full text-xl font-normal border-0 border-b-2 border-primary pb-1 outline-none bg-transparent text-foreground placeholder:text-muted-foreground/50"
            autoFocus
            onKeyDown={e => e.key === "Enter" && handleSave()}
            data-testid="input-event-title"
          />
          <div className="flex gap-1 border-b border-border pb-1">
            <button className="px-3 py-1.5 text-sm text-primary border-b-2 border-primary font-medium -mb-px">Event</button>
            <button className="px-3 py-1.5 text-sm text-muted-foreground">Task</button>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="h-4 w-4 text-muted-foreground mt-2.5 flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Input type="datetime-local" value={startVal} onChange={e => setStartVal(e.target.value)} className="text-xs" style={{ colorScheme: "inherit" }} data-testid="input-event-start" />
                <Input type="datetime-local" value={endVal} onChange={e => setEndVal(e.target.value)} className="text-xs" style={{ colorScheme: "inherit" }} data-testid="input-event-end" />
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {(["none","daily","weekly"] as const).map(r => (
                  <button key={r} className={`px-2.5 py-1 rounded-full text-xs transition-colors ${recurrence === r ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`} onClick={() => setRecurrence(r)} data-testid={`recurrence-${r}`}>
                    {r === "none" ? "Does not repeat" : r === "daily" ? "Every day" : "Every week"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <AlignLeft className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Add description" className="border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 bg-transparent text-sm" data-testid="input-event-desc" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
            <div className="flex gap-2">
              {EVENT_COLORS.map(c => (
                <button key={c} className={`w-6 h-6 rounded-full border-2 transition-all ${color === c ? "border-foreground scale-110" : "border-transparent hover:scale-105"}`} style={{ backgroundColor: c }} onClick={() => setColor(c)} data-testid={`color-option-${c.replace("#","")}`} />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2">
            {event && onDelete && (
              <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => { onDelete(event.id); onClose(); }} data-testid="button-delete-event"><Trash2 className="h-4 w-4" /></Button>
            )}
            <div className="flex-1" />
            <Button variant="ghost" onClick={onClose} className="text-primary">Cancel</Button>
            <Button onClick={handleSave} className="rounded-full px-6" data-testid="button-save-event">Save</Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ── Left-panel mini calendar ──────────────────────────────────────────────────
function SidebarMiniCal({ currentDate, onDateSelect }: { currentDate: Date; onDateSelect: (d: Date) => void }) {
  const [dy, setDy] = useState(currentDate.getFullYear());
  const [dm, setDm] = useState(currentDate.getMonth());
  const today = new Date();
  const first = new Date(dy, dm, 1).getDay();
  const days = new Date(dy, dm + 1, 0).getDate();
  const cells: (number | null)[] = Array(first).fill(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const prev = () => { if (dm === 0) { setDm(11); setDy(y => y-1); } else setDm(m => m-1); };
  const next = () => { if (dm === 11) { setDm(0); setDy(y => y+1); } else setDm(m => m+1); };

  return (
    <div className="px-3 pb-4">
      <div className="flex items-center justify-between mb-1 px-1">
        <span className="text-sm font-medium text-foreground">{MONTHS[dm].slice(0,3)} {dy}</span>
        <div className="flex">
          <button onClick={prev} className="p-1 rounded-full hover:bg-accent"><ChevronLeft className="h-3.5 w-3.5 text-muted-foreground" /></button>
          <button onClick={next} className="p-1 rounded-full hover:bg-accent"><ChevronRight className="h-3.5 w-3.5 text-muted-foreground" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 mb-0.5">
        {["S","M","T","W","T","F","S"].map((d,i) => <div key={i} className="text-center text-[10px] text-muted-foreground font-medium py-0.5">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((day, i) => {
          if (!day) return <div key={i} className="h-7" />;
          const date = new Date(dy, dm, day);
          const isToday = isSameDay(date, today);
          const isSel = isSameDay(date, currentDate);
          return (
            <button key={i} onClick={() => onDateSelect(date)} className={`h-7 w-7 mx-auto text-[11px] rounded-full flex items-center justify-center transition-colors font-medium ${isToday ? "bg-primary text-primary-foreground" : isSel ? "bg-accent text-accent-foreground font-bold" : "text-foreground hover:bg-accent"}`}>
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Month view ─────────────────────────────────────────────────────────────────
function MonthView({ date, events, onDayClick, onEventClick }: { date: Date; events: CalEvent[]; onDayClick: (d: Date) => void; onEventClick: (e: CalEvent) => void }) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const pad2 = first.getDay();
  const cells: (Date | null)[] = [];
  for (let i = pad2 - 1; i >= 0; i--) { const d = new Date(first); d.setDate(-i); cells.push(d); }
  for (let d = 1; d <= last.getDate(); d++) cells.push(new Date(date.getFullYear(), date.getMonth(), d));
  while (cells.length % 7 !== 0) { const d = new Date(last); d.setDate(d.getDate() + cells.length - last.getDate() - pad2 + 1); cells.push(d); }
  const today = new Date();
  const inMonth = (d: Date) => d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border">
        {DAYS.map(d => <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground uppercase tracking-wide">{d}</div>)}
      </div>
      <div className="flex-1 grid grid-cols-7 overflow-hidden" style={{ gridTemplateRows: `repeat(${cells.length/7}, 1fr)` }}>
        {cells.map((day, i) => {
          if (!day) return <div key={i} className="border-b border-r border-border" />;
          const evs = getEventsForDay(events, day);
          const isToday = isSameDay(day, today);
          const cur = inMonth(day);
          return (
            <div key={i} className={`border-b border-r border-border p-1 cursor-pointer hover:bg-accent/40 transition-colors overflow-hidden ${!cur ? "bg-muted/20" : ""}`} onClick={() => cur && onDayClick(day)} data-testid={cur ? `calendar-day-${dateKey(day)}` : undefined}>
              <div className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-medium mb-0.5 ${isToday ? "bg-primary text-primary-foreground font-bold" : cur ? "text-foreground" : "text-muted-foreground/30"}`}>
                {day.getDate()}
              </div>
              <div className="space-y-0.5">
                {evs.slice(0,3).map(ev => (
                  <div key={ev.id} className="text-[10px] font-medium px-1.5 py-0.5 rounded-sm truncate text-white cursor-pointer hover:opacity-80" style={{ backgroundColor: ev.color }} onClick={e => { e.stopPropagation(); onEventClick(ev); }} data-testid={`event-chip-${ev.id}`}>{ev.title}</div>
                ))}
                {evs.length > 3 && <div className="text-[10px] text-muted-foreground px-1.5 font-medium">+{evs.length-3} more</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Week view ─────────────────────────────────────────────────────────────────
function WeekView({ date, events, onSlotClick, onEventClick }: { date: Date; events: CalEvent[]; onSlotClick: (d: Date) => void; onEventClick: (e: CalEvent) => void }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const s = new Date(date); s.setDate(date.getDate() - date.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => { const d = new Date(s); d.setDate(s.getDate()+i); return d; });
  const today = new Date();
  const now = new Date();
  const nowPct = (now.getHours()*60 + now.getMinutes()) / (24*60);
  const isThisWeek = weekDays.some(d => isSameDay(d, today));

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = Math.max(0, nowPct * CELL_H * 24 - 120);
    }
  }, []);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Day header */}
      <div className="grid border-b border-border flex-shrink-0" style={{ gridTemplateColumns: `52px repeat(7, 1fr)` }}>
        <div className="py-2 text-[9px] text-muted-foreground border-r border-border flex items-end justify-center pb-3">UTC+5:30</div>
        {weekDays.map((d, i) => (
          <div key={i} className="py-2 text-center border-r border-border">
            <div className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{DAYS[d.getDay()]}</div>
            <div className={`text-2xl font-normal mx-auto w-10 h-10 flex items-center justify-center rounded-full mt-0.5 ${isSameDay(d, today) ? "bg-primary text-primary-foreground font-bold" : "text-foreground"}`}>
              {d.getDate()}
            </div>
          </div>
        ))}
      </div>

      {/* Time grid */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="relative" style={{ height: `${24 * CELL_H}px` }}>
          {/* Hour lines */}
          {HOURS.map(hour => (
            <div key={hour} className="absolute left-0 right-0 flex items-start border-b border-border/40 pointer-events-none" style={{ top: `${hour * CELL_H}px`, height: `${CELL_H}px` }}>
              <div className="w-[52px] flex-shrink-0 text-[10px] text-muted-foreground text-right pr-2 -mt-2 select-none">
                {hour === 0 ? "" : `${hour > 12 ? hour - 12 : hour} ${hour >= 12 ? "PM" : "AM"}`}
              </div>
              <div className="flex-1 border-l border-border" />
            </div>
          ))}

          {/* Clickable cells */}
          {weekDays.map((day, di) => (
            HOURS.map(hour => (
              <div
                key={`${hour}-${di}`}
                className="absolute cursor-pointer hover:bg-primary/5 transition-colors"
                style={{ top: `${hour * CELL_H}px`, height: `${CELL_H}px`, left: `calc(52px + ${di} * ((100% - 52px) / 7))`, width: `calc((100% - 52px) / 7)` }}
                onClick={() => { const d = new Date(day); d.setHours(hour,0,0,0); onSlotClick(d); }}
                data-testid={hour === 0 ? `week-slot-${dateKey(day)}` : undefined}
              />
            ))
          ))}

          {/* Events */}
          {weekDays.map((day, di) => {
            const dayEvs = getEventsForDay(events, day);
            return dayEvs.map(ev => {
              const sh = new Date(ev.start).getHours();
              const sm = new Date(ev.start).getMinutes();
              const eh = new Date(ev.end).getHours();
              const em = new Date(ev.end).getMinutes();
              const top = (sh + sm/60) * CELL_H;
              const height = Math.max(((eh + em/60) - (sh + sm/60)) * CELL_H, 24);
              return (
                <div
                  key={ev.id}
                  className="absolute rounded text-[10px] font-semibold px-1.5 py-1 cursor-pointer hover:opacity-90 text-white overflow-hidden z-10 shadow-sm"
                  style={{ top, height, backgroundColor: ev.color, left: `calc(54px + ${di} * ((100% - 52px) / 7) + 1px)`, width: `calc((100% - 52px) / 7 - 4px)` }}
                  onClick={e => { e.stopPropagation(); onEventClick(ev); }}
                  data-testid={`week-event-${ev.id}`}
                >
                  {ev.title}
                  <div className="text-[9px] font-normal opacity-80">{pad(sh)}:{pad(sm)} – {pad(eh)}:{pad(em)}</div>
                </div>
              );
            });
          })}

          {/* Current time line */}
          {isThisWeek && (
            <div className="absolute left-0 right-0 flex items-center z-20 pointer-events-none" style={{ top: `${nowPct * 24 * CELL_H}px` }}>
              <div className="w-[52px] flex justify-end pr-1.5 flex-shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
              </div>
              <div className="flex-1 h-px bg-red-500" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function CalendarPage() {
  const [events, setEvents] = useLocalStorage<CalEvent[]>("events", []);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"month" | "week">("week");
  const [modal, setModal] = useState<{ event?: CalEvent; defaultDate?: Date } | null>(null);

  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") Notification.requestPermission();
    const iv = setInterval(() => {
      const now = new Date();
      events.forEach(ev => {
        const diff = (new Date(ev.start).getTime() - now.getTime()) / 60000;
        if (diff > 14.9 && diff <= 15.1) new Notification(`Upcoming: ${ev.title}`, { body: "Starts in 15 min" });
        if (diff > -0.1 && diff < 0.1) new Notification(`Now: ${ev.title}`, { body: ev.description || "Starting now" });
      });
    }, 30000);
    return () => clearInterval(iv);
  }, [events]);

  const saveEvent = (ev: CalEvent) => {
    setEvents(prev => { const ex = prev.find(e => e.id === ev.id); return ex ? prev.map(e => e.id === ev.id ? ev : e) : [...prev, ev]; });
    setModal(null);
  };
  const deleteEvent = (id: string) => { setEvents(prev => prev.filter(e => e.id !== id)); setModal(null); };
  const navigate = (dir: -1 | 1) => setCurrentDate(prev => { const d = new Date(prev); if (view === "month") d.setMonth(d.getMonth()+dir); else d.setDate(d.getDate()+7*dir); return d; });

  const getTitle = () => {
    if (view === "month") return `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
    const s = new Date(currentDate); s.setDate(s.getDate() - s.getDay());
    const e = new Date(s); e.setDate(s.getDate() + 6);
    return s.getMonth() === e.getMonth()
      ? `${MONTHS[s.getMonth()]} ${s.getFullYear()}`
      : `${MONTHS[s.getMonth()].slice(0,3)} – ${MONTHS[e.getMonth()].slice(0,3)} ${e.getFullYear()}`;
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full overflow-hidden bg-background">
      <AnimatePresence>
        {modal !== null && <EventModal event={modal.event} defaultDate={modal.defaultDate} onSave={saveEvent} onDelete={deleteEvent} onClose={() => setModal(null)} />}
      </AnimatePresence>

      {/* Left sidebar */}
      <div className="w-56 flex-shrink-0 border-r border-border flex flex-col bg-background pt-4">
        <div className="px-3 mb-4">
          <button
            onClick={() => setModal({ defaultDate: new Date() })}
            className="flex items-center gap-2 pl-4 pr-6 py-3 rounded-2xl shadow-md bg-background border border-border text-foreground text-sm font-medium hover:shadow-lg transition-shadow"
            data-testid="button-new-event"
          >
            <Plus className="h-5 w-5 text-muted-foreground" />
            Create
          </button>
        </div>
        <SidebarMiniCal currentDate={currentDate} onDateSelect={d => setCurrentDate(d)} />
        <div className="px-4 mt-2">
          <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">My calendars</p>
          <div className="space-y-1.5">
            {["JEE Prep","Study Goals","Exams"].map((name, i) => (
              <div key={name} className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: EVENT_COLORS[i] }} />
                <span className="text-sm text-foreground">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header — Google Calendar style */}
        <div className="flex items-center gap-2 px-4 h-14 border-b border-border flex-shrink-0">
          <Button variant="outline" size="sm" className="rounded-full px-4 text-sm" onClick={() => setCurrentDate(new Date())} data-testid="button-today">
            Today
          </Button>
          <button className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-accent transition-colors" onClick={() => navigate(-1)} data-testid="button-prev-period">
            <ChevronLeft className="h-5 w-5 text-foreground" />
          </button>
          <button className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-accent transition-colors" onClick={() => navigate(1)} data-testid="button-next-period">
            <ChevronRight className="h-5 w-5 text-foreground" />
          </button>
          <h1 className="text-xl font-normal text-foreground ml-1">{getTitle()}</h1>

          <div className="ml-auto flex items-center gap-1">
            <button className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-accent transition-colors">
              <Search className="h-5 w-5 text-muted-foreground" />
            </button>
            <button className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-accent transition-colors">
              <Settings className="h-5 w-5 text-muted-foreground" />
            </button>
            <div className="flex border border-border rounded-lg overflow-hidden ml-1">
              {(["month","week"] as const).map(v => (
                <button key={v} className={`px-3 py-1.5 text-sm capitalize transition-colors ${view === v ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-accent"}`} onClick={() => setView(v)} data-testid={`view-${v}`}>
                  {v === "month" ? "Month" : "Week"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {view === "month"
          ? <MonthView date={currentDate} events={events} onDayClick={d => setModal({ defaultDate: d })} onEventClick={ev => setModal({ event: ev })} />
          : <WeekView date={currentDate} events={events} onSlotClick={d => setModal({ defaultDate: d })} onEventClick={ev => setModal({ event: ev })} />
        }
      </div>
    </motion.div>
  );
}
