import { createContext, useContext, ReactNode, useState, useEffect, useRef, useCallback } from "react";

export interface Song {
  id: string;
  title: string;
  artist: string;
  url: string;
  coverUrl?: string;
  duration?: number;
  isLocal?: boolean;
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
  removeSongFromPlaylist: (playlistId: string, songId: string) => void;
  playSong: (song: Song, playlistId?: string) => void;
  togglePlay: () => void;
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

export function MusicProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      const item = window.localStorage.getItem("jee_playlists");
      if (item) {
        const parsed = JSON.parse(item);
        return parsed.map((p: Playlist) => ({
          ...p,
          songs: p.songs.filter((s: Song) => !s.isLocal),
        }));
      }
    } catch {}
    return [{ id: "default", name: "Favorites", songs: [] }];
  });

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

  useEffect(() => {
    const audio = new Audio();
    audio.volume = 0.8;
    audioRef.current = audio;

    // Set up Web Audio API once — never recreated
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
      setCurrentSong(prev => {
        if (!prev) return prev;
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
              if (idx >= playlist.songs.length - 1) {
                setIsPlaying(false);
                return pls;
              }
              nextIdx = idx + 1;
            } else {
              nextIdx = (idx + 1) % playlist.songs.length;
            }
            const nextSong = playlist.songs[nextIdx];
            if (audioRef.current) {
              audioRef.current.src = nextSong.url;
              audioRef.current.play().catch(() => {});
            }
            setCurrentSong(nextSong);
            return pls;
          });
          return cpid;
        });
        return cs;
      });
      return rm;
    });
  }, []);

  useEffect(() => {
    const toSave = playlists.map(p => ({
      ...p,
      songs: p.songs.filter(s => !s.isLocal),
    }));
    window.localStorage.setItem("jee_playlists", JSON.stringify(toSave));
  }, [playlists]);

  const playSong = (song: Song, playlistId?: string) => {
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

  const setVolume = (v: number) => {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v;
  };

  const seek = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  };

  const nextSong = () => {
    if (!currentSong || !currentPlaylistId) return;
    const playlist = playlists.find(p => p.id === currentPlaylistId);
    if (!playlist || playlist.songs.length === 0) return;
    const idx = playlist.songs.findIndex(s => s.id === currentSong.id);
    let nextIdx: number;
    if (isShuffle) {
      nextIdx = Math.floor(Math.random() * playlist.songs.length);
    } else {
      nextIdx = (idx + 1) % playlist.songs.length;
    }
    playSong(playlist.songs[nextIdx], currentPlaylistId);
  };

  const prevSong = () => {
    if (!currentSong || !currentPlaylistId) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const playlist = playlists.find(p => p.id === currentPlaylistId);
    if (!playlist || playlist.songs.length === 0) return;
    const idx = playlist.songs.findIndex(s => s.id === currentSong.id);
    const prevIdx = (idx - 1 + playlist.songs.length) % playlist.songs.length;
    playSong(playlist.songs[prevIdx], currentPlaylistId);
  };

  const addPlaylist = (name: string) => {
    setPlaylists(prev => [...prev, { id: Date.now().toString(), name, songs: [] }]);
  };

  const deletePlaylist = (id: string) => {
    setPlaylists(prev => prev.filter(p => p.id !== id));
  };

  const renamePlaylist = (id: string, name: string) => {
    setPlaylists(prev => prev.map(p => p.id === id ? { ...p, name } : p));
  };

  const addSongToPlaylist = (playlistId: string, song: Song) => {
    setPlaylists(prev => prev.map(p => {
      if (p.id === playlistId) return { ...p, songs: [...p.songs, song] };
      return p;
    }));
  };

  const removeSongFromPlaylist = (playlistId: string, songId: string) => {
    setPlaylists(prev => prev.map(p => {
      if (p.id === playlistId) return { ...p, songs: p.songs.filter(s => s.id !== songId) };
      return p;
    }));
  };

  const toggleShuffle = () => setIsShuffle(prev => !prev);
  const toggleRepeat = () => {
    setRepeatMode(prev => prev === "none" ? "all" : prev === "all" ? "one" : "none");
  };

  const getAudioElement = () => audioRef.current;

  return (
    <MusicContext.Provider value={{
      playlists, currentSong, currentPlaylistId, isPlaying, volume, progress, duration,
      isShuffle, repeatMode, analyserNode,
      addPlaylist, deletePlaylist, renamePlaylist, addSongToPlaylist, removeSongFromPlaylist,
      playSong, togglePlay, setVolume, seek, nextSong, prevSong,
      toggleShuffle, toggleRepeat, getAudioElement,
    }}>
      {children}
    </MusicContext.Provider>
  );
}

export function useMusicContext() {
  const context = useContext(MusicContext);
  if (!context) throw new Error("useMusicContext must be used within a MusicProvider");
  return context;
}
