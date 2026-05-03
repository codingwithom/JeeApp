import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Music, Plus } from "lucide-react";
import { useMusicContext } from "@/context/MusicContext";

export default function MusicPage() {
  const { playlists } = useMusicContext();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="p-6 md:p-10 space-y-6 max-w-7xl mx-auto pb-32 h-full"
    >
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Focus Music</h1>
          <p className="text-muted-foreground mt-1">Deep work soundtrack.</p>
        </div>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> Add Song
        </Button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="col-span-2 space-y-6">
          <Card className="bg-card/50 backdrop-blur-sm border-white/5 p-6">
            <h2 className="text-xl font-semibold mb-4">Library</h2>
            <div className="text-center py-12 text-muted-foreground">
              <Music className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Upload local MP3s or add URLs to build your library.</p>
            </div>
          </Card>
        </div>
        
        <div className="space-y-6">
          <Card className="bg-card/50 backdrop-blur-sm border-white/5 p-6">
            <h2 className="text-xl font-semibold mb-4">Playlists</h2>
            <div className="space-y-2">
              {playlists.map((p) => (
                <div key={p.id} className="p-3 rounded-lg bg-black/40 border border-white/5 cursor-pointer hover:bg-white/5 transition-colors">
                  <p className="font-medium text-white">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.songs.length} songs</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  );
}