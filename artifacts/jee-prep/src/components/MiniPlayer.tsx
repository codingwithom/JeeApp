import { useMusicContext } from "@/context/MusicContext";
import { useAppContext } from "@/context/AppContext";
import { Button } from "@/components/ui/button";
import { Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Repeat1, Music, ChevronDown, ChevronUp, Volume2, VolumeX } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";

export function MiniPlayer() {
  const {
    currentSong, isPlaying, togglePlay, progress, duration, seek,
    volume, setVolume, toggleShuffle, isShuffle, toggleRepeat, repeatMode,
    nextSong, prevSong,
  } = useMusicContext();
  const { theme } = useAppContext();
  const [isMinimized, setIsMinimized] = useState(false);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [isDraggingPlayer, setIsDraggingPlayer] = useState(false);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  if (!currentSong) return null;

  const formatTime = (time: number) => {
    if (!isFinite(time)) return "0:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const pct = duration ? (progress / duration) * 100 : 0;

  const isDark = theme === "dark";
  const bgClass = isDark ? "bg-black/90 border-white/10" : "bg-white/80 border-black/10";
  const textClass = isDark ? "text-white" : "text-black";
  const mutedTextClass = isDark ? "text-muted-foreground" : "text-gray-600";
  const barBgClass = isDark ? "bg-white/10" : "bg-black/10";
  const barFillClass = isDark ? "bg-white/60" : "bg-black/60";

  const handlePlayerMouseDown = (e: React.MouseEvent) => {
    if (!isMinimized) return;
    setIsDraggingPlayer(true);
    setDragOffset({
      x: e.clientX - playerPos.x,
      y: e.clientY - playerPos.y,
    });
  };

  return (
    <motion.div
      initial={{ y: 100 }}
      animate={
        isMinimized
          ? { y: "auto", x: playerPos.x, bottom: playerPos.y, left: "auto", right: "auto" }
          : { y: 0, x: 0, bottom: "auto", left: 0, right: 0 }
      }
      transition={{ type: "spring", damping: 20, stiffness: 300 }}
      className={`fixed ${isMinimized ? "w-96" : "bottom-0 left-0 right-0"} ${isMinimized ? "h-12" : "h-20"} ${bgClass} backdrop-blur-xl border-t flex items-center px-4 md:px-6 z-50 gap-4 transition-all duration-300 rounded-xl ${isMinimized ? "shadow-lg border border-foreground/20" : ""} ${isMinimized ? "cursor-move" : ""}`}
      onMouseDown={handlePlayerMouseDown}
      onMouseMove={e => {
        if (isDraggingPlayer && isMinimized) {
          setPlayerPos({
            x: e.clientX - dragOffset.x,
            y: window.innerHeight - (e.clientY - dragOffset.y) - 48,
          });
        } else if (isDraggingVolume) {
          const volumeSliders = document.querySelectorAll('[data-testid="miniplayer-volume"]');
          volumeSliders.forEach(slider => {
            const rect = (slider as HTMLElement).getBoundingClientRect();
            if (e.clientX >= rect.left && e.clientX <= rect.right) {
              setVolume(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
            }
          });
        }
      }}
      onMouseUp={() => {
        setIsDraggingVolume(false);
        setIsDraggingPlayer(false);
      }}
      onMouseLeave={() => {
        setIsDraggingVolume(false);
        setIsDraggingPlayer(false);
      }}
    >
      {!isMinimized && (
        <>
          <div className="flex items-center gap-3 w-1/4 min-w-0">
            <div className="w-10 h-10 rounded bg-gradient-to-br from-primary to-purple-600 flex-shrink-0 overflow-hidden flex items-center justify-center">
              {currentSong.coverUrl ? (
                <img src={currentSong.coverUrl} alt="cover" className="w-full h-full object-cover" />
              ) : (
                <Music className={`h-5 w-5 ${isDark ? "text-white/60" : "text-black/60"}`} />
              )}
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-semibold truncate ${textClass}`}>{currentSong.title}</p>
              <p className={`text-[10px] ${mutedTextClass} truncate`}>{currentSong.artist}</p>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto">
            <div className="flex items-center gap-3 mb-1.5">
              <Button
                variant="ghost"
                size="icon"
                className={`h-7 w-7 ${isShuffle ? "text-primary" : mutedTextClass}`}
                onClick={toggleShuffle}
                data-testid="miniplayer-shuffle"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className={`h-8 w-8 ${textClass}`} onClick={prevSong} data-testid="miniplayer-prev">
                <SkipBack className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                className={`h-9 w-9 rounded-full ${isDark ? "bg-white text-black hover:bg-white/90" : "bg-black text-white hover:bg-black/90"}`}
                onClick={togglePlay}
                data-testid="miniplayer-play-pause"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
              </Button>
              <Button variant="ghost" size="icon" className={`h-8 w-8 ${textClass}`} onClick={nextSong} data-testid="miniplayer-next">
                <SkipForward className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={`h-7 w-7 ${repeatMode !== "none" ? "text-primary" : mutedTextClass}`}
                onClick={toggleRepeat}
                data-testid="miniplayer-repeat"
              >
                {repeatMode === "one" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <div className={`w-full flex items-center gap-2 text-[10px] ${mutedTextClass}`}>
              <span className="tabular-nums">{formatTime(progress)}</span>
              <div
                className={`flex-1 h-1 ${barBgClass} rounded-full cursor-pointer group relative`}
                onClick={e => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  seek(((e.clientX - rect.left) / rect.width) * duration);
                }}
                data-testid="miniplayer-seek"
              >
                <div className={`h-full ${barFillClass} rounded-full relative`} style={{ width: `${pct}%` }}>
                  <div className={`absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 ${isDark ? "bg-white" : "bg-black"} rounded-full opacity-0 group-hover:opacity-100 transition-opacity`} />
                </div>
              </div>
              <span className="tabular-nums">{formatTime(duration)}</span>
            </div>
          </div>

          <div className="w-1/4 hidden md:flex items-center justify-end gap-2">
            <div
              className={`w-24 h-1 ${barBgClass} rounded-full cursor-pointer group relative`}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                setVolume(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
              }}
              onMouseDown={() => setIsDraggingVolume(true)}
              data-testid="miniplayer-volume"
            >
              <div className={`h-full ${barFillClass} rounded-full relative`} style={{ width: `${volume * 100}%` }}>
                <div className={`absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 ${isDark ? "bg-white" : "bg-black"} rounded-full shadow-md cursor-grab active:cursor-grabbing`} />
              </div>
            </div>
          </div>
        </>
      )}

      {isMinimized && (
        <div className="flex items-center gap-2 w-full">
          <div className="w-8 h-8 rounded bg-gradient-to-br from-primary to-purple-600 flex-shrink-0 overflow-hidden flex items-center justify-center">
            {currentSong.coverUrl ? (
              <img src={currentSong.coverUrl} alt="cover" className="w-full h-full object-cover" />
            ) : (
              <Music className={`h-4 w-4 ${isDark ? "text-white/60" : "text-black/60"}`} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-semibold truncate ${textClass}`}>{currentSong.title}</p>
          </div>
          <Button variant="ghost" size="icon" className={`h-6 w-6 ${textClass}`} onClick={togglePlay} data-testid="miniplayer-mini-play">
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </Button>
        </div>
      )}

      {isMinimized && (
        <Button
          variant="ghost"
          size="icon"
          className={`h-6 w-6 ${textClass} flex-shrink-0`}
          onClick={() => {
            setIsMinimized(false);
            setPlayerPos({ x: 0, y: 0 });
          }}
          title="Expand player"
        >
          <ChevronUp className="h-4 w-4" />
        </Button>
      )}

      {!isMinimized && (
        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 ${textClass} flex-shrink-0`}
          onClick={() => setIsMinimized(true)}
          title="Minimize player"
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
      )}
    </motion.div>
  );
}
