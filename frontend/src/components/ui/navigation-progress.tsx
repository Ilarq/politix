'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';

function isInternalSameOriginNavLink(target: EventTarget | null): boolean {
  if (typeof window === 'undefined' || !target || !(target instanceof Element)) {
    return false;
  }
  const a = target.closest('a[href]');
  if (!a) return false;
  if (a.getAttribute('target') === '_blank') return false;
  if (a.hasAttribute('download')) return false;
  const href = a.getAttribute('href');
  if (!href || !href.startsWith('/') || href.startsWith('//')) return false;
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return false;
  }
  if (url.origin !== window.location.origin) return false;
  return !(
    url.pathname === window.location.pathname &&
    url.search === window.location.search
  );
}

/**
 * Thin top bar during client-side route transitions. Rendered via portal on
 * `document.body` so parent overflow/transform cannot clip it.
 */
export function NavigationProgressBar() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const startedRef = useRef(false);
  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const prevPathnameRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const stopIndeterminate = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);

  const finish = useCallback(() => {
    stopIndeterminate();
    startedRef.current = false;
    setProgress(100);
    window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 240);
  }, [stopIndeterminate]);

  useLayoutEffect(() => {
    const prev = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    if (prev === null) return;
    if (prev === pathname) return;
    if (startedRef.current) {
      finish();
    }
  }, [pathname, finish]);

  const arm = useCallback(() => {
    startedRef.current = true;
    setVisible(true);
    setProgress((p) => Math.max(p, 22));
  }, []);

  useEffect(() => {
    const tryArm = (e: Event) => {
      const me = e as MouseEvent;
      if (me.metaKey || me.ctrlKey || me.shiftKey || me.altKey) return;
      if ('button' in me && me.button !== 0) return;
      if (isInternalSameOriginNavLink(e.target)) {
        arm();
      }
    };
    document.addEventListener('pointerdown', tryArm, true);
    document.addEventListener('click', tryArm, true);
    return () => {
      document.removeEventListener('pointerdown', tryArm, true);
      document.removeEventListener('click', tryArm, true);
    };
  }, [arm]);

  useEffect(() => {
    const onPopState = () => {
      startedRef.current = true;
      setVisible(true);
      setProgress(20);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!visible) {
      stopIndeterminate();
      return;
    }
    progressIntervalRef.current = setInterval(() => {
      setProgress((p) => (p >= 92 ? p : p + Math.random() * 12 + 3));
    }, 140);
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    };
  }, [visible, stopIndeterminate]);

  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(() => {
      startedRef.current = false;
      stopIndeterminate();
      setVisible(false);
      setProgress(0);
    }, 15000);
    return () => window.clearTimeout(t);
  }, [visible, stopIndeterminate]);

  if (!mounted || (!visible && progress === 0)) return null;

  const bar = (
    <div
      className="pointer-events-none fixed top-0 left-0 right-0 h-1 overflow-hidden bg-blue-200/95 dark:bg-blue-950/80"
      style={{ zIndex: 2147483646 }}
      aria-hidden={!visible}
    >
      <div
        className="h-full rounded-none bg-gradient-to-r from-sky-500 via-blue-600 to-blue-700 shadow-[0_0_12px_rgba(37,99,235,0.7)] transition-[width] duration-150 ease-linear"
        style={{ width: `${Math.min(100, progress)}%` }}
      />
    </div>
  );

  return createPortal(bar, document.body);
}
