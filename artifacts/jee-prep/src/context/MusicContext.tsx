import { createContext, useContext, ReactNode, useState, useEffect, useRef } from "react";

export interface Song {
  id: string;
  title: string;
  artist: string;
  url: string;
  coverUrl?: string;
  duration?: number;
}

export interface Playlist {
  id: string;
  name: string;
  songs: Song[];
}

interface MusicContextType {
  playlists: Playlist[];
  currentSong: Song | null;
  isPlaying: boolean;
  volume: number;
  progress: number;
  duration: number;
  addPlaylist: (name: string) => void;
  deletePlaylist: (id: string) => void;
  addSongToPlaylist: (playlistId: string, song: Song) => void;
  playSong: (song: Song, playlistId?: string) => void;
  togglePlay: () => void;
  setVolume: (v: number) => void;
  seek: (time: number) => void;
  nextSong: () => void;
  prevSong: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  isShuffle: boolean;
  repeatMode: "none" | "one" | "all";
}

const MusicContext = createContext<MusicContextType | undefined>(undefined);

export function MusicProvider({ children }: { children: ReactNode }) {
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      const item = window.localStorage.getItem("jee_playlists");
      return item ? JSON.parse(item) : [{ id: "default", name: "Favorites", songs: [] }];
    } catch {
      return [{ id: "default", name: "Favorites", songs: [] }];
    }
  });

  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState(1);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"none" | "one" | "all">("none");

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    window.localStorage.setItem("jee_playlists", JSON.stringify(playlists));
  }, [playlists]);

  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener("timeupdate", () => {
        setProgress(audioRef.current?.currentTime || 0);
      });
      audioRef.current.addEventListener("loadedmetadata", () => {
        setDuration(audioRef.current?.duration || 0);
      });
      audioRef.current.addEventListener("ended", () => {
        // Handle next song later, for now just pause if not repeating one
        setIsPlaying(false);
      });
    }
  }, []);

  const playSong = (song: Song) => {
    setCurrentSong(song);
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

  const addPlaylist = (name: string) => {
    setPlaylists([...playlists, { id: Date.now().toString(), name, songs: [] }]);
  };

  const deletePlaylist = (id: string) => {
    setPlaylists(playlists.filter(p => p.id !== id));
  };

  const addSongToPlaylist = (playlistId: string, song: Song) => {
    setPlaylists(playlists.map(p => {
      if (p.id === playlistId) return { ...p, songs: [...p.songs, song] };
      return p;
    }));
  };

  const nextSong = () => { /* TODO */ };
  const prevSong = () => { /* TODO */ };
  const toggleShuffle = () => setIsShuffle(!isShuffle);
  const toggleRepeat = () => {
    setRepeatMode(prev => prev === "none" ? "all" : prev === "all" ? "one" : "none");
  };

  return (
    <MusicContext.Provider value={{
      playlists, currentSong, isPlaying, volume, progress, duration,
      addPlaylist, deletePlaylist, addSongToPlaylist,
      playSong, togglePlay, setVolume, seek, nextSong, prevSong,
      toggleShuffle, toggleRepeat, isShuffle, repeatMode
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