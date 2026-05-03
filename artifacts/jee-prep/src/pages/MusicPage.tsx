import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMusicContext, Song, Playlist } from "@/context/MusicContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Music, Plus, Play, Pause, Trash2, Upload, Link2, X,
  List, ChevronRight, Pencil, Check, SkipBack, SkipForward,
  Shuffle, Repeat, Volume2, Repeat1,
} from "lucide-react";

const COLORS = ["from-purple-600 to-indigo-600", "from-rose-500 to-orange-500", "from-emerald-500 to-teal-600", "from-blue-500 to-cyan-500", "from-amber-500 to-yellow-400", "from-pink-500 to-fuchsia-600"];

function getGradient(title: string) {
  const idx = title.charCodeAt(0) % COLORS.length;
  return COLORS[idx];
}

function formatTime(s: number) {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function WaveformCanvas({ audioElement }: { audioElement: HTMLAudioElement | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  useEffect(() => {
    if (!audioElement || !canvasRef.current) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioContext();
      analyserRef.current = ctxRef.current.createAnalyser();
      analyserRef.current.fftSize = 128;
      sourceRef.current = ctxRef.current.createMediaElementSource(audioElement);
      sourceRef.current.connect(analyserRef.current);
      analyserRef.current.connect(ctxRef.current.destination);
    }

    const analyser = analyserRef.current!;
    const canvas = canvasRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) return;
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
      const barWidth = (canvas.width / dataArray.length) * 2;
      let x = 0;
      dataArray.forEach(val => {
        const pct = val / 255;
        const barHeight = pct * canvas.height;
        const r = 99 + pct * 100;
        const g = 102 + pct * 50;
        const b = 241;
        ctx2d.fillStyle = `rgba(${r},${g},${b},${0.5 + pct * 0.5})`;
        ctx2d.beginPath();
        ctx2d.roundRect(x, canvas.height - barHeight, barWidth - 2, barHeight, 3);
        ctx2d.fill();
        x += barWidth;
      });
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [audioElement]);

  return (
    <canvas
      ref={canvasRef}
      width={500}
      height={80}
      className="w-full h-20 rounded-lg"
    />
  );
}

function AddSongModal({
  playlistId,
  onClose,
}: {
  playlistId: string;
  onClose: () => void;
}) {
  const { addSongToPlaylist, playSong } = useMusicContext();
  const [tab, setTab] = useState<"file" | "url">("file");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      const blobUrl = URL.createObjectURL(file);
      const nameParts = file.name.replace(/\.[^/.]+$/, "").split(" - ");
      const song: Song = {
        id: Date.now().toString() + Math.random(),
        title: nameParts[1] || nameParts[0] || file.name,
        artist: nameParts[0] || "Unknown Artist",
        url: blobUrl,
        isLocal: true,
      };
      addSongToPlaylist(playlistId, song);
    });
    onClose();
  };

  const handleAddUrl = () => {
    if (!url.trim()) return;
    const song: Song = {
      id: Date.now().toString(),
      title: title || url.split("/").pop() || "Unknown",
      artist: artist || "Unknown Artist",
      url: url.trim(),
    };
    addSongToPlaylist(playlistId, song);
    onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="bg-[#1a1f2e] border border-white/10 rounded-2xl p-6 w-full max-w-md"
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Add Song</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex gap-2 mb-6 p-1 bg-black/40 rounded-lg">
          <button
            className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${tab === "file" ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}
            onClick={() => setTab("file")}
            data-testid="tab-file-upload"
          >
            <Upload className="h-4 w-4" /> Upload MP3
          </button>
          <button
            className={`flex-1 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${tab === "url" ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}
            onClick={() => setTab("url")}
            data-testid="tab-url-input"
          >
            <Link2 className="h-4 w-4" /> Paste URL
          </button>
        </div>

        {tab === "file" ? (
          <div
            className="border-2 border-dashed border-white/20 rounded-xl p-10 text-center cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors"
            onClick={() => fileInputRef.current?.click()}
            data-testid="dropzone-mp3"
          >
            <Music className="h-10 w-10 mx-auto mb-3 text-primary/60" />
            <p className="text-white font-medium mb-1">Click to browse MP3 files</p>
            <p className="text-xs text-muted-foreground">Supports MP3, WAV, OGG, M4A</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              className="hidden"
              onChange={handleFileUpload}
              data-testid="input-file-upload"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Audio URL *</label>
              <Input
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://example.com/song.mp3"
                className="bg-black/50 border-white/10"
                data-testid="input-song-url"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Title</label>
              <Input
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Song title"
                className="bg-black/50 border-white/10"
                data-testid="input-song-title"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Artist</label>
              <Input
                value={artist}
                onChange={e => setArtist(e.target.value)}
                placeholder="Artist name"
                className="bg-black/50 border-white/10"
                data-testid="input-song-artist"
              />
            </div>
            <Button className="w-full mt-2" onClick={handleAddUrl} data-testid="button-add-url-song">
              <Plus className="h-4 w-4 mr-2" /> Add Song
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function MusicPage() {
  const {
    playlists, currentSong, currentPlaylistId, isPlaying,
    progress, duration, volume, isShuffle, repeatMode,
    addPlaylist, deletePlaylist, renamePlaylist,
    removeSongFromPlaylist, playSong, togglePlay,
    setVolume, seek, nextSong, prevSong, toggleShuffle, toggleRepeat,
    getAudioElement,
  } = useMusicContext();

  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(playlists[0]?.id || "default");
  const [showAddSong, setShowAddSong] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const selectedPlaylist = playlists.find(p => p.id === selectedPlaylistId) || playlists[0];
  const audioElement = getAudioElement();

  const handleCreatePlaylist = () => {
    if (!newPlaylistName.trim()) return;
    addPlaylist(newPlaylistName.trim());
    setNewPlaylistName("");
    setShowNewPlaylist(false);
  };

  const startRename = (p: Playlist) => {
    setEditingPlaylistId(p.id);
    setEditingName(p.name);
  };

  const saveRename = () => {
    if (editingPlaylistId && editingName.trim()) {
      renamePlaylist(editingPlaylistId, editingName.trim());
    }
    setEditingPlaylistId(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex h-full pb-24"
    >
      <AnimatePresence>
        {showAddSong && (
          <AddSongModal
            playlistId={selectedPlaylistId}
            onClose={() => setShowAddSong(false)}
          />
        )}
      </AnimatePresence>

      <div className="w-64 flex-shrink-0 border-r border-white/5 bg-black/30 flex flex-col p-4 space-y-2">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-bold text-muted-foreground tracking-widest uppercase">Playlists</h2>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setShowNewPlaylist(v => !v)}
            data-testid="button-new-playlist"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>

        <AnimatePresence>
          {showNewPlaylist && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex gap-1 mb-2">
                <Input
                  value={newPlaylistName}
                  onChange={e => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name"
                  className="h-7 text-xs bg-black/60 border-white/10"
                  onKeyDown={e => e.key === "Enter" && handleCreatePlaylist()}
                  autoFocus
                  data-testid="input-playlist-name"
                />
                <Button size="icon" className="h-7 w-7 flex-shrink-0" onClick={handleCreatePlaylist} data-testid="button-create-playlist">
                  <Check className="h-3 w-3" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-y-auto space-y-1">
          {playlists.map(p => (
            <div
              key={p.id}
              className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${p.id === selectedPlaylistId ? "bg-primary/20 text-white" : "text-muted-foreground hover:bg-white/5 hover:text-white"}`}
              onClick={() => setSelectedPlaylistId(p.id)}
              data-testid={`playlist-item-${p.id}`}
            >
              <List className="h-4 w-4 flex-shrink-0" />
              {editingPlaylistId === p.id ? (
                <input
                  className="flex-1 bg-transparent text-xs outline-none border-b border-primary"
                  value={editingName}
                  onChange={e => setEditingName(e.target.value)}
                  onBlur={saveRename}
                  onKeyDown={e => e.key === "Enter" && saveRename()}
                  autoFocus
                  onClick={e => e.stopPropagation()}
                />
              ) : (
                <span className="flex-1 text-sm font-medium truncate">{p.name}</span>
              )}
              <span className="text-xs opacity-50">{p.songs.length}</span>
              <div className="hidden group-hover:flex items-center gap-0.5">
                <button
                  className="p-0.5 hover:text-white"
                  onClick={e => { e.stopPropagation(); startRename(p); }}
                  data-testid={`button-rename-playlist-${p.id}`}
                >
                  <Pencil className="h-3 w-3" />
                </button>
                {p.id !== "default" && (
                  <button
                    className="p-0.5 hover:text-destructive"
                    onClick={e => { e.stopPropagation(); deletePlaylist(p.id); }}
                    data-testid={`button-delete-playlist-${p.id}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-white/5">
          <div>
            <h1 className="text-2xl font-bold text-white">{selectedPlaylist?.name || "Library"}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{selectedPlaylist?.songs.length || 0} songs</p>
          </div>
          <Button
            onClick={() => setShowAddSong(true)}
            className="gap-2"
            data-testid="button-add-song"
          >
            <Plus className="h-4 w-4" /> Add Song
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {(!selectedPlaylist || selectedPlaylist.songs.length === 0) ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-20">
              <Music className="h-14 w-14 mb-4 opacity-20" />
              <p className="font-medium text-white mb-1">No songs yet</p>
              <p className="text-sm text-center max-w-xs">Click "Add Song" to upload an MP3 or add a URL to get started.</p>
            </div>
          ) : (
            selectedPlaylist.songs.map((song, idx) => {
              const isActive = currentSong?.id === song.id;
              return (
                <motion.div
                  key={song.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className={`group flex items-center gap-4 px-4 py-3 rounded-xl cursor-pointer transition-all ${isActive ? "bg-primary/20 border border-primary/30" : "hover:bg-white/5"}`}
                  onClick={() => playSong(song, selectedPlaylistId)}
                  data-testid={`song-item-${song.id}`}
                >
                  <div className="w-8 text-center text-sm">
                    {isActive && isPlaying ? (
                      <div className="flex items-end justify-center gap-0.5 h-5">
                        {[0, 1, 2].map(i => (
                          <motion.div
                            key={i}
                            className="w-1 bg-primary rounded-full"
                            animate={{ height: ["40%", "100%", "40%"] }}
                            transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.2 }}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className={`text-muted-foreground group-hover:hidden ${isActive ? "text-primary" : ""}`}>{idx + 1}</span>
                    )}
                    <Play className={`h-4 w-4 hidden group-hover:block mx-auto ${isActive ? "text-primary" : "text-white"}`} />
                  </div>

                  <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${getGradient(song.title)} flex items-center justify-center flex-shrink-0`}>
                    {song.coverUrl ? (
                      <img src={song.coverUrl} alt="cover" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      <Music className="h-5 w-5 text-white/70" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold truncate ${isActive ? "text-primary" : "text-white"}`}>{song.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{song.artist}</p>
                  </div>

                  {song.isLocal && (
                    <span className="text-xs bg-white/10 px-2 py-0.5 rounded-full text-muted-foreground hidden md:block">Local</span>
                  )}

                  <button
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all p-1"
                    onClick={e => { e.stopPropagation(); removeSongFromPlaylist(selectedPlaylistId, song.id); }}
                    data-testid={`button-remove-song-${song.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </motion.div>
              );
            })
          )}
        </div>

        {currentSong && (
          <div className="border-t border-white/10 p-4 bg-black/40 backdrop-blur-sm">
            <div className="max-w-2xl mx-auto space-y-3">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${getGradient(currentSong.title)} flex-shrink-0 flex items-center justify-center`}>
                  {currentSong.coverUrl ? (
                    <img src={currentSong.coverUrl} alt="cover" className="w-full h-full object-cover rounded-lg" />
                  ) : (
                    <Music className="h-6 w-6 text-white/70" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-white truncate">{currentSong.title}</p>
                  <p className="text-sm text-muted-foreground truncate">{currentSong.artist}</p>
                </div>
              </div>

              {audioElement && <WaveformCanvas audioElement={audioElement} />}

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="tabular-nums">{formatTime(progress)}</span>
                <div
                  className="flex-1 h-1.5 bg-white/10 rounded-full cursor-pointer relative group"
                  onClick={e => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = (e.clientX - rect.left) / rect.width;
                    seek(pct * duration);
                  }}
                  data-testid="seek-bar"
                >
                  <div
                    className="h-full bg-primary rounded-full relative"
                    style={{ width: `${duration ? (progress / duration) * 100 : 0}%` }}
                  >
                    <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
                <span className="tabular-nums">{formatTime(duration)}</span>
              </div>

              <div className="flex items-center justify-center gap-4">
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${isShuffle ? "text-primary" : "text-muted-foreground"}`}
                  onClick={toggleShuffle}
                  data-testid="button-shuffle"
                >
                  <Shuffle className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={prevSong} data-testid="button-prev">
                  <SkipBack className="h-4 w-4 text-white" />
                </Button>
                <Button
                  size="icon"
                  className="h-11 w-11 rounded-full bg-white text-black hover:bg-white/90"
                  onClick={togglePlay}
                  data-testid="button-play-pause"
                >
                  {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-9 w-9" onClick={nextSong} data-testid="button-next">
                  <SkipForward className="h-4 w-4 text-white" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-8 w-8 ${repeatMode !== "none" ? "text-primary" : "text-muted-foreground"}`}
                  onClick={toggleRepeat}
                  data-testid="button-repeat"
                >
                  {repeatMode === "one" ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div
                  className="flex-1 h-1.5 bg-white/10 rounded-full cursor-pointer"
                  onClick={e => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const pct = (e.clientX - rect.left) / rect.width;
                    setVolume(Math.max(0, Math.min(1, pct)));
                  }}
                  data-testid="volume-bar"
                >
                  <div
                    className="h-full bg-white/60 rounded-full"
                    style={{ width: `${volume * 100}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">{Math.round(volume * 100)}%</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
