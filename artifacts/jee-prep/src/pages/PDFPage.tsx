import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { FileText, Upload } from "lucide-react";

export default function PDFPage() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="p-6 md:p-10 space-y-6 max-w-7xl mx-auto pb-32 h-full flex flex-col"
    >
      <header>
        <h1 className="text-3xl font-bold text-white tracking-tight">PDF Viewer & Annotator</h1>
        <p className="text-muted-foreground mt-1">Read and mark up your study materials.</p>
      </header>

      <Card className="flex-1 bg-card/50 backdrop-blur-sm border-white/5 p-6 flex flex-col items-center justify-center border-dashed border-2">
        <div className="text-center text-muted-foreground max-w-sm">
          <FileText className="h-16 w-16 mx-auto mb-4 text-primary/40" />
          <h3 className="text-lg font-semibold text-white mb-2">Upload PDF Document</h3>
          <p className="text-sm mb-6">Drop your study material here to start reading and annotating.</p>
          <button className="bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium inline-flex items-center gap-2">
            <Upload className="h-4 w-4" /> Browse Files
          </button>
        </div>
      </Card>
    </motion.div>
  );
}