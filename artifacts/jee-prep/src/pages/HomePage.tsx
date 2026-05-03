import { useAppContext } from "@/context/AppContext";
import { CountdownTimer } from "@/components/CountdownTimer";
import { TodoSystem, useTodoStats } from "@/components/TodoSystem";
import { CalendarWidget } from "@/components/CalendarWidget";
import { ClockWidget } from "@/components/ClockWidget";
import { StreakCard } from "@/components/StreakCard";
import { TimeManagementWidget } from "@/components/TimeManagementWidget";
import { ResizableSection } from "@/components/ResizableSection";
import { motion } from "framer-motion";
import { ListChecks } from "lucide-react";
import { Card } from "@/components/ui/card";

function TodoTrackerCard() {
  const { totalCompleted, totalTasks, pct } = useTodoStats();
  return (
    <Card className="p-4 bg-card border-border flex items-center gap-4 h-full">
      <div className="h-12 w-12 rounded-full bg-green-500/15 flex items-center justify-center border border-green-500/25 flex-shrink-0">
        <ListChecks className="h-6 w-6 text-green-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-muted-foreground">ToDo Tracker</p>
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {totalCompleted}
            <span className="text-sm text-muted-foreground font-normal">/{totalTasks}</span>
          </p>
          {totalTasks > 0 && (
            <span className={`text-sm font-semibold tabular-nums ${pct >= 80 ? "text-green-500" : pct >= 50 ? "text-amber-500" : "text-muted-foreground"}`}>
              {pct}%
            </span>
          )}
        </div>
        {totalTasks === 0 && <p className="text-xs text-muted-foreground">No todos yet</p>}
      </div>
    </Card>
  );
}

export default function HomePage() {
  const { user } = useAppContext();

  const dateStr = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric",
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="p-6 md:p-10 max-w-7xl mx-auto pb-32 flex flex-col gap-6"
    >
      {/* ── Header (static, not resizable) ── */}
      <header>
        <p className="text-primary font-medium mb-1">{dateStr}</p>
        <h1 className="text-4xl font-bold text-foreground tracking-tight">
          Welcome back, {user}
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Stay focused. Every minute counts.
        </p>
      </header>

      {/* ── Countdown ── */}
      <ResizableSection storageKey="countdown" defaultHeight={130} minHeight={100} noOverflow>
        <CountdownTimer />
      </ResizableSection>

      {/* ── Streak + ToDo Tracker (side-by-side, each resizable) ── */}
      <div className="flex gap-6 items-start">
        <ResizableSection storageKey="streak" defaultHeight={140} minHeight={100} className="flex-1">
          <StreakCard />
        </ResizableSection>
        <ResizableSection storageKey="todo-tracker" defaultHeight={140} minHeight={100} className="flex-1">
          <TodoTrackerCard />
        </ResizableSection>
      </div>

      {/* ── ToDo / Calendar / Clock (3 independent columns) ── */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <ResizableSection storageKey="todo-system" defaultHeight={480} minHeight={200} className="flex-1 min-w-0">
          <div className="h-full">
            <TodoSystem />
          </div>
        </ResizableSection>

        <ResizableSection storageKey="calendar" defaultHeight={480} minHeight={200} className="flex-1 min-w-0">
          <div className="h-full">
            <CalendarWidget />
          </div>
        </ResizableSection>

        <ResizableSection storageKey="clock" defaultHeight={480} minHeight={200} className="flex-1 min-w-0">
          <div className="h-full">
            <ClockWidget />
          </div>
        </ResizableSection>
      </div>

      {/* ── Time Management ── */}
      <ResizableSection storageKey="time-mgmt" defaultHeight={560} minHeight={200}>
        <TimeManagementWidget />
      </ResizableSection>
    </motion.div>
  );
}
