import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Interactive Three.js 3D Academic Bot Buddy ("Kip").
 * Grounded & cursor-steady posture with high waving arms, unmistakable natural
 * eye blinking, floating study slate, and gentle banking during scroll glides.
 */
export default function Kip3DBuddy({
  isDark = false,
  mood = 'wave', // 'wave' | 'idle' | 'happy' | 'study' | 'spin'
  className = '',
  interactive = true,
  scale = 1,
  bankAngle = 0, // Subtle lean when gliding between page sections
  onTap = null,
  ariaLabel = 'Kip 3D Academic Buddy'
}) {
  const containerRef = useRef(null);
  const moodRef = useRef(mood);
  const isDarkRef = useRef(isDark);
  const bankRef = useRef(bankAngle);
  const onTapRef = useRef(onTap);
  const triggerBoostRef = useRef(null);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    bankRef.current = bankAngle;
  }, [bankAngle]);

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
    renderer.toneMappingExposure = 1.14;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.2, 5.75);

    // ── Studio Lighting Setup ──
    const hemiLight = new THREE.HemisphereLight(0xf6fff8, 0x112a1c, 1.45);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.0, 4.5, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ade80, 1.5);
    rimLight.position.set(-4.0, 2.4, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x86efac, 1.0, 14);
    fillLight.position.set(0, -1.6, 3.0);
    scene.add(fillLight);

    // ── PBR Materials ──
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xf8fbf8),
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12
    });

    const greenMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x14532d),
      roughness: 0.24,
      metalness: 0.15,
      clearcoat: 0.86,
      clearcoatRoughness: 0.15
    });

    const trimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x22c55e),
      roughness: 0.26,
      metalness: 0.6
    });

    const visorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x06160c),
      roughness: 0.07,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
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
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.7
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
        rimLight.intensity = 1.9;
      } else {
        shellMat.color.setHex(0xfafcfa);
        greenMat.color.setHex(0x14532d);
        eyeGlowMat.color.setHex(0xa7f3d0);
        eyeGlowMat.emissive.setHex(0x4ade80);
        eyeGlowMat.emissiveIntensity = 2.25;
        rimLight.intensity = 1.45;
      }
    };
    syncThemePalette();

    // ── Character Hierarchy ──
    const rootGroup = new THREE.Group();
    rootGroup.scale.setScalar(scale);
    scene.add(rootGroup);

    const botGroup = new THREE.Group();
    rootGroup.add(botGroup);

    // 1. Torso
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

    // 2. Head Assembly (tracks arrow stably)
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

    // Ear pods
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

    // Visor
    const visorGeo = new THREE.SphereGeometry(0.67, 40, 28);
    visorGeo.scale(1.06, 0.72, 0.7);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, -0.02, 0.34);
    headGroup.add(visor);

    // Eye Group (pivots cleanly + stretches on blink)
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

    // Warm smile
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

    // 3. Articulated Shoulder + Forearm + Rounded Hand (waves clearly above shoulder!)
    const armSegmentGeo = new THREE.CapsuleGeometry(0.105, 0.28, 14, 24);
    const palmGeo = new THREE.SphereGeometry(0.135, 20, 20);
    const cuffGeo = new THREE.TorusGeometry(0.11, 0.025, 10, 24);

    // Left Arm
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

    // Right Arm (pivots high above shoulder/head level!)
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

    // 4. Orbiting Halo & Sparks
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

    // Soft ground shadow
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(20, 83, 45, 0.3)');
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

    // ── Stable Pointer Tracking & Click Recognition (Drag doesn't hijack tap) ──
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let pointerDownPos = null;
    let boostTimer = 0;
    let isVisible = true;
    let animId = 0;
    let nextBlinkAt = 1.4;
    let doubleBlinkQueued = false;
    let smoothBank = 0;

    triggerBoostRef.current = () => {
      boostTimer = 1.4;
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
      boostTimer = 1.5;
      if (onTapRef.current) onTapRef.current();
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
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
      const boostFactor = boostTimer > 0 ? Math.sin((boostTimer / 1.5) * Math.PI) : 0;

      // Damped, rock-solid cursor tracking (no overshoot or wobble!)
      const followRate = Math.min(1, dt * 4.5);
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * followRate;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * followRate;

      // Smooth bank lean during section transitions
      smoothBank += (bankRef.current - smoothBank) * Math.min(1, dt * 4.0);

      // Calm breathing float + gentle tap bounce
      const happyHop = currentMood === 'happy' ? Math.abs(Math.sin(t * 4.6)) * 0.12 : 0;
      const hoverY = Math.sin(t * 1.7) * 0.075 + boostFactor * 0.18 + happyHop;
      botGroup.position.y = hoverY;
      shadowMesh.scale.setScalar(1 - hoverY * 0.35);
      shadowMesh.material.opacity = Math.max(0.25, 0.65 - hoverY * 0.5);

      // Steady body, natural head & eye arrow tracking
      const spinYaw = currentMood === 'spin' ? t * 1.8 : 0;
      botGroup.rotation.y = pointerCurrent.x * 0.14 + spinYaw;
      botGroup.rotation.z = smoothBank * 0.16;

      headGroup.rotation.y = pointerCurrent.x * 0.28;
      headGroup.rotation.x = -pointerCurrent.y * 0.16;
      headGroup.rotation.z = -pointerCurrent.x * 0.04;

      // Subtle eye shift inside visor toward arrow
      eyeGroup.position.x = pointerCurrent.x * 0.055;
      eyeGroup.position.y = 0.03 + pointerCurrent.y * 0.035;

      // Unmistakable Eye Blink Cycle (with occasional playful double-blink)
      let eyeScaleY = 1;
      if (t >= nextBlinkAt) {
        const blinkDur = 0.19;
        const progress = (t - nextBlinkAt) / blinkDur;
        if (progress < 1) {
          // Smooth close down to 0.05 and open back up
          eyeScaleY = Math.max(0.05, Math.abs(Math.cos(progress * Math.PI)));
        } else if (doubleBlinkQueued) {
          doubleBlinkQueued = false;
          nextBlinkAt = t + 0.14;
        } else {
          doubleBlinkQueued = Math.random() < 0.35;
          nextBlinkAt = t + 2.2 + Math.random() * 1.6;
        }
      }
      const eyeOpenScale = currentMood === 'happy' || boostFactor > 0.2 ? 1.12 : 1;
      leftEye.scale.set(eyeOpenScale, eyeScaleY * eyeOpenScale, 1);
      rightEye.scale.set(eyeOpenScale, eyeScaleY * eyeOpenScale, 1);

      // ── HIGH WAVING ARMS! ──
      // Pivot shoulders upright (> 2.2 rad raises arm cleanly above head/ear line!)
      const isRightWaveHigh =
        currentMood === 'wave' || currentMood === 'happy' || currentMood === 'idle' || boostFactor > 0.05;
      if (isRightWaveHigh) {
        const waveSwing = Math.sin(t * 6.2) * 0.34;
        rightShoulder.rotation.z = 2.42 + waveSwing; // Raised HIGH above shoulder!
        rightShoulder.rotation.x = -0.25;
      } else if (currentMood === 'study') {
        rightShoulder.rotation.z = 0.72 + Math.sin(t * 2.2) * 0.06;
        rightShoulder.rotation.x = -0.5;
      } else {
        rightShoulder.rotation.z = 0.25 + Math.sin(t * 2.0) * 0.08;
        rightShoulder.rotation.x = 0;
      }

      if (currentMood === 'happy' || boostFactor > 0.15) {
        // Both hands wave high in celebration!
        leftShoulder.rotation.z = -2.35 - Math.sin(t * 6.2 + 0.6) * 0.32;
        leftShoulder.rotation.x = -0.25;
      } else {
        // Friendly subtle left arm poise
        leftShoulder.rotation.z = -0.45 + Math.sin(t * 2.0 + 0.8) * 0.1;
        leftShoulder.rotation.x = -0.1;
      }

      // Study tablet appear/disappear
      const targetSlate = currentMood === 'study' ? 1 : 0.001;
      const curSlate = slateGroup.scale.x + (targetSlate - slateGroup.scale.x) * Math.min(1, dt * 7);
      slateGroup.scale.setScalar(curSlate);
      slateGroup.position.y = -0.2 + Math.sin(t * 2.2) * 0.05;
      slateGroup.rotation.y = -0.45 + Math.sin(t * 1.4) * 0.1;

      // Halo & sparks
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
