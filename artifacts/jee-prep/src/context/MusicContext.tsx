import { createContext, useContext, ReactNode, useState, useEffect, useRef, useCallback } from "react";
import { idbSet, idbGet } from "@/lib/idb";

export interface Song {
  id: string;
  title: string;
  artist: string;
  description?: string;
  tags?: string[];
  url: string;
  coverUrl?: string;
  duration?: number;
  isLocal?: boolean;
  idbKey?: string;
}

export interface Playlist {
  id: string;
  name: string;
  songs: Song[];
}

interface MusicContextType {
  playlists: Playlist[];
  currentSong: Song | null;
  currentPlaylistId: string | null;
  isPlaying: boolean;
  volume: number;
  progress: number;
  duration: number;
  isShuffle: boolean;
  repeatMode: "none" | "one" | "all";
  addPlaylist: (name: string) => void;
  deletePlaylist: (id: string) => void;
  renamePlaylist: (id: string, name: string) => void;
  addSongToPlaylist: (playlistId: string, song: Song) => void;
  addLocalSongToPlaylist: (playlistId: string, song: Song, fileData: ArrayBuffer) => Promise<void>;
  removeSongFromPlaylist: (playlistId: string, songId: string) => void;
  updateSong: (playlistId: string, songId: string, updates: Partial<Song>) => void;
  playSong: (song: Song, playlistId?: string) => void;
  togglePlay: () => void;
  stopMusic: () => void;
  setVolume: (v: number) => void;
  seek: (time: number) => void;
  nextSong: () => void;
  prevSong: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  getAudioElement: () => HTMLAudioElement | null;
  analyserNode: AnalyserNode | null;
}

const MusicContext = createContext<MusicContextType | undefined>(undefined);

function loadPlaylistsFromStorage(): Playlist[] {
  try {
    const item = window.localStorage.getItem("jee_playlists");
    if (item) return JSON.parse(item);
  } catch {}
  return [{ id: "default", name: "Favorites", songs: [] }];
}

export function MusicProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>(loadPlaylistsFromStorage);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [currentPlaylistId, setCurrentPlaylistId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(0.8);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"none" | "one" | "all">("none");
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const skipSaveRef = useRef(true);

  // ── Restore local song blob URLs from IndexedDB on mount ─────────────────
  useEffect(() => {
    const restore = async () => {
      const stored = loadPlaylistsFromStorage();
      const hasLocal = stored.some(p => p.songs.some(s => s.isLocal && s.idbKey));
      if (!hasLocal) { skipSaveRef.current = false; return; }
      const restored = await Promise.all(
        stored.map(async p => ({
          ...p,
          songs: await Promise.all(
            p.songs.map(async s => {
              if (s.isLocal && s.idbKey) {
                try {
                  const buf = await idbGet<ArrayBuffer>(s.idbKey);
                  if (buf) {
                    const blob = new Blob([buf], { type: "audio/mpeg" });
                    return { ...s, url: URL.createObjectURL(blob) };
                  }
                } catch {}
              }
              return s;
            })
          ),
        }))
      );
      setPlaylists(restored);
      skipSaveRef.current = false;
    };
    restore();
  }, []);

  // ── Persist playlists ────────────────────────────────────────────────────
  useEffect(() => {
    if (skipSaveRef.current) return;
    const toSave = playlists.map(p => ({
      ...p,
      songs: p.songs.map(s => (s.isLocal ? { ...s, url: "" } : s)),
    }));
    window.localStorage.setItem("jee_playlists", JSON.stringify(toSave));
  }, [playlists]);

  // ── Audio element setup ───────────────────────────────────────────────────
  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.8;
    audioRef.current = audio;

    const initAudioContext = () => {
      if (audioCtxRef.current) return;
      try {
        const ctx = new AudioContext();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        const source = ctx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        setAnalyserNode(analyser);
      } catch {}
    };

    const onTimeUpdate = () => setProgress(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration);
    const onPlay = () => {
      initAudioContext();
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    const onEnded = () => {
      setRepeatMode(prev => {
        if (prev === "one") {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return prev;
        }
        return prev;
      });
      handleSongEnd();
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("ended", onEnded);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("ended", onEnded);
      audio.pause();
    };
  }, []);

  const handleSongEnd = useCallback(() => {
    setRepeatMode(rm => {
      if (rm === "one") return rm;
      setCurrentSong(cs => {
        setCurrentPlaylistId(cpid => {
          setPlaylists(pls => {
            if (!cs || !cpid) return pls;
            const playlist = pls.find(p => p.id === cpid);
            if (!playlist || playlist.songs.length === 0) return pls;
            const idx = playlist.songs.findIndex(s => s.id === cs.id);
            let nextIdx: number;
            if (rm === "none") {
              if (idx >= playlist.songs.length - 1) { setIsPlaying(false); return pls; }
              nextIdx = idx + 1;
            } else {
              nextIdx = (idx + 1) % playlist.songs.length;
            }
            const next = playlist.songs[nextIdx];
            if (audioRef.current && next.url) {
              audioRef.current.src = next.url;
              audioRef.current.play().catch(() => {});
            }
            setCurrentSong(next);
            return pls;
          });
          return cpid;
        });
        return cs;
      });
      return rm;
    });
  }, []);

  const playSong = (song: Song, playlistId?: string) => {
    if (!song.url) return;
    setCurrentSong(song);
    if (playlistId) setCurrentPlaylistId(playlistId);
    if (audioRef.current) {
      audioRef.current.src = song.url;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const togglePlay = () => {
    if (!audioRef.current || !currentSong) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(console.error);
    }
  };

  const stopMusic = () => {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    setIsPlaying(false);
    setCurrentSong(null);
    setCurrentPlaylistId(null);
    setProgress(0);
  };

  const setVolume = (v: number) => {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v;
  };

  const seek = (time: number) => {
    if (audioRef.current) { audioRef.current.currentTime = time; setProgress(time); }
  };

  const nextSong = () => {
    if (!currentSong || !currentPlaylistId) return;
    const playlist = playlists.find(p => p.id === currentPlaylistId);
    if (!playlist || playlist.songs.length === 0) return;
    const idx = playlist.songs.findIndex(s => s.id === currentSong.id);
    const nextIdx = isShuffle
      ? Math.floor(Math.random() * playlist.songs.length)
      : (idx + 1) % playlist.songs.length;
    playSong(playlist.songs[nextIdx], currentPlaylistId);
  };

  const prevSong = () => {
    if (!currentSong || !currentPlaylistId) return;
    if (audioRef.current && audioRef.current.currentTime > 3) { audioRef.current.currentTime = 0; return; }
    const playlist = playlists.find(p => p.id === currentPlaylistId);
    if (!playlist || playlist.songs.length === 0) return;
    const idx = playlist.songs.findIndex(s => s.id === currentSong.id);
    const prevIdx = (idx - 1 + playlist.songs.length) % playlist.songs.length;
    playSong(playlist.songs[prevIdx], currentPlaylistId);
  };

  const addPlaylist = (name: string) =>
    setPlaylists(prev => [...prev, { id: Date.now().toString(), name, songs: [] }]);

  const deletePlaylist = (id: string) =>
    setPlaylists(prev => prev.filter(p => p.id !== id));

  const renamePlaylist = (id: string, name: string) =>
    setPlaylists(prev => prev.map(p => (p.id === id ? { ...p, name } : p)));

  const addSongToPlaylist = (playlistId: string, song: Song) =>
    setPlaylists(prev =>
      prev.map(p => (p.id === playlistId ? { ...p, songs: [...p.songs, song] } : p))
    );

  const addLocalSongToPlaylist = async (
    playlistId: string, song: Song, fileData: ArrayBuffer
  ): Promise<void> => {
    if (song.idbKey) await idbSet(song.idbKey, fileData);
    addSongToPlaylist(playlistId, song);
  };

  const removeSongFromPlaylist = (playlistId: string, songId: string) =>
    setPlaylists(prev =>
      prev.map(p =>
        p.id === playlistId ? { ...p, songs: p.songs.filter(s => s.id !== songId) } : p
      )
    );

  const updateSong = (playlistId: string, songId: string, updates: Partial<Song>) => {
    setPlaylists(prev =>
      prev.map(p =>
        p.id === playlistId
          ? { ...p, songs: p.songs.map(s => s.id === songId ? { ...s, ...updates } : s) }
          : p
      )
    );
    setCurrentSong(prev => (prev && prev.id === songId ? { ...prev, ...updates } : prev));
  };

  const toggleShuffle = () => setIsShuffle(prev => !prev);
  const toggleRepeat = () =>
    setRepeatMode(prev => (prev === "none" ? "all" : prev === "all" ? "one" : "none"));

  const getAudioElement = () => audioRef.current;

  return (
    <MusicContext.Provider
      value={{
        playlists, currentSong, currentPlaylistId, isPlaying, volume, progress, duration,
        isShuffle, repeatMode, analyserNode,
        addPlaylist, deletePlaylist, renamePlaylist,
        addSongToPlaylist, addLocalSongToPlaylist, removeSongFromPlaylist,
        updateSong,
        playSong, togglePlay, stopMusic, setVolume, seek, nextSong, prevSong,
        toggleShuffle, toggleRepeat, getAudioElement,
      }}
    >
      {children}
    </MusicContext.Provider>
  );
}

export function useMusicContext() {
  const context = useContext(MusicContext);
  if (!context) throw new Error("useMusicContext must be used within a MusicProvider");
  return context;
}
