import React, { useState, useEffect, useRef } from 'react';
import { motion as Motion } from 'framer-motion';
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
  VolumeX,
  Phone,
  BookOpen,
  ClipboardCheck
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
  const showFloatingBot = visible && activeStopId !== 'hero' && activeStopId !== 'buddy-stage';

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

// ── TYPING MASCOT SPEECH BUBBLE (Framer Interactive Mascot Style) ──
function TypedSpeechBubble({ text, className = '' }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    let i = 0;
    const id = setInterval(() => {
      i += 2;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 18);
    return () => clearInterval(id);
  }, [text]);

  return (
    <div
      className={`inline-block rounded-2xl rounded-bl-sm border border-[var(--wl-line)] bg-[var(--wl-bg)]/95 backdrop-blur-md px-4 py-2.5 text-xs sm:text-[13px] text-[var(--wl-fg)] shadow-[0_10px_28px_-10px_rgba(20,83,45,0.2)] max-w-[270px] text-left ${className}`}
    >
      <span>{shown}</span>
      {shown.length < text.length && (
        <span className="inline-block w-1.5 h-3.5 bg-[var(--wl-accent)] ml-1 align-middle animate-pulse" />
      )}
    </div>
  );
}

// ── HERO: FRAMER INTERACTIVE MASCOT SPLIT SHOWCASE (FITS 1366x750 CLEANLY) ──
const HERO_LINES = [
  "Hey! Move your cursor — I follow right along.",
  'Tap me anytime to hear a chime or ask a question!',
  'Ready to explore attendance & classroom tools?'
];

const Hero = ({ isDark, moodOverride, soundEnabled, setSoundEnabled, onTapMascot }) => {
  const [lineIdx, setLineIdx] = useState(0);

  const handleHeroTap = () => {
    setLineIdx((i) => (i + 1) % HERO_LINES.length);
    if (onTapMascot) onTapMascot();
  };

  return (
    <section
      id="hero"
      className="relative py-8 sm:py-12 px-4 sm:px-8 overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-0">
        <AsciiField opacity={0.35} />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl rounded-[40px] sm:rounded-[52px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)]/90 backdrop-blur-xl px-7 py-10 sm:px-14 sm:py-14 shadow-[0_24px_60px_-28px_rgba(11,28,18,0.14)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
          {/* Left Editorial Headline & Single Primary Action */}
          <div className="lg:col-span-6 text-center lg:text-left space-y-8">
            <h1 className="text-5xl sm:text-6xl lg:text-[74px] font-normal tracking-tight text-[var(--wl-fg)] leading-[1.03]">
              Academic clarity
              <br />
              <span className="text-[var(--wl-muted)]">for every </span>
              <span className="font-editorial-italic text-[var(--wl-accent)]">classroom.</span>
            </h1>

            <div className="flex items-center justify-center lg:justify-start gap-5">
              <Link to="/activate">
                <button type="button" className="group wl-btn wl-btn-primary h-12 px-8 rounded-full text-[15px]">
                  <RollText icon={ArrowRight}>Get started</RollText>
                </button>
              </Link>
              <Link to="/login" className="text-sm font-medium text-[var(--wl-muted)] hover:text-[var(--wl-fg)] px-2 py-2 transition-colors">
                Sign in
              </Link>
            </div>
          </div>

          {/* Right Framer-Style Glossy 3D Mascot Stage */}
          <div className="lg:col-span-6 relative overflow-hidden flex flex-col items-center justify-center rounded-[32px] bg-[var(--wl-bg)] border-[1.5px] border-[var(--wl-line)] py-6 px-4 min-h-[340px] sm:min-h-[390px] shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_18px_40px_-26px_rgba(29,78,216,0.16)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 -right-14 w-56 h-56 rounded-full opacity-55 blur-3xl"
              style={{ background: 'radial-gradient(circle, var(--wl-cobalt-soft) 0%, transparent 72%)' }}
            />
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label="Toggle mascot sound"
              className="absolute top-4 right-4 z-10 grid size-8 place-items-center rounded-full border-[1.5px] border-[var(--wl-line-strong)] bg-[var(--wl-surface)] text-[var(--wl-muted)] hover:text-[var(--wl-cobalt)] hover:border-[var(--wl-cobalt)] transition-colors cursor-pointer"
              title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <div className="mb-1">
              <TypedSpeechBubble text={HERO_LINES[lineIdx]} />
            </div>

            <div className="w-[240px] h-[240px] sm:w-[290px] sm:h-[290px]">
              <Kip3DBuddy
                isDark={isDark}
                mood={moodOverride || 'wave'}
                scale={1.08}
                soundEnabled={soundEnabled}
                onTap={handleHeroTap}
                className="w-full h-full"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SEPARATED CURVED SECTION 1: LIVE CLASSROOM ATTENDANCE ──
const MorningSection = ({ onBuddyReact }) => {
  const [roster, setRoster] = useState([
    { id: 1, name: 'Aarav Mehta', roll: 'JEE-A04', status: 'Present' },
    { id: 2, name: 'Riya Sen', roll: 'JEE-A09', status: 'Present' },
    { id: 3, name: 'Kabir Joshi', roll: 'JEE-A14', status: 'Late' },
    { id: 4, name: 'Ananya Nair', roll: 'JEE-A18', status: 'Absent' }
  ]);

  const cycleStatus = (id) => {
    const order = ['Present', 'Late', 'Absent'];
    setRoster((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        onBuddyReact('happy');
        return { ...item, status: next };
      })
    );
  };

  const presentCount = roster.filter((r) => r.status !== 'Absent').length;

  return (
    <section id="morning" className="py-16 sm:py-24 px-4 sm:px-8">
      <Motion.div
        {...sectionReveal}
        className="mx-auto max-w-6xl rounded-[38px] sm:rounded-[48px] bg-[var(--wl-surface)] border-[1.5px] border-[var(--wl-line)] px-6 py-14 sm:px-14 sm:py-20 shadow-[0_18px_50px_-30px_rgba(11,28,18,0.12)]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-5 space-y-6 pb-4 lg:pb-16">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--wl-cobalt-soft)] border border-[var(--wl-cobalt)]/25 px-3.5 py-1 text-xs font-semibold text-[var(--wl-cobalt)]">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Classroom Attendance</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.08]">
              Mark lecture roll call in
              <span className="font-editorial-italic text-[var(--wl-accent)]"> seconds.</span>
            </h2>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 rounded-[28px] bg-[var(--wl-bg)] border-[1.5px] border-[var(--wl-line)] p-6 sm:p-8 shadow-[0_20px_50px_-24px_rgba(20,83,45,0.14)]">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--wl-line)]">
              <div>
                <h3 className="text-base font-semibold text-[var(--wl-fg)]">Alpha JEE 2026 · Physics Lecture</h3>
                <p className="text-xs text-[var(--wl-faint)] mt-0.5">Tap any row to mark attendance</p>
              </div>
              <span className="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-[var(--wl-accent-soft)] text-[var(--wl-accent)]">
                {presentCount}/{roster.length} here
              </span>
            </div>

            <div className="space-y-2.5">
              {roster.map((stu) => {
                const badgeStyle =
                  stu.status === 'Present'
                    ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] border-transparent'
                    : stu.status === 'Late'
                      ? 'bg-[var(--wl-cobalt-soft)] text-[var(--wl-cobalt)] border-[var(--wl-cobalt)]/30'
                      : 'bg-transparent text-[var(--wl-faint)] border-[var(--wl-line)]';
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => cycleStatus(stu.id)}
                    className="w-full flex items-center justify-between rounded-2xl border-[1.5px] border-[var(--wl-line)] hover:border-[var(--wl-accent)]/60 px-4 py-3.5 transition-all text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-[var(--wl-fg)]">{stu.name}</div>
                      <div className="font-mono text-[11px] text-[var(--wl-faint)]">{stu.roll}</div>
                    </div>
                    <span className={`rounded-full border px-3.5 py-1 text-xs font-medium transition-colors ${badgeStyle}`}>
                      {stu.status}
                    </span>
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
              <img
                src="/assets/classroom/teacher_individual_guidance.png"
                alt="Teacher mentoring a student individually in class"
                className="w-full h-60 sm:h-72 object-cover rounded-[26px]"
              />
            </div>
            <div className="p-7 sm:p-9 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--wl-accent)]">
                  <Phone className="w-3.5 h-3.5" />
                  Low-Attendance Intervention
                </span>
                <span className="font-mono text-xs text-[var(--wl-muted)]">Sub-75% Watchlist</span>
              </div>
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
              <img
                src="/assets/classroom/classroom_teacher_whiteboard.png"
                alt="Faculty teaching at classroom whiteboard"
                className="w-full h-60 sm:h-72 object-cover rounded-[26px]"
              />
            </div>
            <div className="p-7 sm:p-9 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--wl-cobalt-soft)] border border-[var(--wl-cobalt)]/20 px-3 py-1 text-xs font-semibold text-[var(--wl-cobalt)]">
                  <BookOpen className="w-3.5 h-3.5" />
                  Batch Library & Notices
                </span>
                <span className="font-mono text-xs text-[var(--wl-muted)]">Role-Scoped Access</span>
              </div>
              <h3 className="text-2xl font-normal text-[var(--wl-fg)]">
                Lecture PDFs and batch notices in one library.
              </h3>
              <p className="text-sm text-[var(--wl-muted)] leading-relaxed">
                Teachers upload lecture handouts and formula sheets directly to their batch. Every enrolled student receives instant notifications and keeps calm catch-up access.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="rounded-full border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-bg)] px-3.5 py-1 text-xs text-[var(--wl-fg)]">
                  Batch Notices
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-bg)] px-3.5 py-1 text-xs text-[var(--wl-fg)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--wl-cobalt)]" />
                  Course PDFs
                </span>
                <span className="rounded-full border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-bg)] px-3.5 py-1 text-xs text-[var(--wl-fg)]">
                  Invite-Only Cohorts
                </span>
              </div>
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
          {/* Framer Mascot Speech Bubble + 3D Kip Showcase (no cluttered pill strips below) */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="mb-2">
              <div className="rounded-2xl rounded-bl-sm bg-white/12 border border-[#60a5fa]/30 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-[#e8f8ed] max-w-[290px] leading-relaxed">
                {selected.answer}
              </div>
            </div>
            <div className="w-[240px] h-[250px] sm:w-[290px] sm:h-[300px]">
              <Kip3DBuddy
                isDark={isDark}
                mood={moodOverride || selected.mood}
                scale={1.08}
                soundEnabled={soundEnabled}
                onTap={onTapMascot}
                className="w-full h-full"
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
  return (
    <section id="plans" className="py-16 sm:py-24 px-4 sm:px-8">
      <Motion.div
        {...sectionReveal}
        className="mx-auto max-w-6xl rounded-[38px] sm:rounded-[48px] border-[1.5px] border-[var(--wl-line)] bg-[var(--wl-surface)] px-6 py-14 sm:px-14 sm:py-20 shadow-[0_18px_50px_-30px_rgba(11,28,18,0.12)]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.08]">
              Start with one coaching
              <span className="font-editorial-italic text-[var(--wl-accent)]"> batch.</span>
            </h2>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-[28px] border-[1.5px] border-[var(--wl-line)] hover:border-[var(--wl-cobalt)] transition-colors bg-[var(--wl-bg)] p-7 flex flex-col justify-between space-y-7">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--wl-cobalt)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--wl-cobalt)]" />
                  Starter Batch
                </div>
                <div className="price-tag text-3xl sm:text-4xl">Free</div>
                <ul className="pt-3 space-y-2.5 text-xs text-[var(--wl-fg)]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Up to 40 students</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Lecture roll call & notices</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Batch study resources</li>
                </ul>
              </div>
              <Link to="/activate">
                <button type="button" className="w-full wl-btn wl-btn-secondary h-10 rounded-full text-xs">
                  Start free
                </button>
              </Link>
            </div>

            <div className="rounded-[28px] border-2 border-[var(--wl-accent)] bg-[var(--wl-bg)] p-7 flex flex-col justify-between space-y-7 shadow-[0_18px_40px_-20px_rgba(20,83,45,0.22)]">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[var(--wl-accent)]">Full Institute</div>
                <div className="price-tag text-3xl sm:text-4xl">₹1,999<span className="text-xs font-normal text-[var(--wl-faint)]"> / mo</span></div>
                <ul className="pt-3 space-y-2.5 text-xs text-[var(--wl-fg)]">
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Unlimited batches & teachers</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Parent call log & watchlist</li>
                  <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Student PDF reports & audit</li>
                </ul>
              </div>
              <Link to="/activate">
                <button type="button" className="w-full wl-btn wl-btn-primary h-10 rounded-full text-xs">
                  Get started
                </button>
              </Link>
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

        <div className="flex flex-wrap items-center justify-between gap-6 py-10 text-xs text-[var(--wl-muted)]">
          <img
            src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
            alt="IntelliX"
            className="h-5 w-auto object-contain"
          />
          <div className="flex flex-wrap items-center gap-6">
            <a href="#morning" onClick={(e) => { e.preventDefault(); onOpenSection('morning'); }} className="hover:text-[var(--wl-fg)]">Attendance</a>
            <a href="#academia" onClick={(e) => { e.preventDefault(); onOpenSection('academia'); }} className="hover:text-[var(--wl-fg)]">Classrooms</a>
            <a href="#buddy-stage" onClick={(e) => { e.preventDefault(); onOpenSection('buddy-stage'); }} className="hover:text-[var(--wl-fg)]">Mascot Studio</a>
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
        <Hero
          isDark={isDark}
          moodOverride={moodOverride}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          onTapMascot={() => setChatOpen((o) => !o)}
        />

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
        chatOpen={chatOpen}
        setChatOpen={setChatOpen}
        scrollToSection={scrollToSection}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}
