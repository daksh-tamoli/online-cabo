import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Music2, Pause, Play, Square, Volume2, VolumeX, X } from 'lucide-react';

let ytApiPromise = null;
function loadYouTubeApi() {
  if (typeof window === 'undefined') return Promise.reject();
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

/**
 * Persistent background audio/YouTube/Spotify engine + Table DJ Modal
 */
export default function TableMusic({
  music,
  canControl,
  isOpen,
  onClose,
  onSetMusic,
  onControlMusic,
}) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [volume, setVolume] = useState(55);
  const [localMuted, setLocalMuted] = useState(false);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [ytError, setYtError] = useState('');

  const audioRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const ytContainerRef = useRef(null);
  const lastYtIdRef = useRef(null);

  const effectiveVol = localMuted ? 0 : volume;

  const getExpectedTime = (m) => {
    if (!m) return 0;
    if (!m.isPlaying) return m.positionSec || 0;
    return (m.positionSec || 0) + Math.max(0, (Date.now() - (m.updatedAt || Date.now())) / 1000);
  };

  // Sync HTML5 direct audio
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = effectiveVol / 100;

    if (music?.provider !== 'audio' || !music.url) {
      el.pause();
      el.removeAttribute('src');
      return;
    }

    if (el.src !== music.url) {
      el.src = music.url;
    }

    const expected = getExpectedTime(music);
    if (Math.abs(el.currentTime - expected) > 2.2) {
      try {
        el.currentTime = expected;
      } catch {
        // ignore if metadata not loaded yet
      }
    }

    if (music.isPlaying) {
      el.play()
        .then(() => setNeedsTapToPlay(false))
        .catch(() => setNeedsTapToPlay(true));
    } else {
      el.pause();
    }
  }, [music, effectiveVol]);

  // Sync YouTube IFrame Player
  useEffect(() => {
    let cancelled = false;

    if (music?.provider !== 'youtube' || !music.embedId) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
        lastYtIdRef.current = null;
      }
      setYtError('');
      return;
    }

    loadYouTubeApi().then((YT) => {
      if (cancelled || !ytContainerRef.current) return;

      const syncPlayerState = (player) => {
        try {
          player.setVolume(effectiveVol);
          const expected = getExpectedTime(music);
          const cur = player.getCurrentTime?.() ?? 0;
          if (Math.abs(cur - expected) > 2.5) {
            player.seekTo(expected, true);
          }
          if (music.isPlaying) {
            player.playVideo();
          } else {
            player.pauseVideo();
          }
        } catch {}
      };

      if (ytPlayerRef.current && lastYtIdRef.current === music.embedId) {
        syncPlayerState(ytPlayerRef.current);
        return;
      }

      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
      }

      lastYtIdRef.current = music.embedId;
      setYtError('');
      ytPlayerRef.current = new YT.Player(ytContainerRef.current, {
        height: '130',
        width: '230',
        videoId: music.embedId,
        playerVars: {
          autoplay: music.isPlaying ? 1 : 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: (e) => {
            syncPlayerState(e.target);
          },
          onError: () => {
            setYtError('This YouTube video blocked embedding. Try another YouTube link or an MP3/stream URL.');
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [music]);

  useEffect(() => {
    if (ytPlayerRef.current?.setVolume) {
      try {
        ytPlayerRef.current.setVolume(effectiveVol);
      } catch {}
    }
  }, [effectiveVol]);

  const handleLoadTrack = (e) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    onSetMusic(urlInput.trim(), titleInput.trim());
    setUrlInput('');
    setTitleInput('');
  };

  const handleTapEnable = () => {
    if (music?.provider === 'audio' && audioRef.current) {
      audioRef.current.play().then(() => setNeedsTapToPlay(false)).catch(() => {});
    }
    if (music?.provider === 'youtube' && ytPlayerRef.current?.playVideo) {
      ytPlayerRef.current.playVideo();
      setNeedsTapToPlay(false);
    }
  };

  return (
    <>
      {/* Hidden audio element always mounted */}
      <audio ref={audioRef} playsInline />

      {/* Keep YouTube player mounted even when modal closes so music keeps playing */}
      <div
        style={{
          position: 'fixed',
          bottom: isOpen ? 16 : -500,
          right: isOpen ? 16 : -500,
          width: 1,
          height: 1,
          opacity: 0.001,
          pointerEvents: 'none',
          overflow: 'hidden',
        }}
      >
        <div ref={ytContainerRef} />
      </div>

      {/* Browser autoplay prompt pill if browser blocked sound */}
      {needsTapToPlay && music?.isPlaying && (
        <button
          onClick={handleTapEnable}
          style={{
            position: 'fixed',
            bottom: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 95,
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.3)',
            borderRadius: 99,
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 800,
            boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Volume2 size={16} /> Tap to hear {music.djName}&apos;s Table Music
        </button>
      )}

      {/* Modal UI when opened */}
      {isOpen && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(2, 12, 9, 0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-in"
            style={{
              width: '100%',
              maxWidth: 460,
              background: '#0d261e',
              border: '1px solid rgba(246, 196, 83, 0.4)',
              borderRadius: 20,
              padding: 20,
              boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
              display: 'grid',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Disc3 size={20} color="#f6c453" />
                <h3 className="font-display" style={{ margin: 0, fontSize: 20, color: '#f6c453' }}>
                  Table Music DJ
                </h3>
              </div>
              <button
                onClick={onClose}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: 'none',
                  borderRadius: 9,
                  padding: 6,
                  color: '#fff',
                  display: 'flex',
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Now Playing Card */}
            <div
              style={{
                background: 'rgba(0,0,0,0.32)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 14,
                padding: 12,
                display: 'grid',
                gap: 10,
              }}
            >
              {music?.provider ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#34d399', textTransform: 'uppercase' }}>
                        {music.provider} · DJ: {music.djName}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {music.title}
                      </div>
                    </div>
                    {canControl && music.provider !== 'spotify' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => onControlMusic(music.isPlaying ? 'pause' : 'play')}
                          style={ctrlBtnStyle}
                          title={music.isPlaying ? 'Pause for table' : 'Play for table'}
                        >
                          {music.isPlaying ? <Pause size={15} /> : <Play size={15} />}
                        </button>
                        <button
                          onClick={() => onControlMusic('stop')}
                          style={ctrlBtnStyle}
                          title="Stop & clear track"
                        >
                          <Square size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {music.provider === 'spotify' && music.embedId && (
                    <iframe
                      title="Spotify Table Player"
                      src={`https://open.spotify.com/embed/${music.embedId}?utm_source=generator&theme=0`}
                      width="100%"
                      height="152"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                      style={{ borderRadius: 12 }}
                    />
                  )}

                  {ytError && (
                    <div style={{ fontSize: 12, color: '#fca5a5', fontWeight: 600 }}>{ytError}</div>
                  )}
                </>
              ) : (
                <div style={{ fontSize: 13, color: '#a7f3d0', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Music2 size={16} /> No track playing. Paste a link below to DJ for the table!
                </div>
              )}

              {/* Local listener volume */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  onClick={() => setLocalMuted((m) => !m)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: localMuted ? '#fca5a5' : '#a7f3d0',
                    padding: 4,
                    display: 'flex',
                  }}
                >
                  {localMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                    if (localMuted) setLocalMuted(false);
                  }}
                  style={{ flex: 1, accentColor: '#f6c453' }}
                />
                <span style={{ fontSize: 12, width: 32, textAlign: 'right', color: '#cbd5e1' }}>
                  {localMuted ? '0%' : `${volume}%`}
                </span>
              </div>
            </div>

            {/* Load new track form */}
            {canControl ? (
              <form onSubmit={handleLoadTrack} style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#a7f3d0' }}>
                  Play for the whole table (YouTube, Spotify, or direct MP3/stream URL)
                </div>
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... or Spotify / MP3 URL"
                  style={inputStyle}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    value={titleInput}
                    maxLength={60}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="Track name (optional)"
                    style={{ ...inputStyle, flex: 1 }}
                  />
                  <button
                    type="submit"
                    style={{
                      background: 'linear-gradient(135deg, #f6c453, #eab308)',
                      color: '#111827',
                      border: 'none',
                      borderRadius: 10,
                      padding: '0 16px',
                      fontWeight: 800,
                      fontSize: 13.5,
                    }}
                  >
                    Play
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
                Host has restricted DJ controls to Host Only. You can still adjust your own volume above.
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

const ctrlBtnStyle = {
  background: 'rgba(255,255,255,0.12)',
  border: '1px solid rgba(255,255,255,0.18)',
  color: '#fff',
  borderRadius: 9,
  padding: '7px 10px',
  display: 'flex',
  alignItems: 'center',
};

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid rgba(255, 255, 255, 0.16)',
  background: 'rgba(0, 0, 0, 0.38)',
  color: '#f8fafc',
  fontSize: 13.5,
  outline: 'none',
};
