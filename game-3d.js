/**
 * Naman portfolio — small Three.js room: roll the ball, collect the orbs.
 * Loads three.js only after the user clicks Start (keeps first paint light).
 */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const startBtn = document.getElementById('play-start');
const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('play-hud');
const playSection = document.getElementById('play');

const playWin = document.getElementById('play-win');

if (startBtn && canvas && hud && playSection) {
  startBtn.addEventListener('click', async () => {
    if (!hasWebGL()) {
      hud.textContent = 'WebGL is not available in this browser.';
      return;
    }
    startBtn.hidden = true;
    try {
      const THREE = await import('three');
      initGame(THREE, canvas, hud, reduceMotion, playSection, playWin);
    } catch (e) {
      console.error(e);
      hud.textContent = 'Could not load 3D engine. Check your connection.';
      startBtn.hidden = false;
    }
  });
}

/**
 * @param {typeof import('three')} THREE
 * @param {HTMLElement | null} winEl
 */
function initGame(THREE, canvasEl, hudEl, reduce, sectionEl, winEl) {
  let inView = true;
  const io = new IntersectionObserver(
    ([e]) => {
      inView = e.isIntersecting;
    },
    { root: null, threshold: 0.08 }
  );
  io.observe(sectionEl);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4ecdd);
  scene.fog = new THREE.Fog(0xf4ecdd, 14, 32);

  const parent = canvasEl.parentElement;
  const w0 = parent.clientWidth;
  const h0 = Math.max(320, Math.min(520, w0 * 0.55));
  canvasEl.width = w0;
  canvasEl.height = h0;

  const camera = new THREE.PerspectiveCamera(48, w0 / h0, 0.1, 120);
  const renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w0, h0, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const amb = new THREE.AmbientLight(0xffffff, 0.52);
  scene.add(amb);
  const sun = new THREE.DirectionalLight(0xfff4e8, 0.95);
  sun.position.set(7, 16, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 40;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xb8b0ff, 0.2);
  fill.position.set(-6, 4, -4);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xe4d9c8,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(22, 22, 0x5a5346, 0x5a5346);
  grid.position.y = 0.01;
  grid.material.transparent = true;
  grid.material.opacity = 0.12;
  scene.add(grid);

  const R = 0.38;
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0xff5b1e,
    roughness: 0.4,
    metalness: 0.2,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 32), ballMat);
  ball.position.set(0, R, 0);
  ball.castShadow = true;
  scene.add(ball);
  const winEmissive = new THREE.Color(0x401808);

  const spots = [
    [3.4, 0.48, 4],
    [-2.6, 0.48, 3.6],
    [3.8, 0.48, -1.1],
    [-3.5, 0.48, -2.2],
    [0.2, 0.48, -4.1],
    [1.2, 0.48, 0.1],
  ];
  const orbs = [];
  for (const [x, y, z] of spots) {
    const o = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.44, 0),
      new THREE.MeshStandardMaterial({
        color: 0x5c3d9e,
        emissive: 0x1a0a30,
        emissiveIntensity: 0.5,
        roughness: 0.32,
        metalness: 0.35,
      })
    );
    o.position.set(x, y, z);
    o.castShadow = true;
    o.userData.taken = false;
    scene.add(o);
    orbs.push(o);
  }
  const total = orbs.length;

  /** Stops the page from scrolling when using game controls (arrows + Space are the usual scroll culprits). */
  const NAV_BLOCK = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);
  const blockPageScrollOnGameKeys = (e) => {
    if (!sectionEl.classList.contains('is-playing') || !NAV_BLOCK.has(e.code)) return;
    const t = e.target;
    if (t && typeof t.closest === 'function' && t.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }
    const a = document.activeElement;
    const focusInPlay =
      a === canvasEl || (a && sectionEl.contains(a)) || a === document.body || a === document.documentElement;
    if (!focusInPlay) return;
    e.preventDefault();
  };
  window.addEventListener('keydown', blockPageScrollOnGameKeys, { capture: true });

  let vx = 0;
  let vz = 0;
  const acc = 44;
  const maxV = 7.2;
  const friction = 0.86;
  const limit = 9.4;
  const keys = {};
  const setKey = (e, d) => {
    keys[e.code] = d;
  };
  const kd = (e) => setKey(e, true);
  const ku = (e) => setKey(e, false);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  let tfx = 0;
  let tfz = 0;
  const padUp = document.getElementById('play-pad-up');
  const padDn = document.getElementById('play-pad-down');
  const padLf = document.getElementById('play-pad-left');
  const padRt = document.getElementById('play-pad-right');
  const bindPad = (el, x, z) => {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      tfx = x;
      tfz = z;
    };
    const up = (e) => {
      e.preventDefault();
      tfx = 0;
      tfz = 0;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  };
  bindPad(padUp, 0, -1);
  bindPad(padDn, 0, 1);
  bindPad(padLf, -1, 0);
  bindPad(padRt, 1, 0);

  const cTarget = new THREE.Vector3(0, 6, 10);
  const cCelebration = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let score = 0;
  let won = false;
  let winT0 = 0;
  /** @type {THREE.PointLight | null} */
  let winGlow = null;

  const openWin = () => {
    if (!winEl) return;
    winEl.removeAttribute('hidden');
    winEl.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      winEl.classList.add('is-open');
      sectionEl.classList.add('play--cleared');
      hudEl.classList.add('is-hidden');
      hudEl.setAttribute('aria-hidden', 'true');
      const t = document.getElementById('play-win-title');
      t?.focus({ preventScroll: true });
    });
  };

  const setHud = () => {
    if (won) {
      return;
    }
    hudEl.textContent = `Collection · ${score} of ${total}`;
  };

  const clock = new THREE.Clock();
  let raf = 0;

  const resize = () => {
    const w = parent.clientWidth;
    const h = Math.max(280, Math.min(540, w * 0.56));
    if (w < 2) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(parent);
  resize();

  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (document.hidden || !inView) return;
    if (won) {
      const t = clock.getElapsedTime() - winT0;
      const bx = ball.position.x;
      const bz = ball.position.z;
      const by = ball.position.y;
      if (reduce) {
        cCelebration.set(bx, by + 7, bz + 9);
        camera.position.lerp(cCelebration, 0.1);
        lookAt.set(bx, by, bz);
        camera.lookAt(lookAt);
      } else {
        const ang = t * 0.28;
        const dist = 10.2;
        cCelebration.set(
          bx + Math.sin(ang) * dist,
          by + 6.2 + Math.sin(t * 0.45) * 0.15,
          bz + Math.cos(ang) * dist
        );
        camera.position.lerp(cCelebration, 0.08);
        lookAt.set(bx, by, bz);
        camera.lookAt(lookAt);
        camera.position.y = Math.max(camera.position.y, by + 2);
      }
      amb.intensity = THREE.MathUtils.lerp(amb.intensity, 0.66, 0.03);
      sun.intensity = THREE.MathUtils.lerp(sun.intensity, 1.1, 0.03);
      fill.intensity = THREE.MathUtils.lerp(fill.intensity, 0.38, 0.03);
      if (winGlow) {
        winGlow.intensity = THREE.MathUtils.lerp(winGlow.intensity, 1.2, 0.05);
      }
      ballMat.emissive.copy(winEmissive);
      if (reduce) {
        ballMat.emissiveIntensity = 0.2;
      } else {
        ballMat.emissiveIntensity = 0.15 + 0.14 * Math.sin(t * 2.2);
      }
      if (scene.fog) {
        scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, 36, 0.02);
      }
      renderer.render(scene, camera);
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.06);

    orbs.forEach((o) => {
      if (o.userData.taken) return;
      o.rotation.x += 0.025;
      o.rotation.y += 0.035;
      if (!reduce) o.position.y = 0.5 + Math.sin(performance.now() * 0.0018 + o.position.x) * 0.1;
    });

    let ax = 0;
    let az = 0;
    if (keys['KeyW'] || keys['ArrowUp']) az -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) az += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) ax -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) ax += 1;
    if (tfx || tfz) {
      ax += tfx;
      az += tfz;
    }
    if (ax || az) {
      const m = 1 / Math.hypot(ax, az);
      ax *= m;
      az *= m;
    }
    vx += ax * acc * dt;
    vz += az * acc * dt;
    vx *= friction;
    vz *= friction;
    const sp = Math.hypot(vx, vz);
    if (sp > maxV) {
      vx = (vx / sp) * maxV;
      vz = (vz / sp) * maxV;
    }
    ball.position.x += vx * dt;
    ball.position.z += vz * dt;
    if (ball.position.x < -limit) {
      ball.position.x = -limit;
      vx *= -0.4;
    } else if (ball.position.x > limit) {
      ball.position.x = limit;
      vx *= -0.4;
    }
    if (ball.position.z < -limit) {
      ball.position.z = -limit;
      vz *= -0.4;
    } else if (ball.position.z > limit) {
      ball.position.z = limit;
      vz *= -0.4;
    }
    ball.position.y = R;
    // rolling illusion from velocity (no physics lib)
    const rollK = 1.1;
    ball.rotation.x = THREE.MathUtils.lerp(ball.rotation.x, -vz * rollK, 0.18);
    ball.rotation.z = THREE.MathUtils.lerp(ball.rotation.z, vx * rollK, 0.18);
    ball.rotation.y += sp * 0.08 * dt;

    orbs.forEach((o) => {
      if (o.userData.taken) return;
      if (ball.position.distanceTo(o.position) < 0.95) {
        o.userData.taken = true;
        o.visible = false;
        score += 1;
        if (score === total) {
          won = true;
          winT0 = clock.getElapsedTime();
          winGlow = new THREE.PointLight(0x8b6cff, 0, 16, 2);
          ball.add(winGlow);
          openWin();
        }
        setHud();
      }
    });

    const bx = ball.position.x;
    const bz = ball.position.z;
    const by = ball.position.y;
    cTarget.set(bx, by + 6, bz + 8.5);
    camera.position.lerp(cTarget, 0.1);
    lookAt.set(bx, by, bz);
    camera.lookAt(lookAt);
    camera.position.y = Math.max(camera.position.y, by + 2);

    renderer.render(scene, camera);
  };

  hudEl.classList.remove('is-hidden');
  hudEl.removeAttribute('aria-hidden');
  setHud();
  canvasEl.setAttribute('tabindex', '0');
  canvasEl.focus();
  document.getElementById('play-pad')?.querySelectorAll('button').forEach((b) => {
    b.removeAttribute('disabled');
  });
  sectionEl.classList.add('is-playing');
  raf = requestAnimationFrame(loop);

  const refocus = () => {
    if (sectionEl.classList.contains('is-playing') && !won) canvasEl.focus({ preventScroll: true });
  };
  canvasEl.addEventListener('pointerdown', refocus, { passive: true });

  const teardown = () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    window.removeEventListener('keydown', blockPageScrollOnGameKeys, { capture: true });
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
    canvasEl.removeEventListener('pointerdown', refocus);
    renderer.dispose();
  };
  window.addEventListener('beforeunload', teardown, { once: true });
}
