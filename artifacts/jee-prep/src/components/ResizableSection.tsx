import { useState, useRef, useEffect, useCallback, ReactNode } from "react";

interface Props {
  storageKey: string;
  defaultHeight: number;
  minHeight?: number;
  children: ReactNode;
  className?: string;
  noOverflow?: boolean;
}

export function ResizableSection({
  storageKey,
  defaultHeight,
  minHeight = 80,
  children,
  className = "",
  noOverflow = false,
}: Props) {
  const [height, setHeight] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(`jee_resize_${storageKey}`);
      if (saved) return Math.max(minHeight, parseInt(saved, 10));
    } catch {}
    return defaultHeight;
  });

  const [isResizing, setIsResizing] = useState(false);
  const startYRef = useRef(0);
  const startHRef = useRef(0);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsResizing(true);
      startYRef.current = e.clientY;
      startHRef.current = height;
    },
    [height]
  );

  useEffect(() => {
    if (!isResizing) return;

    const onMouseMove = (e: MouseEvent) => {
      const delta = e.clientY - startYRef.current;
      const newH = Math.max(minHeight, startHRef.current + delta);
      setHeight(newH);
    };

    const onMouseUp = () => {
      setIsResizing(false);
      setHeight(h => {
        try { localStorage.setItem(`jee_resize_${storageKey}`, String(h)); } catch {}
        return h;
      });
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    document.body.style.cursor = "ns-resize";
    document.body.style.userSelect = "none";

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, storageKey, minHeight]);

  return (
    <div
      className={`relative flex flex-col ${className}`}
      style={{ height }}
    >
      {/* Scroll container for content */}
      <div
        className={`flex-1 min-h-0 ${noOverflow ? "overflow-hidden" : "overflow-y-auto"}`}
        style={{ scrollbarWidth: "thin" }}
      >
        {children}
      </div>

      {/* Resize Handle */}
      <div
        onMouseDown={onMouseDown}
        className={`
          absolute bottom-0 left-0 right-0 h-4 flex items-end justify-center pb-0.5
          cursor-ns-resize group z-10 select-none
        `}
        title="Drag to resize"
      >
        <div
          className={`
            h-1.5 rounded-full transition-all duration-150
            ${isResizing
              ? "w-20 bg-blue-500 shadow-lg shadow-blue-500/40"
              : "w-10 bg-border group-hover:w-20 group-hover:bg-blue-400/70"
            }
          `}
        />
      </div>
    </div>
  );
}
