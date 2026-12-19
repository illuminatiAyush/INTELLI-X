import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** Subtle procedural Web Audio mascot chime (zero external audio files). */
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
 * Inspired by Framer Interactive Mascot: glossy ceramic & dark-forest-green geometry,
 * cursor-steady spring tracking, 5 animated expressions ('wave', 'happy', 'wink', 'study', 'spin'),
 * high waving arms, crisp eye blinks, floating tablet, and zero-flicker resize guards.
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
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch {
      container.classList.add('flex', 'items-center', 'justify-center');
      const badge = document.createElement('div');
      badge.className = 'w-20 h-20 rounded-full bg-[var(--wl-accent)] text-white flex items-center justify-center shadow-lg font-mono text-xs font-bold';
      badge.textContent = 'KIP';
      container.appendChild(badge);
      return () => {
        if (badge.parentNode === container) container.removeChild(badge);
      };
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.18, 5.8);

    // Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xf6fff8, 0x112a1c, 1.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.25);
    keyLight.position.set(3.0, 4.6, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ade80, 1.55);
    rimLight.position.set(-4.0, 2.4, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x86efac, 1.0, 14);
    fillLight.position.set(0, -1.5, 3.0);
    scene.add(fillLight);

    // PBR Materials
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xf8fbf8),
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.94,
      clearcoatRoughness: 0.1
    });

    const greenMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x14532d),
      roughness: 0.22,
      metalness: 0.16,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x22c55e),
      roughness: 0.25,
      metalness: 0.62
    });

    const visorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x06160c),
      roughness: 0.06,
      metalness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03
    });

    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xa7f3d0),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 2.35,
      roughness: 0.1
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4ade80),
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.72
    });

    const sparkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x166534),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 1.35,
      roughness: 0.2
    });

    const syncThemePalette = () => {
      const dark = isDarkRef.current;
      if (dark) {
        shellMat.color.setHex(0xecfdf5);
        greenMat.color.setHex(0x15803d);
        eyeGlowMat.color.setHex(0xbef264);
        eyeGlowMat.emissive.setHex(0x86efac);
        eyeGlowMat.emissiveIntensity = 2.65;
        rimLight.intensity = 1.95;
      } else {
        shellMat.color.setHex(0xfafcfa);
        greenMat.color.setHex(0x14532d);
        eyeGlowMat.color.setHex(0xa7f3d0);
        eyeGlowMat.emissive.setHex(0x4ade80);
        eyeGlowMat.emissiveIntensity = 2.25;
        rimLight.intensity = 1.5;
      }
    };
    syncThemePalette();

    const rootGroup = new THREE.Group();
    rootGroup.scale.setScalar(scale);
    scene.add(rootGroup);

    const botGroup = new THREE.Group();
    rootGroup.add(botGroup);

    // Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.36, 16, 32), greenMat);
    torso.position.set(0, -0.58, 0);
    botGroup.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.052, 16, 48), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.22, 0);
    botGroup.add(collar);

    const chestCore = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 24), eyeGlowMat);
    chestCore.rotation.x = Math.PI / 2;
    chestCore.position.set(0, -0.52, 0.43);
    botGroup.add(chestCore);

    // Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.34, 0);
    botGroup.add(headGroup);

    const headShellGeo = new THREE.SphereGeometry(0.75, 48, 36);
    headShellGeo.scale(1.12, 0.92, 0.95);
    headGroup.add(new THREE.Mesh(headShellGeo, shellMat));

    const hoodGeo = new THREE.SphereGeometry(0.775, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hoodGeo.scale(1.12, 0.92, 0.96);
    const hood = new THREE.Mesh(hoodGeo, greenMat);
    hood.rotation.x = -0.14;
    headGroup.add(hood);

    // Ears
    const earGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.15, 28);
    const earRingGeo = new THREE.TorusGeometry(0.19, 0.028, 12, 32);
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
    const visorGeo = new THREE.SphereGeometry(0.67, 40, 28);
    visorGeo.scale(1.06, 0.72, 0.7);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, -0.02, 0.34);
    headGroup.add(visor);

    // Expressive Eye Group
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0, 0.03, 0.81);
    headGroup.add(eyeGroup);

    const eyeGeo = new THREE.CapsuleGeometry(0.072, 0.14, 12, 20);
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    leftEye.position.set(-0.22, 0, 0);
    eyeGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rightEye.position.set(0.22, 0, 0);
    eyeGroup.add(rightEye);

    // Happy Crescent Arc Eyes (for 'happy' expression)
    const happyArcCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.095, -0.02, 0),
      new THREE.Vector3(0, 0.08, 0.02),
      new THREE.Vector3(0.095, -0.02, 0)
    );
    const happyArcGeo = new THREE.TubeGeometry(happyArcCurve, 14, 0.028, 8, false);
    const leftHappyArc = new THREE.Mesh(happyArcGeo, eyeGlowMat);
    leftHappyArc.position.set(-0.22, 0.02, 0.01);
    leftHappyArc.visible = false;
    eyeGroup.add(leftHappyArc);

    const rightHappyArc = new THREE.Mesh(happyArcGeo, eyeGlowMat);
    rightHappyArc.position.set(0.22, 0.02, 0.01);
    rightHappyArc.visible = false;
    eyeGroup.add(rightHappyArc);

    // Smile
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.14, -0.14, 0.79),
      new THREE.Vector3(0, -0.22, 0.82),
      new THREE.Vector3(0.14, -0.14, 0.79)
    );
    headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 16, 0.021, 8, false), eyeGlowMat));

    const cheekGeo = new THREE.SphereGeometry(0.045, 16, 16);
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.scale.set(1.4, 0.8, 0.5);
    leftCheek.position.set(-0.38, -0.09, 0.73);
    headGroup.add(leftCheek);

    const rightCheek = leftCheek.clone();
    rightCheek.position.set(0.38, -0.09, 0.73);
    headGroup.add(rightCheek);

    // Antenna
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.34, 16), greenMat);
    stem.position.set(0, 0.84, -0.04);
    headGroup.add(stem);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 24), eyeGlowMat);
    bulb.position.set(0, 1.04, -0.04);
    headGroup.add(bulb);

    // Articulated High-Waving Arms
    const armSegmentGeo = new THREE.CapsuleGeometry(0.105, 0.28, 14, 24);
    const palmGeo = new THREE.SphereGeometry(0.135, 20, 20);
    const cuffGeo = new THREE.TorusGeometry(0.11, 0.025, 10, 24);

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

    // Floating Study Tablet
    const slateGroup = new THREE.Group();
    slateGroup.position.set(1.06, -0.22, 0.42);
    const slateBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.045), greenMat);
    const slateScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.52), eyeGlowMat);
    slateScreen.position.z = 0.025;
    slateGroup.add(slateBody, slateScreen);
    slateGroup.scale.setScalar(0.001);
    botGroup.add(slateGroup);

    // Halo & Orbiting Sparks
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.015, 12, 80), trimMat);
    haloRing.rotation.x = 1.24;
    haloRing.rotation.y = 0.18;
    rootGroup.add(haloRing);

    const sparkGroup = new THREE.Group();
    rootGroup.add(sparkGroup);
    const sparkMeshes = [];
    const sparkGeo = new THREE.SphereGeometry(0.058, 16, 16);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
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
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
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
    let isVisible = true;
    let animId = 0;
    let nextBlinkAt = 1.4;
    let doubleBlinkQueued = false;
    let lastWidth = 0;
    let lastHeight = 0;

    triggerBoostRef.current = () => {
      boostTimer = 1.35;
      if (soundRef.current) playMascotChime(moodRef.current);
    };

    const handleWindowPointerMove = (e) => {
      if (!interactive) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      pointerTarget.x = Math.max(-1, Math.min(1, nx));
      pointerTarget.y = Math.max(-1, Math.min(1, ny));
    };

    const handlePointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handleClick = (e) => {
      if (pointerDownPos && Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 12) {
        return;
      }
      boostTimer = 1.45;
      if (soundRef.current) playMascotChime(moodRef.current);
      if (onTapRef.current) onTapRef.current();
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.round(container.clientWidth || 1);
      const h = Math.round(container.clientHeight || 1);
      if (Math.abs(w - lastWidth) < 2 && Math.abs(h - lastHeight) < 2) return;
      lastWidth = w;
      lastHeight = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    };

    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);
    handleResize();

    const intObs = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
      },
      { threshold: 0.01 }
    );
    intObs.observe(container);

    const domEl = renderer.domElement;
    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('click', handleClick);

    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!isVisible) return;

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
      botGroup.rotation.z = 0;

      headGroup.rotation.y = pointerCurrent.x * 0.28;
      headGroup.rotation.x = -pointerCurrent.y * 0.16;
      headGroup.rotation.z = -pointerCurrent.x * 0.04;

      eyeGroup.position.x = pointerCurrent.x * 0.055;
      eyeGroup.position.y = 0.03 + pointerCurrent.y * 0.035;

      // Facial Expressions inside Visor
      const isHappyArc = currentMood === 'happy';
      leftEye.visible = !isHappyArc;
      rightEye.visible = !isHappyArc;
      leftHappyArc.visible = isHappyArc;
      rightHappyArc.visible = isHappyArc;

      // Blinking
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

      // High Waving Arms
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

      // Study tablet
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

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      intObs.disconnect();
      window.removeEventListener('pointermove', handleWindowPointerMove);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      domEl.removeEventListener('click', handleClick);

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((mat) => mat.dispose());
          else obj.material.dispose();
        }
      });
      shadowTex.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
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
