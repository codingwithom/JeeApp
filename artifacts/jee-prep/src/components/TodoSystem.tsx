import { useState, useEffect } from "react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, CheckCircle2, Clock, CalendarIcon } from "lucide-react";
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
}

export function TodoSystem() {
  const [tasks, setTasks] = useLocalStorage<Task[]>("tasks", []);
  const [newTask, setNewTask] = useState("");

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    const task: Task = {
      id: Date.now().toString(),
      title: newTask,
      subject: "General",
      priority: "Medium",
      completed: false,
      progress: 0,
    };
    setTasks([task, ...tasks]);
    setNewTask("");
  };

  const toggleComplete = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed, progress: t.completed ? 0 : 100 } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  return (
    <Card className="p-6 bg-card/50 backdrop-blur-sm border-white/5 flex flex-col h-[500px]">
      <h2 className="text-lg font-bold mb-4">Study Tasks</h2>
      
      <form onSubmit={addTask} className="flex gap-2 mb-4">
        <Input
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
          placeholder="Add a new task..."
          className="bg-black/50 border-white/10"
          data-testid="input-new-task"
        />
        <Button type="submit" data-testid="button-add-task">
          <Plus className="h-4 w-4" />
        </Button>
      </form>

      <div className="flex-1 overflow-y-auto pr-2 space-y-2">
        <AnimatePresence>
          {tasks.map(task => (
            <motion.div
              key={task.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className={`p-3 rounded-lg border ${task.completed ? 'bg-white/5 border-transparent opacity-50' : 'bg-black/40 border-white/10'} flex items-center gap-3 transition-colors`}
            >
              <button 
                onClick={() => toggleComplete(task.id)}
                className={`w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${task.completed ? 'bg-primary border-primary' : 'border-white/30 hover:border-primary'}`}
                data-testid={`button-toggle-task-${task.id}`}
              >
                {task.completed && <CheckCircle2 className="h-3 w-3 text-white" />}
              </button>
              
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium truncate ${task.completed ? 'line-through' : ''}`}>
                  {task.title}
                </p>
                <div className="flex gap-2 mt-1">
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-white/5 border-white/10">{task.subject}</Badge>
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-white/5 border-white/10">{task.priority}</Badge>
                </div>
              </div>

              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => deleteTask(task.id)} data-testid={`button-delete-task-${task.id}`}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {tasks.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
            <CheckCircle2 className="h-12 w-12 mb-2 opacity-20" />
            <p className="text-sm">All caught up!</p>
          </div>
        )}
      </div>
    </Card>
  );
}