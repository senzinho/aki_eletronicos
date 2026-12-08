'use client';

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

interface HeroVideoProps {
  src: string;
  poster?: string;
  /** Don't load or play until the user scrolls this into view (for below-the-fold videos). */
  lazy?: boolean;
  /** How the picture sits in its frame (object-fit / object-position classes). */
  fit?: string;
}

/**
 * Background video, paused automatically when scrolled out of view to avoid
 * burning CPU/battery on a loop no one sees. By default it is already in the
 * server HTML, so it starts as soon as the page arrives — pass `lazy` for a
 * below-the-fold video that should only start loading/playing once the viewer
 * actually scrolls to it (and not at all if they asked for reduced motion).
 */
export function HeroVideo({ src, poster, lazy = false, fit = 'object-cover' }: HeroVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shouldLoad, setShouldLoad] = useState(!lazy);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!lazy || shouldLoad) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, shouldLoad]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !shouldLoad) return;

    el.muted = true;
    let visible = true;
    const play = () => {
      if (visible) el.play().catch(() => {});
    };

    // Battery saver and data saver refuse autoplay: the first tap on the page starts it.
    const taps = new AbortController();
    window.addEventListener('touchend', play, { passive: true, signal: taps.signal });
    window.addEventListener('click', play, { signal: taps.signal });

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) play();
        else el.pause();
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => {
      taps.abort();
      observer.disconnect();
    };
  }, [shouldLoad]);

  if (!shouldLoad) {
    return (
      <div ref={containerRef} className="h-full w-full">
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="h-full w-full object-cover opacity-90" />
        ) : null}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full w-full">
      <video
        ref={videoRef}
        className={clsx('h-full w-full transition-opacity duration-700', fit)}
        // A lazy video fades in once it can play; the first one must show at once (poster included).
        style={{ opacity: !lazy || ready ? 0.9 : 0 }}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster={poster}
        onCanPlay={() => setReady(true)}
      >
        <source src={src} type="video/mp4" />
      </video>
    </div>
  );
}
