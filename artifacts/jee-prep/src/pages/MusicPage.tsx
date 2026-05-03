import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMusicContext, Song } from "@/context/MusicContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Music, Plus, Play, Pause, Trash2, Upload, Link2, X,
  Library, ChevronRight, Pencil, Check, MoreHorizontal, Clock,
} from "lucide-react";

const GRADIENTS = [
  ["from-purple-800","to-indigo-900"],
  ["from-blue-800","to-cyan-900"],
  ["from-green-800","to-emerald-900"],
  ["from-rose-800","to-pink-900"],
  ["from-orange-800","to-amber-900"],
  ["from-teal-800","to-cyan-900"],
];

function getGrad(name: string) { return GRADIENTS[name.charCodeAt(0) % GRADIENTS.length]; }
function formatTime(s: number) {
  if (!isFinite(s) || s <= 0) return "—";
  return `${Math.floor(s/60)}:${Math.floor(s%60).toString().padStart(2,"0")}`;
}

// ── Add Song Modal ────────────────────────────────────────────────────────────
function AddSongModal({ playlistId, onClose }: { playlistId: string; onClose: () => void }) {
  const { addSongToPlaylist, addLocalSongToPlaylist } = useMusicContext();
  const [tab, setTab] = useState<"file"|"url">("file");
  const [url, setUrl] = useState(""); const [title, setTitle] = useState(""); const [artist, setArtist] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    for (const file of Array.from(e.target.files || [])) {
      const blobUrl = URL.createObjectURL(file);
      const parts = file.name.replace(/\.[^/.]+$/, "").split(" - ");
      const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const song: Song = { id, title: parts[1] || parts[0] || file.name, artist: parts[0] || "Unknown Artist", url: blobUrl, isLocal: true, idbKey: `music_${id}` };
      await addLocalSongToPlaylist(playlistId, song, await file.arrayBuffer());
    }
    onClose();
  };

  const handleUrl = () => {
    if (!url.trim()) return;
    addSongToPlaylist(playlistId, { id: Date.now().toString(), title: title || url.split("/").pop() || "Unknown", artist: artist || "Unknown Artist", url: url.trim() });
    onClose();
  };

  return (
    <motion.div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div className="bg-[#282828] rounded-xl p-6 w-full max-w-md shadow-2xl" initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-white">Add to playlist</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 text-white/60 hover:text-white hover:bg-white/10"><X className="h-5 w-5" /></Button>
        </div>
        <div className="flex gap-0 mb-5 border-b border-white/10">
          {(["file","url"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium transition-colors ${tab === t ? "text-white border-b-2 border-green-500 -mb-px" : "text-white/50 hover:text-white"}`} data-testid={`tab-${t === "file" ? "file-upload" : "url-input"}`}>
              {t === "file" ? <><Upload className="h-3.5 w-3.5 inline mr-1.5" />Upload file</> : <><Link2 className="h-3.5 w-3.5 inline mr-1.5" />Paste URL</>}
            </button>
          ))}
        </div>
        {tab === "file" ? (
          <div className="border-2 border-dashed border-white/20 rounded-xl p-10 text-center cursor-pointer hover:border-green-500/60 hover:bg-green-500/5 transition-colors" onClick={() => fileRef.current?.click()} data-testid="dropzone-mp3">
            <Music className="h-10 w-10 mx-auto mb-3 text-white/30" />
            <p className="text-white font-medium mb-1">Choose files</p>
            <p className="text-xs text-white/40">MP3, WAV, OGG, M4A</p>
            <input ref={fileRef} type="file" accept="audio/*" multiple className="hidden" onChange={handleFile} data-testid="input-file-upload" />
          </div>
        ) : (
          <div className="space-y-3">
            <Input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://example.com/song.mp3" className="bg-[#3e3e3e] border-0 text-white placeholder:text-white/30 focus-visible:ring-green-500" data-testid="input-song-url" />
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Song title" className="bg-[#3e3e3e] border-0 text-white placeholder:text-white/30" data-testid="input-song-title" />
            <Input value={artist} onChange={e => setArtist(e.target.value)} placeholder="Artist name" className="bg-[#3e3e3e] border-0 text-white placeholder:text-white/30" data-testid="input-song-artist" />
            <Button className="w-full bg-green-500 hover:bg-green-400 text-black font-bold rounded-full mt-2" onClick={handleUrl} data-testid="button-add-url-song"><Plus className="h-4 w-4 mr-2" />Add Song</Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function MusicPage() {
  const { playlists, currentSong, currentPlaylistId, isPlaying, duration, addPlaylist, deletePlaylist, renamePlaylist, removeSongFromPlaylist, playSong, togglePlay } = useMusicContext();

  const [selId, setSelId] = useState(playlists[0]?.id || "default");
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [editId, setEditId] = useState<string|null>(null);
  const [editName, setEditName] = useState("");
  const [filterTab, setFilterTab] = useState<"all"|"playlists">("all");

  const sel = playlists.find(p => p.id === selId) || playlists[0];
  const [g0, g1] = sel ? getGrad(sel.name) : getGrad("default");

  const createPlaylist = () => { if (!newName.trim()) return; addPlaylist(newName.trim()); setNewName(""); setShowNew(false); };
  const saveRename = () => { if (editId && editName.trim()) renamePlaylist(editId, editName.trim()); setEditId(null); };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full bg-black pb-20 overflow-hidden">
      <AnimatePresence>{showAdd && <AddSongModal playlistId={selId} onClose={() => setShowAdd(false)} />}</AnimatePresence>

      {/* ── Your Library sidebar ── */}
      <div className="w-72 flex-shrink-0 flex flex-col p-2 gap-2 overflow-hidden">
        <div className="bg-[#121212] rounded-lg flex-1 flex flex-col overflow-hidden">

          {/* Header */}
          <div className="p-4 flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <button className="flex items-center gap-2 text-[#b3b3b3] hover:text-white transition-colors font-bold text-sm">
                <Library className="h-5 w-5" />Your Library
              </button>
              <div className="flex gap-0.5">
                <button onClick={() => setShowNew(v => !v)} className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-[#b3b3b3] hover:text-white transition-colors" data-testid="button-new-playlist">
                  <Plus className="h-4 w-4" />
                </button>
                <button className="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/10 text-[#b3b3b3] hover:text-white transition-colors">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              {(["all","playlists"] as const).map(f => (
                <button key={f} onClick={() => setFilterTab(f)} className={`px-3 py-1 rounded-full text-xs font-medium transition-colors capitalize ${filterTab === f ? "bg-white text-black" : "bg-[#2a2a2a] text-white hover:bg-[#3a3a3a]"}`}>
                  {f === "all" ? "All" : "Playlists"}
                </button>
              ))}
            </div>
          </div>

          {/* New playlist input */}
          <AnimatePresence>
            {showNew && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="px-4 overflow-hidden flex-shrink-0">
                <div className="flex gap-2 mb-3">
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Playlist name" className="bg-[#2a2a2a] border-0 text-white placeholder:text-white/30 h-8 text-sm focus-visible:ring-green-500" onKeyDown={e => e.key === "Enter" && createPlaylist()} autoFocus data-testid="input-playlist-name" />
                  <Button size="icon" className="h-8 w-8 bg-green-500 hover:bg-green-400 text-black flex-shrink-0" onClick={createPlaylist} data-testid="button-create-playlist"><Check className="h-3.5 w-3.5" /></Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Playlist list */}
          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
            {playlists.map(p => {
              const [pg0, pg1] = getGrad(p.name);
              const isActive = p.id === selId;
              const isPlayingThis = currentPlaylistId === p.id && isPlaying;
              return (
                <div key={p.id} className={`group flex items-center gap-3 px-2 py-2 rounded-md cursor-pointer transition-colors ${isActive ? "bg-[#2a2a2a]" : "hover:bg-[#1a1a1a]"}`} onClick={() => setSelId(p.id)} data-testid={`playlist-item-${p.id}`}>
                  <div className={`w-10 h-10 rounded flex-shrink-0 flex items-center justify-center bg-gradient-to-br ${pg0} ${pg1}`}>
                    <Music className="h-4 w-4 text-white/60" />
                  </div>
                  <div className="flex-1 min-w-0">
                    {editId === p.id ? (
                      <input className="bg-transparent text-sm text-white outline-none border-b border-green-500 w-full" value={editName} onChange={e => setEditName(e.target.value)} onBlur={saveRename} onKeyDown={e => e.key === "Enter" && saveRename()} autoFocus onClick={e => e.stopPropagation()} />
                    ) : (
                      <p className={`text-sm font-medium truncate ${isActive ? "text-white" : "text-[#b3b3b3] group-hover:text-white"}`}>{p.name}</p>
                    )}
                    <p className="text-xs text-[#6a6a6a]">Playlist · {p.songs.length} songs</p>
                  </div>
                  {isPlayingThis && (
                    <div className="flex items-end gap-0.5 h-4 flex-shrink-0">
                      {[0,1,2].map(i => <motion.div key={i} className="w-0.5 bg-green-500 rounded-full" animate={{ height: ["30%","100%","30%"] }} transition={{ repeat: Infinity, duration: 0.6, delay: i*0.2 }} />)}
                    </div>
                  )}
                  <div className="hidden group-hover:flex items-center gap-0.5 flex-shrink-0">
                    <button className="p-1 text-[#6a6a6a] hover:text-white" onClick={e => { e.stopPropagation(); setEditId(p.id); setEditName(p.name); }} data-testid={`button-rename-playlist-${p.id}`}><Pencil className="h-3 w-3" /></button>
                    {p.id !== "default" && <button className="p-1 text-[#6a6a6a] hover:text-red-400" onClick={e => { e.stopPropagation(); deletePlaylist(p.id); }} data-testid={`button-delete-playlist-${p.id}`}><Trash2 className="h-3 w-3" /></button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col overflow-hidden rounded-lg bg-[#121212] m-2 ml-0">

        {/* Gradient header */}
        <div className={`bg-gradient-to-b ${g0} ${g1} via-[#121212] px-6 pt-14 pb-5 flex-shrink-0`}>
          <div className="flex items-end gap-5">
            <div className={`w-44 h-44 bg-gradient-to-br ${g0} ${g1} shadow-2xl rounded-sm flex items-center justify-center flex-shrink-0`}>
              <Music className="h-20 w-20 text-white/20" />
            </div>
            <div className="min-w-0 pb-1">
              <p className="text-[11px] font-bold text-white uppercase tracking-widest mb-2">Playlist</p>
              <h1 className="text-4xl font-black text-white leading-none mb-4 truncate">{sel?.name || "Library"}</h1>
              <p className="text-sm text-white/70"><span className="font-bold text-white">OM</span> · {sel?.songs.length || 0} songs</p>
            </div>
          </div>
        </div>

        {/* Controls bar */}
        <div className="px-6 py-4 flex items-center gap-5 flex-shrink-0 bg-gradient-to-b from-black/40 to-transparent">
          <button
            onClick={() => { const s = sel?.songs[0]; if (s) playSong(s, selId); }}
            className="w-14 h-14 bg-green-500 hover:bg-green-400 hover:scale-105 rounded-full flex items-center justify-center transition-all shadow-lg"
            data-testid="button-add-song"
          >
            {isPlaying && currentPlaylistId === selId ? <Pause className="h-6 w-6 text-black" /> : <Play className="h-6 w-6 text-black ml-1" />}
          </button>
          <button className="text-[#b3b3b3] hover:text-white transition-colors"><MoreHorizontal className="h-8 w-8" /></button>
          <button onClick={() => setShowAdd(true)} className="ml-auto flex items-center gap-1.5 text-[#b3b3b3] hover:text-white text-sm font-medium transition-colors">
            <Plus className="h-4 w-4" />Add songs
          </button>
        </div>

        {/* Song table */}
        <div className="flex-1 overflow-y-auto px-6 pb-4">
          {(!sel || sel.songs.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Music className="h-16 w-16 text-white/10 mb-4" />
              <p className="text-white font-semibold mb-1">It's quiet in here</p>
              <p className="text-[#b3b3b3] text-sm mb-6">Add songs to get started.</p>
              <button onClick={() => setShowAdd(true)} className="px-6 py-2 border border-white/20 text-white rounded-full text-sm font-semibold hover:border-white transition-colors">Add songs</button>
            </div>
          ) : (
            <>
              {/* Table header */}
              <div className="grid gap-4 px-4 py-2 border-b border-white/10 mb-1 text-xs font-medium text-[#b3b3b3] uppercase tracking-wider select-none" style={{ gridTemplateColumns: "28px 1fr 80px 32px" }}>
                <span className="text-center">#</span>
                <span>Title</span>
                <span className="flex items-center justify-center"><Clock className="h-3.5 w-3.5" /></span>
                <span />
              </div>

              {sel.songs.map((song, idx) => {
                const isActive = currentSong?.id === song.id;
                const isPlayingThis = isActive && isPlaying;
                const [sg0, sg1] = getGrad(song.title);
                return (
                  <motion.div
                    key={song.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.02 }}
                    className={`group grid gap-4 px-4 py-3 rounded-md cursor-pointer transition-colors ${isActive ? "bg-white/10" : "hover:bg-white/5"}`}
                    style={{ gridTemplateColumns: "28px 1fr 80px 32px" }}
                    onClick={() => playSong(song, selId)}
                    data-testid={`song-item-${song.id}`}
                  >
                    {/* Index / playing animation */}
                    <div className="flex items-center justify-center text-sm">
                      {isPlayingThis ? (
                        <div className="flex items-end gap-0.5 h-4">
                          {[0,1,2].map(i => <motion.div key={i} className="w-0.5 bg-green-500 rounded-full" animate={{ height: ["30%","100%","30%"] }} transition={{ repeat: Infinity, duration: 0.6, delay: i*0.2 }} />)}
                        </div>
                      ) : isActive ? (
                        <span className="text-green-500 font-semibold text-sm">{idx+1}</span>
                      ) : (
                        <>
                          <span className="text-[#b3b3b3] group-hover:hidden text-sm">{idx+1}</span>
                          <Play className="h-3.5 w-3.5 text-white hidden group-hover:block" />
                        </>
                      )}
                    </div>

                    {/* Title + artist */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded flex-shrink-0 flex items-center justify-center bg-gradient-to-br ${sg0} ${sg1}`}>
                        {song.coverUrl ? <img src={song.coverUrl} alt="" className="w-full h-full object-cover rounded" /> : <Music className="h-4 w-4 text-white/50" />}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium truncate ${isActive ? "text-green-500" : "text-white"}`}>{song.title}</p>
                        <p className="text-xs text-[#b3b3b3] truncate">{song.artist}</p>
                      </div>
                      {song.isLocal && <span className="text-[10px] border border-white/20 text-[#b3b3b3] px-1.5 py-0.5 rounded-sm ml-2 flex-shrink-0 hidden md:block">Local</span>}
                    </div>

                    {/* Duration */}
                    <div className="flex items-center justify-center">
                      <span className="text-sm text-[#b3b3b3]">{isActive ? formatTime(duration) : "—"}</span>
                    </div>

                    {/* Remove */}
                    <div className="flex items-center justify-center">
                      <button className="opacity-0 group-hover:opacity-100 text-[#b3b3b3] hover:text-white transition-all" onClick={e => { e.stopPropagation(); removeSongFromPlaylist(selId, song.id); }} data-testid={`button-remove-song-${song.id}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
