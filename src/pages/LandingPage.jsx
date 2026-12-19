import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Sun,
  Moon,
  Phone,
  BookOpen,
  Sparkles,
  Send,
  X,
  Layers,
  CheckCircle2,
  Clock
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

// ── INTERACTIVE DRIFTING ASCII FIELD ──
const ASCII_CHARS = ' .·:-=+*#@';

function AsciiField({ hollow = 0.25, opacity = 0.78, isButtonHovered = false }) {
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

      for (let y = 0; y < height; y += 16) {
        const rowFade = Math.max(0, 1 - y / (0.95 * height));
        for (let x = 0; x < width; x += 14) {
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
            const baseAlpha = (0.1 + (finalCharIdx / ASCII_CHARS.length) * 0.3) * (isHoveredRef.current ? 0.45 : 1);
            const hoverAlpha = 0.22 * mouseInfluence * (isHoveredRef.current ? 0.2 : 1);
            const alpha = Math.min(0.75, baseAlpha + hoverAlpha);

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

// ── BAYER 4x4 FOOTER DOT WORDMARK WITH COLORFUL PIXELATED HOVER ──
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

// ── UNIFIED GLIDING 3D KIP ANCHORS ACROSS EVERY SECTION ──
const KIP_SECTION_ANCHORS = {
  hero: {
    id: 'hero',
    label: 'Hero',
    mood: 'wave',
    xVw: 62,
    yVh: 22,
    size: 310,
    side: 'right',
    greeting: "Hey! I'm Kip, waving right beside you. Tap me anytime if you want help finding something or trying a demo!"
  },
  morning: {
    id: 'morning',
    label: 'Morning check-in',
    mood: 'happy',
    xVw: 9,
    yVh: 54,
    size: 210,
    side: 'left',
    greeting: 'Welcome to Morning Check-in! Try tapping any student name on the right to see roll call work.'
  },
  care: {
    id: 'care',
    label: 'Gentle care',
    mood: 'study',
    xVw: 10,
    yVh: 19,
    size: 215,
    side: 'left',
    greeting: 'Notice the quiet space here? When someone dips below 75% attendance, we help faculty call home gently.'
  },
  'buddy-stage': {
    id: 'buddy-stage',
    label: '3D Studio',
    mood: 'wave',
    xVw: 11,
    yVh: 26,
    size: 295,
    side: 'left',
    greeting: 'Switch my pose right here or ask me to jump anywhere, switch dark mode, or open invite activation.'
  },
  week: {
    id: 'week',
    label: 'Your week',
    mood: 'study',
    xVw: 71,
    yVh: 16,
    size: 205,
    side: 'right',
    greeting: 'Four steady habits keep an entire week calm — schedule, roll call, study notes, and PDF reports.'
  },
  plans: {
    id: 'plans',
    label: 'Plans',
    mood: 'happy',
    xVw: 11,
    yVh: 52,
    size: 210,
    side: 'left',
    greeting: 'Starter Batch is free for your first 40 students — zero credit card or clutter.'
  },
  faq: {
    id: 'faq',
    label: 'Questions',
    mood: 'wave',
    xVw: 10,
    yVh: 50,
    size: 205,
    side: 'left',
    greeting: 'Have a question I did not cover here? Ask me right now!'
  }
};

// Helpful intent solver so Kip genuinely helps users navigate & understand IntelliX
function solveBuddyRequest(rawText, { scrollToSection, toggleTheme, navigate, setMoodOverride }) {
  const q = rawText.toLowerCase().trim();

  if (q.includes('dark') || q.includes('light') || q.includes('theme') || q.includes('night')) {
    toggleTheme();
    return {
      text: 'Done! I flipped the theme for you. You can switch between calm daytime white and evening pine anytime.',
      actions: []
    };
  }
  if (q.includes('sign in') || q.includes('login') || q.includes('dashboard')) {
    return {
      text: 'Ready to head inside? I can take you straight to Sign In or Invite Activation.',
      actions: [
        { label: 'Go to Sign in →', onClick: () => navigate('/login') },
        { label: 'Activate invite →', onClick: () => navigate('/activate') }
      ]
    };
  }
  if (q.includes('invite') || q.includes('join') || q.includes('activate') || q.includes('student') && q.includes('add')) {
    return {
      text: 'IntelliX uses invite-only onboarding for safety: Admins create a 6-character code, and students or teachers activate their password in one step.',
      actions: [{ label: 'Open Invite Activation →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('attendance') || q.includes('roll') || q.includes('morning')) {
    scrollToSection('morning');
    setMoodOverride('happy');
    return {
      text: 'Bringing you to Morning Check-in! Tap any student badge there to test Present, Late, and Away toggles.',
      actions: []
    };
  }
  if (q.includes('parent') || q.includes('call') || q.includes('care') || q.includes('pdf') || q.includes('report')) {
    scrollToSection('care');
    setMoodOverride('study');
    return {
      text: 'Admins and teachers get a Sub-75% watchlist with one-tap Parent Call logging and individual printable PDF reports — parents never need a separate password.',
      actions: []
    };
  }
  if (q.includes('price') || q.includes('free') || q.includes('plan') || q.includes('cost')) {
    scrollToSection('plans');
    setMoodOverride('happy');
    return {
      text: 'You can start completely free with Starter Batch (up to 40 students), or grow into Full Academy (₹1,999/mo) for unlimited batches & faculty.',
      actions: [{ label: 'Try Starter Free →', onClick: () => navigate('/activate') }]
    };
  }
  if (q.includes('faq') || q.includes('question') || q.includes('privacy') || q.includes('safe')) {
    scrollToSection('faq');
    return {
      text: 'Every batch, roll call, and note is isolated per institute, with read-only access for students and full audit trails for admins.',
      actions: []
    };
  }
  if (q.includes('spin') || q.includes('dance') || q.includes('wave')) {
    setMoodOverride(q.includes('spin') ? 'spin' : 'happy');
    return {
      text: "Waving high for you! Need me to take you to Attendance, Parent Care, Pricing, or Sign In?",
      actions: [
        { label: 'Roll Call', onClick: () => scrollToSection('morning') },
        { label: 'Plans', onClick: () => scrollToSection('plans') }
      ]
    };
  }

  return {
    text: `I can jump you to Morning Roll Call, Parent Care, Pricing, toggle Dark/Light theme, or explain invite codes & PDF reports. What would help most right now?`,
    actions: [
      { label: 'Roll Call Demo', onClick: () => scrollToSection('morning') },
      { label: 'Parent Care', onClick: () => scrollToSection('care') },
      { label: 'Activate Account →', onClick: () => navigate('/activate') }
    ]
  };
}

// ── GLOBAL GLIDING 3D BUDDY (NO ALWAYS-ON CORNER BOX; TAP BOT TO OPEN CHAT) ──
function Gliding3DKipCompanion({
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
  const prevStopRef = useRef(activeStopId);
  const [bankAngle, setBankAngle] = useState(0);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [messages, setMessages] = useState([
    {
      from: 'kip',
      text: KIP_SECTION_ANCHORS.hero.greeting,
      actions: []
    }
  ]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Subtle tilt when flying horizontally across the viewport
  useEffect(() => {
    const prev = KIP_SECTION_ANCHORS[prevStopRef.current];
    const next = KIP_SECTION_ANCHORS[activeStopId];
    if (prev && next && prev.id !== next.id) {
      const dx = next.xVw - prev.xVw;
      if (Math.abs(dx) > 5) {
        const tilt = dx > 0 ? -1 : 1;
        const t1 = setTimeout(() => setBankAngle(tilt), 0);
        const t2 = setTimeout(() => setBankAngle(0), 680);
        prevStopRef.current = activeStopId;
        return () => {
          clearTimeout(t1);
          clearTimeout(t2);
        };
      }
    }
    prevStopRef.current = activeStopId;
    return undefined;
  }, [activeStopId]);

  if (!visible) return null;

  const anchor = KIP_SECTION_ANCHORS[activeStopId] || KIP_SECTION_ANCHORS.hero;
  const activeMood = moodOverride || anchor.mood;
  const sizePx = isDesktop ? anchor.size : 126;

  // Position cleanly in open spaces on desktop; compact bottom-right on mobile
  const containerStyle = isDesktop
    ? {
        width: `${sizePx}px`,
        height: `${Math.round(sizePx * 1.08)}px`,
        transform: `translate3d(${anchor.xVw}vw, ${anchor.yVh}vh, 0)`,
        transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1), width 650ms ease, height 650ms ease'
      }
    : {
        width: `${sizePx}px`,
        height: `${Math.round(sizePx * 1.08)}px`,
        transform: 'translate3d(calc(100vw - 138px), calc(100vh - 148px), 0)',
        transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)'
      };

  const flipDrawerLeft = !isDesktop || anchor.side === 'right';

  const handleSend = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const response = solveBuddyRequest(clean, {
      scrollToSection,
      toggleTheme,
      navigate,
      setMoodOverride
    });
    setMessages((prev) => [
      ...prev.slice(-6),
      { from: 'user', text: clean, actions: [] },
      { from: 'kip', text: response.text, actions: response.actions }
    ]);
    setInput('');
  };

  const contextChips = [
    { label: 'How do students join?', text: 'How do invite codes work?' },
    { label: 'Go to Roll Call', text: 'Take me to morning attendance' },
    { label: 'Switch theme', text: 'Switch dark light theme' },
    { label: 'Parent reports', text: 'Tell me about parent calls and PDF' }
  ];

  return (
    <div
      style={containerStyle}
      className="fixed top-0 left-0 z-40 pointer-events-none will-change-transform"
    >
      {/* Interactive 3D WebGL Bot Buddy (ONLY visible element by default — ZERO box!) */}
      <div className="relative w-full h-full pointer-events-auto group">
        <Suspense fallback={null}>
          <Kip3DBuddy
            isDark={isDark}
            mood={activeMood}
            scale={1.0}
            bankAngle={bankAngle}
            onTap={() => setChatOpen((open) => !open)}
            className="w-full h-full"
          />
        </Suspense>

        {/* Minimal whisper label appears ONLY on hover when closed */}
        {!chatOpen && (
          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--wl-line)] bg-[var(--wl-bg)]/95 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-[var(--wl-fg)] shadow-sm cursor-pointer"
          >
            Tap Kip for help
          </button>
        )}

        {/* Helpful Chat Drawer — Opens ONLY when user taps the 3D bot */}
        {chatOpen && (
          <div
            role="dialog"
            aria-label="Kip Academic Helper"
            className={`absolute bottom-4 ${
              flipDrawerLeft ? 'right-[92%] mr-3' : 'left-[92%] ml-3'
            } w-[290px] sm:w-[340px] rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-bg)]/96 backdrop-blur-2xl p-4 shadow-[0_24px_60px_-15px_rgba(11,28,18,0.28)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)] z-50`}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--wl-line)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[var(--wl-accent)] animate-pulse" />
                <span className="text-xs font-semibold text-[var(--wl-fg)]">Kip · Guide</span>
                <span className="font-mono text-[10px] text-[var(--wl-accent)] bg-[var(--wl-accent-soft)] px-2 py-0.5 rounded-full">
                  {anchor.label}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="p-1 rounded-lg text-[var(--wl-faint)] hover:text-[var(--wl-fg)] hover:bg-[var(--wl-surface)] cursor-pointer"
                aria-label="Close Kip helper"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Helpful Chips */}
            <div className="flex flex-wrap gap-1.5 py-2.5 border-b border-[var(--wl-line)]">
              {contextChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => handleSend(chip.text)}
                  className="rounded-full border border-[var(--wl-line)] bg-[var(--wl-surface)] hover:border-[var(--wl-accent)] px-2.5 py-1 text-[11px] text-[var(--wl-fg)] transition-colors cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="py-3 space-y-2.5 max-h-[210px] overflow-y-auto no-scrollbar">
              {messages.map((m, i) => (
                <div key={i} className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`rounded-xl px-3 py-2 text-xs leading-relaxed max-w-[92%] ${
                      m.from === 'user'
                        ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] font-medium'
                        : 'bg-[var(--wl-surface)] border border-[var(--wl-line)] text-[var(--wl-fg)]'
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
                          className="rounded-lg bg-[var(--wl-accent-soft)] text-[var(--wl-accent)] px-2.5 py-1 text-[11px] font-semibold hover:brightness-95 transition cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Prompt Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend(input);
              }}
              className="flex items-center gap-1.5 pt-2.5 border-t border-[var(--wl-line)]"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Kip to help or jump..."
                className="flex-1 bg-[var(--wl-surface)] border border-[var(--wl-line)] rounded-xl px-3 py-2 text-xs text-[var(--wl-fg)] placeholder:text-[var(--wl-faint)] focus:outline-none focus:border-[var(--wl-accent)]"
              />
              <button
                type="submit"
                className="wl-btn wl-btn-primary h-8 px-3 text-xs"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

// ── NAVBAR ──
const Navbar = ({ isDark, toggleTheme, onOpenSection }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navClick = (e, id) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onOpenSection(id);
  };

  return (
    <header
      className={`sticky top-0 z-30 transition-all duration-300 backdrop-blur-xl ${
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
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Morning check-in
          </a>
          <a href="#care" onClick={(e) => navClick(e, 'care')} className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            Student care
          </a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
            3D Buddy
          </a>
          <a href="#faq" onClick={(e) => navClick(e, 'faq')} className="rounded-full px-3.5 py-1.5 text-[13px] text-[var(--wl-muted)] hover:text-[var(--wl-fg)] transition-colors">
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
            <button type="button" className="group wl-btn wl-btn-primary h-9 px-4 text-xs sm:text-[13px]">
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
          <a href="#morning" onClick={(e) => navClick(e, 'morning')} className="block py-2 text-sm text-[var(--wl-fg)]">
            Morning check-in
          </a>
          <a href="#care" onClick={(e) => navClick(e, 'care')} className="block py-2 text-sm text-[var(--wl-fg)]">
            Student care
          </a>
          <a href="#buddy-stage" onClick={(e) => navClick(e, 'buddy-stage')} className="block py-2 text-sm text-[var(--wl-fg)]">
            3D Buddy
          </a>
          <a href="#faq" onClick={(e) => navClick(e, 'faq')} className="block py-2 text-sm text-[var(--wl-fg)]">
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

// ── SECTION 1: HERO (Clean Editorial Stage reserving space for live 3D Kip on right) ──
const Hero = ({ heroMounted, siteRevealed, onOpenSection, onOpenChat }) => {
  const [buttonHovered, setButtonHovered] = useState(false);

  return (
    <section
      id="hero"
      className={`relative overflow-hidden transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        siteRevealed ? 'pt-14 pb-28 sm:pt-20 sm:pb-36' : 'min-h-[88vh] flex items-center py-20'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-0 size-full overflow-hidden z-0 transition-all duration-700 ${
          buttonHovered ? 'opacity-25 scale-[0.98]' : heroMounted ? 'opacity-78 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        <AsciiField hollow={0.28} opacity={buttonHovered ? 0.25 : 0.78} isButtonHovered={buttonHovered} />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
          <div
            className={`lg:col-span-6 text-center lg:text-left transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              heroMounted ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.98]'
            }`}
          >
            <h1 className="text-4xl sm:text-6xl lg:text-[68px] font-normal tracking-tight text-[var(--wl-fg)] leading-[1.06]">
              Teaching is personal.
              <br />
              <span className="text-[var(--wl-muted)]">Meet your </span>
              <span className="font-editorial-italic text-[var(--wl-accent)]">3D study buddy.</span>
            </h1>

            <p className="mt-6 text-sm sm:text-base md:text-lg text-[var(--wl-muted)] max-w-xl mx-auto lg:mx-0 leading-relaxed">
              Calm mornings for coaching classes. Take attendance in seconds, check in on students early, and keep every study note within arm&apos;s reach.
            </p>

            <div
              className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5"
              onMouseEnter={() => setButtonHovered(true)}
              onMouseLeave={() => setButtonHovered(false)}
            >
              <Link to="/activate" className="w-full sm:w-auto">
                <button type="button" className="w-full sm:w-auto group wl-btn wl-btn-primary h-11 px-6 text-[14px]">
                  <RollText icon={ArrowRight}>Start free</RollText>
                </button>
              </Link>
              <button
                type="button"
                onClick={() => onOpenSection('buddy-stage')}
                className="w-full sm:w-auto group wl-btn wl-btn-secondary h-11 px-6 text-[14px]"
              >
                <RollText>Walk with Kip</RollText>
              </button>
              <button
                type="button"
                onClick={onOpenChat}
                className="text-xs font-medium text-[var(--wl-accent)] hover:underline px-2 py-2 cursor-pointer"
              >
                Ask Kip directly
              </button>
            </div>

            <p className="mt-6 text-[11.5px] text-[var(--wl-faint)] inline-flex items-center justify-center lg:justify-start gap-2 flex-wrap">
              <span>Free starter batch</span>
              <span>·</span>
              <span>White & dark green calm</span>
              <span>·</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--wl-accent)] inline-flex items-center gap-1.5 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--wl-accent)]" />
                Powered by Cadence Labs
              </span>
            </p>
          </div>

          {/* Open Breathing Stage on Desktop where Gliding 3D Kip rests on Hero */}
          <div className="hidden lg:flex lg:col-span-6 h-[420px] items-end justify-center relative">
            <div
              aria-hidden="true"
              className="w-72 h-72 rounded-full blur-3xl opacity-20"
              style={{ background: 'radial-gradient(circle, var(--wl-accent) 0%, transparent 70%)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 2: LAYOUT 1 — LEFT STICKY STORY + RIGHT INTERACTIVE ROLL CALL ──
const MorningCheckinSection = ({ onBuddyReact }) => {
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
        onBuddyReact('happy');
        return { ...item, status: next };
      })
    );
  };

  const hereCount = roster.filter((r) => r.status !== 'Away').length;

  return (
    <section id="morning" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6 pb-20 lg:pb-44">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            01 · Morning check-in
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Roll call that takes
            <span className="font-editorial-italic text-[var(--wl-accent)]"> twenty seconds.</span>
          </h2>
          <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
            No paper registers passed down the row. Tap any student&apos;s name on the right and watch Kip cheer alongside you.
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-5 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--wl-line)] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--wl-fg)]">Physics — Morning Group</h3>
                <p className="text-xs text-[var(--wl-faint)] mt-0.5">Tap any student badge</p>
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

// ── SECTION 3: LAYOUT 2 — ASYMMETRIC OPEN SPACE & CARE NOTES ──
const StudentCareSection = ({ onBuddyReact }) => {
  const [noteSent, setNoteSent] = useState(false);

  return (
    <section id="care" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Open left columns where Kip perches while reading care story */}
          <div className="lg:col-start-5 lg:col-span-7 space-y-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
              02 · Gentle care
            </div>
            <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
              Spot quiet absences before exam week
              <span className="font-editorial-italic text-[var(--wl-accent)]"> surprises anyone.</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed max-w-xl">
              When someone slips below 75% attendance, your space softly flags them so teachers can call home early with warmth.
            </p>
          </div>
        </div>

        <div className="mt-16 sm:mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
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
                Missed Thursday and Saturday classes. Guardian Sanjay Mehta is one click away, with your call note saved cleanly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setNoteSent(true);
                onBuddyReact('wave');
              }}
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

          <div className="lg:col-span-5 lg:col-start-7 lg:mt-20">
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
                Students who missed class find today&apos;s notes waiting calmly in their batch folder — zero digging through chat threads.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 4: LAYOUT 3 — LIVE 3D STUDIO STAGE ──
const BUDDY_SCENES = [
  {
    id: 'wave',
    label: 'Wave high',
    mood: 'wave',
    prompt: 'Who needs a friendly check-in today?',
    answer: 'Aarav missed Tuesday and Thursday morning sessions, and Kabir is sitting at 64%. Tap Kip anytime to jump straight to his parent notes.'
  },
  {
    id: 'study',
    label: 'Study tablet',
    mood: 'study',
    prompt: 'Summarize today’s classes and handouts',
    answer: 'Physics wrapped Wave Optics with 19 of 21 students present. Dr. Ray uploaded the Organic Chemistry formula sheet right into Batch B.'
  },
  {
    id: 'happy',
    label: 'Both hands up!',
    mood: 'happy',
    prompt: 'Draft a warm note to Riya’s parents',
    answer: '“Hi Mrs. Sen — Riya was bright and focused in Physics today, and today’s formula summary is already waiting in her study folder!”'
  },
  {
    id: 'spin',
    label: 'Spin 360°',
    mood: 'spin',
    prompt: 'How do new students join safely?',
    answer: 'Admins generate a simple 6-letter invite code. Students enter it once, pick a password, and land straight in their own batch.'
  }
];

const Buddy3DStageSection = ({ onSelectMood, onOpenChat }) => {
  const [selectedScene, setSelectedScene] = useState(BUDDY_SCENES[0]);

  const chooseScene = (scene) => {
    setSelectedScene(scene);
    onSelectMood(scene.mood);
  };

  return (
    <section id="buddy-stage" className="py-28 sm:py-40 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl space-y-4 mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>03 · Live 3D Studio</span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Control Kip live. Tap him whenever
            <span className="font-editorial-italic text-[var(--wl-accent)]"> you want help.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Open Left Landing Pad where Gliding Kip arrives */}
          <div className="lg:col-span-5 flex flex-col items-center justify-end min-h-[280px] sm:min-h-[340px]">
            <div className="mt-auto flex flex-wrap justify-center gap-2 pt-52 lg:pt-60">
              {BUDDY_SCENES.map((scene) => {
                const active = selectedScene.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => chooseScene(scene)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-all cursor-pointer ${
                      active
                        ? 'bg-[var(--wl-accent)] text-white dark:text-[#052e16] border-transparent shadow-sm'
                        : 'border-[var(--wl-line)] bg-[var(--wl-bg)] text-[var(--wl-muted)] hover:border-[var(--wl-accent)]'
                    }`}
                  >
                    {scene.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onOpenChat}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold border border-[var(--wl-accent)] text-[var(--wl-accent)] hover:bg-[var(--wl-accent-soft)] transition-all cursor-pointer"
              >
                Open chat
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 lg:col-start-7 space-y-6">
            <div className="divide-y divide-[var(--wl-line)] border-t border-b border-[var(--wl-line)]">
              {BUDDY_SCENES.map((scene, idx) => {
                const active = selectedScene.id === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => chooseScene(scene)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <span className={`font-mono text-xs ${active ? 'text-[var(--wl-accent)] font-bold' : 'text-[var(--wl-faint)]'}`}>
                        0{idx + 1}
                      </span>
                      <span className={`text-sm sm:text-base transition-colors ${active ? 'text-[var(--wl-fg)] font-semibold' : 'text-[var(--wl-muted)] group-hover:text-[var(--wl-fg)]'}`}>
                        {scene.prompt}
                      </span>
                    </div>
                    <ArrowRight className={`w-4 h-4 shrink-0 transition-transform ${active ? 'text-[var(--wl-accent)] translate-x-0.5' : 'text-[var(--wl-faint)] opacity-50'}`} />
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-5 sm:p-6">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--wl-accent)] font-semibold mb-2">
                Kip · {selectedScene.label}
              </div>
              <p className="text-sm text-[var(--wl-fg)] leading-relaxed">
                {selectedScene.answer}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// ── SECTION 5: LAYOUT 4 — OPEN HORIZONTAL STEPPING STONES ──
const WeeklyRhythmSection = () => {
  const steps = [
    {
      num: '01',
      title: 'Calm daily schedule',
      text: 'See which batches meet today, who teaches, and which classroom is open.'
    },
    {
      num: '02',
      title: 'One-tap attendance',
      text: 'Mark who showed up, note late arrivals, and keep clean edit notes if anything changes.'
    },
    {
      num: '03',
      title: 'Notices & study folders',
      text: 'Post one clear batch announcement or PDF worksheet so students find it right away.'
    },
    {
      num: '04',
      title: 'Warm parent summaries',
      text: 'Download a clean one-page attendance dossier whenever a family checks in.'
    }
  ];

  return (
    <section id="week" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-xl space-y-4 mb-16 sm:mb-24">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            04 · Your week
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Everything in its quiet
            <span className="font-editorial-italic text-[var(--wl-accent)]"> place.</span>
          </h2>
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

// ── SECTION 6: LAYOUT 5 — QUIET EDITORIAL PLANS ──
const SimplePlansSection = () => {
  return (
    <section id="plans" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-5 space-y-5 pb-16 lg:pb-36">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            05 · Start calmly
          </div>
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12]">
            Begin with one batch.
            <br />
            <span className="font-editorial-italic text-[var(--wl-accent)]">Zero pressure.</span>
          </h2>
          <p className="text-sm sm:text-base text-[var(--wl-muted)] leading-relaxed">
            Try it with one morning class first. Grow only when your faculty asks for more rooms.
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-[var(--wl-line)] bg-[var(--wl-surface)] p-7 flex flex-col justify-between space-y-8">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[var(--wl-muted)]">Starter Batch</div>
              <div className="price-tag text-3xl sm:text-4xl">Free</div>
              <p className="text-xs text-[var(--wl-muted)] leading-relaxed">
                For solo faculty or your first study batch.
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
                For growing institutes with multiple batches & faculty.
              </p>
              <ul className="pt-3 space-y-2.5 text-xs text-[var(--wl-fg)]">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Unlimited batches & faculty</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[var(--wl-accent)]" /> Parent call log & watchlist</li>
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
      a: 'Only admins generate invite codes. Students enter their invite code on activation, pick a password, and land straight inside their batch.'
    },
    {
      q: 'Do parents need another login?',
      a: 'No extra login for parents to remember. Guardian contacts live cleanly on each student card so teachers can call or download a one-page PDF report anytime.'
    },
    {
      q: 'Can we switch between white and dark themes?',
      a: 'Yes! Crisp white with dark forest green is the default for daytime classes, and the moon toggle at the top shifts softly for late-night grading.'
    },
    {
      q: 'Is our batch and attendance history private?',
      a: 'Every student record, roll call, and edit log stays scoped strictly inside your institute.'
    }
  ];

  return (
    <section id="faq" className="py-24 sm:py-36 border-t border-[var(--wl-line)]">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        <div className="lg:col-span-4 space-y-4 pb-16 lg:pb-36">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--wl-accent)] font-semibold">
            06 · Honest answers
          </div>
          <h2 className="text-3xl sm:text-4xl font-normal text-[var(--wl-fg)] leading-[1.15]">
            Common questions, answered
            <span className="font-editorial-italic text-[var(--wl-accent)]"> plainly.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[var(--wl-muted)] leading-relaxed">
            Tap Kip anytime if you want him to walk you directly to a feature.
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

// ── FOOTER WITH COMMUNITY LINE ART + BAYER DOT WORDMARK ──
const InteractiveFooter = ({ isDark, onOpenSection }) => {
  return (
    <footer className="border-t border-[var(--wl-line)] bg-[var(--wl-bg)] pt-20 sm:pt-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Monochrome Educator & Student Community Line-Art Strip */}
        <div className="text-center space-y-6 pb-12 sm:pb-16 border-b border-[var(--wl-line)]">
          <h2 className="text-3xl sm:text-5xl font-normal text-[var(--wl-fg)] leading-[1.12] max-w-2xl mx-auto">
            Built for everyone who shows up
            <span className="font-editorial-italic text-[var(--wl-accent)]"> every morning.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[var(--wl-muted)] max-w-md mx-auto">
            Teachers, students, coordinators, and parents — walking calmly together.
          </p>
          <div className="w-full flex justify-center pt-4">
            <img
              src="/footer-crowd.webp"
              alt="IntelliX educator and student community"
              className={`w-full max-w-4xl object-contain transition-all duration-300 ${
                isDark ? 'opacity-85 invert' : 'opacity-95'
              }`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 py-14">
          <div className="md:col-span-5 space-y-3">
            <img
              src={isDark ? '/intellix-wordmark-white.png' : '/intellix-wordmark-black.png'}
              alt="IntelliX"
              className="h-6 w-auto object-contain"
            />
            <p className="text-xs text-[var(--wl-muted)] max-w-xs leading-relaxed">
              A warm 3D academic workspace for coaching classes, teachers, and students. Built by Cadence Labs.
            </p>
          </div>

          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            <div className="space-y-2.5">
              <h5 className="font-semibold text-[var(--wl-fg)]">Walkthrough</h5>
              <ul className="space-y-2 text-[var(--wl-muted)]">
                <li><a href="#morning" onClick={(e) => { e.preventDefault(); onOpenSection('morning'); }} className="hover:text-[var(--wl-accent)] transition-colors">Morning check-in</a></li>
                <li><a href="#care" onClick={(e) => { e.preventDefault(); onOpenSection('care'); }} className="hover:text-[var(--wl-accent)] transition-colors">Student care</a></li>
                <li><a href="#buddy-stage" onClick={(e) => { e.preventDefault(); onOpenSection('buddy-stage'); }} className="hover:text-[var(--wl-accent)] transition-colors">3D Buddy</a></li>
                <li><a href="#week" onClick={(e) => { e.preventDefault(); onOpenSection('week'); }} className="hover:text-[var(--wl-accent)] transition-colors">Weekly rhythm</a></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <h5 className="font-semibold text-[var(--wl-fg)]">Workspace</h5>
              <ul className="space-y-2 text-[var(--wl-muted)]">
                <li><Link to="/login" className="hover:text-[var(--wl-accent)] transition-colors">Sign in</Link></li>
                <li><Link to="/activate" className="hover:text-[var(--wl-accent)] transition-colors">Activate invite</Link></li>
                <li><a href="#plans" onClick={(e) => { e.preventDefault(); onOpenSection('plans'); }} className="hover:text-[var(--wl-accent)] transition-colors">Plans</a></li>
                <li><a href="#faq" onClick={(e) => { e.preventDefault(); onOpenSection('faq'); }} className="hover:text-[var(--wl-accent)] transition-colors">Questions</a></li>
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
          <span>Hover below for colorful pixel shimmer</span>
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
    moodTimerRef.current = setTimeout(() => {
      setMoodOverride(null);
    }, 3200);
  };

  const scrollToSection = (sectionId) => {
    setActiveStopId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const heroTimer = setTimeout(() => setHeroMounted(true), 60);
    const revealTimer = setTimeout(() => setSiteRevealed(true), 950);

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

  // Reliable active-section tracker (finds section closest to viewport center on scroll)
  useEffect(() => {
    if (!siteRevealed) return undefined;
    const sectionIds = Object.keys(KIP_SECTION_ANCHORS);

    const updateActiveFromScroll = () => {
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
      setActiveStopId(bestId);
    };

    updateActiveFromScroll();
    window.addEventListener('scroll', updateActiveFromScroll, { passive: true });
    window.addEventListener('resize', updateActiveFromScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActiveFromScroll);
      window.removeEventListener('resize', updateActiveFromScroll);
    };
  }, [siteRevealed]);

  return (
    <div className={`landing-page-root ${isDark ? 'dark' : 'light'} min-h-screen bg-[var(--wl-bg)] text-[var(--wl-fg)]`}>
      <div
        className={`transition-all duration-700 ease-out ${
          siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <Navbar isDark={isDark} toggleTheme={toggleTheme} onOpenSection={scrollToSection} />
      </div>

      <main>
        <Hero
          heroMounted={heroMounted}
          siteRevealed={siteRevealed}
          onOpenSection={scrollToSection}
          onOpenChat={() => setChatOpen(true)}
        />

        <div
          className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            siteRevealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'
          }`}
        >
          <MorningCheckinSection onBuddyReact={triggerMood} />
          <StudentCareSection onBuddyReact={triggerMood} />
          <Buddy3DStageSection
            onSelectMood={triggerMood}
            onOpenChat={() => setChatOpen(true)}
          />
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
        <InteractiveFooter isDark={isDark} onOpenSection={scrollToSection} />
      </div>

      {/* ONE Persistent Live 3D Kip Gliding Across Every Section; Tap Bot to Open Helpful Chat */}
      <Gliding3DKipCompanion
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
