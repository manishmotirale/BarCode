"use client";

import * as React from "react";

export interface YouTubePlayerController {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setMuted: (muted: boolean) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: number | string;
      height?: number | string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error("YouTube API loaded without Player"));
      }
    };

    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => reject(new Error("Failed to load YouTube IFrame API"));
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

interface YouTubeAudioEngineProps {
  videoId: string;
  fallbackVideoIds?: string[];
  isMuted: boolean;
  onReady: (controller: YouTubePlayerController, durationSec: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onTimeUpdate: (currentSec: number, durationSec: number) => void;
  onErrorFallback: () => void;
}

export function YouTubeAudioEngine({
  videoId,
  fallbackVideoIds = [],
  isMuted,
  onReady,
  onPlayStateChange,
  onTimeUpdate,
  onErrorFallback,
}: YouTubeAudioEngineProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const playerRef = React.useRef<YTPlayerInstance | null>(null);
  const fallbackIndexRef = React.useRef(0);
  const desiredPlayingRef = React.useRef(true);
  const pendingSeekRef = React.useRef<{
    targetSec: number;
    untilMs: number;
    preservePause: boolean;
  } | null>(null);

  const callbacksRef = React.useRef({
    onReady,
    onPlayStateChange,
    onTimeUpdate,
    onErrorFallback,
    fallbackVideoIds,
  });
  callbacksRef.current = {
    onReady,
    onPlayStateChange,
    onTimeUpdate,
    onErrorFallback,
    fallbackVideoIds,
  };

  React.useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    fallbackIndexRef.current = 0;
    desiredPlayingRef.current = true;
    pendingSeekRef.current = null;

    const hostNode = hostRef.current;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current || !hostRef.current.isConnected) return;

        // Clear any prior mount node
        hostRef.current.innerHTML = "";
        const mountEl = document.createElement("div");
        hostRef.current.appendChild(mountEl);

        const player = new YT.Player(mountEl, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled || !hostRef.current?.isConnected) {
                try {
                  e.target.mute();
                  e.target.pauseVideo();
                } catch {
                  // Ignore late onReady after unmount
                }
                return;
              }
              const iframeEl = hostRef.current?.querySelector("iframe");
              if (iframeEl) {
                iframeEl.style.width = "100%";
                iframeEl.style.height = "100%";
                iframeEl.style.position = "absolute";
                iframeEl.style.inset = "0";
              }
              try {
                e.target.setVolume(80);
                if (isMuted) e.target.mute();
                else e.target.unMute();
              } catch {
                // Ignore
              }
              const dur = (() => {
                try {
                  return e.target.getDuration() || 0;
                } catch {
                  return 0;
                }
              })();
              callbacksRef.current.onReady(
                {
                  play: () => {
                    if (cancelled) return;
                    desiredPlayingRef.current = true;
                    if (pendingSeekRef.current) {
                      pendingSeekRef.current.preservePause = false;
                    }
                    try {
                      e.target.playVideo();
                    } catch {
                      // Ignore
                    }
                  },
                  pause: () => {
                    if (cancelled) return;
                    desiredPlayingRef.current = false;
                    try {
                      e.target.pauseVideo();
                    } catch {
                      // Ignore
                    }
                  },
                  seekTo: (sec: number) => {
                    if (cancelled) return;
                    const preservePause = !desiredPlayingRef.current;
                    pendingSeekRef.current = {
                      targetSec: sec,
                      untilMs: Date.now() + 850,
                      preservePause,
                    };
                    try {
                      e.target.seekTo(sec, true);
                      const d = e.target.getDuration() || 0;
                      callbacksRef.current.onTimeUpdate(sec, d);
                    } catch {
                      // Ignore
                    }
                    if (preservePause) {
                      setTimeout(() => {
                        try {
                          if (
                            !cancelled &&
                            !desiredPlayingRef.current &&
                            playerRef.current?.getPlayerState() === YT.PlayerState.PLAYING
                          ) {
                            playerRef.current.pauseVideo();
                          }
                        } catch {
                          // Ignore
                        }
                      }, 120);
                    }
                  },
                  setMuted: (m: boolean) => {
                    if (cancelled) return;
                    try {
                      if (m) e.target.mute();
                      else e.target.unMute();
                    } catch {
                      // Ignore
                    }
                  },
                },
                dur
              );
              try {
                e.target.playVideo();
              } catch {
                // Ignore
              }

              pollTimer = setInterval(() => {
                if (cancelled) return;
                try {
                  const rawT = e.target.getCurrentTime() || 0;
                  const d = e.target.getDuration() || 0;
                  const pending = pendingSeekRef.current;
                  if (pending) {
                    if (Date.now() < pending.untilMs && Math.abs(rawT - pending.targetSec) > 1.2) {
                      callbacksRef.current.onTimeUpdate(pending.targetSec, d);
                      return;
                    }
                    if (Date.now() >= pending.untilMs || Math.abs(rawT - pending.targetSec) <= 1.2) {
                      pendingSeekRef.current = null;
                    }
                  }
                  callbacksRef.current.onTimeUpdate(rawT, d);
                } catch {
                  // Ignore destroyed player read
                }
              }, 160);
            },
            onStateChange: (e) => {
              if (cancelled) return;
              // If user sought while paused and YouTube briefly entered PLAYING, keep it paused
              if (
                e.data === YT.PlayerState.PLAYING &&
                pendingSeekRef.current?.preservePause &&
                Date.now() < pendingSeekRef.current.untilMs
              ) {
                try {
                  e.target.pauseVideo();
                } catch {
                  // Ignore
                }
                callbacksRef.current.onPlayStateChange(false);
                return;
              }
              const playing = e.data === YT.PlayerState.PLAYING;
              if (e.data === YT.PlayerState.PLAYING) {
                desiredPlayingRef.current = true;
              } else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
                desiredPlayingRef.current = false;
              }
              callbacksRef.current.onPlayStateChange(playing);
              if (e.data === YT.PlayerState.PLAYING) {
                try {
                  const dur = e.target.getDuration() || 0;
                  const pending = pendingSeekRef.current;
                  const t =
                    pending && Date.now() < pending.untilMs
                      ? pending.targetSec
                      : e.target.getCurrentTime() || 0;
                  if (dur > 0) {
                    callbacksRef.current.onTimeUpdate(t, dur);
                  }
                } catch {
                  // Ignore
                }
              }
            },
            onError: () => {
              if (cancelled) return;
              const nextFallback = callbacksRef.current.fallbackVideoIds[fallbackIndexRef.current];
              if (nextFallback && playerRef.current) {
                fallbackIndexRef.current += 1;
                try {
                  playerRef.current.loadVideoById(nextFallback);
                  return;
                } catch {
                  // Fall through to audio preview fallback
                }
              }
              callbacksRef.current.onErrorFallback();
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) callbacksRef.current.onErrorFallback();
      });

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      const p = playerRef.current;
      playerRef.current = null;
      // Mute & pause cleanly without calling YouTube's destroy() on a React-unmounting DOM node
      // (calling destroy() during React 19 unmount triggers www-widgetapi.js null `.src` TypeError).
      try {
        p?.mute?.();
        p?.pauseVideo?.();
      } catch {
        // Ignore cleanup errors
      }
      if (hostNode) {
        hostNode.innerHTML = "";
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  React.useEffect(() => {
    try {
      if (!playerRef.current) return;
      if (isMuted) playerRef.current.mute();
      else playerRef.current.unMute();
    } catch {
      // Ignore
    }
  }, [isMuted]);

  return (
    <div
      ref={hostRef}
      className="relative h-14 w-24 sm:h-16 sm:w-28 rounded-2xl overflow-hidden [contain:layout_paint] border border-white/15 bg-black shrink-0 shadow-xl"
      aria-label="Full song official YouTube player"
    />
  );
}
