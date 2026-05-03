import { useMusicContext } from "@/context/MusicContext";
import { Button } from "@/components/ui/button";
import { Play, Pause, SkipForward, SkipBack, Shuffle, Repeat, Maximize2 } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { motion } from "framer-motion";

export function MiniPlayer() {
  const { currentSong, isPlaying, togglePlay, progress, duration, seek, volume, setVolume, toggleShuffle, isShuffle, toggleRepeat, repeatMode } = useMusicContext();

  if (!currentSong) return null;

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <motion.div 
      initial={{ y: 100 }}
      animate={{ y: 0 }}
      className="fixed bottom-0 left-0 right-0 h-20 bg-black/80 backdrop-blur-xl border-t border-white/10 flex items-center px-4 md:px-6 z-50"
    >
      <div className="flex items-center gap-4 w-1/3">
        <div className="w-12 h-12 rounded bg-primary/20 flex-shrink-0 overflow-hidden">
          {currentSong.coverUrl ? (
            <img src={currentSong.coverUrl} alt="cover" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary to-purple-600" />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate text-white">{currentSong.title}</p>
          <p className="text-xs text-muted-foreground truncate">{currentSong.artist}</p>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center max-w-2xl px-4">
        <div className="flex items-center gap-4 mb-2">
          <Button variant="ghost" size="icon" className={`h-8 w-8 ${isShuffle ? 'text-primary' : 'text-muted-foreground'}`} onClick={toggleShuffle}>
            <Shuffle className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white">
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button size="icon" className="h-10 w-10 rounded-full bg-white text-black hover:bg-white/90" onClick={togglePlay}>
            {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-1" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white">
            <SkipForward className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className={`h-8 w-8 ${repeatMode !== 'none' ? 'text-primary' : 'text-muted-foreground'}`} onClick={toggleRepeat}>
            <Repeat className="h-4 w-4" />
          </Button>
        </div>
        <div className="w-full flex items-center gap-2 text-xs text-muted-foreground">
          <span>{formatTime(progress)}</span>
          <Slider 
            value={[progress]} 
            max={duration || 100} 
            step={1} 
            className="flex-1" 
            onValueChange={([val]) => seek(val)}
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      <div className="w-1/3 flex items-center justify-end gap-4">
        <div className="hidden md:flex items-center gap-2 w-32">
          <Slider 
            value={[volume * 100]} 
            max={100} 
            step={1} 
            className="w-full" 
            onValueChange={([val]) => setVolume(val / 100)}
          />
        </div>
        <Button variant="ghost" size="icon" className="text-muted-foreground">
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
}