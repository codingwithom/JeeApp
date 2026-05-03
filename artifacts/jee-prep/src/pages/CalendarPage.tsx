import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ChevronLeft, ChevronRight, Plus, X, Trash2, Clock, AlignLeft, Calendar,
} from "lucide-react";

interface CalEvent {
  id: string;
  title: string;
  description?: string;
  start: string;
  end: string;
  color: string;
  recurrence: "none" | "daily" | "weekly";
}

const EVENT_COLORS = [
  "#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
];

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

function pad(n: number) { return n.toString().padStart(2, "0"); }
function dateKey(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function isSameDay(a: Date, b: Date) { return dateKey(a) === dateKey(b); }
function toLocalDatetimeInput(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getEventsForDay(events: CalEvent[], day: Date): CalEvent[] {
  return events.filter(e => {
    const start = new Date(e.start);
    if (isSameDay(start, day)) return true;
    if (e.recurrence === "daily") return new Date(e.start) <= day;
    if (e.recurrence === "weekly") {
      const startDay = start.getDay();
      return startDay === day.getDay() && new Date(e.start) <= day;
    }
    return false;
  });
}

function EventModal({
  event,
  defaultDate,
  onSave,
  onDelete,
  onClose,
}: {
  event?: CalEvent;
  defaultDate?: Date;
  onSave: (e: CalEvent) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}) {
  const now = defaultDate || new Date();
  const [title, setTitle] = useState(event?.title || "");
  const [description, setDescription] = useState(event?.description || "");
  const [color, setColor] = useState(event?.color || EVENT_COLORS[0]);
  const [recurrence, setRecurrence] = useState<CalEvent["recurrence"]>(event?.recurrence || "none");
  const [startVal, setStartVal] = useState(
    event ? toLocalDatetimeInput(event.start) : `${dateKey(now)}T${pad(now.getHours())}:00`
  );
  const [endVal, setEndVal] = useState(
    event ? toLocalDatetimeInput(event.end) : `${dateKey(now)}T${pad(now.getHours() + 1)}:00`
  );

  const handleSave = () => {
    if (!title.trim()) return;
    onSave({
      id: event?.id || Date.now().toString(),
      title: title.trim(),
      description,
      start: new Date(startVal).toISOString(),
      end: new Date(endVal).toISOString(),
      color,
      recurrence,
    });
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="bg-[#1a1f2e] border border-white/10 rounded-2xl p-6 w-full max-w-md"
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-white">{event ? "Edit Event" : "New Event"}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8"><X className="h-4 w-4" /></Button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <label className="text-xs text-muted-foreground">Title *</label>
            </div>
            <Input
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Event title"
              className="bg-black/50 border-white/10"
              autoFocus
              data-testid="input-event-title"
            />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <AlignLeft className="h-4 w-4 text-muted-foreground" />
              <label className="text-xs text-muted-foreground">Description</label>
            </div>
            <Input
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Add description"
              className="bg-black/50 border-white/10"
              data-testid="input-event-desc"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Start</label>
              <Input
                type="datetime-local"
                value={startVal}
                onChange={e => setStartVal(e.target.value)}
                className="bg-black/50 border-white/10 text-xs"
                data-testid="input-event-start"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">End</label>
              <Input
                type="datetime-local"
                value={endVal}
                onChange={e => setEndVal(e.target.value)}
                className="bg-black/50 border-white/10 text-xs"
                data-testid="input-event-end"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Color</label>
            <div className="flex gap-2">
              {EVENT_COLORS.map(c => (
                <button
                  key={c}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${color === c ? "border-white scale-110" : "border-transparent hover:scale-105"}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  data-testid={`color-option-${c.replace("#", "")}`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Repeat</label>
            <div className="flex gap-2">
              {(["none", "daily", "weekly"] as const).map(r => (
                <button
                  key={r}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${recurrence === r ? "bg-primary text-white" : "bg-white/5 text-muted-foreground hover:bg-white/10"}`}
                  onClick={() => setRecurrence(r)}
                  data-testid={`recurrence-${r}`}
                >
                  {r === "none" ? "No repeat" : r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-6">
          {event && onDelete && (
            <Button
              variant="destructive"
              size="icon"
              className="flex-shrink-0"
              onClick={() => { onDelete(event.id); onClose(); }}
              data-testid="button-delete-event"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button variant="outline" className="flex-1 border-white/10" onClick={onClose}>Cancel</Button>
          <Button className="flex-1" onClick={handleSave} data-testid="button-save-event">
            {event ? "Update" : "Create Event"}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function MonthView({ date, events, onDayClick, onEventClick }: {
  date: Date;
  events: CalEvent[];
  onDayClick: (d: Date) => void;
  onEventClick: (e: CalEvent) => void;
}) {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const startPad = firstDay.getDay();
  const totalCells = Math.ceil((startPad + lastDay.getDate()) / 7) * 7;
  const cells: (Date | null)[] = Array.from({ length: totalCells }, (_, i) => {
    const dayNum = i - startPad + 1;
    if (dayNum < 1 || dayNum > lastDay.getDate()) return null;
    return new Date(date.getFullYear(), date.getMonth(), dayNum);
  });

  const today = new Date();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-7 border-b border-white/5">
        {DAYS.map(d => (
          <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">{d}</div>
        ))}
      </div>
      <div className="flex-1 grid grid-cols-7 grid-rows-6 overflow-hidden">
        {cells.map((day, i) => {
          const dayEvents = day ? getEventsForDay(events, day) : [];
          const isToday = day ? isSameDay(day, today) : false;
          const isCurrentMonth = day !== null;
          return (
            <div
              key={i}
              className={`border-b border-r border-white/5 p-1.5 min-h-[80px] cursor-pointer hover:bg-white/3 transition-colors overflow-hidden ${!isCurrentMonth ? "opacity-0 pointer-events-none" : ""}`}
              onClick={() => day && onDayClick(day)}
              data-testid={day ? `calendar-day-${dateKey(day)}` : undefined}
            >
              {day && (
                <>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium mb-1 ${isToday ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}>
                    {day.getDate()}
                  </div>
                  <div className="space-y-0.5">
                    {dayEvents.slice(0, 3).map(ev => (
                      <div
                        key={ev.id}
                        className="text-[10px] font-medium px-1.5 py-0.5 rounded truncate cursor-pointer hover:opacity-80"
                        style={{ backgroundColor: ev.color + "33", color: ev.color, border: `1px solid ${ev.color}44` }}
                        onClick={e => { e.stopPropagation(); onEventClick(ev); }}
                        data-testid={`event-chip-${ev.id}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-muted-foreground px-1">+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({ date, events, onSlotClick, onEventClick }: {
  date: Date;
  events: CalEvent[];
  onSlotClick: (d: Date) => void;
  onEventClick: (e: CalEvent) => void;
}) {
  const startOfWeek = new Date(date);
  startOfWeek.setDate(date.getDate() - date.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });
  const today = new Date();

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="grid grid-cols-8 border-b border-white/5 flex-shrink-0">
        <div className="py-2 text-center text-xs text-muted-foreground border-r border-white/5">GMT+5:30</div>
        {weekDays.map((d, i) => (
          <div key={i} className={`py-2 text-center border-r border-white/5 ${isSameDay(d, today) ? "text-primary" : ""}`}>
            <div className="text-xs text-muted-foreground">{DAYS[d.getDay()]}</div>
            <div className={`text-lg font-bold ${isSameDay(d, today) ? "text-primary" : "text-white"}`}>{d.getDate()}</div>
          </div>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">
        {HOURS.map(hour => (
          <div key={hour} className="grid grid-cols-8 border-b border-white/5" style={{ minHeight: "48px" }}>
            <div className="text-xs text-muted-foreground px-2 py-1 border-r border-white/5 flex-shrink-0">
              {pad(hour)}:00
            </div>
            {weekDays.map((day, di) => {
              const slotEvents = getEventsForDay(events, day).filter(e => {
                const h = new Date(e.start).getHours();
                return h === hour;
              });
              return (
                <div
                  key={di}
                  className="border-r border-white/5 relative p-0.5 cursor-pointer hover:bg-white/3 transition-colors"
                  onClick={() => {
                    const d = new Date(day);
                    d.setHours(hour, 0, 0, 0);
                    onSlotClick(d);
                  }}
                >
                  {slotEvents.map(ev => (
                    <div
                      key={ev.id}
                      className="text-[10px] font-semibold px-1.5 py-1 rounded truncate cursor-pointer mb-0.5"
                      style={{ backgroundColor: ev.color + "33", color: ev.color, border: `1px solid ${ev.color}55` }}
                      onClick={e => { e.stopPropagation(); onEventClick(ev); }}
                      data-testid={`week-event-${ev.id}`}
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CalendarPage() {
  const [events, setEvents] = useLocalStorage<CalEvent[]>("events", []);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"month" | "week">("month");
  const [modal, setModal] = useState<{ event?: CalEvent; defaultDate?: Date } | null>(null);

  useEffect(() => {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") Notification.requestPermission();
    const interval = setInterval(() => {
      const now = new Date();
      events.forEach(ev => {
        const start = new Date(ev.start);
        const diff = (start.getTime() - now.getTime()) / 1000 / 60;
        if (diff > 0 && diff <= 15.1 && diff > 14.9) {
          new Notification(`Upcoming: ${ev.title}`, { body: `Starts in 15 minutes` });
        }
        if (diff > -0.1 && diff < 0.1) {
          new Notification(`Now: ${ev.title}`, { body: ev.description || "Event starting now" });
        }
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [events]);

  const saveEvent = (ev: CalEvent) => {
    setEvents(prev => {
      const exists = prev.find(e => e.id === ev.id);
      if (exists) return prev.map(e => e.id === ev.id ? ev : e);
      return [...prev, ev];
    });
    setModal(null);
  };

  const deleteEvent = (id: string) => {
    setEvents(prev => prev.filter(e => e.id !== id));
    setModal(null);
  };

  const navigate = (dir: -1 | 1) => {
    setCurrentDate(prev => {
      const d = new Date(prev);
      if (view === "month") d.setMonth(d.getMonth() + dir);
      else d.setDate(d.getDate() + 7 * dir);
      return d;
    });
  };

  const title = view === "month"
    ? `${MONTHS[currentDate.getMonth()]} ${currentDate.getFullYear()}`
    : (() => {
      const s = new Date(currentDate);
      s.setDate(s.getDate() - s.getDay());
      const e = new Date(s);
      e.setDate(s.getDate() + 6);
      return `${s.getDate()} ${MONTHS[s.getMonth()].slice(0, 3)} – ${e.getDate()} ${MONTHS[e.getMonth()].slice(0, 3)} ${e.getFullYear()}`;
    })();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-col h-full overflow-hidden"
    >
      <AnimatePresence>
        {modal !== null && (
          <EventModal
            event={modal.event}
            defaultDate={modal.defaultDate}
            onSave={saveEvent}
            onDelete={deleteEvent}
            onClose={() => setModal(null)}
          />
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white min-w-[220px]">{title}</h1>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(-1)} data-testid="button-prev-period">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(1)} data-testid="button-next-period">
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-white/10 text-xs h-7"
            onClick={() => setCurrentDate(new Date())}
            data-testid="button-today"
          >
            Today
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex p-1 bg-black/40 rounded-lg gap-1">
            {(["month", "week"] as const).map(v => (
              <button
                key={v}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${view === v ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}
                onClick={() => setView(v)}
                data-testid={`view-${v}`}
              >
                {v}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            className="gap-2"
            onClick={() => setModal({ defaultDate: new Date() })}
            data-testid="button-new-event"
          >
            <Plus className="h-4 w-4" /> New Event
          </Button>
        </div>
      </div>

      {view === "month" ? (
        <MonthView
          date={currentDate}
          events={events}
          onDayClick={d => setModal({ defaultDate: d })}
          onEventClick={ev => setModal({ event: ev })}
        />
      ) : (
        <WeekView
          date={currentDate}
          events={events}
          onSlotClick={d => setModal({ defaultDate: d })}
          onEventClick={ev => setModal({ event: ev })}
        />
      )}
    </motion.div>
  );
}
