import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { idbSet, idbGet } from "@/lib/idb";
import { Button } from "@/components/ui/button";
import {
  Upload, ZoomIn, ZoomOut, ChevronLeft, ChevronRight,
  Pen, Highlighter, Square, Circle, Minus, Type, Eraser,
  Undo2, Redo2, Download, Trash2, X, MousePointer,
} from "lucide-react";

type Tool = "select" | "pen" | "highlighter" | "rect" | "circle" | "line" | "text" | "eraser";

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

const COLORS = ["#ffffff", "#ff4444", "#ffaa00", "#44ff88", "#44aaff", "#ff44ff", "#ffff44", "#ff8844"];
const STROKE_WIDTHS = [2, 4, 6, 10, 16];

export default function PDFPage() {
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pageNum, setPageNum] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#ffffff");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [undoStack, setUndoStack] = useState<DrawItem[][]>([[]]);
  const [undoIdx, setUndoIdx] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [currentItem, setCurrentItem] = useState<DrawItem | null>(null);
  const [textInput, setTextInput] = useState<{ x: number; y: number; value: string } | null>(null);
  const [pdfFileName, setPdfFileName] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<any>(null);

  const items = undoStack[undoIdx] || [];

  const pushState = useCallback((newItems: DrawItem[]) => {
    setUndoStack(prev => {
      const newStack = prev.slice(0, undoIdx + 1);
      newStack.push(newItems);
      return newStack;
    });
    setUndoIdx(prev => prev + 1);
  }, [undoIdx]);

  const undo = useCallback(() => {
    if (undoIdx > 0) setUndoIdx(prev => prev - 1);
  }, [undoIdx]);

  const redo = useCallback(() => {
    if (undoIdx < undoStack.length - 1) setUndoIdx(prev => prev + 1);
  }, [undoIdx, undoStack.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z") { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // ── Load PDF from an ArrayBuffer (shared by upload + restore) ──────────────
  const loadPdfFromBuffer = useCallback(async (buffer: ArrayBuffer, filename: string) => {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
    const doc = await pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
    setPdfFileName(filename);
    setPdfDoc(doc);
    setNumPages(doc.numPages);
    setPageNum(1);
    setUndoStack([[]]);
    setUndoIdx(0);
  }, []);

  // ── Restore last PDF from IndexedDB on mount ────────────────────────────────
  useEffect(() => {
    const restore = async () => {
      try {
        const savedName = localStorage.getItem("jee_pdf_last_filename");
        if (!savedName) return;
        const buf = await idbGet<ArrayBuffer>("jee_pdf_current");
        if (buf) await loadPdfFromBuffer(buf, savedName);
      } catch {}
    };
    restore();
  }, [loadPdfFromBuffer]);

  const loadAnnotations = (filename: string, page: number): DrawItem[] => {
    try {
      const saved = localStorage.getItem(`jee_pdf_${filename}_p${page}`);
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  };

  const saveAnnotations = (filename: string, page: number, annotations: DrawItem[]) => {
    try {
      localStorage.setItem(`jee_pdf_${filename}_p${page}`, JSON.stringify(annotations));
    } catch {}
  };

  useEffect(() => {
    if (!pdfFileName) return;
    const saved = loadAnnotations(pdfFileName, pageNum);
    setUndoStack([saved]);
    setUndoIdx(0);
  }, [pageNum, pdfFileName]);

  useEffect(() => {
    if (!pdfFileName) return;
    saveAnnotations(pdfFileName, pageNum, items);
  }, [items, pdfFileName, pageNum]);

  const renderPage = useCallback(async (doc: any, page: number, s: number) => {
    if (!pdfCanvasRef.current || !drawCanvasRef.current) return;
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }
    try {
      const pdfPage = await doc.getPage(page);
      const viewport = pdfPage.getViewport({ scale: s });
      const pdfCanvas = pdfCanvasRef.current;
      const drawCanvas = drawCanvasRef.current;
      pdfCanvas.width = viewport.width;
      pdfCanvas.height = viewport.height;
      drawCanvas.width = viewport.width;
      drawCanvas.height = viewport.height;

      const renderContext = {
        canvasContext: pdfCanvas.getContext("2d")!,
        viewport,
      };
      const task = pdfPage.render(renderContext);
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

  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    redrawAll(ctx, [...items, ...(currentItem ? [currentItem] : [])]);
  }, [items, currentItem]);

  const redrawAll = (ctx: CanvasRenderingContext2D, allItems: DrawItem[]) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    allItems.forEach(item => drawItem(ctx, item));
  };

  const drawItem = (ctx: CanvasRenderingContext2D, item: DrawItem) => {
    if (item.points.length === 0) return;
    ctx.save();
    ctx.strokeStyle = item.color;
    ctx.fillStyle = item.color;
    ctx.lineWidth = item.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (item.tool === "highlighter") {
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = item.width * 4;
    }

    const [p0, ...rest] = item.points;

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
        ctx.lineWidth = item.width * 5;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        rest.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.stroke();
        break;
      case "line":
        if (rest.length > 0) {
          const last = rest[rest.length - 1];
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(last.x, last.y);
          ctx.stroke();
        }
        break;
      case "rect":
        if (rest.length > 0) {
          const last = rest[rest.length - 1];
          ctx.beginPath();
          ctx.strokeRect(p0.x, p0.y, last.x - p0.x, last.y - p0.y);
        }
        break;
      case "circle":
        if (rest.length > 0) {
          const last = rest[rest.length - 1];
          const rx = Math.abs(last.x - p0.x) / 2;
          const ry = Math.abs(last.y - p0.y) / 2;
          ctx.beginPath();
          ctx.ellipse(p0.x + (last.x - p0.x) / 2, p0.y + (last.y - p0.y) / 2, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case "text":
        if (item.text) {
          ctx.globalAlpha = 1;
          ctx.font = `${item.fontSize || 16}px Inter, sans-serif`;
          ctx.fillText(item.text, p0.x, p0.y);
        }
        break;
    }
    ctx.restore();
  };

  const getPos = (e: React.MouseEvent<HTMLCanvasElement>): DrawPoint => {
    const rect = drawCanvasRef.current!.getBoundingClientRect();
    const scaleX = drawCanvasRef.current!.width / rect.width;
    const scaleY = drawCanvasRef.current!.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const onMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool === "text") {
      const pos = getPos(e);
      setTextInput({ x: pos.x, y: pos.y, value: "" });
      return;
    }
    setDrawing(true);
    const pos = getPos(e);
    setCurrentItem({
      id: Date.now().toString(),
      tool,
      points: [pos],
      color,
      width: strokeWidth,
    });
  };

  const onMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!drawing || !currentItem) return;
    const pos = getPos(e);
    setCurrentItem(prev => prev ? { ...prev, points: [...prev.points, pos] } : prev);
  };

  const onMouseUp = () => {
    if (!drawing || !currentItem) return;
    setDrawing(false);
    if (currentItem.points.length > 0) {
      pushState([...items, currentItem]);
    }
    setCurrentItem(null);
  };

  const commitText = () => {
    if (!textInput || !textInput.value.trim()) { setTextInput(null); return; }
    const textItem: DrawItem = {
      id: Date.now().toString(),
      tool: "text",
      points: [{ x: textInput.x, y: textInput.y }],
      color,
      width: strokeWidth,
      text: textInput.value,
      fontSize: 16 + strokeWidth * 2,
    };
    pushState([...items, textItem]);
    setTextInput(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const arrayBuffer = await file.arrayBuffer();
    // Persist to IndexedDB so it survives refresh
    await idbSet("jee_pdf_current", arrayBuffer);
    localStorage.setItem("jee_pdf_last_filename", file.name);
    await loadPdfFromBuffer(arrayBuffer, file.name);
  };

  const handleExport = async () => {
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

  const TOOLS: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: "select", icon: <MousePointer className="h-4 w-4" />, label: "Select" },
    { id: "pen", icon: <Pen className="h-4 w-4" />, label: "Pen" },
    { id: "highlighter", icon: <Highlighter className="h-4 w-4" />, label: "Highlighter" },
    { id: "rect", icon: <Square className="h-4 w-4" />, label: "Rectangle" },
    { id: "circle", icon: <Circle className="h-4 w-4" />, label: "Circle" },
    { id: "line", icon: <Minus className="h-4 w-4" />, label: "Line" },
    { id: "text", icon: <Type className="h-4 w-4" />, label: "Text" },
    { id: "eraser", icon: <Eraser className="h-4 w-4" />, label: "Eraser" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex flex-col h-full overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 py-2 border-b border-white/5 bg-black/30 flex-shrink-0 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          className="border-white/10 gap-2 h-8"
          onClick={() => fileInputRef.current?.click()}
          data-testid="button-upload-pdf"
        >
          <Upload className="h-3.5 w-3.5" /> Open PDF
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleFileUpload}
          data-testid="input-pdf-upload"
        />

        {pdfDoc && (
          <>
            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPageNum(p => Math.max(1, p - 1))} disabled={pageNum <= 1} data-testid="button-prev-page">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums px-1">{pageNum} / {numPages}</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPageNum(p => Math.min(numPages, p + 1))} disabled={pageNum >= numPages} data-testid="button-next-page">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setScale(s => Math.max(0.3, s - 0.2))} data-testid="button-zoom-out">
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums w-12 text-center">{Math.round(scale * 100)}%</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setScale(s => Math.min(4, s + 0.2))} data-testid="button-zoom-in">
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              {TOOLS.map(t => (
                <Button
                  key={t.id}
                  variant={tool === t.id ? "default" : "ghost"}
                  size="icon"
                  className="h-7 w-7"
                  title={t.label}
                  onClick={() => setTool(t.id)}
                  data-testid={`tool-${t.id}`}
                >
                  {t.icon}
                </Button>
              ))}
            </div>

            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              {COLORS.map(c => (
                <button
                  key={c}
                  className={`w-5 h-5 rounded-full border-2 transition-all flex-shrink-0 ${color === c ? "border-white scale-125" : "border-transparent hover:scale-110"}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  data-testid={`color-${c.replace("#", "")}`}
                />
              ))}
            </div>

            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              {STROKE_WIDTHS.map(w => (
                <button
                  key={w}
                  className={`flex items-center justify-center w-7 h-7 rounded transition-colors ${strokeWidth === w ? "bg-primary/30" : "hover:bg-white/5"}`}
                  onClick={() => setStrokeWidth(w)}
                  data-testid={`stroke-${w}`}
                >
                  <div className="bg-white rounded-full" style={{ width: Math.min(w * 2, 18), height: Math.min(w * 2, 18) }} />
                </button>
              ))}
            </div>

            <div className="h-5 w-px bg-white/10" />
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={undo} disabled={undoIdx === 0} data-testid="button-undo">
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={redo} disabled={undoIdx >= undoStack.length - 1} data-testid="button-redo">
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => pushState([])}
                title="Clear annotations"
                data-testid="button-clear"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="h-5 w-px bg-white/10" />
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-xs" onClick={handleExport} data-testid="button-export">
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
          </>
        )}
      </div>

      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-[#0a0a0f] flex items-start justify-center p-8"
      >
        {!pdfDoc ? (
          <div
            className="border-2 border-dashed border-white/15 rounded-2xl p-16 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-all max-w-md mt-20"
            onClick={() => fileInputRef.current?.click()}
            data-testid="dropzone-pdf"
          >
            <Upload className="h-12 w-12 mx-auto mb-4 text-primary/40" />
            <h3 className="text-lg font-semibold text-white mb-2">Open a PDF to annotate</h3>
            <p className="text-sm text-muted-foreground mb-6">Your annotations are auto-saved and persist between sessions.</p>
            <Button data-testid="button-browse-pdf">Browse Files</Button>
          </div>
        ) : (
          <div className="relative shadow-2xl" style={{ cursor: tool === "eraser" ? "cell" : tool === "text" ? "text" : "crosshair" }}>
            <canvas ref={pdfCanvasRef} className="block" />
            <canvas
              ref={drawCanvasRef}
              className="absolute inset-0"
              style={{ opacity: 1 }}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseUp}
              data-testid="draw-canvas"
            />
            {textInput && (
              <div
                className="absolute"
                style={{ left: textInput.x / (drawCanvasRef.current?.width || 1) * 100 + "%", top: textInput.y / (drawCanvasRef.current?.height || 1) * 100 + "%" }}
              >
                <div className="flex items-center gap-1 bg-black/90 border border-white/20 rounded-lg p-1">
                  <input
                    autoFocus
                    value={textInput.value}
                    onChange={e => setTextInput(prev => prev ? { ...prev, value: e.target.value } : prev)}
                    onKeyDown={e => { if (e.key === "Enter") commitText(); if (e.key === "Escape") setTextInput(null); }}
                    className="bg-transparent text-white outline-none text-sm px-1 min-w-[100px]"
                    placeholder="Type here..."
                    style={{ color, fontSize: 14 + strokeWidth * 2 }}
                    data-testid="input-text-tool"
                  />
                  <button onClick={commitText} className="p-1 hover:text-green-400"><span className="text-xs">✓</span></button>
                  <button onClick={() => setTextInput(null)} className="p-1 hover:text-red-400"><X className="h-3 w-3" /></button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
