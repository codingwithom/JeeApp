import { useState, useRef, useEffect } from "react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Plus, Trash2, CheckCircle2, Timer, ChevronDown, ChevronUp,
  AlarmClock, GripVertical, Pencil, Check, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { motion, AnimatePresence } from "framer-motion";

export interface Task {
  id: string;
  title: string;
  subject: "Physics" | "Chemistry" | "Math" | "General";
  priority: "High" | "Medium" | "Low";
  completed: boolean;
  progress: number;
  deadline?: string;
  recurring: boolean;
  timerSeconds: number;
  timerRunning: boolean;
}

const SUBJECT_COLORS: Record<Task["subject"], string> = {
  Physics: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  Chemistry: "bg-green-500/20 text-green-400 border-green-500/30",
  Math: "bg-purple-500/20 text-purple-400 border-purple-500/30",
  General: "bg-white/10 text-white/60 border-white/20",
};

const PRIORITY_COLORS: Record<Task["priority"], string> = {
  High: "bg-red-500/20 text-red-400 border-red-500/30",
  Medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  Low: "bg-slate-500/20 text-slate-400 border-slate-500/30",
};

function formatTimer(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
}

function formatDeadline(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 0) return { label: "Overdue", color: "text-red-400" };
  if (days === 0) return { label: "Today", color: "text-amber-400" };
  if (days === 1) return { label: "Tomorrow", color: "text-yellow-400" };
  return { label: `${days}d left`, color: "text-muted-foreground" };
}

function AddTaskForm({ onAdd }: { onAdd: (t: Task) => void }) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<Task["subject"]>("Physics");
  const [priority, setPriority] = useState<Task["priority"]>("Medium");
  const [deadline, setDeadline] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({
      id: Date.now().toString(),
      title: title.trim(),
      subject,
      priority,
      completed: false,
      progress: 0,
      deadline: deadline || undefined,
      recurring,
      timerSeconds: 0,
      timerRunning: false,
    });
    setTitle("");
    setDeadline("");
    setRecurring(false);
  };

  return (
    <form onSubmit={submit} className="mb-4 space-y-2">
      <div className="flex gap-2">
        <Input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Add a study task..."
          className="bg-black/50 border-white/10 flex-1"
          onFocus={() => setExpanded(true)}
          data-testid="input-new-task"
        />
        <Button type="submit" className="flex-shrink-0" data-testid="button-add-task">
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-2 pt-1">
              <div className="flex gap-1">
                {(["Physics", "Chemistry", "Math", "General"] as const).map(s => (
                  <button
                    key={s}
                    type="button"
                    className={`px-2 py-1 text-xs rounded-md border transition-colors ${subject === s ? SUBJECT_COLORS[s] : "border-white/10 text-muted-foreground hover:border-white/20"}`}
                    onClick={() => setSubject(s)}
                    data-testid={`subject-${s}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                {(["High", "Medium", "Low"] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    className={`px-2 py-1 text-xs rounded-md border transition-colors ${priority === p ? PRIORITY_COLORS[p] : "border-white/10 text-muted-foreground hover:border-white/20"}`}
                    onClick={() => setPriority(p)}
                    data-testid={`priority-${p}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <Input
                type="datetime-local"
                value={deadline}
                onChange={e => setDeadline(e.target.value)}
                className="h-7 text-xs bg-black/50 border-white/10 w-auto"
                data-testid="input-deadline"
              />
              <button
                type="button"
                className={`px-2 py-1 text-xs rounded-md border transition-colors ${recurring ? "border-primary text-primary bg-primary/10" : "border-white/10 text-muted-foreground hover:border-white/20"}`}
                onClick={() => setRecurring(v => !v)}
                data-testid="toggle-recurring"
              >
                Daily repeat
              </button>
              <button
                type="button"
                className="text-xs text-muted-foreground hover:text-white ml-auto"
                onClick={() => setExpanded(false)}
              >
                Collapse
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function TaskItem({ task, onUpdate, onDelete }: {
  task: Task;
  onUpdate: (t: Task) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (task.timerRunning) {
      intervalRef.current = setInterval(() => {
        onUpdate({ ...task, timerSeconds: task.timerSeconds + 1 });
      }, 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [task.timerRunning, task.timerSeconds]);

  const toggleTimer = () => {
    onUpdate({ ...task, timerRunning: !task.timerRunning });
  };

  const saveEdit = () => {
    if (editTitle.trim()) onUpdate({ ...task, title: editTitle.trim() });
    setEditing(false);
  };

  const deadline = task.deadline ? formatDeadline(task.deadline) : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20, height: 0 }}
      className={`rounded-xl border transition-all ${task.completed ? "opacity-50 bg-white/3 border-transparent" : "bg-black/40 border-white/8 hover:border-white/15"}`}
      data-testid={`task-item-${task.id}`}
    >
      <div className="p-3 flex items-start gap-3">
        <button
          className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${task.completed ? "bg-primary border-primary" : "border-white/30 hover:border-primary"}`}
          onClick={() => onUpdate({ ...task, completed: !task.completed, progress: task.completed ? 0 : 100 })}
          data-testid={`button-toggle-${task.id}`}
        >
          {task.completed && <CheckCircle2 className="h-3 w-3 text-white" />}
        </button>

        <div className="flex-1 min-w-0">
          {editing ? (
            <div className="flex items-center gap-1 mb-1">
              <input
                value={editTitle}
                onChange={e => setEditTitle(e.target.value)}
                className="flex-1 bg-transparent text-sm text-white outline-none border-b border-primary"
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") setEditing(false); }}
                data-testid={`input-edit-task-${task.id}`}
              />
              <button onClick={saveEdit} className="text-green-400 p-0.5"><Check className="h-3.5 w-3.5" /></button>
              <button onClick={() => setEditing(false)} className="text-muted-foreground p-0.5"><X className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <p
              className={`text-sm font-medium leading-snug cursor-pointer hover:text-white transition-colors ${task.completed ? "line-through text-muted-foreground" : "text-white"}`}
              onDoubleClick={() => setEditing(true)}
              data-testid={`task-title-${task.id}`}
            >
              {task.title}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${SUBJECT_COLORS[task.subject]}`}>
              {task.subject}
            </span>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${PRIORITY_COLORS[task.priority]}`}>
              {task.priority}
            </span>
            {deadline && (
              <span className={`text-[10px] flex items-center gap-1 ${deadline.color}`}>
                <AlarmClock className="h-2.5 w-2.5" />
                {deadline.label}
              </span>
            )}
            {task.recurring && (
              <span className="text-[10px] text-primary">Daily</span>
            )}
          </div>

          {task.progress > 0 && (
            <div className="mt-2 space-y-0.5">
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Progress</span>
                <span>{task.progress}%</span>
              </div>
              <Progress value={task.progress} className="h-1" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            className={`flex items-center gap-1 text-[10px] tabular-nums px-1.5 py-1 rounded transition-colors ${task.timerRunning ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-white"}`}
            onClick={toggleTimer}
            data-testid={`button-timer-${task.id}`}
          >
            <Timer className="h-3 w-3" />
            {formatTimer(task.timerSeconds)}
          </button>
          <button
            className="p-1 text-muted-foreground hover:text-white transition-colors"
            onClick={() => setEditing(true)}
            data-testid={`button-edit-${task.id}`}
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            className="p-1 text-muted-foreground hover:text-destructive transition-colors"
            onClick={() => onDelete(task.id)}
            data-testid={`button-delete-${task.id}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {!task.completed && (
        <div className="px-3 pb-2">
          <input
            type="range"
            min={0}
            max={100}
            value={task.progress}
            onChange={e => onUpdate({ ...task, progress: parseInt(e.target.value) })}
            className="w-full accent-primary cursor-pointer h-1"
            data-testid={`range-progress-${task.id}`}
          />
        </div>
      )}
    </motion.div>
  );
}

export function TodoSystem() {
  const [tasks, setTasks] = useLocalStorage<Task[]>("tasks", []);
  const [filter, setFilter] = useState<"All" | Task["subject"]>("All");
  const [sortBy, setSortBy] = useState<"default" | "priority" | "deadline" | "progress">("default");

  const addTask = (task: Task) => setTasks(prev => [task, ...prev]);
  const updateTask = (t: Task) => setTasks(prev => prev.map(x => x.id === t.id ? t : x));
  const deleteTask = (id: string) => setTasks(prev => prev.filter(x => x.id !== id));

  const filtered = tasks
    .filter(t => filter === "All" || t.subject === filter)
    .sort((a, b) => {
      if (sortBy === "priority") {
        const order = { High: 0, Medium: 1, Low: 2 };
        return order[a.priority] - order[b.priority];
      }
      if (sortBy === "deadline") {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      }
      if (sortBy === "progress") return b.progress - a.progress;
      return 0;
    });

  const completed = filtered.filter(t => t.completed).length;
  const pct = filtered.length ? Math.round((completed / filtered.length) * 100) : 0;

  return (
    <Card className="p-4 bg-card/50 backdrop-blur-sm border-white/5 flex flex-col" style={{ minHeight: 480 }}>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-base font-bold text-white">Study Tasks</h2>
          <p className="text-xs text-muted-foreground">{completed}/{filtered.length} complete</p>
        </div>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as typeof sortBy)}
          className="text-xs bg-black/50 border border-white/10 rounded-md px-2 py-1 text-muted-foreground"
          data-testid="select-sort"
        >
          <option value="default">Default</option>
          <option value="priority">By Priority</option>
          <option value="deadline">By Deadline</option>
          <option value="progress">By Progress</option>
        </select>
      </div>

      {filtered.length > 0 && (
        <div className="mb-3">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Overall Progress</span><span>{pct}%</span>
          </div>
          <Progress value={pct} className="h-1.5" />
        </div>
      )}

      <div className="flex gap-1 mb-3 flex-wrap">
        {(["All", "Physics", "Chemistry", "Math", "General"] as const).map(s => (
          <button
            key={s}
            className={`px-2 py-0.5 text-xs rounded-md border transition-colors ${filter === s ? (s === "All" ? "bg-primary/20 border-primary/40 text-primary" : SUBJECT_COLORS[s as Task["subject"]]) : "border-white/10 text-muted-foreground hover:border-white/20"}`}
            onClick={() => setFilter(s)}
            data-testid={`filter-${s}`}
          >
            {s}
          </button>
        ))}
      </div>

      <AddTaskForm onAdd={addTask} />

      <div className="flex-1 overflow-y-auto space-y-2 pr-1" style={{ maxHeight: 320 }}>
        <AnimatePresence>
          {filtered.map(task => (
            <TaskItem key={task.id} task={task} onUpdate={updateTask} onDelete={deleteTask} />
          ))}
        </AnimatePresence>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <CheckCircle2 className="h-10 w-10 mb-2 opacity-20" />
            <p className="text-sm font-medium text-white">No tasks yet</p>
            <p className="text-xs mt-1">Type a task above and press Enter or click +</p>
          </div>
        )}
      </div>
    </Card>
  );
}
