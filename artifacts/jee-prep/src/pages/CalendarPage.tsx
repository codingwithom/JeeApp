import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";

export default function CalendarPage() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="p-6 md:p-10 space-y-6 max-w-7xl mx-auto pb-32 h-full flex flex-col"
    >
      <header>
        <h1 className="text-3xl font-bold text-white tracking-tight">Calendar</h1>
        <p className="text-muted-foreground mt-1">Schedule your study blocks and mocks.</p>
      </header>

      <Card className="flex-1 bg-card/50 backdrop-blur-sm border-white/5 p-6 flex items-center justify-center">
        <div className="text-center text-muted-foreground">
          <p>Full calendar implementation coming soon.</p>
        </div>
      </Card>
    </motion.div>
  );
}