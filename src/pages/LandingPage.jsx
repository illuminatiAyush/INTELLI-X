import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Sun,
  Moon,
  Send,
  X,
  Layers
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import './LandingPage.css';

const Kip3DBuddy = lazy(() => import('../components/landing/Kip3DBuddy'));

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

// ── SUBTLE DRIFTING ASCII FIELD (Hero only, whisper-quiet) ──
const ASCII_CHARS = ' .·:-=+*';

function AsciiField({ opacity = 0.55 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let animId = 0;
    let lastTime = 0;
    let isIntersecting = true;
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

      for (let y = 0; y < height; y += 18) {
        const rowFade = Math.max(0, 1 - y / (0.92 * height));
        for (let x = 0; x < width; x += 16) {
          const wave =
            (Math.sin(0.035 * x + 0.00035 * time) +
              Math.sin(0.06 * y - 0.00028 * time) +
              Math.sin((x - y) * 0.02 + 0.0004 * time)) /
            3;
          const hollowFactor = Math.min(1, Math.max(0, (Math.abs(x - midX) / midX - 0.3) / 0.45));
          const intensity = ((wave + 1) / 2) * hollowFactor * rowFade;
          const charIndex = Math.min(ASCII_CHARS.length - 1, Math.floor(intensity * ASCII_CHARS.length));
          if (charIndex > 0) {
            ctx.fillStyle = getColor(0.08 + (charIndex / ASCII_CHARS.length) * 0.24);
            ctx.fillText(ASCII_CHARS[charIndex], x, y);
          }
        }
      }
    };

    const loop = (time) => {
      animId = requestAnimationFrame(loop);
      if (!isIntersecting || time - lastTime < 45) return;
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

    updateColor();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isIntersecting = entry.isIntersecting;
    });
    intersectionObserver.observe(canvas);
    handleResize();

    if (!prefersReducedMotion) {
      animId = requestAnimationFrame(loop);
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
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ opacity }}
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

// ── BAYER 4x4 FOOTER DOT WORDMARK ──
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

// ── GLIDING SECTION ANCHORS (GPU translate3d + scale ONLY — zero canvas resize flicker) ──
const KIP_ANCHORS = {
  hero: { id: 'hero', label: 'Hero', mood: 'wave', xCss: 'calc(50vw - 132px)', yCss: '11vh', scale: 0.92, side: 'center' },
  morning: { id: 'morning', label: 'Roll call', mood: 'happy', xCss: '9vw', yCss: '52vh', scale: 0.78, side: 'left' },
  care: { id: 'care', label: 'Follow-up', mood: 'study', xCss: '10vw', yCss: '24vh', scale: 0.82, side: 'left' },
  'buddy-stage': { id: 'buddy-stage', label: 'Studio', mood: 'wave', xCss: '12vw', yCss: '26vh', scale: 1.12, side: 'left' },
  plans: { id: 'plans', label: 'Access', mood: 'happy', xCss: '10vw', yCss: '52vh', scale: 0.8, side: 'left' },
  faq: { id: 'faq', label: 'Questions', mood: 'wave', xCss: '10vw', yCss: '50vh', scale: 0.78, side: 'left' }
};

function solveBuddyRequest(rawText, { scrollToSection, toggleTheme, navigate, setMoodOverride }) {
  const q = rawText.toLowerCase().trim();

  if (q.includes('dark') || q.includes('light') || q.includes('theme') || q.includes('night')) {
    toggleTheme();
    return { text: 'Switched the theme for you.', actions: [] };
  }
  if (q.includes('sign in') || q.includes('login') || q.includes('dashboard')) {
    return {
      text: 'Opening your institute portal routes right here.',
      actions: [
        { label: 'Sign in →', onClick: () => navigate('/login') },
        { label: 'Activate invite →', onClick: () => navigate('/activate') }
      ]
    };
  }
  if (q.includes('invite') || q.includes('join') || q.includes('activate')) {
    return {
      text: 'Admins issue a 6-character invite code. Students enter it once, choose a password, and land inside their batch.',
      actions: [{ label: 'Activate invite →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('attendance') || q.includes('roll') || q.includes('morning')) {
    scrollToSection('morning');
    setMoodOverride('happy');
    return { text: 'Scrolled to roll call — tap any name to test it.', actions: [] };
  }
  if (q.includes('parent') || q.includes('call') || q.includes('care') || q.includes('pdf') || q.includes('report')) {
    scrollToSection('care');
    setMoodOverride('study');
    return {
      text: 'Students under 75% appear on the watchlist with parent phone actions and printable PDF reports.',
      actions: []
    };
  }
  if (q.includes('price') || q.includes('free') || q.includes('plan')) {
    scrollToSection('plans');
    setMoodOverride('happy');
    return {
      text: 'Starter is free up to 40 students. Institute tier unlocks unlimited batches and printable reports.',
      actions: [{ label: 'Get started →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('spin') || q.includes('wave') || q.includes('hi') || q.includes('hello')) {
    setMoodOverride(q.includes('spin') ? 'spin' : 'wave');
    return {
      text: 'Waving! Ask me to open attendance, parent follow-ups, plans, or switch light and dark themes.',
      actions: []
    };
  }

  return {
    text: 'I can take you straight to roll call, parent follow-ups, plans, switch theme, or help you sign in.',
    actions: [
      { label: 'Roll call', onClick: () => scrollToSection('morning') },
      { label: 'Sign in →', onClick: () => navigate('/login') }
    ]
  };
}

// ── FIXED-DIMENSION GLIDING 3D KIP (Zero WebGL Resize Flicker!) ──
function Gliding3DKip({
  activeStopId,
  isDark,
  visible,
  moodOverride,
  setMoodOverride,
  chatOpen,
  setChatOpen,
  scrollToSection,
  toggleTheme
}) {
  const navigate = useNavigate();
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [messages, setMessages] = useState([
    { from: 'kip', text: 'Hi! Ask me to jump anywhere, switch theme, or explain how IntelliX works.', actions: [] }
  ]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!visible) return null;

  const anchor = KIP_ANCHORS[activeStopId] || KIP_ANCHORS.hero;
  const activeMood = moodOverride || anchor.mood;

  // Fixed CSS box dimensions so WebGL buffer NEVER resizes mid-glide
  const transformStyle = isDesktop
    ? {
        transform: `translate3d(${anchor.xCss}, ${anchor.yCss}, 0) scale(${anchor.scale})`,
        transition: 'transform 1050ms cubic-bezier(0.22, 1, 0.36, 1)'
      }
    : {
        transform: 'translate3d(calc(100vw - 148px), calc(100vh - 156px), 0) scale(0.5)',
        transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)'
      };

  const flipDrawerLeft = !isDesktop || anchor.side === 'right';

  const handleSend = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = solveBuddyRequest(clean, { scrollToSection, toggleTheme, navigate, setMoodOverride });
    setMessages((prev) => [
      ...prev.slice(-6),
      { from: 'user', text: clean, actions: [] },
      { from: 'kip', text: reply.text, actions: reply.actions }
    ]);
    setInput('');
  };

  return (
    <div
      style={transformStyle}
      className="fixed top-0 left-0 z-40 w-[264px] h-[284px] origin-center pointer-events-none will-change-transform"
    >
      <div className="relative w-full h-full pointer-events-auto group">
        <Suspense fallback={null}>
          <Kip3DBuddy
            isDark={isDark}
            mood={activeMood}
            scale={1}
            onTap={() => setChatOpen((o) => !o)}
            className="w-full h-full"
          />
        </Suspense>

        {chatOpen && (
          <div
            role="dialog"
            aria-label="Kip Helper"
            style={!isDesktop ? { transform: 'scale(1.9)', transformOrigin: 'bottom right' } : undefined}
            className={`absolute bottom-6 ${
              flipDrawerLeft ? 'right-[92%] mr-2' : 'left-[92%] ml-2'
            } w-[310px] rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-bg)]/96 backdrop-blur-2xl p-4 shadow-2xl z-50`}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--wl-line)]">
              <span className="text-xs font-semibold text-[var(--wl-fg)]">Kip</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] cursor-pointer"
                aria-label="Close Kip"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 py-2.5 border-b border-[var(--wl-line)]">
              {[
                { label: 'Roll call', text: 'Go to roll call' },
                { label: 'Parent alerts', text: 'Tell me about parent calls and PDF' },
                { label: 'Theme', text: 'Switch theme' },
                { label: 'Join', text: 'How do invite codes work?' }
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => handleSend(chip.text)}
                  className="rounded-full border border-[var(--wl-line)] hover:border-[var(--wl-accent)] px-2.5 py-1 text-[11px] text-[var(--wl-fg)] cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="py-3 space-y-2 max-h-[190px] overflow-y-auto no-scrollbar">
              {messages.map((m, i) => (
                <div key={i} className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`rounded-xl px-3 py-2 text-xs leading-relaxed max-w-[92%] ${
                      m.from === 'user'
                        ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] font-medium'
                        : 'bg-[var(--wl-surface)] text-[var(--wl-fg)]'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.actions.map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={act.onClick}
                          className="text-[11px] font-semibold text-[var(--wl-accent)] hover:underline cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(input);
              }}
              className="flex items-center gap-1.5 pt-2 border-t border-[var(--wl-line)]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Kip..."
                className="flex-1 bg-[var(--wl-surface)] border border-[var(--wl-line)] rounded-xl px-3 py-2 text-xs text-[var(--wl-fg)] focus:outline-none focus:border-[var(--wl-accent)]"
              />
              <button type="submit" className="wl-btn wl-btn-primary h-8 px-3 text-xs" aria-label="Send">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MINIMAL ANTIGRAVITY NAVBAR ──
const Navbar = ({ isDark, toggleTheme, onOpenSection }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navClick = (e, id) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onOpenSection(id);
  };

  return (
    <header className="sticky top-0 z-30 bg-[var(--wl-bg)]/85 backdrop-blur-xl border-b border-[var(--wl-line)]/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        <Link to="/" className="flex items-center shrink-0">
          <img
            src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
            alt="IntelliX"
            className="h-6 sm:h-7 w-auto object-contain"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-[13px] text-[var(--wl-muted)]">
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="hover:text-[var(--wl-fg)] transition-colors">
            Attendance
          </a>
          <a href="#care" onClick={(e) => navClick(e, 'care')} className="hover:text-[var(--wl-fg)] transition-colors">
            Follow-up
          </a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="hover:text-[var(--wl-fg)] transition-colors">
            Buddy
          </a>
          <a href="#plans" onClick={(e) => navClick(e, 'plans')} className="hover:text-[var(--wl-fg)] transition-colors">
            Plans
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="grid size-8 place-items-center rounded-lg border border-[var(--wl-line)] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[var(--wl-accent)]" />}
          </button>

          <Link to="/login" className="hidden sm:inline-flex text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] px-2">
            Sign in
          </Link>

          <Link to="/activate">
            <button type="button" className="group wl-btn wl-btn-primary h-9 px-4 text-xs sm:text-[13px]">
              <RollText icon={ArrowRight}>Get started</RollText>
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
        <div className="md:hidden border-t border-[var(--wl-line)] bg-[var(--wl-bg)] px-6 py-4 space-y-3 text-sm">
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="block text-[var(--wl-fg)]">Attendance</a>
          <a href="#care" onClick={(e) => navClick(e, 'care')} className="block text-[var(--wl-fg)]">Follow-up</a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="block text-[var(--wl-fg)]">Buddy</a>
          <a href="#plans" onClick={(e) => navClick(e, 'plans')} className="block text-[var(--wl-fg)]">Plans</a>
          <Link to="/login" className="block pt-2 border-t border-[var(--wl-line)] text-[var(--wl-muted)]">Sign in</Link>
        </div>
      )}
    </header>
  );
};

// ── CENTERED HERO: SCULPTURAL 3D KIP + MONUMENTAL TYPE ──
const Hero = ({ heroMounted }) => {
  return (
    <section
      id="hero"
      className="relative min-h-[88vh] flex flex-col items-center justify-center text-center pt-20 pb-24 sm:pt-28 sm:pb-32 overflow-hidden"
    >
      <div className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${heroMounted ? 'opacity-100' : 'opacity-0'}`}>
        <AsciiField opacity={0.48} />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-6 sm:px-10 w-full flex flex-col items-center">
        {/* Open Centered Sanctuary for Gliding 3D Kip */}
        <div className="hidden lg:block h-[230px] w-full" aria-hidden="true" />

        <div
          className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            heroMounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}
        >
          <h1 className="text-5xl sm:text-7xl lg:text-[88px] font-normal tracking-tight text-[var(--wl-fg)] leading-[1.01]">
            Every class, moving
            <br />
            <span className="text-[var(--wl-muted)]">with quiet </span>
            <span className="font-editorial-italic text-[var(--wl-accent)]">clarity.</span>
          </h1>

          <div className="mt-10 sm:mt-12 flex justify-center">
            <Link to="/activate">
              <button type="button" className="group wl-btn wl-btn-primary h-12 px-8 text-[15px]">
                <RollText icon={ArrowRight}>Get started</RollText>
              </button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 2: BORDERLESS HAIRLINE ROLL CALL ──
const MorningSection = ({ onBuddyReact }) => {
  const [roster, setRoster] = useState([
    { id: 1, name: 'Aarav Mehta', status: 'Here' },
    { id: 2, name: 'Riya Sen', status: 'Here' },
    { id: 3, name: 'Kabir Joshi', status: 'Late' },
    { id: 4, name: 'Ananya Nair', status: 'Away' }
  ]);

  const cycleStatus = (id) => {
    const order = ['Here', 'Late', 'Away'];
    setRoster((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        onBuddyReact('happy');
        return { ...item, status: next };
      })
    );
  };

  return (
    <section id="morning" className="py-32 sm:py-48 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
        <div className="lg:col-span-5 pb-16 lg:pb-48">
          <h2 className="text-4xl sm:text-6xl font-normal text-[var(--wl-fg)] leading-[1.06]">
            Morning roll call in
            <span className="font-editorial-italic text-[var(--wl-accent)]"> seconds.</span>
          </h2>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
          {roster.map((stu) => {
            const active = stu.status === 'Here';
            return (
              <button
                key={stu.id}
                type="button"
                onClick={() => cycleStatus(stu.id)}
                className="w-full py-6 flex items-center justify-between text-left group cursor-pointer"
              >
                <span className="text-lg sm:text-2xl text-[var(--wl-fg)] group-hover:text-[var(--wl-accent)] transition-colors">
                  {stu.name}
                </span>
                <span
                  className={`text-sm font-medium px-3.5 py-1 rounded-full transition-colors ${
                    active
                      ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16]'
                      : 'text-[var(--wl-muted)] border border-[var(--wl-line)]'
                  }`}
                >
                  {stu.status}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// ── SECTION 3: OPEN NEGATIVE SPACE FOLLOW-UP ──
const CareSection = ({ onBuddyReact }) => {
  const [logged, setLogged] = useState(false);

  return (
    <section id="care" className="py-32 sm:py-48 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-start-6 lg:col-span-7 space-y-12">
          <h2 className="text-4xl sm:text-6xl lg:text-[64px] font-normal text-[var(--wl-fg)] leading-[1.06]">
            Catch quiet absences before they
            <span className="font-editorial-italic text-[var(--wl-accent)]"> matter.</span>
          </h2>

          <div className="divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
            <div className="py-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xl sm:text-2xl text-[var(--wl-fg)]">Aarav Mehta · 68%</div>
                <div className="text-xs sm:text-sm text-[var(--wl-muted)] mt-1">Guardian Sanjay Mehta</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLogged(true);
                  onBuddyReact('wave');
                }}
                className="wl-btn wl-btn-secondary h-10 px-5 text-xs sm:text-sm"
              >
                {logged ? 'Call logged' : 'Call parent'}
              </button>
            </div>

            <div className="py-6 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xl sm:text-2xl text-[var(--wl-fg)]">Wave Optics Notes</div>
              <span className="text-xs sm:text-sm text-[var(--wl-accent)] font-medium">Shared with batch</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 4: INTERACTIVE 3D BUDDY STAGE ──
const BUDDY_SCENES = [
  {
    id: 'wave',
    label: 'Wave',
    mood: 'wave',
    prompt: 'Who needs a call home today?',
    answer: 'Aarav is at 68% this month — his parent contact sits right on his profile.'
  },
  {
    id: 'study',
    label: 'Study',
    mood: 'study',
    prompt: 'Where do class notes live?',
    answer: 'Every PDF sits cleanly inside its batch folder so absent students catch up immediately.'
  },
  {
    id: 'happy',
    label: 'Cheer',
    mood: 'happy',
    prompt: 'How fast is morning attendance?',
    answer: 'Tap Present, Late, or Away once — edit logs and low-attendance alerts update automatically.'
  },
  {
    id: 'spin',
    label: 'Spin',
    mood: 'spin',
    prompt: 'How do students join?',
    answer: 'Admins generate a 6-character invite code so only enrolled students activate accounts.'
  }
];

const BuddyStageSection = ({ onSelectMood }) => {
  const [selected, setSelected] = useState(BUDDY_SCENES[0]);

  const pick = (scene) => {
    setSelected(scene);
    onSelectMood(scene.mood);
  };

  return (
    <section id="buddy-stage" className="py-32 sm:py-48 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-14 items-start">
        <div className="lg:col-span-5 flex flex-col justify-end min-h-[260px] lg:min-h-[380px]">
          <div className="flex flex-wrap gap-3 pt-44 lg:pt-72">
            {BUDDY_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                onClick={() => pick(scene)}
                className={`text-sm pb-1 border-b-2 transition-colors cursor-pointer ${
                  selected.id === scene.id
                    ? 'border-[var(--wl-accent)] text-[var(--wl-fg)] font-semibold'
                    : 'border-transparent text-[var(--wl-muted)] hover:text-[var(--wl-fg)]'
                }`}
              >
                {scene.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 space-y-10">
          <h2 className="text-4xl sm:text-6xl font-normal text-[var(--wl-fg)] leading-[1.06]">
            A companion at every
            <span className="font-editorial-italic text-[var(--wl-accent)]"> step.</span>
          </h2>

          <div className="divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
            {BUDDY_SCENES.map((scene) => (
              <button
                key={scene.id}
                type="button"
                onClick={() => pick(scene)}
                className="w-full py-5 flex items-center justify-between text-left group cursor-pointer"
              >
                <span className={`text-lg sm:text-xl transition-colors ${selected.id === scene.id ? 'text-[var(--wl-fg)] font-medium' : 'text-[var(--wl-muted)] group-hover:text-[var(--wl-fg)]'}`}>
                  {scene.prompt}
                </span>
                <ArrowRight className={`w-4 h-4 shrink-0 ${selected.id === scene.id ? 'text-[var(--wl-accent)]' : 'text-[var(--wl-faint)]'}`} />
              </button>
            ))}
          </div>

          <p className="text-base sm:text-lg text-[var(--wl-fg)] leading-relaxed">
            {selected.answer}
          </p>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 5: MINIMAL HAIRLINE ACCESS PLANS ──
const PlansSection = () => {
  return (
    <section id="plans" className="py-32 sm:py-48 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
        <div className="lg:col-span-5 pb-16 lg:pb-40">
          <h2 className="text-4xl sm:text-6xl font-normal text-[var(--wl-fg)] leading-[1.06]">
            Start with one batch.
          </h2>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
          <div className="py-8 flex flex-wrap items-baseline justify-between gap-6">
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl text-[var(--wl-fg)]">Starter</div>
              <p className="text-sm text-[var(--wl-muted)]">Up to 40 students · Roll call & shared notes</p>
            </div>
            <div className="flex items-center gap-6">
              <span className="price-tag text-3xl sm:text-4xl">Free</span>
              <Link to="/activate" className="text-sm font-semibold text-[var(--wl-accent)] hover:underline">
                Start →
              </Link>
            </div>
          </div>

          <div className="py-8 flex flex-wrap items-baseline justify-between gap-6">
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl text-[var(--wl-fg)]">Institute</div>
              <p className="text-sm text-[var(--wl-muted)]">Unlimited batches, faculty & printable student PDFs</p>
            </div>
            <div className="flex items-center gap-6">
              <span className="price-tag text-3xl sm:text-4xl">₹1,999</span>
              <Link to="/activate" className="text-sm font-semibold text-[var(--wl-accent)] hover:underline">
                Start →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 6: MINIMAL QUESTIONS ──
const FAQSection = () => {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'How do students and teachers join?',
      a: 'Admins issue an invite code. Members activate with that code and set their own password.'
    },
    {
      q: 'Do parents need an account?',
      a: 'No. Guardian numbers stay on the student profile so faculty can call or print attendance PDFs directly.'
    },
    {
      q: 'Can we use light and dark themes?',
      a: 'Yes — crisp white with dark forest green by default, or toggle dark mode anytime from the header.'
    }
  ];

  return (
    <section id="faq" className="py-32 sm:py-48 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-6 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
        <div className="lg:col-span-5 pb-16 lg:pb-40">
          <h2 className="text-4xl sm:text-6xl font-normal text-[var(--wl-fg)] leading-[1.06]">
            Questions.
          </h2>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="py-6">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-lg sm:text-xl text-[var(--wl-fg)]">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[var(--wl-accent)] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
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

// ── FOOTER WITH RESTORED LINE-ART COMMUNITY + BAYER DOT WORDMARK ──
const InteractiveFooter = ({ isDark, onOpenSection }) => {
  return (
    <footer className="border-t border-[var(--wl-line)] bg-[var(--wl-bg)] pt-24 sm:pt-32">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div className="text-center pb-16 border-b border-[var(--wl-line)]">
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.1] max-w-2xl mx-auto mb-10">
            Built for everyone who shows up
            <span className="font-editorial-italic text-[var(--wl-accent)]"> every morning.</span>
          </h2>
          <div className="w-full flex justify-center">
            <img
              src="/footer-crowd.webp"
              alt="IntelliX educator and student community"
              className={`w-full max-w-4xl object-contain transition-all duration-300 ${
                isDark ? 'opacity-85 invert' : 'opacity-95'
              }`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-6 py-10 text-xs text-[var(--wl-muted)]">
          <img
            src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
            alt="IntelliX"
            className="h-5 w-auto object-contain"
          />
          <div className="flex flex-wrap items-center gap-6">
            <a href="#morning" onClick={(e) => { e.preventDefault(); onOpenSection('morning'); }} className="hover:text-[var(--wl-fg)]">Attendance</a>
            <a href="#care" onClick={(e) => { e.preventDefault(); onOpenSection('care'); }} className="hover:text-[var(--wl-fg)]">Follow-up</a>
            <a href="#buddy-stage" onClick={(e) => { e.preventDefault(); onOpenSection('buddy-stage'); }} className="hover:text-[var(--wl-fg)]">Buddy</a>
            <Link to="/login" className="hover:text-[var(--wl-fg)]">Sign in</Link>
            <Link to="/activate" className="hover:text-[var(--wl-accent)] font-medium">Get started</Link>
          </div>
          <span>© IntelliX · Cadence Labs</span>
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
  const [moodOverride, setMoodOverride] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const moodTimerRef = useRef(null);

  const triggerMood = (nextMood) => {
    setMoodOverride(nextMood);
    if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
    moodTimerRef.current = setTimeout(() => setMoodOverride(null), 3200);
  };

  const scrollToSection = (sectionId) => {
    setActiveStopId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const heroTimer = setTimeout(() => setHeroMounted(true), 60);
    const revealTimer = setTimeout(() => setSiteRevealed(true), 850);

    const onUserInteract = () => setSiteRevealed(true);
    window.addEventListener('scroll', onUserInteract, { passive: true, once: true });
    window.addEventListener('wheel', onUserInteract, { passive: true, once: true });
    window.addEventListener('touchmove', onUserInteract, { passive: true, once: true });
    window.addEventListener('keydown', onUserInteract, { passive: true, once: true });

    return () => {
      clearTimeout(heroTimer);
      clearTimeout(revealTimer);
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
      window.removeEventListener('scroll', onUserInteract);
      window.removeEventListener('wheel', onUserInteract);
      window.removeEventListener('touchmove', onUserInteract);
      window.removeEventListener('keydown', onUserInteract);
    };
  }, []);

  // Debounced rAF active-section tracker (eliminates rapid scroll jitter)
  useEffect(() => {
    if (!siteRevealed) return undefined;
    const sectionIds = Object.keys(KIP_ANCHORS);
    let ticking = false;

    const evaluate = () => {
      ticking = false;
      const midY = window.innerHeight * 0.45;
      let bestId = sectionIds[0];
      let bestDist = Infinity;

      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= midY && rect.bottom >= midY) {
          bestId = id;
          break;
        }
        const dist = Math.min(Math.abs(rect.top - midY), Math.abs(rect.bottom - midY));
        if (dist < bestDist) {
          bestDist = dist;
          bestId = id;
        }
      }
      setActiveStopId((prev) => (prev === bestId ? prev : bestId));
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(evaluate);
      }
    };

    evaluate();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [siteRevealed]);

  return (
    <div className={`landing-page-root ${isDark ? 'dark' : 'light'} min-h-screen bg-[var(--wl-bg)] text-[var(--wl-fg)]`}>
      <div className={`transition-all duration-700 ${siteRevealed ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <Navbar isDark={isDark} toggleTheme={toggleTheme} onOpenSection={scrollToSection} />
      </div>

      <main>
        <Hero heroMounted={heroMounted} />

        <div className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${siteRevealed ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          <MorningSection onBuddyReact={triggerMood} />
          <CareSection onBuddyReact={triggerMood} />
          <BuddyStageSection onSelectMood={triggerMood} />
          <PlansSection />
          <FAQSection />
        </div>
      </main>

      <div className={`transition-all duration-1000 ${siteRevealed ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <InteractiveFooter isDark={isDark} onOpenSection={scrollToSection} />
      </div>

      <Gliding3DKip
        activeStopId={activeStopId}
        isDark={isDark}
        visible={heroMounted}
        moodOverride={moodOverride}
        setMoodOverride={triggerMood}
        chatOpen={chatOpen}
        setChatOpen={setChatOpen}
        scrollToSection={scrollToSection}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}
