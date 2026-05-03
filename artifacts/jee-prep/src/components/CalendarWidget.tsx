import { Card } from "@/components/ui/card";
import { Tag as TagIcon, ChevronRight, CheckCircle2 } from "lucide-react";
import { Link } from "wouter";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useTagsContext } from "@/context/TagsContext";
import { motion } from "framer-motion";

interface Task {
  id: string;
  title: string;
  tagId?: string;
  completed: boolean;
  recurring: boolean;
  scheduledDates?: string[];
  createdDate: string;
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function isVisibleToday(task: Task): boolean {
  const today = getTodayStr();
  if (task.recurring) return true;
  if (task.scheduledDates && task.scheduledDates.length > 0) {
    return task.scheduledDates.includes(today);
  }
  return task.createdDate === today;
}

export function CalendarWidget() {
  const { tags, getTag } = useTagsContext();
  const [tasks] = useLocalStorage<Task[]>("jee_tasks", []);

  const todayTasks = tasks.filter(isVisibleToday);

  // Group tasks by tag
  const taggedTasks = todayTasks.filter(t => t.tagId);
  const untaggedTasks = todayTasks.filter(t => !t.tagId);

  // Tag stats: count tasks per tag
  const tagStats = tags.map(tag => ({
    tag,
    total: tasks.filter(t => t.tagId === tag.id).length,
    todayCount: todayTasks.filter(t => t.tagId === tag.id).length,
    todayDone: todayTasks.filter(t => t.tagId === tag.id && t.completed).length,
  })).filter(s => s.total > 0);

  return (
    <Card className="p-5 bg-card/50 backdrop-blur-sm border-border flex flex-col" style={{ minHeight: 240 }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-bold text-foreground flex items-center gap-2">
          <TagIcon className="h-4 w-4 text-primary" />
          Tags Overview
        </h2>
        <Link href="/tags">
          <div className="text-xs text-primary hover:text-primary/80 flex items-center gap-0.5 cursor-pointer group transition-colors">
            Manage
            <ChevronRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
          </div>
        </Link>
      </div>

      {/* Tag stats */}
      {tagStats.length > 0 && (
        <div className="grid grid-cols-2 gap-2 mb-4">
          {tagStats.map(({ tag, total, todayCount, todayDone }) => (
            <motion.div
              key={tag.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-lg border border-border/60 p-2.5 flex items-center gap-2.5 relative overflow-hidden"
            >
              {/* Color accent */}
              <div
                className="w-1 h-full absolute left-0 top-0 rounded-l-lg"
                style={{ backgroundColor: tag.color }}
              />
              <div className="ml-1 flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: tag.color }}>
                  {tag.name}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {todayCount > 0 ? `${todayDone}/${todayCount} today` : `${total} total`}
                </p>
              </div>
              {todayCount > 0 && (
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: tag.color + "cc" }}
                >
                  {todayCount}
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Today's tagged tasks */}
      <div className="flex-1 overflow-y-auto space-y-1.5">
        {taggedTasks.length === 0 && untaggedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <TagIcon className="h-8 w-8 mb-2 opacity-20" />
            <p className="text-xs text-center">No tasks for today.<br />Add tags to your tasks to see them here.</p>
          </div>
        ) : taggedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
            <p className="text-xs text-center">No tagged tasks today.<br />Assign tags to tasks in your ToDo list.</p>
            <Link href="/tags">
              <span className="text-[11px] text-primary hover:underline cursor-pointer mt-1">
                Manage Tags →
              </span>
            </Link>
          </div>
        ) : (
          taggedTasks.map(task => {
            const tag = getTag(task.tagId!);
            return (
              <div
                key={task.id}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border transition-opacity ${
                  task.completed ? "opacity-50" : ""
                }`}
                style={{
                  borderColor: tag ? tag.color + "40" : "transparent",
                  backgroundColor: tag ? tag.color + "0d" : "transparent",
                }}
              >
                <div
                  className="w-1.5 h-8 rounded-full flex-shrink-0"
                  style={{ backgroundColor: tag?.color ?? "#6b7280" }}
                />
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-medium truncate ${task.completed ? "line-through text-muted-foreground" : "text-foreground"}`}>
                    {task.title}
                  </p>
                  {tag && (
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{ backgroundColor: tag.color + "25", color: tag.color }}
                    >
                      {tag.name}
                    </span>
                  )}
                </div>
                {task.completed && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                )}
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
