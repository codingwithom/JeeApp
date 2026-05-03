import { useAppContext } from "@/context/AppContext";
import { CountdownTimer } from "@/components/CountdownTimer";
import { TodoSystem, useTodoStats } from "@/components/TodoSystem";
import { CalendarWidget } from "@/components/CalendarWidget";
import { motion } from "framer-motion";
import { BookOpen, Trophy, ListChecks } from "lucide-react";
import { Card } from "@/components/ui/card";

function TodoTrackerCard() {
  const { totalCompleted, totalTasks, pct } = useTodoStats();

  return (
    <Card className="p-4 bg-card/50 backdrop-blur-sm border-white/5 flex items-center gap-4">
      <div className="h-12 w-12 rounded-full bg-green-500/20 flex items-center justify-center border border-green-500/30 flex-shrink-0">
        <ListChecks className="h-6 w-6 text-green-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-muted-foreground">ToDo Tracker</p>
        <div className="flex items-baseline gap-2">
          <p className="text-2xl font-bold text-white tabular-nums">
            {totalCompleted}
            <span className="text-sm text-muted-foreground font-normal">/{totalTasks}</span>
          </p>
          {totalTasks > 0 && (
            <span className={`text-sm font-semibold tabular-nums ${pct >= 80 ? "text-green-400" : pct >= 50 ? "text-amber-400" : "text-muted-foreground"}`}>
              {pct}%
            </span>
          )}
        </div>
        {totalTasks === 0 && (
          <p className="text-xs text-muted-foreground">No todos yet</p>
        )}
      </div>
    </Card>
  );
}

export default function HomePage() {
  const { user } = useAppContext();

  const dateStr = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="p-6 md:p-10 space-y-6 max-w-7xl mx-auto pb-32"
    >
      <header className="mb-8">
        <p className="text-primary font-medium mb-1">{dateStr}</p>
        <h1 className="text-4xl font-bold text-white tracking-tight">
          Welcome back, {user}
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Stay focused. Every minute counts.
        </p>
      </header>

      <CountdownTimer />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <Card className="p-4 bg-card/50 backdrop-blur-sm border-white/5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center border border-blue-500/30">
            <BookOpen className="h-6 w-6 text-blue-500" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Study Streak</p>
            <p className="text-2xl font-bold text-white">12 Days</p>
          </div>
        </Card>

        <TodoTrackerCard />

        <Card className="p-4 bg-card/50 backdrop-blur-sm border-white/5 flex items-center gap-4">
          <div className="h-12 w-12 rounded-full bg-purple-500/20 flex items-center justify-center border border-purple-500/30">
            <Trophy className="h-6 w-6 text-purple-500" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Mock Score</p>
            <p className="text-2xl font-bold text-white">
              180<span className="text-sm text-muted-foreground font-normal">/300</span>
            </p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TodoSystem />
        <CalendarWidget />
      </div>
    </motion.div>
  );
}
