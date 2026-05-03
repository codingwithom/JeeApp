import { Card } from "@/components/ui/card";
import { CalendarIcon, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useLocalStorage } from "@/hooks/useLocalStorage";

export function CalendarWidget() {
  const [events] = useLocalStorage<any[]>("events", []);
  
  const todayEvents = events.filter(e => {
    const d = new Date(e.start);
    const today = new Date();
    return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  });

  return (
    <Card className="p-6 bg-card/50 backdrop-blur-sm border-white/5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 text-primary" />
          Today's Schedule
        </h2>
        <Link href="/calendar">
          <div className="text-sm text-primary hover:text-primary/80 flex items-center cursor-pointer group">
            View all
            <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2">
        {todayEvents.length > 0 ? (
          todayEvents.map((event, i) => (
            <div key={i} className="p-3 rounded-lg bg-black/40 border border-white/5 flex items-center gap-3">
              <div className="w-1.5 h-10 rounded-full" style={{ backgroundColor: event.color || '#4f46e5' }} />
              <div>
                <p className="text-sm font-medium">{event.title}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(event.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground p-4 text-center">
            <p className="text-sm">No events scheduled for today.</p>
            <p className="text-xs mt-1">Take a break or add study blocks!</p>
          </div>
        )}
      </div>
    </Card>
  );
}