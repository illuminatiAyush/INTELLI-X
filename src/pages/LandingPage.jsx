import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowDown,
  Check,
  ChevronDown,
  Sun,
  Moon,
  Send,
  Phone,
  BookOpen,
  Sparkles,
  X,
  MessageCircle,
  Minimize2,
  Layers,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import './LandingPage.css';

// ── ROLLING TEXT HOVER ANIMATION ──
function RollText({ children, icon: Icon, className = '' }) {
  return (
    <span className={`roll-clip relative inline-block overflow-hidden h-[1.3em] leading-[1.3em] align-middle ${className}`}>
      <span className="roll-track flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1/2">
        <span className="roll-item inline-flex items-center gap-1.5 h-[1.3em]">
          <span>{children}</span>
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
        </span>
        <span className="roll-item inline-flex items-center gap-1.5 h-[1.3em]">
          <span>{children}</span>
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
        </span>
      </span>
    </span>
  );
}

// ── INTERACTIVE DRIFTING ASCII FIELD (White + Dark Forest Green) ──
const ASCII_CHARS = ' .·:-=+*#@';

function AsciiField({ hollow = 0.22, opacity = 0.9, isButtonHovered = false }) {
  const canvasRef = useRef(null);
  const isHoveredRef = useRef(isButtonHovered);

  useEffect(() => {
    isHoveredRef.current = isButtonHovered;
  }, [isButtonHovered]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mouse = { x: -9999, y: -9999 };
    let width = 0;
    let height = 0;
    let animId = 0;
    let lastTime = 0;
    let isIntersecting = true;
    let lastScrollTime = -1e9;
    let asciiRgb = '20 83 45';
    const colorCache = new Map();

    const updateColor = () => {
      const root = canvas.closest('.landing-page-root') || document.documentElement;
      const isDarkMode = root.classList.contains('dark');
      const val = getComputedStyle(root).getPropertyValue('--ascii').trim();
      asciiRgb = val || (isDarkMode ? '134 239 172' : '20 83 45');
      colorCache.clear();
    };

    const getColor = (alpha) => {
      const key = Math.min(100, Math.max(0, Math.round(100 * alpha)));
      let col = colorCache.get(key);
      if (!col) {
        col = `rgb(${asciiRgb} / ${key / 100})`;
        colorCache.set(key, col);
      }
      return col;
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);
      ctx.font = '11px ui-monospace, "Geist Mono", monospace';
      ctx.textBaseline = 'top';
      const midX = width / 2 || 1;

      for (let y = 0; y < height; y += 15) {
        const rowFade = Math.max(0, 1 - y / (0.95 * height));
        for (let x = 0; x < width; x += 13) {
          const wave =
            (Math.sin(0.04 * x + 0.0004 * time) +
              Math.sin(0.065 * y - 0.0003 * time) +
              Math.sin((x - y) * 0.025 + 0.0005 * time)) /
            3;

          let hollowFactor = Math.min(1, Math.max(0, (Math.abs(x - midX) / midX - hollow) / 0.45));
          if (isHoveredRef.current) hollowFactor *= 0.35;

          const distToMouse = Math.hypot(x - mouse.x, y - mouse.y);
          const effectiveRadius = isHoveredRef.current ? 55 : 120;
          const mouseInfluence =
            distToMouse < effectiveRadius
              ? Math.pow(1 - distToMouse / effectiveRadius, 1.35) * (isHoveredRef.current ? 0.15 : 0.6)
              : 0;

          const intensity =
            (((wave + 1) / 2) * hollowFactor * rowFade + 0.35 * mouseInfluence) *
            (isHoveredRef.current ? 0.35 : 1);
          const charIndex = Math.min(ASCII_CHARS.length - 1, Math.floor(intensity * ASCII_CHARS.length));

          if (charIndex !== 0 || mouseInfluence > 0.05) {
            const finalCharIdx = Math.max(charIndex, mouseInfluence > 0.35 ? 5 : mouseInfluence > 0.1 ? 2 : 1);
            const baseAlpha = (0.12 + (finalCharIdx / ASCII_CHARS.length) * 0.34) * (isHoveredRef.current ? 0.45 : 1);
            const hoverAlpha = 0.25 * mouseInfluence * (isHoveredRef.current ? 0.2 : 1);
            const alpha = Math.min(0.85, baseAlpha + hoverAlpha);

            if (mouseInfluence > 0.06 && !isHoveredRef.current) {
              const root = canvas.closest('.landing-page-root') || document.documentElement;
              const isDarkMode = root.classList.contains('dark');
              const hue = Math.round(140 + mouseInfluence * 14) % 360;
              ctx.fillStyle = `hsl(${hue}, 62%, ${isDarkMode ? 68 : 26}%)`;
            } else {
              ctx.fillStyle = getColor(alpha);
            }

            let posX = x;
            let posY = y;
            if (mouseInfluence > 0) {
              const angle = Math.atan2(y - mouse.y, x - mouse.x);
              const push = Math.sin(mouseInfluence * Math.PI) * 1.4;
              posX += Math.cos(angle) * push;
              posY += Math.sin(angle) * push;
            }
            ctx.fillText(ASCII_CHARS[finalCharIdx], posX, posY);
          }
        }
      }
    };

    const loop = (time) => {
      animId = requestAnimationFrame(loop);
      if (!isIntersecting) return;
      if (time - lastTime < 34 || time - lastScrollTime < 100) return;
      lastTime = time;
      draw(time);
    };

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (width < 1 || height < 1) return;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };

    const handlePointerLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const handleScroll = () => {
      lastScrollTime = performance.now();
    };

    updateColor();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isIntersecting = entry.isIntersecting;
    });
    intersectionObserver.observe(canvas);

    handleResize();
    if (!prefersReducedMotion) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
      window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
      animId = requestAnimationFrame(loop);
    } else {
      draw(0);
    }

    const rootEl = canvas.closest('.landing-page-root') || document.documentElement;
    const mutationObserver = new MutationObserver(() => {
      updateColor();
      draw(performance.now());
    });
    mutationObserver.observe(rootEl, { attributes: true, attributeFilter: ['class', 'data-theme'] });

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [hollow]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

// ── BAYER 4x4 FOOTER DOT WORDMARK WITH PIXELATED COLORFUL HOVER ──
const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

function DotWordmark({ text = 'IntelliX' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let points = [];
    let width = 0;
    let height = 0;
    let pointer = null;
    let animFrame = 0;
    let active = true;

    const setup = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = Math.round(0.2 * width);
      if (!active || width < 1 || height < 1) {
        points = [];
        return;
      }

      canvas.style.height = `${height}px`;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const logoImg = new Image();
      logoImg.src = '/intellix-wordmark-black.png';

      const rasterize = (img) => {
        const offCanvas = document.createElement('canvas');
        offCanvas.width = width;
        offCanvas.height = height;
        const offCtx = offCanvas.getContext('2d');
        if (!offCtx) return;

        if (img && img.complete && img.naturalWidth > 0) {
          const imgAspect = img.naturalWidth / img.naturalHeight;
          const targetW = Math.min(width * 0.92, height * imgAspect * 1.04);
          const targetH = targetW / imgAspect;
          offCtx.drawImage(img, (width - targetW) / 2, (height - targetH) / 2, targetW, targetH);
        } else {
          const fontFamily = getComputedStyle(document.body).fontFamily || 'sans-serif';
          offCtx.font = `700 100px ${fontFamily}`;
          const fontSize = Math.min((100 * width) / offCtx.measureText(text).width, 1.4 * height);
          offCtx.font = `700 ${fontSize}px ${fontFamily}`;
          offCtx.textAlign = 'center';
          offCtx.textBaseline = 'alphabetic';
          offCtx.fillText(text, width / 2, height * 0.85);
        }

        const imgData = offCtx.getImageData(0, 0, width, height).data;
        points = [];
        for (let row = 0, y = 0; y < height; row++, y += 4) {
          for (let col = 0, x = 0; x < width; col++, x += 4) {
            const pixelAlpha = imgData[(Math.floor(y + 2) * width + Math.floor(x + 2)) * 4 + 3];
            if (pixelAlpha > 120) {
              points.push({
                x,
                y,
                t: Math.max(0, (y - height * 0.2) / (height * 0.8)),
                b: BAYER_4X4[(row % 4) * 4 + (col % 4)]
              });
            }
          }
        }
        render();
      };

      if (logoImg.complete && logoImg.naturalWidth > 0) {
        rasterize(logoImg);
      } else {
        logoImg.onload = () => rasterize(logoImg);
        rasterize(null);
      }
    };

    const render = () => {
      const rootEl = canvas.closest('.landing-page-root') || document.documentElement;
      const baseColor = getComputedStyle(rootEl).getPropertyValue('--wm-base').trim() || '#dce7de';

      ctx.clearRect(0, 0, width, height);
      for (const p of points) {
        const threshold = p.t < 0.3 ? 1 : 1 - ((p.t - 0.3) / 0.7) * 0.85;
        const mouseDist = pointer ? Math.max(0, 1 - Math.hypot(p.x - pointer.x, p.y - pointer.y) / 160) : 0;

        if (mouseDist > 0 && p.b < 1.3 * mouseDist) {
          const hue = Math.round((p.x / width) * 280 + (pointer ? (pointer.x + pointer.y) * 0.35 : 0)) % 360;
          ctx.fillStyle = `hsl(${hue}, 90%, 56%)`;
          ctx.fillRect(p.x, p.y, 4, 4);
        } else if (p.b < threshold) {
          ctx.fillStyle = baseColor;
          ctx.fillRect(p.x, p.y, 4, 4);
        }
      }
    };

    const scheduleRender = () => {
      cancelAnimationFrame(animFrame);
      animFrame = requestAnimationFrame(render);
    };

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      scheduleRender();
    };

    const onPointerLeave = () => {
      pointer = null;
      scheduleRender();
    };

    const resizeObserver = new ResizeObserver(setup);
    resizeObserver.observe(canvas);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const rootEl = canvas.closest('.landing-page-root') || document.documentElement;
    const mutationObserver = new MutationObserver(render);
    mutationObserver.observe(rootEl, { attributes: true, attributeFilter: ['class'] });

    if (document.fonts?.ready) {
      document.fonts.ready.then(setup);
    }

    return () => {
      active = false;
      cancelAnimationFrame(animFrame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [text]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block w-full cursor-crosshair" />;
}

// ── KIP — THE FRIENDLY ACADEMIC BUDDY AVATAR & INLINE WHISPER ──
function KipAvatar({ size = 'md', pulse = false }) {
  const dims = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  return (
    <div
      className={`${dims} rounded-full bg-[var(--wl-accent)] text-white dark:text-[#052e16] flex items-center justify-center shrink-0 shadow-sm relative ${
        pulse ? 'buddy-float' : ''
      }`}
    >
      <svg viewBox="0 0 32 32" className="w-[62%] h-[62%]" fill="none" aria-hidden="true">
        <circle cx="11.5" cy="13.5" r="1.8" fill="currentColor" />
        <circle cx="20.5" cy="13.5" r="1.8" fill="currentColor" />
        <path
          d="M11.5 19.5C13.2 21.3 18.8 21.3 20.5 19.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function BuddyNote({ children, label = 'Kip · Study Buddy' }) {
  return (
    <div className="inline-flex items-start gap-3 rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-surface)] px-4 py-3 text-left max-w-md shadow-[0_2px_12px_rgba(20,83,45,0.04)]">
      <KipAvatar size="sm" />
      <div className="space-y-0.5">
        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--wl-accent)] font-semibold">
          {label}
        </div>
        <p className="text-xs sm:text-[13px] text-[var(--wl-muted)] leading-relaxed">
          {children}
        </p>
      </div>
    </div>
  );
}

// ── FLOATING SCROLL-AWARE AI FRIEND COMPANION ──
const BUDDY_STOPS = [
  {
    id: 'hero',
    title: 'Welcome',
    nextId: 'morning',
    message: "Hey there! I'm Kip, your academic buddy. Walk down the page with me — I'll show you how calm class days can feel."
  },
  {
    id: 'morning',
    title: 'Morning check-in',
    nextId: 'care',
    message: 'Right here! Try tapping any student name on the right card to toggle roll call — super quick, right?'
  },
  {
    id: 'care',
    title: 'Looking out for students',
    nextId: 'buddy-chat',
    message: 'Notice all this quiet space? Teaching needs breathing room too. When someone misses twice, we let parents know gently.'
  },
  {
    id: 'buddy-chat',
    title: 'Chat with me',
    nextId: 'week',
    message: "This is my corner! Click any question in the card or ask me something like you'd text a friend."
  },
  {
    id: 'week',
    title: 'Your week',
    nextId: 'plans',
    message: 'Four easy steps carry a whole week — morning plan, attendance, kind reminders, and simple notes.'
  },
  {
    id: 'plans',
    title: 'Starting small',
    nextId: 'faq',
    message: 'Your first batch is free with zero expiry. Just enough to try it with one morning group.'
  },
  {
    id: 'faq',
    title: 'Questions',
    nextId: 'hero',
    message: 'Got any last questions? Pick one on the right, or click Start free whenever you want to say hello inside.'
  }
];

function FloatingBuddyGuide({ activeStopId, visible }) {
  const [minimized, setMinimized] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!visible || dismissed) {
    if (!visible) return null;
    return (
      <button
        type="button"
        onClick={() => {
          setDismissed(false);
          setMinimized(false);
        }}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-[var(--wl-line)] bg-[var(--wl-bg)]/95 backdrop-blur-md px-3.5 py-2 shadow-lg hover:border-[var(--wl-accent)] transition-all cursor-pointer"
        aria-label="Bring back Kip buddy"
      >
        <KipAvatar size="sm" pulse />
        <span className="text-xs font-medium text-[var(--wl-fg)]">Kip is here</span>
      </button>
    );
  }

  const stop = BUDDY_STOPS.find((s) => s.id === activeStopId) || BUDDY_STOPS[0];
  const jumpTo = (targetId) => {
    const el = document.getElementById(targetId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-[var(--wl-line)] bg-[var(--wl-bg)]/95 backdrop-blur-md pl-2 pr-4 py-1.5 shadow-xl hover:border-[var(--wl-accent)] transition-all cursor-pointer"
      >
        <KipAvatar size="sm" pulse />
        <span className="text-xs font-medium text-[var(--wl-fg)]">{stop.title}</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Kip Academic Buddy Guide"
      className="fixed bottom-5 right-5 z-40 w-[300px] sm:w-[325px] rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-bg)]/95 backdrop-blur-xl p-4 shadow-[0_18px_45px_-12px_rgba(11,28,18,0.18)] dark:shadow-[0_18px_45px_-12px_rgba(0,0,0,0.65)] transition-all duration-300"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5">
          <KipAvatar size="sm" pulse />
          <div>
            <div className="text-xs font-semibold text-[var(--wl-fg)] leading-none">Kip · Your Buddy</div>
            <div className="font-mono text-[10px] text-[var(--wl-accent)] mt-1">
              {stop.title}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] hover:bg-[var(--wl-surface-2)] transition-colors"
            title="Minimize Kip"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] hover:bg-[var(--wl-surface-2)] transition-colors"
            title="Hide Kip"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-[12.5px] text-[var(--wl-muted)] leading-relaxed mb-3.5">
        {stop.message}
      </p>

      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--wl-line)]">
        <button
          type="button"
          onClick={() => jumpTo('buddy-chat')}
          className="text-[11.5px] font-medium text-[var(--wl-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <MessageCircle className="w-3 h-3" />
          <span>Talk to me</span>
        </button>
        <button
          type="button"
          onClick={() => jumpTo(stop.nextId)}
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--wl-surface-2)] hover:bg-[var(--wl-surface-3)] px-2.5 py-1 text-[11px] font-medium text-[var(--wl-fg)] transition-colors cursor-pointer"
        >
          <span>{stop.nextId === 'hero' ? 'Back up' : 'Next stop'}</span>
          <ArrowDown className={`w-3 h-3 ${stop.nextId === 'hero' ? 'rotate-180' : ''}`} />
        </button>
      </div>
    </aside>
  );
}

// ── NAVBAR ──
const Navbar = ({ isDark, toggleTheme }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 backdrop-blur-xl ${
        scrolled
          ? 'bg-[var(--wl-bg)]/85 border-b border-[var(--wl-line)]'
          : 'bg-[var(--wl-bg)]/50 border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <img
            src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
            alt="IntelliX"
            className="h-6 sm:h-7 w-auto object-contain"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-2">
          <a href="#morning" className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Morning check-in
          </a>
          <a href="#care" className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Student care
          </a>
          <a href="#buddy-chat" className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Ask Kip
          </a>
          <a href="#faq" className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Questions
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="grid size-8 place-items-center rounded-lg border border-[var(--wl-line)] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] hover:bg-[var(--wl-surface)] transition-colors cursor-pointer"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[var(--wl-accent)]" />}
          </button>

          <Link
            to="/login"
            className="hidden sm:inline-flex text-[13px] font-medium text-[var(--wl-muted)] hover:text-[var(--wl-fg)] px-2 py-1 transition-colors"
          >
            Sign in
          </Link>

          <Link to="/activate">
            <button
              type="button"
              className="group wl-btn wl-btn-primary h-9 px-4 text-xs sm:text-[13px]"
            >
              <RollText icon={ArrowRight}>Start free</RollText>
            </button>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden grid size-8 place-items-center rounded-lg border border-[var(--wl-line)] text-[var(--wl-muted)]"
            aria-label="Open menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[var(--wl-line)] bg-[var(--wl-bg)] px-5 py-4 space-y-2">
          <a href="#morning" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-[var(--wl-fg)]">
            Morning check-in
          </a>
          <a href="#care" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-[var(--wl-fg)]">
            Student care
          </a>
          <a href="#buddy-chat" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-[var(--wl-fg)]">
            Ask Kip
          </a>
          <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-[var(--wl-fg)]">
            Questions
          </a>
          <div className="pt-2 border-t border-[var(--wl-line)] flex items-center justify-between">
            <Link to="/login" className="text-sm font-medium text-[var(--wl-muted)]">Sign in</Link>
            <Link to="/activate" className="text-sm font-semibold text-[var(--wl-accent)]">Activate invite →</Link>
          </div>
        </div>
      )}
    </header>
  );
};

// ── SECTION 1: HERO (Staged reveal preserved, generous air & warm buddy card) ──
const Hero = ({ heroMounted, siteRevealed }) => {
  const [buttonHovered, setButtonHovered] = useState(false);

  return (
    <section
      id="hero"
      className={`relative overflow-hidden transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        siteRevealed ? 'pt-16 pb-28 sm:pt-24 sm:pb-36' : 'min-h-[88vh] flex flex-col justify-center py-20'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-0 size-full overflow-hidden z-0 transition-all duration-700 ${
          buttonHovered ? 'opacity-25 scale-[0.98]' : heroMounted ? 'opacity-85 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        <AsciiField hollow={0.24} opacity={buttonHovered ? 0.25 : 0.85} isButtonHovered={buttonHovered} />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-5 sm:px-8 text-center">
        <div
          className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            heroMounted ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.98]'
          }`}
        >
          <h1 className="text-4xl sm:text-6xl lg:text-[72px] font-normal tracking-tight text-[var(--wl-fg)] leading-[1.07] max-w-3xl mx-auto">
            Teaching is personal.
            <br />
            <span className="text-[var(--wl-muted)]">Your workspace should feel like a </span>
            <span className="font-editorial-italic text-[var(--wl-accent)]">friend.</span>
          </h1>

          <p className="mt-7 text-sm sm:text-base md:text-lg text-[var(--wl-muted)] max-w-xl mx-auto leading-relaxed">
            Calm mornings for coaching classes. Take attendance in seconds, notice when a student falls behind, and share clear notes with families.
          </p>

          <div
            className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5"
            onMouseEnter={() => setButtonHovered(true)}
            onMouseLeave={() => setButtonHovered(false)}
          >
            <Link to="/activate" className="w-full sm:w-auto">
              <button
                type="button"
                className="w-full sm:w-auto group wl-btn wl-btn-primary h-11 px-6 text-[14px]"
              >
                <RollText icon={ArrowRight}>Start free</RollText>
              </button>
            </Link>
            <a href="#buddy-chat" className="w-full sm:w-auto">
              <button
                type="button"
                className="w-full sm:w-auto group wl-btn wl-btn-secondary h-11 px-6 text-[14px]"
              >
                <RollText>Say hi to Kip</RollText>
              </button>
            </a>
          </div>

          <p className="mt-6 text-[11.5px] text-[var(--wl-faint)] inline-flex items-center justify-center gap-2 flex-wrap">
            <span>Free for your first batch</span>
            <span>·</span>
            <span>No cluttered setup</span>
            <span>·</span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--wl-accent)] inline-flex items-center gap-1.5 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--wl-accent)]" />
              Powered by Cadence Labs
            </span>
          </p>
        </div>

        {/* Quiet Floating Hero Buddy Card with Ample Breathing Room */}
        <div
          className={`mt-16 sm:mt-24 mx-auto max-w-3xl text-left transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12 pointer-events-none'
          }`}
        >
          <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-5 sm:p-7 shadow-[0_24px_60px_-24px_rgba(20,83,45,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[var(--wl-line)]">
              <div className="flex items-center gap-3">
                <KipAvatar size="md" pulse />
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-[var(--wl-fg)]">
                    Good morning, Dr. Kulkarni
                  </div>
                  <p className="text-xs text-[var(--wl-muted)]">
                    Here is your calm summary before 9:00 AM class begins.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] text-[var(--wl-accent)] bg-[var(--wl-accent-soft)] px-2.5 py-1 rounded-full font-medium">
                2 classes today
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[var(--wl-bg)] border border-[var(--wl-line)] p-4">
                <div className="flex items-center justify-between text-[11px] text-[var(--wl-faint)] mb-2">
                  <span>9:00 AM · Alpha Physics</span>
                  <span className="text-[var(--wl-accent)] font-medium">Prof. Verma</span>
                </div>
                <div className="text-sm font-medium text-[var(--wl-fg)]">
                  Wave Optics — Hall A
                </div>
                <p className="mt-1.5 text-xs text-[var(--wl-muted)]">
                  19 of 21 students are here. Riya and Kabir joined a few minutes late.
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--wl-bg)] border border-[var(--wl-line)] p-4">
                <div className="flex items-center justify-between text-[11px] text-[var(--wl-faint)] mb-2">
                  <span>Kind reminder</span>
                  <span className="font-mono">Kip note</span>
                </div>
                <div className="text-sm font-medium text-[var(--wl-fg)]">
                  Check in with Aarav&apos;s family
                </div>
                <p className="mt-1.5 text-xs text-[var(--wl-muted)]">
                  He missed Tuesday and Thursday morning sessions. One tap calls or logs a warm note.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 2: LAYOUT 1 — LEFT STICKY STORY + RIGHT INTERACTIVE ROLL CALL ──
const MorningCheckinSection = () => {
  const [roster, setRoster] = useState([
    { id: 1, name: 'Aarav Mehta', note: 'Morning Batch · Seat 04', status: 'Here' },
    { id: 2, name: 'Riya Sen', note: 'Morning Batch · Seat 09', status: 'Here' },
    { id: 3, name: 'Kabir Joshi', note: 'Morning Batch · Seat 14', status: 'A bit late' },
    { id: 4, name: 'Ananya Nair', note: 'Morning Batch · Seat 18', status: 'Away' }
  ]);

  const cycleStatus = (id) => {
    const order = ['Here', 'A bit late', 'Away'];
    setRoster((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        return { ...item, status: next };
      })
    );
  };

  const hereCount = roster.filter((r) => r.status !== 'Away').length;

  return (
    <section id="morning" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Left Story Column */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            01 · Morning check-in
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Roll call that takes
            <span className="font-editorial-italic text-[var(--wl-accent)]"> twenty seconds.</span>
          </h2>
          <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
            No paper registers passed around the back row. Just tap a student&apos;s name as they walk in — everything stays clear for faculty and management.
          </p>
          <div className="pt-2">
            <BuddyNote>
              Go ahead and tap anyone on the right! Notice how light and calm it feels compared to a messy sheet.
            </BuddyNote>
          </div>
        </div>

        {/* Right Interactive Card (with breathing column gap) */}
        <div className="lg:col-span-6 lg:col-start-7">
          <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-5 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--wl-line)] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--wl-fg)]">Physics — Morning Group</h3>
                <p className="text-xs text-[var(--wl-faint)] mt-0.5">Tap any status badge to try it</p>
              </div>
              <span className="font-mono text-xs text-[var(--wl-accent)] bg-[var(--wl-accent-soft)] px-3 py-1 rounded-full font-semibold">
                {hereCount}/{roster.length} present
              </span>
            </div>

            <div className="space-y-3">
              {roster.map((stu) => {
                const badgeClass =
                  stu.status === 'Here'
                    ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] border-transparent'
                    : stu.status === 'A bit late'
                      ? 'bg-[var(--wl-surface-2)] text-[var(--wl-accent)] border-[var(--wl-accent)]/30'
                      : 'bg-transparent text-[var(--wl-faint)] border-[var(--wl-line)]';
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => cycleStatus(stu.id)}
                    className="w-full flex items-center justify-between rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-bg)] px-4 py-3.5 hover:border-[var(--wl-accent)]/50 transition-all text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--wl-fg)]">{stu.name}</div>
                      <div className="text-[11px] text-[var(--wl-faint)] mt-0.5">{stu.note}</div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${badgeClass}`}>
                      {stu.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 3: LAYOUT 2 — ASYMMETRIC NEGATIVE SPACE & STAGGERED CARE CARDS ──
const StudentCareSection = () => {
  const [noteSent, setNoteSent] = useState(false);

  return (
    <section id="care" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Top Row: Intentionally leaves left columns empty white space */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-start-5 lg:col-span-7 space-y-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
              02 · Gentle care
            </div>
            <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
              Spot quiet absences before exam week
              <span className="font-editorial-italic text-[var(--wl-accent)]"> surprises anyone.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed max-w-xl">
              When someone slips below 75% attendance, your workspace softly highlights them so a teacher or coordinator can call home with warmth.
            </p>
          </div>
        </div>

        {/* Bottom Staggered Cards with Wide Center Gap */}
        <div className="mt-16 sm:mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Card A */}
          <div className="lg:col-span-5 rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--wl-accent)]">
                <Phone className="w-3.5 h-3.5" />
                Parent check-in
              </span>
              <span className="font-mono text-[11px] text-[var(--wl-faint)]">68% this month</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-[var(--wl-fg)]">Aarav Mehta</h3>
              <p className="text-xs sm:text-[13px] text-[var(--wl-muted)] mt-1.5 leading-relaxed">
                Missed Thursday and Saturday classes. Guardian Sanjay Mehta is one click away, with your call outcome saved neatly for other teachers to see.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNoteSent(true)}
              className="wl-btn wl-btn-secondary h-9 px-4 text-xs"
            >
              {noteSent ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wl-accent)]" />
                  <span>Check-in saved for faculty</span>
                </>
              ) : (
                <>
                  <Phone className="w-3.5 h-3.5" />
                  <span>Log friendly parent call</span>
                </>
              )}
            </button>
          </div>

          {/* Card B — Offset Downward on Desktop */}
          <div className="lg:col-span-5 lg:col-start-7 lg:mt-20 space-y-6">
            <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[var(--wl-accent)]">
                  <BookOpen className="w-3.5 h-3.5" />
                  Shared study corner
                </span>
                <span className="font-mono text-[11px] text-[var(--wl-faint)]">PDF · 2 min ago</span>
              </div>
              <h3 className="text-lg font-semibold text-[var(--wl-fg)]">
                Wave Optics — Class Notes & Practice
              </h3>
              <p className="text-xs sm:text-[13px] text-[var(--wl-muted)] leading-relaxed">
                Students who missed class still find today&apos;s notes waiting calmly in their batch folder — no hunting through fifty chat threads.
              </p>
            </div>

            <BuddyNote label="Kip's tip">
              Notice how calling parents and sharing catch-up notes live side by side? Care + clarity beat chasing people every time.
            </BuddyNote>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 4: LAYOUT 3 — CENTERED CONVERSATIONAL BUDDY SANDBOX ──
const BUDDY_REPLIES = {
  'Who needs a friendly check-in today?':
    'Two students from Morning Batch could use a quick hello: Aarav (missed 2 sessions) and Kabir (64% attendance). Would you like me to open their parent notes?',
  "Summarize today's morning classes":
    'Wave Optics finished on time with 19 of 21 students present. Dr. Ray uploaded the Organic Chemistry worksheet right after lab.',
  'Draft a warm note to parents':
    '"Hello Mrs. Sen, Riya was missed in morning Physics today. We shared today\'s formula notes in her batch folder so she can catch up easily!"',
  'How do new students join?':
    'Admins share a simple 6-letter invite code. Students enter their invite, choose a password, and land directly in their batch — zero confusion.'
};

const BuddySandboxSection = () => {
  const [messages, setMessages] = useState([
    {
      from: 'kip',
      text: "Hi! Think of me as a helpful friend sitting at the front desk. Ask me anything about today's classes, students, or notes."
    }
  ]);
  const [input, setInput] = useState('');

  const sendPrompt = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const reply =
      BUDDY_REPLIES[clean] ||
      `I hear you! Inside IntelliX, I help keep "${clean}" simple — pulling up just the batch, student, or notice you need without extra menus.`;
    setMessages((prev) => [...prev, { from: 'user', text: clean }, { from: 'kip', text: reply }]);
    setInput('');
  };

  return (
    <section id="buddy-chat" className="py-28 sm:py-40 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <div className="text-center space-y-4 mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>03 · Meet Kip</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            An academic buddy at every
            <span className="font-editorial-italic text-[var(--wl-accent)]"> corner.</span>
          </h2>
          <p className="text-sm sm:text-base text-[var(--wl-muted)] max-w-lg mx-auto leading-relaxed">
            No complex menus to memorize. Ask Kip in everyday words — whether you run the institute, teach a batch, or study in one.
          </p>
        </div>

        <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-5 sm:p-8 shadow-[0_24px_60px_-26px_rgba(20,83,45,0.12)]">
          {/* Quick prompt chips */}
          <div className="flex flex-wrap gap-2 pb-5 border-b border-[var(--wl-line)]">
            {Object.keys(BUDDY_REPLIES).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendPrompt(prompt)}
                className="rounded-full border border-[var(--wl-line)] bg-[var(--wl-bg)] hover:border-[var(--wl-accent)] px-3.5 py-1.5 text-xs text-[var(--wl-fg)] transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Conversation */}
          <div className="py-6 space-y-4 max-h-[300px] overflow-y-auto no-scrollbar">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex items-start gap-3 ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.from === 'kip' && <KipAvatar size="sm" />}
                <div
                  className={`rounded-2xl px-4 py-3 text-xs sm:text-[13.5px] leading-relaxed max-w-[85%] ${
                    msg.from === 'user'
                      ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] font-medium'
                      : 'bg-[var(--wl-bg)] border border-[var(--wl-line)] text-[var(--wl-fg)]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="flex items-center gap-2 pt-4 border-t border-[var(--wl-line)]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Kip anything — e.g. 'How do I share chemistry notes?'"
              className="flex-1 bg-[var(--wl-bg)] border border-[var(--wl-line)] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[var(--wl-fg)] placeholder:text-[var(--wl-faint)] focus:outline-none focus:border-[var(--wl-accent)]"
            />
            <button
              type="submit"
              className="wl-btn wl-btn-primary h-10 px-4 text-xs"
              aria-label="Send message to Kip"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 5: LAYOUT 4 — OPEN HORIZONTAL STEPPING STONES (NO BOX CLUTTER) ──
const WeeklyRhythmSection = () => {
  const steps = [
    {
      num: '01',
      title: 'Calm daily schedule',
      text: 'See which batches meet today, who is teaching, and which classroom is open.'
    },
    {
      num: '02',
      title: 'One-tap attendance',
      text: 'Mark who showed up, note late arrivals, and keep a clean record if anything changes.'
    },
    {
      num: '03',
      title: 'Notices & study folders',
      text: 'Post one clear announcement or PDF worksheet so every student in that batch sees it right away.'
    },
    {
      num: '04',
      title: 'Warm parent summaries',
      text: 'Download a neat one-page attendance story whenever a parent asks how things are going.'
    }
  ];

  return (
    <section id="week" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16 sm:mb-24">
          <div className="max-w-xl space-y-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
              04 · Your week
            </div>
            <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
              Everything in its quiet
              <span className="font-editorial-italic text-[var(--wl-accent)]"> place.</span>
            </h2>
          </div>
          <BuddyNote>
            Only four simple habits run an entire coaching week. No sprawling menus.
          </BuddyNote>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          {steps.map((step) => (
            <div key={step.num} className="pt-6 border-t border-[var(--wl-line)] space-y-3">
              <div className="font-mono text-xs text-[var(--wl-accent)] font-semibold">{step.num}</div>
              <h3 className="text-lg font-semibold text-[var(--wl-fg)]">{step.title}</h3>
              <p className="text-xs sm:text-[13.5px] text-[var(--wl-muted)] leading-relaxed">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

// ── SECTION 6: LAYOUT 5 — QUIET EDITORIAL PLANS WITH OPEN SPACE ──
const SimplePlansSection = () => {
  return (
    <section id="plans" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            05 · Start calmly
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Begin with one batch.
            <br />
            <span className="font-editorial-italic text-[var(--wl-accent)]">Zero pressure.</span>
          </h2>
          <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
            Try it with your favorite morning group first. Expand only when your teachers ask for more seats.
          </p>
          <div className="pt-2">
            <BuddyNote>
              Invite links work right away — even if you just want to test it with 5 students today.
            </BuddyNote>
          </div>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-7 flex flex-col justify-between space-y-8">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[var(--wl-muted)]">Starter Batch</div>
              <div className="price-tag text-3xl sm:text-4xl">Free</div>
              <p className="text-xs text-[var(--wl-muted)] leading-relaxed">
                For solo teachers or your first study batch.
              </p>
              <ul className="pt-3 space-y-2.5 text-xs text-[var(--wl-fg)]">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Up to 40 students</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Quick daily roll call</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Shared notes & notices</li>
              </ul>
            </div>
            <Link to="/activate">
              <button type="button" className="w-full wl-btn wl-btn-secondary h-10 text-xs">
                Try Starter Free
              </button>
            </Link>
          </div>

          <div className="rounded-3xl border-2 border-[var(--wl-accent)] bg-[var(--wl-bg)] p-7 flex flex-col justify-between space-y-8 shadow-[0_18px_40px_-20px_rgba(20,83,45,0.22)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--wl-accent)]">Full Academy</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--wl-accent-soft)] text-[var(--wl-accent)] font-semibold">
                  Most popular
                </span>
              </div>
              <div className="price-tag text-3xl sm:text-4xl">₹1,999<span className="text-xs font-normal text-[var(--wl-faint)]"> / mo</span></div>
              <p className="text-xs text-[var(--wl-muted)] leading-relaxed">
                For growing coaching institutes with multiple batches & faculty.
              </p>
              <ul className="pt-3 space-y-2.5 text-xs text-[var(--wl-fg)]">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Unlimited batches & faculty</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Parent call log & reports</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Printable student PDFs</li>
              </ul>
            </div>
            <Link to="/activate">
              <button type="button" className="w-full wl-btn wl-btn-primary h-10 text-xs">
                Get Started
              </button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 7: LAYOUT 6 — CALM SPLIT FAQ ──
const FAQSection = () => {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'Do teachers need training to start?',
      a: 'Not at all. If someone can send a text message, they can take attendance, post a batch notice, or share a PDF worksheet here on day one.'
    },
    {
      q: 'How do students and teachers join safely?',
      a: 'Only admins can create invite codes. Students enter their invite code on the activation screen, set their own password, and land straight inside their enrolled batch.'
    },
    {
      q: 'Do parents need another app or password?',
      a: 'No extra app for parents to forget. Parent phone numbers sit neatly on each student card so coordinators can call or download a one-page progress PDF anytime.'
    },
    {
      q: 'Can we switch between bright white and evening dark themes?',
      a: 'Yes! White with dark forest green is the calm default for daytime classrooms, and the moon button at the top switches comfortably for late-night grading.'
    },
    {
      q: 'Is our batch and attendance history kept safe?',
      a: 'Every student record, lecture roll call, and edit note belongs strictly to your institute with clean read-only access for students.'
    }
  ];

  return (
    <section id="faq" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-4 space-y-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            06 · Honest answers
          </div>
          <h2 className="text-3xl sm:text-4xl font-normal text-[var(--wl-fg)] leading-[1.15]">
            Common questions, answered
            <span className="font-editorial-italic text-[var(--wl-accent)]"> plainly.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[var(--wl-muted)] leading-relaxed">
            No hidden fine print — just straight answers from Kip and our team.
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6 divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-medium text-[var(--wl-fg)]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--wl-accent)] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-3 text-xs sm:text-[13.5px] text-[var(--wl-muted)] leading-relaxed pr-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// ── FOOTER WITH BAYER DOT WORDMARK ──
const InteractiveFooter = ({ isDark }) => {
  return (
    <footer className="border-t border-[var(--wl-line)] bg-[var(--wl-bg)] pt-16 sm:pt-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-14">
          <div className="md:col-span-5 space-y-3">
            <img
              src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
              alt="IntelliX"
              className="h-6 w-auto object-contain"
            />
            <p className="text-xs text-[var(--wl-muted)] max-w-xs leading-relaxed">
              A warm academic workspace for coaching classes, teachers, and students. Built by Cadence Labs.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            <div className="space-y-2.5">
              <h5 className="font-semibold text-[var(--wl-fg)]">Walkthrough</h5>
              <ul className="space-y-2 text-[var(--wl-muted)]">
                <li><a href="#morning" className="hover:text-[var(--wl-accent)] transition-colors">Morning check-in</a></li>
                <li><a href="#care" className="hover:text-[var(--wl-accent)] transition-colors">Student care</a></li>
                <li><a href="#buddy-chat" className="hover:text-[var(--wl-accent)] transition-colors">Chat with Kip</a></li>
                <li><a href="#week" className="hover:text-[var(--wl-accent)] transition-colors">Weekly rhythm</a></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <h5 className="font-semibold text-[var(--wl-fg)]">Workspace</h5>
              <ul className="space-y-2 text-[var(--wl-muted)]">
                <li><Link to="/login" className="hover:text-[var(--wl-accent)] transition-colors">Sign in</Link></li>
                <li><Link to="/activate" className="hover:text-[var(--wl-accent)] transition-colors">Activate invite</Link></li>
                <li><a href="#plans" className="hover:text-[var(--wl-accent)] transition-colors">Plans</a></li>
                <li><a href="#faq" className="hover:text-[var(--wl-accent)] transition-colors">Questions</a></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <h5 className="font-semibold text-[var(--wl-fg)]">Trust</h5>
              <ul className="space-y-2 text-[var(--wl-muted)]">
                <li><span className="inline-flex items-center gap-1.5"><Clock className="w-3 h-3 text-[var(--wl-accent)]" /> Invite-only safety</span></li>
                <li><span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-3 h-3 text-[var(--wl-accent)]" /> Student privacy first</span></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between py-5 border-t border-[var(--wl-line)] text-[11px] text-[var(--wl-faint)] gap-2">
          <span>© IntelliX · Crafted with care by <strong className="text-[var(--wl-fg)] font-medium">Cadence Labs</strong></span>
          <span>Hover below to play with the pixels</span>
        </div>
      </div>

      <div className="w-full relative border-t border-[var(--wl-line)]">
        <DotWordmark text="IntelliX" />
      </div>
    </footer>
  );
};

// ── MAIN LANDING PAGE ──
export default function LandingPage() {
  const { isDark, toggleTheme } = useTheme();
  const [heroMounted, setHeroMounted] = useState(false);
  const [siteRevealed, setSiteRevealed] = useState(false);
  const [activeStopId, setActiveStopId] = useState('hero');

  useEffect(() => {
    const heroTimer = setTimeout(() => setHeroMounted(true), 60);
    const revealTimer = setTimeout(() => setSiteRevealed(true), 1100);

    const onUserInteract = () => setSiteRevealed(true);
    window.addEventListener('scroll', onUserInteract, { passive: true, once: true });
    window.addEventListener('wheel', onUserInteract, { passive: true, once: true });
    window.addEventListener('touchmove', onUserInteract, { passive: true, once: true });
    window.addEventListener('keydown', onUserInteract, { passive: true, once: true });

    return () => {
      clearTimeout(heroTimer);
      clearTimeout(revealTimer);
      window.removeEventListener('scroll', onUserInteract);
      window.removeEventListener('wheel', onUserInteract);
      window.removeEventListener('touchmove', onUserInteract);
      window.removeEventListener('keydown', onUserInteract);
    };
  }, []);

  // Track which section the user is looking at so Kip updates guidance naturally
  useEffect(() => {
    if (!siteRevealed || typeof IntersectionObserver === 'undefined') return undefined;
    const sectionIds = BUDDY_STOPS.map((s) => s.id);
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visibleEntry?.target?.id) {
          setActiveStopId(visibleEntry.target.id);
        }
      },
      { threshold: [0.25, 0.55], rootMargin: '-12% 0px -30% 0px' }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [siteRevealed]);

  return (
    <div className={`landing-page-root ${isDark ? 'dark' : 'light'} min-h-screen bg-[var(--wl-bg)] text-[var(--wl-fg)]`}>
      <div
        className={`transition-all duration-700 ease-out ${
          siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <Navbar isDark={isDark} toggleTheme={toggleTheme} />
      </div>

      <main>
        <Hero heroMounted={heroMounted} siteRevealed={siteRevealed} />

        <div
          className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'
          }`}
        >
          <MorningCheckinSection />
          <StudentCareSection />
          <BuddySandboxSection />
          <WeeklyRhythmSection />
          <SimplePlansSection />
          <FAQSection />
        </div>
      </main>

      <div
        className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 pointer-events-none'
        }`}
      >
        <InteractiveFooter isDark={isDark} />
      </div>

      <FloatingBuddyGuide activeStopId={activeStopId} visible={siteRevealed} />
    </div>
  );
}
