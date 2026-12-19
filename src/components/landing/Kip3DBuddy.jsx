import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Interactive Three.js 3D Academic Bot Buddy ("Kip").
 * Renders studio-lit ceramic-white & dark-forest-green sculptural 3D geometry
 * with cursor-tracking head/eyes, natural blinks, floating articulated hands,
 * orbiting gyro halo + study sparks, and click/drag/mood reactions.
 */
export default function Kip3DBuddy({
  isDark = false,
  mood = 'idle', // 'idle' | 'wave' | 'happy' | 'study' | 'spin'
  className = '',
  interactive = true,
  scale = 1,
  onPoke = null,
  ariaLabel = 'Kip 3D Academic Buddy'
}) {
  const containerRef = useRef(null);
  const moodRef = useRef(mood);
  const isDarkRef = useRef(isDark);
  const onPokeRef = useRef(onPoke);
  const triggerBoostRef = useRef(null);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    onPokeRef.current = onPoke;
  }, [onPoke]);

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
      badge.className = 'w-24 h-24 rounded-full bg-[var(--wl-accent)] text-white flex items-center justify-center shadow-lg font-mono text-sm font-bold';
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
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0.25, 5.4);

    // ── Studio Lighting Setup ──
    const hemiLight = new THREE.HemisphereLight(0xf6fff8, 0x112a1c, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(3.2, 4.6, 4.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ade80, 1.55);
    rimLight.position.set(-4.0, 2.4, -3.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x86efac, 1.1, 14);
    fillLight.position.set(0, -1.8, 2.8);
    scene.add(fillLight);

    // ── PBR Materials (Ceramic White + Forest Green + Glossy Obsidian Visor) ──
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xf7faf7),
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12
    });

    const greenMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x14532d),
      roughness: 0.24,
      metalness: 0.16,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16
    });

    const trimGoldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x22c55e),
      roughness: 0.28,
      metalness: 0.65
    });

    const visorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x07170d),
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
    });

    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x86efac),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 2.2,
      roughness: 0.1
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x4ade80),
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.65
    });

    const sparkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x166534),
      emissive: new THREE.Color(0x4ade80),
      emissiveIntensity: 1.2,
      roughness: 0.2
    });

    const syncThemePalette = () => {
      const dark = isDarkRef.current;
      if (dark) {
        shellMat.color.setHex(0xecfdf5);
        greenMat.color.setHex(0x15803d);
        eyeGlowMat.color.setHex(0xbef264);
        eyeGlowMat.emissive.setHex(0x86efac);
        eyeGlowMat.emissiveIntensity = 2.6;
        rimLight.intensity = 1.9;
      } else {
        shellMat.color.setHex(0xf9fbf9);
        greenMat.color.setHex(0x14532d);
        eyeGlowMat.color.setHex(0x86efac);
        eyeGlowMat.emissive.setHex(0x4ade80);
        eyeGlowMat.emissiveIntensity = 2.1;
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

    // 1. Torso Capsule (Forest green outer mantle + white chest badge)
    const torsoGeo = new THREE.CapsuleGeometry(0.46, 0.36, 16, 32);
    const torso = new THREE.Mesh(torsoGeo, greenMat);
    torso.position.set(0, -0.58, 0);
    botGroup.add(torso);

    const collarGeo = new THREE.TorusGeometry(0.36, 0.055, 16, 48);
    const collar = new THREE.Mesh(collarGeo, trimGoldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.22, 0);
    botGroup.add(collar);

    const chestCoreGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.06, 24);
    const chestCore = new THREE.Mesh(chestCoreGeo, eyeGlowMat);
    chestCore.rotation.x = Math.PI / 2;
    chestCore.position.set(0, -0.52, 0.45);
    botGroup.add(chestCore);

    // 2. Head Assembly (tracks pointer)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.34, 0);
    botGroup.add(headGroup);

    // Main ceramic white rounded head
    const headShellGeo = new THREE.SphereGeometry(0.76, 48, 36);
    headShellGeo.scale(1.12, 0.92, 0.95);
    const headShell = new THREE.Mesh(headShellGeo, shellMat);
    headGroup.add(headShell);

    // Dark green crown cap curving over top
    const hoodGeo = new THREE.SphereGeometry(0.785, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hoodGeo.scale(1.12, 0.92, 0.96);
    const hood = new THREE.Mesh(hoodGeo, greenMat);
    hood.rotation.x = -0.14;
    headGroup.add(hood);

    // Ear pods
    const earGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 28);
    const earRingGeo = new THREE.TorusGeometry(0.2, 0.03, 12, 32);
    const leftEar = new THREE.Mesh(earGeo, greenMat);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.88, 0.02, 0);
    headGroup.add(leftEar);

    const leftEarRing = new THREE.Mesh(earRingGeo, trimGoldMat);
    leftEarRing.rotation.y = Math.PI / 2;
    leftEarRing.position.set(-0.96, 0.02, 0);
    headGroup.add(leftEarRing);

    const rightEar = leftEar.clone();
    rightEar.position.set(0.88, 0.02, 0);
    headGroup.add(rightEar);

    const rightEarRing = leftEarRing.clone();
    rightEarRing.position.set(0.96, 0.02, 0);
    headGroup.add(rightEarRing);

    // Glossy obsidian face visor
    const visorGeo = new THREE.SphereGeometry(0.68, 40, 28);
    visorGeo.scale(1.06, 0.72, 0.7);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, -0.02, 0.34);
    headGroup.add(visor);

    // Luminous pill eyes
    const eyeGeo = new THREE.CapsuleGeometry(0.068, 0.12, 12, 20);
    const leftEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    leftEye.position.set(-0.22, 0.03, 0.81);
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    rightEye.position.set(0.22, 0.03, 0.81);
    headGroup.add(rightEye);

    // Warm subtle smile arc
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.14, -0.14, 0.79),
      new THREE.Vector3(0, -0.22, 0.82),
      new THREE.Vector3(0.14, -0.14, 0.79)
    );
    const smileGeo = new THREE.TubeGeometry(smileCurve, 16, 0.02, 8, false);
    const smile = new THREE.Mesh(smileGeo, eyeGlowMat);
    headGroup.add(smile);

    // Subtle cheek glow dots
    const cheekGeo = new THREE.SphereGeometry(0.045, 16, 16);
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.scale.set(1.4, 0.8, 0.5);
    leftCheek.position.set(-0.38, -0.09, 0.73);
    headGroup.add(leftCheek);

    const rightCheek = leftCheek.clone();
    rightCheek.position.set(0.38, -0.09, 0.73);
    headGroup.add(rightCheek);

    // Top antenna + floating glow orb
    const stemGeo = new THREE.CylinderGeometry(0.028, 0.04, 0.34, 16);
    const stem = new THREE.Mesh(stemGeo, greenMat);
    stem.position.set(0, 0.85, -0.04);
    headGroup.add(stem);

    const bulbGeo = new THREE.SphereGeometry(0.095, 24, 24);
    const bulb = new THREE.Mesh(bulbGeo, eyeGlowMat);
    bulb.position.set(0, 1.05, -0.04);
    headGroup.add(bulb);

    // 3. Articulated Floating Hands
    const handGeo = new THREE.CapsuleGeometry(0.125, 0.16, 14, 24);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.76, -0.52, 0.08);
    const leftHand = new THREE.Mesh(handGeo, shellMat);
    leftHand.rotation.z = 0.25;
    leftArm.add(leftHand);
    const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 10, 24), greenMat);
    leftCuff.rotation.x = Math.PI / 2;
    leftCuff.position.y = 0.05;
    leftArm.add(leftCuff);
    botGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.76, -0.52, 0.08);
    const rightHand = new THREE.Mesh(handGeo, shellMat);
    rightHand.rotation.z = -0.25;
    rightArm.add(rightHand);
    const rightCuff = leftCuff.clone();
    rightArm.add(rightCuff);
    botGroup.add(rightArm);

    // Floating holographic study slate when in 'study' mood
    const slateGroup = new THREE.Group();
    slateGroup.position.set(1.06, -0.22, 0.42);
    const slateBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.045),
      greenMat
    );
    const slateScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.52),
      eyeGlowMat
    );
    slateScreen.position.z = 0.025;
    slateGroup.add(slateBody, slateScreen);
    slateGroup.scale.setScalar(0.001);
    botGroup.add(slateGroup);

    // 4. Orbiting Gyro Halo & Knowledge Sparks
    const haloRingGeo = new THREE.TorusGeometry(1.38, 0.016, 12, 80);
    const haloRing = new THREE.Mesh(haloRingGeo, trimGoldMat);
    haloRing.rotation.x = 1.24;
    haloRing.rotation.y = 0.22;
    rootGroup.add(haloRing);

    const sparkGroup = new THREE.Group();
    rootGroup.add(sparkGroup);
    const sparkMeshes = [];
    const sparkGeo = new THREE.SphereGeometry(0.06, 16, 16);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      sparkGroup.add(m);
      sparkMeshes.push(m);
    }

    // Soft hover shadow disc beneath bot
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(20, 83, 45, 0.34)');
      grad.addColorStop(1, 'rgba(20, 83, 45, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 1.85),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.7, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.38, 0);
    rootGroup.add(shadowMesh);

    // ── Interaction State (Pointer Tracking, Drag Spin, Click Jump & Wave) ──
    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let dragging = false;
    let dragStartX = 0;
    let userYawOffset = 0;
    let boostTimer = 0;
    let isVisible = true;
    let animId = 0;
    let nextBlinkAt = 2.4;

    triggerBoostRef.current = () => {
      boostTimer = 1.65;
    };

    const handleWindowPointerMove = (e) => {
      if (!interactive) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      pointerTarget.x = Math.max(-1, Math.min(1, nx));
      pointerTarget.y = Math.max(-1, Math.min(1, ny));
      if (dragging) {
        userYawOffset += (e.clientX - dragStartX) * 0.012;
        dragStartX = e.clientX;
      }
    };

    const handlePointerDown = (e) => {
      if (!interactive) return;
      dragging = true;
      dragStartX = e.clientX;
    };

    const handlePointerUp = () => {
      dragging = false;
    };

    const handleClick = () => {
      boostTimer = 1.8;
      if (onPokeRef.current) onPokeRef.current();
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
      { threshold: 0.02 }
    );
    intObs.observe(container);

    const domEl = renderer.domElement;
    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('click', handleClick);

    // ── Animation Loop ──
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!isVisible) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const currentMood = moodRef.current;
      syncThemePalette();

      if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
      const boostFactor = boostTimer > 0 ? Math.sin((boostTimer / 1.8) * Math.PI) : 0;

      // Gently spring back drag yaw when not dragging
      if (!dragging) {
        userYawOffset *= Math.pow(0.06, dt);
      }

      // Smooth cursor follow
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * Math.min(1, dt * 6.5);
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * Math.min(1, dt * 6.5);

      // Vertical hover breathing + joyful hop on click/happy
      const jumpArc =
        currentMood === 'happy'
          ? Math.abs(Math.sin(t * 5.2)) * 0.16
          : boostFactor * 0.24;
      const hoverY = Math.sin(t * 1.9) * 0.09 + jumpArc;
      botGroup.position.y = hoverY;
      shadowMesh.scale.setScalar(1 - hoverY * 0.45);
      shadowMesh.material.opacity = Math.max(0.25, 0.72 - hoverY * 0.6);

      // Head tracking + subtle curiosity tilt
      const moodSpin = currentMood === 'spin' ? t * 2.2 : 0;
      botGroup.rotation.y = userYawOffset + pointerCurrent.x * 0.24 + moodSpin;
      headGroup.rotation.y = pointerCurrent.x * 0.36;
      headGroup.rotation.x = -pointerCurrent.y * 0.22 + Math.sin(t * 1.4) * 0.03;
      headGroup.rotation.z =
        currentMood === 'wave' || boostFactor > 0.1
          ? Math.sin(t * 6.0) * 0.08
          : -pointerCurrent.x * 0.08;

      // Blink cycle every ~3.4s
      let eyeScaleY = 1;
      if (t > nextBlinkAt) {
        const blinkProgress = (t - nextBlinkAt) / 0.16;
        if (blinkProgress < 1) {
          eyeScaleY = Math.max(0.08, Math.abs(Math.cos(blinkProgress * Math.PI)));
        } else {
          nextBlinkAt = t + 2.7 + Math.random() * 2.0;
        }
      }
      const moodWide = currentMood === 'happy' || boostFactor > 0.2 ? 1.16 : 1;
      leftEye.scale.set(moodWide, eyeScaleY * moodWide, 1);
      rightEye.scale.set(moodWide, eyeScaleY * moodWide, 1);

      // Articulated hands: subtle idle float OR enthusiastic wave
      const isWaving = currentMood === 'wave' || currentMood === 'happy' || boostFactor > 0.15;
      leftArm.position.y = -0.52 + Math.sin(t * 2.3 + 0.8) * 0.055;
      leftArm.rotation.z = Math.sin(t * 1.8) * 0.08;

      if (isWaving) {
        rightArm.position.set(0.84, -0.05 + Math.sin(t * 9.0) * 0.06, 0.22);
        rightArm.rotation.z = -1.15 + Math.sin(t * 9.0) * 0.32;
      } else if (currentMood === 'study') {
        rightArm.position.set(0.76, -0.44 + Math.sin(t * 2.2) * 0.04, 0.26);
        rightArm.rotation.z = -0.42;
      } else {
        rightArm.position.set(0.76, -0.52 + Math.sin(t * 2.3) * 0.055, 0.08);
        rightArm.rotation.z = -Math.sin(t * 1.8) * 0.08;
      }

      // Study tablet appear/disappear cleanly
      const targetSlateScale = currentMood === 'study' ? 1 : 0.001;
      const nextSlate = slateGroup.scale.x + (targetSlateScale - slateGroup.scale.x) * Math.min(1, dt * 8);
      slateGroup.scale.setScalar(nextSlate);
      slateGroup.position.y = -0.22 + Math.sin(t * 2.4) * 0.06;
      slateGroup.rotation.y = -0.45 + Math.sin(t * 1.5) * 0.12;

      // Halo ring & orbiting sparks speed up on interaction
      const orbitSpeed = 0.9 + boostFactor * 3.2;
      haloRing.rotation.z += dt * (0.28 + boostFactor * 1.5);
      haloRing.rotation.x = 1.24 + Math.sin(t * 0.9) * 0.06;

      sparkMeshes.forEach((m, idx) => {
        const angle = t * orbitSpeed + (idx * Math.PI * 2) / 3;
        const radius = 1.38 + Math.sin(t * 2 + idx) * 0.08;
        m.position.set(
          Math.cos(angle) * radius,
          Math.sin(angle * 1.3) * 0.38,
          Math.sin(angle) * radius * 0.65
        );
        const s = 0.8 + Math.sin(t * 4 + idx) * 0.25 + boostFactor * 0.4;
        m.scale.setScalar(s);
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      intObs.disconnect();
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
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
      role="img"
      aria-label={ariaLabel}
      onClick={() => triggerBoostRef.current?.()}
      className={`select-none cursor-grab active:cursor-grabbing ${className}`}
    />
  );
}
