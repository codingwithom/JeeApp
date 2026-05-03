import { useMusicContext } from "@/context/MusicContext";
import { Button } from "@/components/ui/button";
import { Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Repeat1, Music } from "lucide-react";
import { motion } from "framer-motion";

export function MiniPlayer() {
  const {
    currentSong, isPlaying, togglePlay, progress, duration, seek,
    volume, setVolume, toggleShuffle, isShuffle, toggleRepeat, repeatMode,
    nextSong, prevSong,
  } = useMusicContext();

  if (!currentSong) return null;

  const formatTime = (time: number) => {
    if (!isFinite(time)) return "0:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const pct = duration ? (progress / duration) * 100 : 0;

  return (
    <motion.div
      initial={{ y: 100 }}
      animate={{ y: 0 }}
      className="fixed bottom-0 left-0 right-0 h-20 bg-black/90 backdrop-blur-xl border-t border-white/10 flex items-center px-4 md:px-6 z-50 gap-4"
    >
      <div className="flex items-center gap-3 w-1/4 min-w-0">
        <div className="w-10 h-10 rounded bg-gradient-to-br from-primary to-purple-600 flex-shrink-0 overflow-hidden flex items-center justify-center">
          {currentSong.coverUrl ? (
            <img src={currentSong.coverUrl} alt="cover" className="w-full h-full object-cover" />
          ) : (
            <Music className="h-5 w-5 text-white/60" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate text-white">{currentSong.title}</p>
          <p className="text-[10px] text-muted-foreground truncate">{currentSong.artist}</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center max-w-xl mx-auto">
        <div className="flex items-center gap-3 mb-1.5">
          <Button
            variant="ghost"
            size="icon"
            className={`h-7 w-7 ${isShuffle ? "text-primary" : "text-muted-foreground"}`}
            onClick={toggleShuffle}
            data-testid="miniplayer-shuffle"
          >
            <Shuffle className="h-3.5 w-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white" onClick={prevSong} data-testid="miniplayer-prev">
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button
            size="icon"
            className="h-9 w-9 rounded-full bg-white text-black hover:bg-white/90"
            onClick={togglePlay}
            data-testid="miniplayer-play-pause"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white" onClick={nextSong} data-testid="miniplayer-next">
            <SkipForward className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`h-7 w-7 ${repeatMode !== "none" ? "text-primary" : "text-muted-foreground"}`}
            onClick={toggleRepeat}
            data-testid="miniplayer-repeat"
          >
            {repeatMode === "one" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
          </Button>
        </div>
        <div className="w-full flex items-center gap-2 text-[10px] text-muted-foreground">
          <span className="tabular-nums">{formatTime(progress)}</span>
          <div
            className="flex-1 h-1 bg-white/10 rounded-full cursor-pointer group relative"
            onClick={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              seek(((e.clientX - rect.left) / rect.width) * duration);
            }}
            data-testid="miniplayer-seek"
          >
            <div className="h-full bg-white/60 rounded-full relative" style={{ width: `${pct}%` }}>
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
          <span className="tabular-nums">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="w-1/4 hidden md:flex items-center justify-end gap-2">
        <div
          className="w-24 h-1 bg-white/10 rounded-full cursor-pointer group"
          onClick={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            setVolume(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
          }}
          data-testid="miniplayer-volume"
        >
          <div className="h-full bg-white/60 rounded-full" style={{ width: `${volume * 100}%` }} />
        </div>
      </div>
    </motion.div>
  );
}
