import React, { useState, useEffect, useRef } from 'react';
import { motion as Motion, useScroll, useTransform, useSpring } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Sun,
  Moon,
  Send,
  X,
  Layers,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import Kip3DBuddy from '../components/landing/Kip3DBuddy';
import './LandingPage.css';

const sectionReveal = {
  initial: { opacity: 1, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some', margin: '120px' },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] }
};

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

// ── SUBTLE DRIFTING ASCII FIELD (Hero Atmosphere) ──
const ASCII_CHARS = ' .·:-=+*';

function AsciiField({ opacity = 0.45 }) {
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
            ctx.fillStyle = getColor(0.08 + (charIndex / ASCII_CHARS.length) * 0.22);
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

    if (!prefersReducedMotion) animId = requestAnimationFrame(loop);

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

      if (logoImg.complete && logoImg.naturalWidth > 0) rasterize(logoImg);
      else {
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

    if (document.fonts?.ready) document.fonts.ready.then(setup);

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

// ── FLOATING SCROLL-FOLLOWING 3D MASCOT (shown between Hero and Mascot Studio) ──
const KIP_ANCHORS = {
  hero: { id: 'hero', label: 'Welcome', mood: 'wave', side: 'right' },
  morning: { id: 'morning', label: 'Roll call', mood: 'happy', side: 'left' },
  academia: { id: 'academia', label: 'Classrooms', mood: 'study', side: 'right' },
  'buddy-stage': { id: 'buddy-stage', label: 'Mascot Studio', mood: 'wave', side: 'left' },
  plans: { id: 'plans', label: 'Access', mood: 'wink', side: 'right' },
  faq: { id: 'faq', label: 'Questions', mood: 'wave', side: 'left' }
};

function solveBuddyRequest(rawText, { scrollToSection, toggleTheme, navigate, setMoodOverride }) {
  const q = rawText.toLowerCase().trim();

  if (q.includes('dark') || q.includes('light') || q.includes('theme') || q.includes('night')) {
    toggleTheme();
    return { text: 'Switched the color theme for you.', actions: [] };
  }
  if (q.includes('sign in') || q.includes('login') || q.includes('dashboard')) {
    return {
      text: 'Ready to head inside your institute dashboard?',
      actions: [
        { label: 'Sign in →', onClick: () => navigate('/login') },
        { label: 'Activate invite →', onClick: () => navigate('/activate') }
      ]
    };
  }
  if (q.includes('invite') || q.includes('join') || q.includes('activate')) {
    return {
      text: 'Admins generate a 6-character invite code for each student or teacher. Enter it once on activation to join your assigned batch.',
      actions: [{ label: 'Activate invite →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('attendance') || q.includes('roll') || q.includes('morning')) {
    scrollToSection('morning');
    setMoodOverride('happy');
    return { text: 'Look at Morning Roll Call — tap any student status to mark Present, Late, or Absent.', actions: [] };
  }
  if (q.includes('parent') || q.includes('call') || q.includes('classroom') || q.includes('pdf') || q.includes('notes')) {
    scrollToSection('academia');
    setMoodOverride('study');
    return {
      text: 'Students below 75% attendance show up on the watchlist with parent phone actions, call logs, and printable one-page PDF reports.',
      actions: []
    };
  }
  if (q.includes('price') || q.includes('free') || q.includes('plan')) {
    scrollToSection('plans');
    setMoodOverride('wink');
    return {
      text: 'Starter Batch is free up to 40 students. Institute tier supports unlimited batches, faculty, and PDF dossiers.',
      actions: [{ label: 'Get started →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('spin') || q.includes('wink') || q.includes('wave') || q.includes('hi')) {
    setMoodOverride(q.includes('spin') ? 'spin' : q.includes('wink') ? 'wink' : 'happy');
    return {
      text: 'Hello! Ask me to open Attendance, Classrooms, Plans, toggle theme, or explain student invite codes.',
      actions: []
    };
  }

  return {
    text: 'I can guide you to Morning Attendance, Classroom Care, Plans, toggle Dark/Light mode, or help you activate an invite code.',
    actions: [
      { label: 'Attendance', onClick: () => scrollToSection('morning') },
      { label: 'Classrooms', onClick: () => scrollToSection('academia') },
      { label: 'Sign in →', onClick: () => navigate('/login') }
    ]
  };
}

// ── GLOBAL GLIDING 3D KIP MASCOT (NO DEFAULT CORNER CHATBOX; TAP BOT TO OPEN) ──
function Gliding3DKip({
  activeStopId,
  isDark,
  visible,
  moodOverride,
  setMoodOverride,
  soundEnabled,
  setSoundEnabled,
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
    { from: 'kip', text: 'Hi! I am Kip, your academic mascot. Tap any topic below or ask me a question!', actions: [] }
  ]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const anchor = KIP_ANCHORS[activeStopId] || KIP_ANCHORS.morning;
  const activeMood = moodOverride || anchor.mood;
  const showFloatingBot = visible && activeStopId !== 'buddy-stage';

  // Safe viewport-bounded edge anchoring: glides smoothly left/right on wide screens without ever clipping
  const isLeftEdge = isDesktop && anchor.side === 'left' && !chatOpen;
  const transformStyle = isLeftEdge
    ? {
        transform: 'translate3d(24px, calc(100vh - 208px), 0)',
        transition: 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1)'
      }
    : {
        transform: isDesktop
          ? 'translate3d(calc(100vw - 208px), calc(100vh - 208px), 0)'
          : 'translate3d(calc(100vw - 140px), calc(100vh - 148px), 0)',
        transition: 'transform 850ms cubic-bezier(0.22, 1, 0.36, 1)'
      };

  const flipDrawerLeft = !isLeftEdge;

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

  if (!showFloatingBot && !chatOpen) return null;

  return (
    <div
      style={transformStyle}
      className="fixed top-0 left-0 z-40 w-[124px] h-[134px] lg:w-[184px] lg:h-[196px] pointer-events-none will-change-transform"
    >
      <div className="relative w-full h-full pointer-events-auto group">
        {showFloatingBot && (
          <Kip3DBuddy
            isDark={isDark}
            mood={activeMood}
            scale={1}
            soundEnabled={soundEnabled}
            onTap={() => setChatOpen((o) => !o)}
            className="w-full h-full"
          />
        )}

        {chatOpen && (
          <div
            role="dialog"
            aria-label="Kip Academic Helper"
            className={`absolute bottom-4 ${
              flipDrawerLeft ? 'right-[96%] mr-2' : 'left-[96%] ml-2'
            } w-[290px] sm:w-[320px] rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-bg)]/96 backdrop-blur-2xl p-4 shadow-2xl z-50`}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--wl-line)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--wl-accent)] animate-pulse" />
                <span className="text-xs font-semibold text-[var(--wl-fg)]">Kip · Academic Guide</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] cursor-pointer"
                  aria-label="Toggle mascot sound"
                  title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] cursor-pointer"
                  aria-label="Close Kip"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 py-2.5 border-b border-[var(--wl-line)]">
              {[
                { label: 'Roll call', text: 'Go to roll call' },
                { label: 'Parent alerts', text: 'Tell me about parent calls and PDF' },
                { label: 'Theme', text: 'Switch theme' },
                { label: 'Invite join', text: 'How do invite codes work?' }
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
                    className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed max-w-[92%] ${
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

// ── CURVED NAVBAR ──
const Navbar = ({ isDark, toggleTheme, onOpenSection }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navClick = (e, id) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onOpenSection(id);
  };

  return (
    <header className="sticky top-0 z-30 bg-[var(--wl-bg)]/90 backdrop-blur-xl border-b-[1.5px] border-[var(--wl-line)] rounded-b-3xl shadow-[0_8px_24px_-16px_rgba(11,28,18,0.14)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        <Link to="/" className="flex items-center shrink-0">
          <img
            src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
            alt="IntelliX"
            className="h-6 sm:h-7 w-auto object-contain"
          />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[var(--wl-muted)]">
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="hover:text-[var(--wl-fg)] transition-colors">
            Attendance
          </a>
          <a href="#academia" onClick={(e) => navClick(e, 'academia')} className="hover:text-[var(--wl-fg)] transition-colors">
            Classrooms
          </a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="hover:text-[var(--wl-fg)] transition-colors">
            Mascot Studio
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
            className="grid size-8 place-items-center rounded-xl border-[1.5px] border-[var(--wl-line-strong)] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] hover:border-[var(--wl-cobalt)] transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[var(--wl-accent)]" />}
          </button>

          <Link to="/login" className="hidden sm:inline-flex text-[13px] font-medium text-[var(--wl-muted)] hover:text-[var(--wl-fg)] px-2">
            Sign in
          </Link>

          <Link to="/activate">
            <button type="button" className="group wl-btn wl-btn-primary h-9 px-4 rounded-full text-xs sm:text-[13px]">
              <RollText icon={ArrowRight}>Get started</RollText>
            </button>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden grid size-8 place-items-center rounded-xl border border-[var(--wl-line)] text-[var(--wl-muted)]"
            aria-label="Open menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--wl-line)] bg-[var(--wl-bg)] px-6 py-4 space-y-3 text-sm rounded-b-3xl">
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="block text-[var(--wl-fg)]">Attendance</a>
          <a href="#academia" onClick={(e) => navClick(e, 'academia')} className="block text-[var(--wl-fg)]">Classrooms</a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="block text-[var(--wl-fg)]">Mascot Studio</a>
          <a href="#plans" onClick={(e) => navClick(e, 'plans')} className="block text-[var(--wl-fg)]">Plans</a>
          <Link to="/login" className="block pt-2 border-t border-[var(--wl-line)] text-[var(--wl-muted)]">Sign in</Link>
        </div>
      )}
    </header>
  );
};

// ── HERO: CENTERED EDITORIAL TEXT ABOVE EDGE-TO-EDGE PARALLAX CLASSROOM ──
const Hero = ({ isDark }) => {
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.45 });

  const imgScale = useTransform(smoothProgress, [0, 1], [1.0, 1.14]);
  const imgY = useTransform(smoothProgress, [0, 1], ['0%', '-10%']);
  const frameTiltX = useTransform(smoothProgress, [0, 0.55], [5.5, 0]);
  const topRadius = useTransform(smoothProgress, [0, 0.45], [38, 0]);
  const mistOpacity = useTransform(smoothProgress, [0, 0.4], [0.85, 0.15]);

  return (
    <section
      id="hero"
      ref={heroRef}
      className="relative pt-10 sm:pt-14 pb-0 overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[420px]">
        <AsciiField opacity={0.32} />
      </div>

      {/* Centered Headline + Actions */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center space-y-6 pb-8 sm:pb-12">
        <h1 className="text-4xl sm:text-6xl lg:text-[74px] font-normal tracking-tight text-[var(--wl-fg)] leading-[1.03]">
          Academic clarity
          <br />
          <span className="text-[var(--wl-muted)]">for every </span>
          <span className="font-editorial-italic text-[var(--wl-accent)]">classroom.</span>
        </h1>

        <div className="flex items-center justify-center gap-5 pt-1">
          <Link to="/activate">
            <button type="button" className="group wl-btn wl-btn-primary h-12 px-8 rounded-full text-[15px]">
              <RollText icon={ArrowRight}>Get started</RollText>
            </button>
          </Link>
          <Link
            to="/login"
            className="text-sm font-medium text-[var(--wl-muted)] hover:text-[var(--wl-cobalt)] px-2 py-2 transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>

      {/* Extreme Edge-to-Edge Full-Bleed Panoramic Classroom with Scroll Physics */}
      <div className="relative z-10 w-full" style={{ perspective: '1400px' }}>
        <Motion.div
          style={{
            rotateX: frameTiltX,
            borderTopLeftRadius: topRadius,
            borderTopRightRadius: topRadius,
            transformOrigin: 'center bottom'
          }}
          className="relative w-full overflow-hidden border-t-[1.5px] border-b-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] shadow-[0_-18px_50px_-28px_rgba(11,28,18,0.16)] will-change-transform"
        >
          <Motion.div
            aria-hidden="true"
            style={{ opacity: mistOpacity }}
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 sm:h-24 bg-gradient-to-b from-[var(--wl-bg)]/85 via-[var(--wl-bg)]/30 to-transparent"
          />
          <Motion.img
            src="/assets/classroom/hero-classroom.jpg"
            alt="Sunlit modern coaching lecture room with curved student desks and chalkboard"
            style={{ scale: imgScale, y: imgY }}
            className={`w-full h-[260px] sm:h-[380px] lg:h-[460px] object-cover object-center will-change-transform transition-[filter] duration-300 ${
              isDark ? 'brightness-[0.84] contrast-[1.06]' : ''
            }`}
          />
        </Motion.div>
      </div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 1: LIVE CLASSROOM ATTENDANCE ──
const BATCH_ROSTERS = {
  jee: {
    title: 'Alpha JEE 2026 · Physics',
    slot: '08:30 AM · Room 204',
    students: [
      { id: 1, name: 'Aarav Mehta', roll: 'JEE-A04', status: 'Present' },
      { id: 2, name: 'Riya Sen', roll: 'JEE-A09', status: 'Present' },
      { id: 3, name: 'Kabir Joshi', roll: 'JEE-A14', status: 'Late' },
      { id: 4, name: 'Ananya Nair', roll: 'JEE-A18', status: 'Absent' }
    ]
  },
  neet: {
    title: 'Beta NEET 2026 · Biology',
    slot: '10:15 AM · Lab B',
    students: [
      { id: 5, name: 'Diya Kapoor', roll: 'MED-B02', status: 'Present' },
      { id: 6, name: 'Vihaan Rao', roll: 'MED-B07', status: 'Present' },
      { id: 7, name: 'Sana Verma', roll: 'MED-B11', status: 'Present' },
      { id: 8, name: 'Rohan Iyer', roll: 'MED-B19', status: 'Late' }
    ]
  }
};

const MorningSection = ({ onBuddyReact }) => {
  const [batchKey, setBatchKey] = useState('jee');
  const [rosters, setRosters] = useState({
    jee: BATCH_ROSTERS.jee.students,
    neet: BATCH_ROSTERS.neet.students
  });
  const [lastUpdated, setLastUpdated] = useState('Tap any status to record live');

  const activeBatch = BATCH_ROSTERS[batchKey];
  const roster = rosters[batchKey];

  const setStudentStatus = (id, name, nextStatus) => {
    setRosters((prev) => ({
      ...prev,
      [batchKey]: prev[batchKey].map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
    }));
    setLastUpdated(`Updated ${name} → ${nextStatus}`);
    onBuddyReact(nextStatus === 'Absent' ? 'wink' : 'happy');
  };

  const presentCount = roster.filter((r) => r.status === 'Present').length;
  const lateCount = roster.filter((r) => r.status === 'Late').length;
  const absentCount = roster.filter((r) => r.status === 'Absent').length;
  const total = roster.length || 1;
  const attendedPct = Math.round(((presentCount + lateCount) / total) * 100);

  return (
    <section id="morning" className="py-20 sm:py-28 px-4 sm:px-8">
      <Motion.div
        {...sectionReveal}
        className="mx-auto max-w-6xl rounded-[38px] sm:rounded-[48px] bg-[var(--wl-surface)] border-[1.5px] border-[var(--wl-line)] px-6 py-14 sm:px-14 sm:py-20 shadow-[0_18px_50px_-30px_rgba(11,28,18,0.12)]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-5 space-y-7">
            <div className="space-y-4">
              <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.08]">
                Mark lecture roll call in
                <span className="font-editorial-italic text-[var(--wl-accent)]"> seconds.</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed max-w-md">
                Every lecture opens a fast register. Faculty toggle attendance per student while audit logs and parent alerts stay synced automatically.
              </p>
            </div>

            {/* Live Attendance Breakdown Meter (Zero Pillboxes) */}
            <div className="pt-4 border-t border-[var(--wl-line)] space-y-3 max-w-md">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-[var(--wl-fg)]">Live Session Rate</span>
                <span className="font-mono text-xl font-bold text-[var(--wl-accent)]">{attendedPct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--wl-surface-2)] overflow-hidden flex">
                <div
                  className="h-full bg-[var(--wl-accent)] transition-all duration-300"
                  style={{ width: `${(presentCount / total) * 100}%` }}
                />
                <div
                  className="h-full bg-[var(--wl-cobalt)] transition-all duration-300"
                  style={{ width: `${(lateCount / total) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--wl-muted)]">
                <span>{presentCount} Present</span>
                <span className="text-[var(--wl-cobalt)]">{lateCount} Late</span>
                <span>{absentCount} Absent</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 rounded-[28px] bg-[var(--wl-bg)] border-[1.5px] border-[var(--wl-line)] p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(20,83,45,0.14)]">
            {/* Batch Switcher Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--wl-line)]">
              <div>
                <h3 className="text-base font-semibold text-[var(--wl-fg)]">{activeBatch.title}</h3>
                <p className="font-mono text-[11px] text-[var(--wl-faint)] mt-0.5">{activeBatch.slot}</p>
              </div>
              <div className="inline-flex rounded-xl border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] p-0.5">
                {['jee', 'neet'].map((key) => {
                  const active = batchKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBatchKey(key)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16]'
                          : 'text-[var(--wl-muted)] hover:text-[var(--wl-fg)]'
                      }`}
                    >
                      {key === 'jee' ? 'JEE' : 'NEET'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              {roster.map((stu) => (
                <div
                  key={stu.id}
                  className="w-full flex items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)]/70 px-4 py-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--wl-fg)] truncate">{stu.name}</div>
                    <div className="font-mono text-[11px] text-[var(--wl-faint)]">{stu.roll}</div>
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--wl-line)] bg-[var(--wl-bg)] p-1 shrink-0">
                    {['Present', 'Late', 'Absent'].map((statusOpt) => {
                      const active = stu.status === statusOpt;
                      const activeClass =
                        statusOpt === 'Present'
                          ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16]'
                          : statusOpt === 'Late'
                            ? 'bg-[var(--wl-cobalt)] text-white'
                            : 'bg-[var(--wl-fg)] text-[var(--wl-bg)]';
                      return (
                        <button
                          key={statusOpt}
                          type="button"
                          onClick={() => setStudentStatus(stu.id, stu.name, statusOpt)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                            active ? activeClass : 'text-[var(--wl-muted)] hover:text-[var(--wl-fg)]'
                          }`}
                        >
                          {statusOpt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--wl-line)] flex items-center justify-between text-[11px] font-mono text-[var(--wl-faint)]">
              <span>{lastUpdated}</span>
              <span>Audit Ready</span>
            </div>
          </div>
        </div>
      </Motion.div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 2: REAL CLASSROOMS & ACADEMIC CARE ──
const AcademiaShowcaseSection = ({ onBuddyReact }) => {
  const [callLogged, setCallLogged] = useState(false);

  return (
    <section id="academia" className="py-16 sm:py-28 px-4 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-12 sm:space-y-16">
        <Motion.div {...sectionReveal} className="max-w-2xl">
          <h2 className="text-3xl sm:text-5xl lg:text-[56px] font-normal text-[var(--wl-fg)] leading-[1.06]">
            Designed around real coaching
            <span className="font-editorial-italic text-[var(--wl-accent)]"> classrooms.</span>
          </h2>
        </Motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Card 1: Parent Mentorship & Low-Attendance Care */}
          <Motion.div
            initial={{ opacity: 1, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some', margin: '120px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 rounded-[34px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] overflow-hidden flex flex-col justify-between shadow-[0_16px_44px_-28px_rgba(11,28,18,0.12)]"
          >
            <div className="p-4 pb-0">
              <div className="overflow-hidden rounded-[26px]">
                <img
                  src="/assets/classroom/study-lounge-3d.jpg"
                  alt="Warm sunlit coaching study table with laptop, notebooks, and study booths"
                  className="w-full h-60 sm:h-72 object-cover scale-[1.06] object-center"
                />
              </div>
            </div>
            <div className="p-7 sm:p-9 space-y-5">
              <h3 className="text-2xl font-normal text-[var(--wl-fg)]">
                Guide students back on track early.
              </h3>
              <p className="text-sm text-[var(--wl-muted)] leading-relaxed">
                When a student drops below 75%, faculty see guardian phone details immediately, log follow-up calls, and download printable attendance reports.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCallLogged(true);
                  onBuddyReact('wave');
                }}
                className="wl-btn wl-btn-secondary h-10 px-5 rounded-full text-xs font-medium"
              >
                {callLogged ? 'Parent check-in logged' : 'Try logging a parent check-in'}
              </button>
            </div>
          </Motion.div>

          {/* Card 2: Unified Classroom Materials & Batch Notices */}
          <Motion.div
            initial={{ opacity: 1, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some', margin: '120px' }}
            transition={{ duration: 0.65, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 rounded-[34px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] overflow-hidden flex flex-col justify-between shadow-[0_16px_44px_-28px_rgba(11,28,18,0.12)]"
          >
            <div className="p-4 pb-0">
              <div className="overflow-hidden rounded-[26px]">
                <img
                  src="/assets/classroom/batch-lecture-3d.jpg"
                  alt="Warm sunlit coaching lecture room with notice board, whiteboard notes, and study binders"
                  className="w-full h-60 sm:h-72 object-cover scale-[1.06] object-center"
                />
              </div>
            </div>
            <div className="p-7 sm:p-9 space-y-5">
              <h3 className="text-2xl font-normal text-[var(--wl-fg)]">
                Lecture PDFs and batch notices in one library.
              </h3>
              <p className="text-sm text-[var(--wl-muted)] leading-relaxed">
                Teachers upload lecture handouts and formula sheets directly to their batch. Every enrolled student receives instant notifications and keeps calm catch-up access.
              </p>
              <Link to="/activate" className="inline-block">
                <button
                  type="button"
                  className="wl-btn wl-btn-secondary h-10 px-5 rounded-full text-xs font-medium hover:border-[var(--wl-cobalt)]"
                >
                  Open batch library
                </button>
              </Link>
            </div>
          </Motion.div>
        </div>
      </div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 3: INTERACTIVE 3D MASCOT STUDIO ──
const BUDDY_SCENES = [
  {
    id: 'wave',
    label: 'Wave',
    mood: 'wave',
    prompt: 'How do faculty track daily attendance?',
    answer: 'Each scheduled lecture gets a live roll-call sheet. Teachers mark Present, Late, or Absent with full edit traceability.'
  },
  {
    id: 'happy',
    label: 'Happy',
    mood: 'happy',
    prompt: 'How do parents receive updates?',
    answer: 'No extra parent login needed — coordinator call logs and individual ReportLab PDF attendance reports export in one click.'
  },
  {
    id: 'wink',
    label: 'Wink',
    mood: 'wink',
    prompt: 'How do students join batches safely?',
    answer: 'Public self-signup is blocked. Admins generate single-use invite codes that link students straight into their enrolled batch.'
  },
  {
    id: 'study',
    label: 'Study',
    mood: 'study',
    prompt: 'Where are study materials organized?',
    answer: 'Lecture PDFs, worksheets, and pinned notices are organized per batch and scoped cleanly to enrolled students.'
  },
  {
    id: 'spin',
    label: 'Spin 360°',
    mood: 'spin',
    prompt: 'What analytics does leadership see?',
    answer: 'Today’s completed sessions, batch attendance rates, sub-75% student watchlists, and the immutable admin activity log.'
  }
];

const BuddyStageSection = ({ isDark, moodOverride, onSelectMood, soundEnabled, onTapMascot }) => {
  const [selected, setSelected] = useState(BUDDY_SCENES[0]);

  const pick = (scene) => {
    setSelected(scene);
    onSelectMood(scene.mood);
  };

  return (
    <section id="buddy-stage" className="py-16 sm:py-24 px-4 sm:px-8">
      <Motion.div
        {...sectionReveal}
        className="mx-auto max-w-6xl rounded-[40px] sm:rounded-[52px] bg-[#0e2e1a] dark:bg-[#0d1f14] text-[#f4faf5] px-6 py-14 sm:px-14 sm:py-20 border border-[#1d4c2f]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Framer Mascot Speech Bubble + 3D Kip Studio Stage */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="mb-3">
              <div className="rounded-2xl rounded-bl-sm bg-white/12 border border-[#60a5fa]/30 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-[#e8f8ed] max-w-[290px] leading-relaxed">
                {selected.answer}
              </div>
            </div>
            <div className="relative flex items-center justify-center w-[250px] h-[250px] sm:w-[300px] sm:h-[300px] rounded-full bg-[radial-gradient(circle_at_center,rgba(74,222,128,0.16)_0%,rgba(59,130,246,0.08)_46%,transparent_74%)] border border-white/10">
              <Kip3DBuddy
                isDark={isDark}
                mood={moodOverride || selected.mood}
                scale={1.08}
                soundEnabled={soundEnabled}
                onTap={onTapMascot}
                className="w-full h-full bg-transparent"
              />
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 space-y-8">
            <h2 className="text-3xl sm:text-5xl font-normal text-white leading-[1.08]">
              Interactive 3D academic
              <span className="font-editorial-italic text-[#86efac]"> companion.</span>
            </h2>

            <div className="space-y-2.5">
              {BUDDY_SCENES.map((scene) => {
                const active = selected.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => pick(scene)}
                    className={`w-full rounded-2xl px-4 py-3.5 flex items-center justify-between text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-white/14 border border-[#86efac]/50 text-white'
                        : 'bg-white/5 border border-white/10 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-sm sm:text-base">{scene.prompt}</span>
                    <ArrowRight className={`w-4 h-4 shrink-0 ${active ? 'text-[#86efac]' : 'text-white/40'}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Motion.div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 4: ACCESS & PLANS ──
const PlansSection = () => {
  const guarantees = [
    {
      title: 'Invite-only student activation',
      detail: 'Admins issue 6-character codes so only enrolled students and assigned teachers enter.'
    },
    {
      title: 'Role-isolated operational views',
      detail: 'Dedicated dashboards for Admin, Faculty, and Students backed by Supabase RLS.'
    },
    {
      title: 'Exportable accountability',
      detail: 'Download formatted attendance dossiers for parents and track every edit in the audit log.'
    }
  ];

  return (
    <section id="plans" className="py-16 sm:py-24 px-4 sm:px-8">
      <Motion.div
        {...sectionReveal}
        className="mx-auto max-w-6xl rounded-[38px] sm:rounded-[48px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] px-6 py-14 sm:px-14 sm:py-20 shadow-[0_18px_50px_-30px_rgba(11,28,18,0.12)]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.08]">
                Start with one coaching
                <span className="font-editorial-italic text-[var(--wl-accent)]"> batch.</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
                Launch with a single cohort in minutes and expand to full multi-batch operations without changing systems.
              </p>
            </div>

            <div className="border-t border-[var(--wl-line)] divide-y divide-[var(--wl-line)]">
              {guarantees.map((item) => (
                <div key={item.title} className="py-4 space-y-1">
                  <div className="text-sm font-semibold text-[var(--wl-fg)]">{item.title}</div>
                  <p className="text-xs text-[var(--wl-muted)] leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-[28px] border-[1.5px] border-[var(--wl-line)] hover:border-[var(--wl-cobalt)] transition-colors bg-[var(--wl-bg)] p-7 flex flex-col justify-between space-y-7">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--wl-cobalt)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--wl-cobalt)]" />
                  Starter Batch
                </div>
                <div className="price-tag text-3xl sm:text-4xl">Free</div>
                <p className="text-xs text-[var(--wl-muted)]">Ideal for single-cohort pilots and new classrooms.</p>
                <ul className="pt-3 border-t border-[var(--wl-line)] space-y-2.5 text-xs text-[var(--wl-fg)]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Up to 40 active students</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Lecture roll call & notices</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Batch study resource library</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Invite-code onboarding</li>
                </ul>
              </div>
              <div className="space-y-2.5">
                <Link to="/activate" className="block">
                  <button type="button" className="w-full wl-btn wl-btn-secondary h-10 rounded-full text-xs">
                    Start free
                  </button>
                </Link>
                <div className="text-center font-mono text-[10px] text-[var(--wl-faint)]">No card required</div>
              </div>
            </div>

            <div className="rounded-[28px] border-2 border-[var(--wl-accent)] bg-[var(--wl-bg)] p-7 flex flex-col justify-between space-y-7 shadow-[0_18px_40px_-20px_rgba(20,83,45,0.22)]">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[var(--wl-accent)]">Full Institute</div>
                <div className="price-tag text-3xl sm:text-4xl">₹1,999<span className="text-xs font-normal text-[var(--wl-faint)]"> / mo</span></div>
                <p className="text-xs text-[var(--wl-muted)]">Complete academic command center for coaching teams.</p>
                <ul className="pt-3 border-t border-[var(--wl-line)] space-y-2.5 text-xs text-[var(--wl-fg)]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Unlimited batches & faculty</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Sub-75% parent watchlist & logs</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Student PDF reports & analytics</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)] shrink-0" /> Full immutable audit history</li>
                </ul>
              </div>
              <div className="space-y-2.5">
                <Link to="/activate" className="block">
                  <button type="button" className="w-full wl-btn wl-btn-primary h-10 rounded-full text-xs">
                    Get started
                  </button>
                </Link>
                <div className="text-center font-mono text-[10px] text-[var(--wl-faint)]">Includes all batches</div>
              </div>
            </div>
          </div>
        </div>
      </Motion.div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 5: QUESTIONS ──
const FAQSection = () => {
  const [openIdx, setOpenIdx] = useState(0);
  const faqs = [
    {
      q: 'How do students and teachers activate accounts?',
      a: 'Admins create an invite code inside the dashboard. New members enter that invite code, set their password, and automatically join their assigned batch.'
    },
    {
      q: 'Can parents see reports without creating an account?',
      a: 'Yes. Guardian phone contacts live on each student profile for direct follow-up calls, and teachers can generate individual attendance PDFs anytime.'
    },
    {
      q: 'Does it support both white daytime mode and dark mode?',
      a: 'Yes — crisp white with dark forest green is the default, and the moon toggle switches smoothly to pine dark mode.'
    }
  ];

  return (
    <section id="faq" className="py-16 sm:py-24 px-4 sm:px-8">
      <Motion.div {...sectionReveal} className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 pb-10 lg:pb-28">
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.08]">
            Common
            <span className="font-editorial-italic text-[var(--wl-accent)]"> questions.</span>
          </h2>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="rounded-[24px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] px-6 py-5"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-base sm:text-lg font-medium text-[var(--wl-fg)]">{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-[var(--wl-accent)] shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <p className="mt-3 text-sm text-[var(--wl-muted)] leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Motion.div>
    </section>
  );
};

// ── FOOTER WITH RESTORED LINE-ART COMMUNITY + BAYER DOT WORDMARK ──
const InteractiveFooter = ({ isDark, onOpenSection }) => {
  return (
    <footer className="border-t border-[var(--wl-line)] bg-[var(--wl-bg)] pt-20 sm:pt-28">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div className="text-center pb-14 border-b border-[var(--wl-line)]">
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 py-12 text-xs text-[var(--wl-muted)]">
          <div className="md:col-span-5 space-y-3">
            <img
              src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
              alt="IntelliX"
              className="h-5 w-auto object-contain"
            />
            <p className="max-w-xs leading-relaxed">
              Academic operations built for calm, accountable coaching institutes.
            </p>
            <div className="font-mono text-[11px] text-[var(--wl-faint)]">© IntelliX · Cadence Labs</div>
          </div>

          <div className="md:col-span-3 md:col-start-7 space-y-2.5">
            <div className="font-semibold text-[var(--wl-fg)]">Platform</div>
            <div className="flex flex-col space-y-2">
              <a href="#morning" onClick={(e) => { e.preventDefault(); onOpenSection('morning'); }} className="hover:text-[var(--wl-cobalt)] transition-colors">Attendance</a>
              <a href="#academia" onClick={(e) => { e.preventDefault(); onOpenSection('academia'); }} className="hover:text-[var(--wl-cobalt)] transition-colors">Classrooms</a>
              <a href="#buddy-stage" onClick={(e) => { e.preventDefault(); onOpenSection('buddy-stage'); }} className="hover:text-[var(--wl-cobalt)] transition-colors">Mascot Studio</a>
              <a href="#plans" onClick={(e) => { e.preventDefault(); onOpenSection('plans'); }} className="hover:text-[var(--wl-cobalt)] transition-colors">Plans</a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <div className="font-semibold text-[var(--wl-fg)]">Institute Access</div>
            <div className="flex flex-col space-y-2">
              <Link to="/login" className="hover:text-[var(--wl-cobalt)] transition-colors">Sign in</Link>
              <Link to="/activate" className="hover:text-[var(--wl-accent)] font-medium transition-colors">Activate invite code</Link>
              <a href="#faq" onClick={(e) => { e.preventDefault(); onOpenSection('faq'); }} className="hover:text-[var(--wl-cobalt)] transition-colors">Common questions</a>
            </div>
          </div>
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
  const [activeStopId, setActiveStopId] = useState('hero');
  const [moodOverride, setMoodOverride] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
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
    return () => {
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
    };
  }, []);

  useEffect(() => {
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
  }, []);

  return (
    <div className={`landing-page-root ${isDark ? 'dark' : 'light'} min-h-screen bg-[var(--wl-bg)] text-[var(--wl-fg)]`}>
      <Navbar isDark={isDark} toggleTheme={toggleTheme} onOpenSection={scrollToSection} />

      <main>
        <Hero isDark={isDark} />

        <MorningSection onBuddyReact={triggerMood} />
        <AcademiaShowcaseSection onBuddyReact={triggerMood} />
        <BuddyStageSection
          isDark={isDark}
          moodOverride={moodOverride}
          onSelectMood={triggerMood}
          soundEnabled={soundEnabled}
          onTapMascot={() => setChatOpen((o) => !o)}
        />
        <PlansSection />
        <FAQSection />
      </main>

      <InteractiveFooter isDark={isDark} onOpenSection={scrollToSection} />

      <Gliding3DKip
        activeStopId={activeStopId}
        isDark={isDark}
        visible={true}
        moodOverride={moodOverride}
        setMoodOverride={triggerMood}
        soundEnabled={soundEnabled}
        setSoundEnabled={setSoundEnabled}
        chatOpen={chatOpen}
        setChatOpen={setChatOpen}
        scrollToSection={scrollToSection}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}
