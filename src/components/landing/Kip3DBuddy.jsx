import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

function playMascotChime(kind = 'tap') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    if (kind === 'happy') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    } else if (kind === 'wink') {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.1);
    } else {
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(690, now + 0.12);
    }
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Interactive Three.js 3D Academic Mascot ("Kip").
 * Synchronous WebGL setup with immediate first-frame render, zero IntersectionObserver
 * pause traps, fast standard PBR materials, high-waving arms, blinking, and cursor follow.
 */
export default function Kip3DBuddy({
  isDark = false,
  mood = 'wave', // 'wave' | 'happy' | 'wink' | 'study' | 'spin' | 'idle'
  className = '',
  interactive = true,
  scale = 1,
  soundEnabled = true,
  onTap = null,
  ariaLabel = 'Kip 3D Academic Mascot'
}) {
  const containerRef = useRef(null);
  const moodRef = useRef(mood);
  const isDarkRef = useRef(isDark);
  const soundRef = useRef(soundEnabled);
  const onTapRef = useRef(onTap);
  const triggerBoostRef = useRef(null);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    onTapRef.current = onTap;
  }, [onTap]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    let domEl = null;
    let animId = 0;
    let resizeObs = null;
    let shadowTex = null;
    let handleWindowPointerMove = null;
    let handlePointerDown = null;
    let handleClick = null;
    let handleContextLost = null;
    let scene = null;

    const mountSvgFallback = () => {
      if (domEl && domEl.parentNode === container) container.removeChild(domEl);
      container.classList.add('flex', 'items-center', 'justify-center');
      const wrap = document.createElement('div');
      wrap.className = 'buddy-float flex flex-col items-center justify-center w-40 h-40 rounded-full bg-[#14532d]/15 border border-[#4ade80]/30';
      wrap.innerHTML = `<svg viewBox="0 0 120 120" class="w-28 h-28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="60" cy="88" rx="22" ry="18" fill="#14532d"/>
        <rect x="26" y="28" width="68" height="50" rx="24" fill="#f8fbf8" stroke="#14532d" stroke-width="3"/>
        <rect x="34" y="38" width="52" height="30" rx="14" fill="#06160c"/>
        <rect x="44" y="47" width="8" height="12" rx="4" fill="#4ade80"/>
        <rect x="68" y="47" width="8" height="12" rx="4" fill="#4ade80"/>
        <path d="M51 62 Q60 67 69 62" stroke="#4ade80" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="60" cy="18" r="5" fill="#4ade80"/>
        <line x1="60" y1="22" x2="60" y2="28" stroke="#14532d" stroke-width="3"/>
      </svg>`;
      wrap.dataset.kipFallback = '1';
      container.appendChild(wrap);
    };

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: 'high-performance'
      });
      if (!renderer || !renderer.getContext()) {
        throw new Error('No WebGL context');
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(0x000000, 0);
      renderer.setClearAlpha(0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      domEl = renderer.domElement;
      domEl.style.width = '100%';
      domEl.style.height = '100%';
      domEl.style.display = 'block';
      domEl.style.background = 'transparent';

      handleContextLost = (ev) => {
        ev.preventDefault();
        cancelAnimationFrame(animId);
        mountSvgFallback();
      };
      domEl.addEventListener('webglcontextlost', handleContextLost, false);

      scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.18, 5.8);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x14532d, 1.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(3.0, 4.6, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ade80, 1.45);
    rimLight.position.set(-4.0, 2.4, -3.2);
    scene.add(rimLight);

    const cobaltRimLight = new THREE.DirectionalLight(0x2563eb, 0.95);
    cobaltRimLight.position.set(3.6, 1.8, -2.8);
    scene.add(cobaltRimLight);

    const fillLight = new THREE.PointLight(0x86efac, 0.9, 14);
    fillLight.position.set(0, -1.5, 3.0);
    scene.add(fillLight);

    // Fast, reliable PBR materials (compile instantaneously on all GPUs)
    const shellMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xf8fbf8),
      roughness: 0.2,
      metalness: 0.08
    });

    const greenMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x14532d),
      roughness: 0.25,
      metalness: 0.18
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x22c55e),
      roughness: 0.28,
      metalness: 0.55
    });

    const visorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x06160c),
      roughness: 0.08,
      metalness: 0.22
    });

    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xa7f3d0),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 2.2,
      roughness: 0.12
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4ade80),
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.75
    });

    const sparkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x166534),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 1.3,
      roughness: 0.2
    });
    const cobaltSparkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x1d4ed8),
      emissive: new THREE.Color(0x3b82f6),
      emissiveIntensity: 1.35,
      roughness: 0.2
    });

    const syncThemePalette = () => {
      const dark = isDarkRef.current;
      if (dark) {
        shellMat.color.setHex(0xfafafa);
        greenMat.color.setHex(0x18181b);
        trimMat.color.setHex(0xbef264);
        eyeGlowMat.color.setHex(0xd9f99d);
        eyeGlowMat.emissive.setHex(0xbef264);
        eyeGlowMat.emissiveIntensity = 2.4;
        rimLight.color.setHex(0xbef264);
        rimLight.intensity = 1.85;
      } else {
        shellMat.color.setHex(0xffffff);
        greenMat.color.setHex(0x18181b);
        trimMat.color.setHex(0x65a30d);
        eyeGlowMat.color.setHex(0xbef264);
        eyeGlowMat.emissive.setHex(0x84cc16);
        eyeGlowMat.emissiveIntensity = 2.1;
        rimLight.color.setHex(0x84cc16);
        rimLight.intensity = 1.45;
      }
    };
    syncThemePalette();

    const rootGroup = new THREE.Group();
    rootGroup.scale.setScalar(scale);
    scene.add(rootGroup);

    const botGroup = new THREE.Group();
    rootGroup.add(botGroup);

    // Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.36, 12, 24), greenMat);
    torso.position.set(0, -0.58, 0);
    botGroup.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.052, 12, 36), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.22, 0);
    botGroup.add(collar);

    const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), eyeGlowMat);
    chestCore.rotation.x = Math.PI / 2;
    chestCore.position.set(0, -0.52, 0.43);
    botGroup.add(chestCore);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.34, 0);
    botGroup.add(headGroup);

    const headShellGeo = new THREE.SphereGeometry(0.75, 36, 28);
    headShellGeo.scale(1.12, 0.92, 0.95);
    headGroup.add(new THREE.Mesh(headShellGeo, shellMat));

    const hoodGeo = new THREE.SphereGeometry(0.775, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hoodGeo.scale(1.12, 0.92, 0.96);
    const hood = new THREE.Mesh(hoodGeo, greenMat);
    hood.rotation.x = -0.14;
    headGroup.add(hood);

    // Ears
    const earGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.15, 24);
    const earRingGeo = new THREE.TorusGeometry(0.19, 0.028, 10, 28);
    const leftEar = new THREE.Mesh(earGeo, greenMat);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.86, 0.02, 0);
    headGroup.add(leftEar);

    const leftEarRing = new THREE.Mesh(earRingGeo, trimMat);
    leftEarRing.rotation.y = Math.PI / 2;
    leftEarRing.position.set(-0.94, 0.02, 0);
    headGroup.add(leftEarRing);

    const rightEar = leftEar.clone();
    rightEar.position.set(0.86, 0.02, 0);
    headGroup.add(rightEar);

    const rightEarRing = leftEarRing.clone();
    rightEarRing.position.set(0.94, 0.02, 0);
    headGroup.add(rightEarRing);

    // Glossy Visor
    const visorGeo = new THREE.SphereGeometry(0.67, 32, 24);
    visorGeo.scale(1.06, 0.72, 0.7);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, -0.02, 0.34);
    headGroup.add(visor);

    // Eyes
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0, 0.03, 0.81);
    headGroup.add(eyeGroup);

    const eyeGeo = new THREE.CapsuleGeometry(0.072, 0.14, 10, 16);
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    leftEye.position.set(-0.22, 0, 0);
    eyeGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rightEye.position.set(0.22, 0, 0);
    eyeGroup.add(rightEye);

    const happyArcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.095, -0.02, 0),
      new THREE.Vector3(0, 0.08, 0.02),
      new THREE.Vector3(0.095, -0.02, 0)
    );
    const happyArcGeo = new THREE.TubeGeometry(happyArcCurve, 12, 0.028, 8, false);
    const leftHappyArc = new THREE.Mesh(happyArcGeo, eyeGlowMat);
    leftHappyArc.position.set(-0.22, 0.02, 0.01);
    leftHappyArc.visible = false;
    eyeGroup.add(leftHappyArc);

    const rightHappyArc = new THREE.Mesh(happyArcGeo, eyeGlowMat);
    rightHappyArc.position.set(0.22, 0.02, 0.01);
    rightHappyArc.visible = false;
    eyeGroup.add(rightHappyArc);

    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.14, -0.14, 0.79),
      new THREE.Vector3(0, -0.22, 0.82),
      new THREE.Vector3(0.14, -0.14, 0.79)
    );
    headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 14, 0.021, 8, false), eyeGlowMat));

    const cheekGeo = new THREE.SphereGeometry(0.045, 12, 12);
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.scale.set(1.4, 0.8, 0.5);
    leftCheek.position.set(-0.38, -0.09, 0.73);
    headGroup.add(leftCheek);

    const rightCheek = leftCheek.clone();
    rightCheek.position.set(0.38, -0.09, 0.73);
    headGroup.add(rightCheek);

    // Antenna
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.34, 14), greenMat);
    stem.position.set(0, 0.84, -0.04);
    headGroup.add(stem);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 18), eyeGlowMat);
    bulb.position.set(0, 1.04, -0.04);
    headGroup.add(bulb);

    // High-Waving Articulated Arms
    const armSegmentGeo = new THREE.CapsuleGeometry(0.105, 0.28, 10, 18);
    const palmGeo = new THREE.SphereGeometry(0.135, 16, 16);
    const cuffGeo = new THREE.TorusGeometry(0.11, 0.025, 8, 20);

    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(-0.66, -0.16, 0.08);
    const leftArmMesh = new THREE.Mesh(armSegmentGeo, shellMat);
    leftArmMesh.position.set(-0.04, -0.26, 0);
    const leftPalm = new THREE.Mesh(palmGeo, shellMat);
    leftPalm.position.set(-0.04, -0.46, 0);
    const leftCuff = new THREE.Mesh(cuffGeo, greenMat);
    leftCuff.rotation.x = Math.PI / 2;
    leftCuff.position.set(-0.04, -0.14, 0);
    leftShoulder.add(leftArmMesh, leftPalm, leftCuff);
    botGroup.add(leftShoulder);

    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(0.66, -0.16, 0.08);
    const rightArmMesh = new THREE.Mesh(armSegmentGeo, shellMat);
    rightArmMesh.position.set(0.04, -0.26, 0);
    const rightPalm = new THREE.Mesh(palmGeo, shellMat);
    rightPalm.position.set(0.04, -0.46, 0);
    const rightCuff = new THREE.Mesh(cuffGeo, greenMat);
    rightCuff.rotation.x = Math.PI / 2;
    rightCuff.position.set(0.04, -0.14, 0);
    rightShoulder.add(rightArmMesh, rightPalm, rightCuff);
    botGroup.add(rightShoulder);

    // Study Tablet
    const slateGroup = new THREE.Group();
    slateGroup.position.set(1.06, -0.22, 0.42);
    const slateBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.045), greenMat);
    const slateScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.52), eyeGlowMat);
    slateScreen.position.z = 0.025;
    slateGroup.add(slateBody, slateScreen);
    slateGroup.scale.setScalar(0.001);
    botGroup.add(slateGroup);

    // Orbiting Halo & Sparks
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.015, 10, 64), trimMat);
    haloRing.rotation.x = 1.24;
    haloRing.rotation.y = 0.18;
    rootGroup.add(haloRing);

    const sparkGroup = new THREE.Group();
    rootGroup.add(sparkGroup);
    const sparkMeshes = [];
    const sparkGeo = new THREE.SphereGeometry(0.058, 12, 12);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(sparkGeo, i === 1 ? cobaltSparkMat : sparkMat);
      sparkGroup.add(m);
      sparkMeshes.push(m);
    }

    // Shadow disc
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(20, 83, 45, 0.28)');
      grad.addColorStop(1, 'rgba(20, 83, 45, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 1.85),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.65, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.38, 0);
    rootGroup.add(shadowMesh);

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let pointerDownPos = null;
    let boostTimer = 0;
    let nextBlinkAt = 1.4;
    let doubleBlinkQueued = false;
    let lastWidth = 0;
    let lastHeight = 0;

    triggerBoostRef.current = () => {
      boostTimer = 1.35;
      if (soundRef.current) playMascotChime(moodRef.current);
    };

    handleWindowPointerMove = (e) => {
      if (!interactive) return;
      const nx = (e.clientX / (window.innerWidth || 1)) * 2 - 1;
      const ny = -(e.clientY / (window.innerHeight || 1)) * 2 + 1;
      pointerTarget.x = Math.max(-1, Math.min(1, nx));
      pointerTarget.y = Math.max(-1, Math.min(1, ny));
    };

    handlePointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    handleClick = (e) => {
      if (pointerDownPos && Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 12) {
        return;
      }
      boostTimer = 1.45;
      if (soundRef.current) playMascotChime(moodRef.current);
      if (onTapRef.current) onTapRef.current();
    };

    const updateRendererSize = () => {
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const w = Math.round(rect.width || container.clientWidth || 240);
      const h = Math.round(rect.height || container.clientHeight || 240);
      if (w < 4 || h < 4) return;
      if (Math.abs(w - lastWidth) < 2 && Math.abs(h - lastHeight) < 2) return;
      lastWidth = w;
      lastHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    resizeObs = new ResizeObserver(updateRendererSize);
    resizeObs.observe(container);
    updateRendererSize();

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('click', handleClick);

    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (document.hidden) return;
      if (lastWidth < 4 || lastHeight < 4) updateRendererSize();

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const currentMood = moodRef.current;
      syncThemePalette();

      if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
      const boostFactor = boostTimer > 0 ? Math.sin((boostTimer / 1.45) * Math.PI) : 0;

      const followRate = Math.min(1, dt * 4.5);
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * followRate;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * followRate;

      const happyHop = currentMood === 'happy' ? Math.abs(Math.sin(t * 4.6)) * 0.12 : 0;
      const hoverY = Math.sin(t * 1.7) * 0.075 + boostFactor * 0.2 + happyHop;
      botGroup.position.y = hoverY;
      shadowMesh.scale.setScalar(1 - hoverY * 0.35);
      shadowMesh.material.opacity = Math.max(0.25, 0.65 - hoverY * 0.5);

      const spinYaw = currentMood === 'spin' ? t * 1.85 : 0;
      botGroup.rotation.y = pointerCurrent.x * 0.15 + spinYaw;

      headGroup.rotation.y = pointerCurrent.x * 0.28;
      headGroup.rotation.x = -pointerCurrent.y * 0.16;
      headGroup.rotation.z = -pointerCurrent.x * 0.04;

      eyeGroup.position.x = pointerCurrent.x * 0.055;
      eyeGroup.position.y = 0.03 + pointerCurrent.y * 0.035;

      const isHappyArc = currentMood === 'happy';
      leftEye.visible = !isHappyArc;
      rightEye.visible = !isHappyArc;
      leftHappyArc.visible = isHappyArc;
      rightHappyArc.visible = isHappyArc;

      let eyeScaleY = 1;
      if (t >= nextBlinkAt) {
        const progress = (t - nextBlinkAt) / 0.18;
        if (progress < 1) {
          eyeScaleY = Math.max(0.05, Math.abs(Math.cos(progress * Math.PI)));
        } else if (doubleBlinkQueued) {
          doubleBlinkQueued = false;
          nextBlinkAt = t + 0.14;
        } else {
          doubleBlinkQueued = Math.random() < 0.35;
          nextBlinkAt = t + 2.2 + Math.random() * 1.5;
        }
      }

      const rightEyeScaleY = currentMood === 'wink' ? 0.12 : eyeScaleY;
      const openScale = boostFactor > 0.2 ? 1.12 : 1;
      leftEye.scale.set(openScale, eyeScaleY * openScale, 1);
      rightEye.scale.set(openScale, rightEyeScaleY * openScale, 1);

      const isRightWaveHigh =
        currentMood === 'wave' || currentMood === 'happy' || currentMood === 'wink' || currentMood === 'idle' || boostFactor > 0.05;
      if (isRightWaveHigh) {
        rightShoulder.rotation.z = 2.42 + Math.sin(t * 6.2) * 0.34;
        rightShoulder.rotation.x = -0.25;
      } else if (currentMood === 'study') {
        rightShoulder.rotation.z = 0.72 + Math.sin(t * 2.2) * 0.06;
        rightShoulder.rotation.x = -0.5;
      } else {
        rightShoulder.rotation.z = 0.25 + Math.sin(t * 2.0) * 0.08;
        rightShoulder.rotation.x = 0;
      }

      if (currentMood === 'happy' || boostFactor > 0.15) {
        leftShoulder.rotation.z = -2.35 - Math.sin(t * 6.2 + 0.6) * 0.32;
        leftShoulder.rotation.x = -0.25;
      } else {
        leftShoulder.rotation.z = -0.45 + Math.sin(t * 2.0 + 0.8) * 0.1;
        leftShoulder.rotation.x = -0.1;
      }

      const targetSlate = currentMood === 'study' ? 1 : 0.001;
      const curSlate = slateGroup.scale.x + (targetSlate - slateGroup.scale.x) * Math.min(1, dt * 7);
      slateGroup.scale.setScalar(curSlate);
      slateGroup.position.y = -0.2 + Math.sin(t * 2.2) * 0.05;
      slateGroup.rotation.y = -0.45 + Math.sin(t * 1.4) * 0.1;

      const orbitSpeed = 0.85 + boostFactor * 2.8;
      haloRing.rotation.z += dt * (0.25 + boostFactor * 1.2);
      haloRing.rotation.x = 1.24 + Math.sin(t * 0.8) * 0.05;

      sparkMeshes.forEach((m, idx) => {
        const angle = t * orbitSpeed + (idx * Math.PI * 2) / 3;
        const r = 1.36 + Math.sin(t * 1.8 + idx) * 0.06;
        m.position.set(Math.cos(angle) * r, Math.sin(angle * 1.2) * 0.34, Math.sin(angle) * r * 0.65);
        m.scale.setScalar(0.85 + Math.sin(t * 3.6 + idx) * 0.2 + boostFactor * 0.35);
      });

      renderer.clear();
      renderer.render(scene, camera);
    };

    // Draw initial frame immediately on mount and append only if WebGL render succeeds
    renderer.clear();
    renderer.render(scene, camera);
    container.appendChild(domEl);
    animate();
    } catch {
      mountSvgFallback();
    }

    return () => {
      cancelAnimationFrame(animId);
      if (resizeObs) resizeObs.disconnect();
      if (handleWindowPointerMove) window.removeEventListener('pointermove', handleWindowPointerMove);
      if (domEl && handlePointerDown) domEl.removeEventListener('pointerdown', handlePointerDown);
      if (domEl && handleClick) domEl.removeEventListener('click', handleClick);
      if (domEl && handleContextLost) domEl.removeEventListener('webglcontextlost', handleContextLost);

      if (scene) {
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((mat) => mat.dispose());
            else obj.material.dispose();
          }
        });
      }
      if (shadowTex) shadowTex.dispose();
      if (renderer) renderer.dispose();
      if (domEl && domEl.parentNode === container) {
        container.removeChild(domEl);
      }
      const fallbackEl = container.querySelector('[data-kip-fallback="1"]');
      if (fallbackEl) container.removeChild(fallbackEl);
    };
  }, [interactive, scale]);

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={() => triggerBoostRef.current?.()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerBoostRef.current?.();
          onTapRef.current?.();
        }
      }}
      className={`select-none cursor-pointer focus:outline-none ${className}`}
    />
  );
}
