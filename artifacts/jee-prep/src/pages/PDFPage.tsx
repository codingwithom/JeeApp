import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { idbSet, idbGet } from "@/lib/idb";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { Button } from "@/components/ui/button";
import {
  Upload, ZoomIn, ZoomOut, ChevronLeft, ChevronRight,
  Pen, Highlighter, Square, Circle, Minus, Type, Eraser,
  Undo2, Redo2, Download, Trash2, X, MousePointer,
  FolderPlus, FilePlus, ChevronDown, ChevronRight as ChevRight,
  Pencil, Triangle, MoveRight,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
type Tool = "select" | "pen" | "highlighter" | "rect" | "circle" | "line" | "triangle" | "arrow" | "text" | "eraser";

interface DrawPoint { x: number; y: number; }
interface DrawItem {
  id: string;
  tool: Tool;
  points: DrawPoint[];
  color: string;
  width: number;
  text?: string;
  fontSize?: number;
}

interface PDFSubsection {
  id: string;
  name: string;
  pdfKey?: string;
  pdfName?: string;
}

interface PDFSection {
  id: string;
  name: string;
  expanded: boolean;
  subsections: PDFSubsection[];
}

// ─── Constants ────────────────────────────────────────────────────────────────
const COLORS = [
  "#000000", "#374151", "#9CA3AF", "#FFFFFF",
  "#EF4444", "#F97316", "#EAB308", "#22C55E",
  "#06B6D4", "#3B82F6", "#8B5CF6", "#EC4899",
  "#7F1D1D", "#14532D", "#1E3A5F", "#4C1D95",
];

const TOOLS: { id: Tool; icon: React.ReactNode; label: string }[] = [
  { id: "select", icon: <MousePointer className="h-3.5 w-3.5" />, label: "Select" },
  { id: "pen", icon: <Pen className="h-3.5 w-3.5" />, label: "Pen" },
  { id: "highlighter", icon: <Highlighter className="h-3.5 w-3.5" />, label: "Highlighter" },
  { id: "rect", icon: <Square className="h-3.5 w-3.5" />, label: "Rectangle" },
  { id: "circle", icon: <Circle className="h-3.5 w-3.5" />, label: "Circle" },
  { id: "line", icon: <Minus className="h-3.5 w-3.5" />, label: "Line" },
  { id: "triangle", icon: <Triangle className="h-3.5 w-3.5" />, label: "Triangle" },
  { id: "arrow", icon: <MoveRight className="h-3.5 w-3.5" />, label: "Arrow" },
  { id: "text", icon: <Type className="h-3.5 w-3.5" />, label: "Text" },
  { id: "eraser", icon: <Eraser className="h-3.5 w-3.5" />, label: "Eraser" },
];

// ─── Draw helpers ─────────────────────────────────────────────────────────────
function drawItem(ctx: CanvasRenderingContext2D, item: DrawItem) {
  if (item.points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = item.color;
  ctx.fillStyle = item.color;
  ctx.lineWidth = item.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const [p0, ...rest] = item.points;
  const last = rest.length > 0 ? rest[rest.length - 1] : p0;

  if (item.tool === "highlighter") {
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = item.width * 4;
  }

  switch (item.tool) {
    case "pen":
    case "highlighter":
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      rest.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
      break;

    case "eraser":
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      ctx.lineWidth = item.width * 4;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      rest.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();
      break;

    case "line":
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      break;

    case "rect":
      ctx.beginPath();
      ctx.strokeRect(p0.x, p0.y, last.x - p0.x, last.y - p0.y);
      break;

    case "circle": {
      const rx = Math.abs(last.x - p0.x) / 2;
      const ry = Math.abs(last.y - p0.y) / 2;
      ctx.beginPath();
      ctx.ellipse(p0.x + (last.x - p0.x) / 2, p0.y + (last.y - p0.y) / 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "triangle":
      ctx.beginPath();
      ctx.moveTo(p0.x + (last.x - p0.x) / 2, p0.y);
      ctx.lineTo(last.x, last.y);
      ctx.lineTo(p0.x, last.y);
      ctx.closePath();
      ctx.stroke();
      break;

    case "arrow": {
      const dx = last.x - p0.x;
      const dy = last.y - p0.y;
      const angle = Math.atan2(dy, dx);
      const headLen = Math.max(10, Math.min(25, Math.sqrt(dx * dx + dy * dy) * 0.35));
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(last.x, last.y);
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(last.x - headLen * Math.cos(angle - Math.PI / 6), last.y - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(last.x - headLen * Math.cos(angle + Math.PI / 6), last.y - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
      break;
    }

    case "text":
      if (item.text) {
        ctx.globalAlpha = 1;
        ctx.font = `${item.fontSize || 16}px Inter, sans-serif`;
        ctx.fillText(item.text, p0.x, p0.y);
      }
      break;
  }
  ctx.restore();
}

// ─── PDF Page Component ───────────────────────────────────────────────────────
export default function PDFPage() {
  // Sections state
  const [sections, setSections] = useLocalStorage<PDFSection[]>("jee_pdf_sections_v2", []);
  const [activeSubId, setActiveSubId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");

  // PDF viewer state
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);

  // Annotation tool state
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#3B82F6");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [undoStack, setUndoStack] = useState<DrawItem[][]>([[]]);
  const [undoIdx, setUndoIdx] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [currentItem, setCurrentItem] = useState<DrawItem | null>(null);
  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sectionFileInputRef = useRef<HTMLInputElement>(null);
  const pendingSubRef = useRef<{ sectionId: string; subId: string } | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);

  const items = undoStack[undoIdx] || [];

  // ── Annotation persistence ──────────────────────────────────────────────────
  const annoKey = (subId: string, page: number) => `pdf_anno_${subId}_p${page}`;

  const loadAnnotations = (subId: string, page: number): DrawItem[] => {
    try {
      const s = localStorage.getItem(annoKey(subId, page));
      return s ? JSON.parse(s) : [];
    } catch { return []; }
  };

  const saveAnnotations = useCallback((subId: string, page: number, anns: DrawItem[]) => {
    try { localStorage.setItem(annoKey(subId, page), JSON.stringify(anns)); } catch {}
  }, []);

  useEffect(() => {
    if (!activeSubId) return;
    const saved = loadAnnotations(activeSubId, pageNum);
    setUndoStack([saved]);
    setUndoIdx(0);
  }, [activeSubId, pageNum]);

  useEffect(() => {
    if (!activeSubId) return;
    saveAnnotations(activeSubId, pageNum, items);
  }, [items, activeSubId, pageNum, saveAnnotations]);

  // ── Undo / Redo ──────────────────────────────────────────────────────────────
  const pushState = useCallback((newItems: DrawItem[]) => {
    setUndoStack(prev => {
      const stack = prev.slice(0, undoIdx + 1);
      stack.push(newItems);
      return stack;
    });
    setUndoIdx(p => p + 1);
  }, [undoIdx]);

  const undo = useCallback(() => { if (undoIdx > 0) setUndoIdx(p => p - 1); }, [undoIdx]);
  const redo = useCallback(() => { if (undoIdx < undoStack.length - 1) setUndoIdx(p => p + 1); }, [undoIdx, undoStack.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // ── Load PDF from buffer ─────────────────────────────────────────────────────
  const loadPdfFromBuffer = useCallback(async (buffer: ArrayBuffer) => {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
    const doc = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
    setPdfDoc(doc);
    setNumPages(doc.numPages);
    setPageNum(1);
    setUndoStack([[]]);
    setUndoIdx(0);
  }, []);

  // ── Load PDF for a subsection ────────────────────────────────────────────────
  const loadSubsectionPdf = useCallback(async (sub: PDFSubsection) => {
    if (!sub.pdfKey) return;
    try {
      const buf = await idbGet<ArrayBuffer>(sub.pdfKey);
      if (buf) await loadPdfFromBuffer(buf);
    } catch {}
  }, [loadPdfFromBuffer]);

  // ── Upload PDF to subsection ─────────────────────────────────────────────────
  const handleSectionFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingSubRef.current) return;
    const { sectionId, subId } = pendingSubRef.current;
    const arrayBuffer = await file.arrayBuffer();
    const key = `pdf_sub_${subId}`;
    await idbSet(key, arrayBuffer);
    setSections(prev =>
      prev.map(sec =>
        sec.id === sectionId
          ? { ...sec, subsections: sec.subsections.map(sub => sub.id === subId ? { ...sub, pdfKey: key, pdfName: file.name } : sub) }
          : sec
      )
    );
    setActiveSubId(subId);
    await loadPdfFromBuffer(arrayBuffer);
    e.target.value = "";
    pendingSubRef.current = null;
  };

  // ── Render PDF page ──────────────────────────────────────────────────────────
  const renderPage = useCallback(async (doc: any, page: number, s: number) => {
    if (!pdfCanvasRef.current || !drawCanvasRef.current) return;
    if (renderTaskRef.current) { renderTaskRef.current.cancel(); renderTaskRef.current = null; }
    try {
      const pdfPage = await doc.getPage(page);
      const viewport = pdfPage.getViewport({ scale: s });
      const pdfCanvas = pdfCanvasRef.current;
      const drawCanvas = drawCanvasRef.current;
      pdfCanvas.width = viewport.width;
      pdfCanvas.height = viewport.height;
      drawCanvas.width = viewport.width;
      drawCanvas.height = viewport.height;
      const task = pdfPage.render({ canvasContext: pdfCanvas.getContext("2d")!, viewport });
      renderTaskRef.current = task;
      await task.promise;
      renderTaskRef.current = null;
    } catch (err: any) {
      if (err?.name !== "RenderingCancelledException") console.error(err);
    }
  }, []);

  useEffect(() => {
    if (!pdfDoc) return;
    renderPage(pdfDoc, pageNum, scale);
  }, [pdfDoc, pageNum, scale, renderPage]);

  // ── Redraw canvas ────────────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    [...items, ...(currentItem ? [currentItem] : [])].forEach(item => drawItem(ctx, item));
  }, [items, currentItem]);

  // ── Drawing event handlers ───────────────────────────────────────────────────
  const getPos = (e: React.MouseEvent<HTMLCanvasElement>): DrawPoint => {
    const rect = drawCanvasRef.current!.getBoundingClientRect();
    const scaleX = drawCanvasRef.current!.width / rect.width;
    const scaleY = drawCanvasRef.current!.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  };

  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool === "text") { const pos = getPos(e); setTextInput({ x: pos.x, y: pos.y, value: "" }); return; }
    setDrawing(true);
    setCurrentItem({ id: Date.now().toString(), tool, points: [getPos(e)], color, width: strokeWidth });
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !currentItem) return;
    const pos = getPos(e);
    const isShape = ["rect", "circle", "line", "triangle", "arrow"].includes(tool);
    setCurrentItem(prev => prev
      ? { ...prev, points: isShape ? [prev.points[0], pos] : [...prev.points, pos] }
      : prev
    );
  };

  const onMouseUp = () => {
    if (!drawing || !currentItem) return;
    setDrawing(false);
    if (currentItem.points.length > 0) pushState([...items, currentItem]);
    setCurrentItem(null);
  };

  const commitText = () => {
    if (!textInput || !textInput.value.trim()) { setTextInput(null); return; }
    pushState([...items, {
      id: Date.now().toString(),
      tool: "text",
      points: [{ x: textInput.x, y: textInput.y }],
      color,
      width: strokeWidth,
      text: textInput.value,
      fontSize: 14 + strokeWidth * 1.5,
    }]);
    setTextInput(null);
  };

  const handleExport = () => {
    if (!pdfCanvasRef.current || !drawCanvasRef.current) return;
    const merged = document.createElement("canvas");
    merged.width = pdfCanvasRef.current.width;
    merged.height = pdfCanvasRef.current.height;
    const ctx = merged.getContext("2d")!;
    ctx.drawImage(pdfCanvasRef.current, 0, 0);
    ctx.drawImage(drawCanvasRef.current, 0, 0);
    const link = document.createElement("a");
    link.href = merged.toDataURL("image/png");
    link.download = `annotated_page_${pageNum}.png`;
    link.click();
  };

  // ── Sections management ──────────────────────────────────────────────────────
  const addSection = () => {
    const id = Date.now().toString();
    setSections(prev => [...prev, { id, name: "New Section", expanded: true, subsections: [] }]);
    setRenamingId(id);
    setRenameVal("New Section");
  };

  const addSubsection = (sectionId: string) => {
    const id = Date.now().toString();
    setSections(prev =>
      prev.map(s => s.id === sectionId
        ? { ...s, subsections: [...s.subsections, { id, name: "New Subsection" }] }
        : s
      )
    );
    setRenamingId(id);
    setRenameVal("New Subsection");
  };

  const deleteSection = (id: string) =>
    setSections(prev => prev.filter(s => s.id !== id));

  const deleteSubsection = (sectionId: string, subId: string) => {
    setSections(prev =>
      prev.map(s => s.id === sectionId
        ? { ...s, subsections: s.subsections.filter(sub => sub.id !== subId) }
        : s
      )
    );
    if (activeSubId === subId) { setPdfDoc(null); setActiveSubId(null); }
  };

  const toggleSection = (id: string) =>
    setSections(prev => prev.map(s => s.id === id ? { ...s, expanded: !s.expanded } : s));

  const commitRename = () => {
    if (!renamingId || !renameVal.trim()) { setRenamingId(null); return; }
    setSections(prev =>
      prev.map(s => {
        if (s.id === renamingId) return { ...s, name: renameVal.trim() };
        return { ...s, subsections: s.subsections.map(sub => sub.id === renamingId ? { ...sub, name: renameVal.trim() } : sub) };
      })
    );
    setRenamingId(null);
  };

  const cursorStyle = tool === "eraser" ? "cell" : tool === "text" ? "text" : tool === "select" ? "default" : "crosshair";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex h-full overflow-hidden bg-background"
    >
      {/* ── Sections sidebar ── */}
      <div className="w-52 shrink-0 border-r border-border flex flex-col bg-sidebar overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border shrink-0">
          <span className="text-xs font-semibold text-foreground uppercase tracking-wide">Sections</span>
          <button
            onClick={addSection}
            className="h-6 w-6 flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="New section"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {sections.length === 0 && (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-muted-foreground mb-2">No sections yet</p>
              <button onClick={addSection} className="text-xs text-primary hover:underline">+ Create section</button>
            </div>
          )}
          {sections.map(sec => (
            <div key={sec.id}>
              {/* Section row */}
              <div className="group flex items-center gap-1 px-2 py-1.5 hover:bg-muted/50 transition-colors">
                <button onClick={() => toggleSection(sec.id)} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
                  {sec.expanded ? <ChevronDown className="h-3 w-3" /> : <ChevRight className="h-3 w-3" />}
                </button>
                {renamingId === sec.id ? (
                  <input
                    autoFocus
                    value={renameVal}
                    onChange={e => setRenameVal(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={e => e.key === "Enter" && commitRename()}
                    className="flex-1 text-xs bg-background border border-primary/50 rounded px-1 py-0.5 text-foreground outline-none min-w-0"
                  />
                ) : (
                  <span className="flex-1 text-xs font-medium text-foreground truncate">{sec.name}</span>
                )}
                <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                  <button onClick={() => { setRenamingId(sec.id); setRenameVal(sec.name); }} className="p-0.5 text-muted-foreground hover:text-foreground">
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                  <button onClick={() => addSubsection(sec.id)} className="p-0.5 text-muted-foreground hover:text-foreground" title="Add subsection">
                    <FilePlus className="h-2.5 w-2.5" />
                  </button>
                  <button onClick={() => deleteSection(sec.id)} className="p-0.5 text-muted-foreground hover:text-destructive">
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>

              {/* Subsections */}
              {sec.expanded && sec.subsections.map(sub => (
                <div
                  key={sub.id}
                  className={`group flex items-center gap-1 pl-6 pr-2 py-1.5 cursor-pointer transition-colors
                    ${activeSubId === sub.id ? "bg-primary/15 border-l-2 border-primary" : "hover:bg-muted/50"}`}
                  onClick={() => {
                    setActiveSubId(sub.id);
                    loadSubsectionPdf(sub);
                  }}
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50 shrink-0" />
                  {renamingId === sub.id ? (
                    <input
                      autoFocus
                      value={renameVal}
                      onChange={e => setRenameVal(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={e => e.key === "Enter" && commitRename()}
                      onClick={e => e.stopPropagation()}
                      className="flex-1 text-xs bg-background border border-primary/50 rounded px-1 py-0.5 text-foreground outline-none min-w-0"
                    />
                  ) : (
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs truncate ${activeSubId === sub.id ? "text-primary font-medium" : "text-foreground"}`}>
                        {sub.name}
                      </p>
                      {sub.pdfName && (
                        <p className="text-[9px] text-muted-foreground truncate">{sub.pdfName}</p>
                      )}
                    </div>
                  )}
                  <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={e => { e.stopPropagation(); setRenamingId(sub.id); setRenameVal(sub.name); }}
                      className="p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="h-2.5 w-2.5" />
                    </button>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        pendingSubRef.current = { sectionId: sec.id, subId: sub.id };
                        sectionFileInputRef.current?.click();
                      }}
                      className="p-0.5 text-muted-foreground hover:text-primary"
                      title="Upload PDF"
                    >
                      <Upload className="h-2.5 w-2.5" />
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); deleteSubsection(sec.id, sub.id); }}
                      className="p-0.5 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Add subsection shortcut */}
              {sec.expanded && (
                <button
                  onClick={() => addSubsection(sec.id)}
                  className="flex items-center gap-1 pl-6 pr-2 py-1 text-[10px] text-muted-foreground hover:text-primary transition-colors w-full"
                >
                  <FilePlus className="h-2.5 w-2.5" />+ Add subsection
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── PDF viewer area ── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Hidden file inputs */}
        <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={async e => {
          const file = e.target.files?.[0];
          if (!file) return;
          const buf = await file.arrayBuffer();
          await loadPdfFromBuffer(buf);
          e.target.value = "";
        }} />
        <input ref={sectionFileInputRef} type="file" accept=".pdf" className="hidden" onChange={handleSectionFileUpload} />

        {/* ── Toolbar ── */}
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-card/80 backdrop-blur-sm flex-shrink-0 flex-wrap">
          {/* Open PDF (standalone) */}
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-xs shrink-0"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3 w-3" />
            {activeSubId ? "Preview" : "Open PDF"}
          </Button>

          {pdfDoc && (
            <>
              <div className="h-4 w-px bg-border shrink-0" />
              {/* Page navigation */}
              <div className="flex items-center gap-0.5 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPageNum(p => Math.max(1, p - 1))} disabled={pageNum <= 1}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="text-xs text-muted-foreground tabular-nums px-1 min-w-[48px] text-center">
                  {pageNum}/{numPages}
                </span>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPageNum(p => Math.min(numPages, p + 1))} disabled={pageNum >= numPages}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="h-4 w-px bg-border shrink-0" />
              {/* Zoom */}
              <div className="flex items-center gap-0.5 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setScale(s => Math.max(0.3, s - 0.2))}>
                  <ZoomOut className="h-3.5 w-3.5" />
                </Button>
                <span className="text-xs text-muted-foreground tabular-nums w-10 text-center">{Math.round(scale * 100)}%</span>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setScale(s => Math.min(4, s + 0.2))}>
                  <ZoomIn className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="h-4 w-px bg-border shrink-0" />
              {/* Tools */}
              <div className="flex items-center gap-0.5 flex-wrap shrink-0">
                {TOOLS.map(t => (
                  <button
                    key={t.id}
                    title={t.label}
                    onClick={() => setTool(t.id)}
                    className={`h-7 w-7 flex items-center justify-center rounded transition-all
                      ${tool === t.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                  >
                    {t.icon}
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-border shrink-0" />
              {/* Colors */}
              <div className="flex items-center gap-0.5 flex-wrap" style={{ maxWidth: 160 }}>
                {COLORS.map(c => (
                  <button
                    key={c}
                    className={`w-4 h-4 rounded-full transition-all flex-shrink-0 ${color === c ? "ring-2 ring-primary ring-offset-1 scale-125" : "hover:scale-110"}`}
                    style={{ backgroundColor: c, border: c === "#FFFFFF" ? "1px solid hsl(var(--border))" : "none" }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>

              <div className="h-4 w-px bg-border shrink-0" />
              {/* Brush size slider */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] text-muted-foreground">Size</span>
                <input
                  type="range"
                  min={1}
                  max={30}
                  value={strokeWidth}
                  onChange={e => setStrokeWidth(Number(e.target.value))}
                  className="w-20 accent-primary h-1.5"
                />
                <span className="text-[10px] text-muted-foreground w-5 tabular-nums">{strokeWidth}</span>
              </div>

              <div className="h-4 w-px bg-border shrink-0" />
              {/* Undo/Redo/Clear/Export */}
              <div className="flex items-center gap-0.5 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={undo} disabled={undoIdx === 0} title="Undo">
                  <Undo2 className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={redo} disabled={undoIdx >= undoStack.length - 1} title="Redo">
                  <Redo2 className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => pushState([])} title="Clear">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={handleExport} title="Export">
                  <Download className="h-3 w-3" />Export
                </Button>
              </div>
            </>
          )}
        </div>

        {/* ── Canvas area ── */}
        <div className="flex-1 overflow-auto bg-muted/30 flex items-start justify-center p-6">
          {!pdfDoc ? (
            <div className="flex flex-col items-center justify-center min-h-[300px] w-full max-w-md mt-10 text-center">
              {activeSubId ? (
                <div
                  className="border-2 border-dashed border-border rounded-2xl p-14 cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all w-full"
                  onClick={() => {
                    const sec = sections.find(s => s.subsections.some(sub => sub.id === activeSubId));
                    const sub = sec?.subsections.find(s => s.id === activeSubId);
                    if (sec && sub) {
                      pendingSubRef.current = { sectionId: sec.id, subId: sub.id };
                      sectionFileInputRef.current?.click();
                    }
                  }}
                >
                  <Upload className="h-10 w-10 mx-auto mb-3 text-primary/40" />
                  <p className="text-sm font-semibold text-foreground mb-1">Upload PDF to this subsection</p>
                  <p className="text-xs text-muted-foreground">Click to browse files</p>
                </div>
              ) : (
                <div className="border-2 border-dashed border-border rounded-2xl p-14 w-full">
                  <Upload className="h-10 w-10 mx-auto mb-3 text-primary/30" />
                  <p className="text-sm font-semibold text-foreground mb-1">Select a subsection to view its PDF</p>
                  <p className="text-xs text-muted-foreground mb-4">
                    Create sections in the left panel, then upload PDFs to each subsection.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Or use <span className="text-primary font-medium">"Open PDF"</span> in the toolbar to preview any PDF directly.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div
              className="relative shadow-2xl"
              style={{ cursor: cursorStyle }}
            >
              <canvas ref={pdfCanvasRef} className="block" />
              <canvas
                ref={drawCanvasRef}
                className="absolute inset-0"
                onMouseDown={onMouseDown}
                onMouseMove={onMouseMove}
                onMouseUp={onMouseUp}
                onMouseLeave={onMouseUp}
              />
              {textInput && (
                <div
                  className="absolute"
                  style={{
                    left: `${(textInput.x / (drawCanvasRef.current?.width || 1)) * 100}%`,
                    top: `${(textInput.y / (drawCanvasRef.current?.height || 1)) * 100}%`,
                  }}
                >
                  <div className="flex items-center gap-1 bg-card border border-border rounded-lg p-1 shadow-lg">
                    <input
                      autoFocus
                      value={textInput.value}
                      onChange={e => setTextInput(prev => prev ? { ...prev, value: e.target.value } : prev)}
                      onKeyDown={e => { if (e.key === "Enter") commitText(); if (e.key === "Escape") setTextInput(null); }}
                      className="bg-transparent text-foreground outline-none text-sm px-1 min-w-[100px]"
                      placeholder="Type here…"
                      style={{ color, fontSize: 13 + strokeWidth * 1.2 }}
                    />
                    <button onClick={commitText} className="p-1 hover:text-green-500 text-muted-foreground transition-colors">
                      <span className="text-xs">✓</span>
                    </button>
                    <button onClick={() => setTextInput(null)} className="p-1 hover:text-destructive text-muted-foreground transition-colors">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
