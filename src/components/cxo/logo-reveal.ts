// The Techjays logo reveal (Three.js + GSAP), ported from the supplied "logo reveal" page: the glossy bird mark
// on white while studio reflections sweep across it, then the camera pulls back and the gloss settles to the
// flat logo with a soft shadow on a faint white panel. Rendered live at screen resolution.
// The bird is built from the official logo vectors (MARK_PATHS) instead of a trace, so the edges are exact.
// Loaded on demand by CxoOpening only, so three.js never weighs on the rest of the app.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { gsap } from "gsap";
import { MARK_PATHS } from "@/components/brand/logo-paths";

const BRAND = new THREE.Color("#6969F6");
const WHITE = new THREE.Color("#e4e4e7");
const DEPTH = 0.07; // bird thickness (logo height = 2 units)
const BEV = 0.014; // edge bevel
const LOOK_Y = -0.054; // the logo sits a touch above the centre, as in the reference
/** The reference's own clock; playback starts at 3.0 s, when the bird is fully blue and glossy. */
const START = 3.0;
const END = 7.33;

/** The bird mark as shapes, centred and scaled to a height of 2 units (y up). */
function birdShapes() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${MARK_PATHS.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
  const shapes = new SVGLoader().parse(svg).paths.flatMap((p) => SVGLoader.createShapes(p));
  const box = new THREE.Box2();
  shapes.forEach((s) => s.getPoints().forEach((v) => box.expandByPoint(v)));
  const c = box.getCenter(new THREE.Vector2());
  const k = 2 / (box.max.y - box.min.y);
  const map = (v: THREE.Vector2) => new THREE.Vector2((v.x - c.x) * k, -(v.y - c.y) * k);
  return shapes.map((s) => {
    const out = new THREE.Shape(s.getPoints(24).map(map));
    s.holes.forEach((h) => out.holes.push(new THREE.Path(h.getPoints(24).map(map))));
    return out;
  });
}

/** Large, slow "liquid" waves for the clear coat. */
function rippleNormalMap(n = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d")!;
  const img = x.createImageData(n, n);
  const T = (Math.PI * 2) / n;
  const hgt = (i: number, j: number) =>
    Math.sin(i * T * 2 + Math.sin(j * T) * 1.6) * 0.6 + Math.sin(j * T * 3 + i * T) * 0.4;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = hgt(i + 1, j) - hgt(i - 1, j);
      const dy = hgt(i, j + 1) - hgt(i, j - 1);
      const k = (j * n + i) * 4;
      const nx = -dx * 7;
      const ny = -dy * 7;
      const l = Math.hypot(nx, ny, 1);
      img.data[k] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[k + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[k + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      img.data[k + 3] = 255;
    }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(0.17, 0.17);
  return t;
}

type Reveal = { destroy: () => void };

/**
 * Mounts the reveal in `host` (which should fill the screen) and plays it once. With reduced motion it shows
 * the finished logo without movement. Throws if WebGL is unavailable; the caller shows a still logo then.
 */
export function mountReveal(host: HTMLElement, { reduced }: { reduced: boolean }): Reveal {
  const small = matchMedia("(max-width: 767px), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NoToneMapping; // keeps the brand blue exact
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#ffffff");
  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.05, 100);

  // Studio environment: a soft room, plus bright softbox strips for the liquid gloss.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const glossEnv = (() => {
    const st = new RoomEnvironment();
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(13, 13, 13.5), side: THREE.DoubleSide });
    [
      [2.4, 0.5, 3.4, 9, 0.25],
      [-3.2, -1.5, 1.4, 9, -0.4],
      [-0.6, 0.3, 0.7, 9, 0.1],
    ].forEach(([x, y, w, h, r]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      p.position.set(x, y, 4.6);
      p.rotation.set(0, Math.PI, r);
      st.add(p);
    });
    return pmrem.fromScene(st, 0.02).texture;
  })();

  // Key light from the upper right: a long soft shadow to the lower left.
  const key = new THREE.DirectionalLight("#ffffff", 1.15);
  key.position.set(3.4, 2.4, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.radius = 18;
  key.shadow.blurSamples = small ? 12 : 20;
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
  scene.add(key);

  // Backdrop: the faint off-white panel, and a shadow catcher.
  const stage = new THREE.Group();
  scene.add(stage);
  stage.position.z = -(DEPTH + 2 * BEV) - 0.03;
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(6.64, 3.735),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(254 / 255, 254 / 255, 254 / 255, THREE.SRGBColorSpace),
      toneMapped: false,
    }),
  );
  panel.position.set(0, -0.054, -0.012);
  stage.add(panel);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.2 }));
  catcher.receiveShadow = true;
  stage.add(catcher);

  // The bird: three extruded pieces. The face is self-lit so the settled colour is exactly the brand blue;
  // only the clear coat reflects the moving softboxes.
  const ripple = rippleNormalMap();
  const capMat = new THREE.MeshPhysicalMaterial({
    color: WHITE.clone(),
    roughness: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.13,
    clearcoatNormalMap: ripple,
    clearcoatNormalScale: new THREE.Vector2(0, 0),
    specularIntensity: 0,
    envMap: glossEnv,
  });
  const capU = { uKd: { value: new THREE.Color() }, uKe: { value: new THREE.Color() } };
  capMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, capU);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uKd, uKe;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = uKd;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uKe;");
  };
  const sideMat = new THREE.MeshPhysicalMaterial({ color: BRAND.clone(), roughness: 0.3, clearcoat: 1 });
  const extrude = {
    depth: DEPTH,
    bevelEnabled: true,
    bevelThickness: BEV,
    bevelSize: BEV * 0.8,
    bevelSegments: small ? 3 : 4,
    curveSegments: 1,
  };
  const logo = new THREE.Group();
  scene.add(logo);
  const geometries = birdShapes().map((shape) => {
    const g = toCreasedNormals(new THREE.ExtrudeGeometry(shape, extrude), 0.3); // smooth walls, crisp edges
    g.translate(0, 0, -(DEPTH + BEV)); // front face on z = 0
    const m = new THREE.Mesh(g, [capMat, sideMat]);
    m.castShadow = true;
    logo.add(m);
    return g;
  });

  // Animated state and the timeline (the reference's clock, from 3.0 s to 7.33 s).
  const S0 = { camZ: 5.04, side: 1, env: 0.8, ripple: 0.5, envRot: -0.6, shadow: 0.2, kd: 0, ke: 0.97, sheen: 0.55 };
  const S = { ...S0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(S, { envRot: 2.4, duration: 4.4, ease: "power1.inOut" }, 2.5); // reflections sweep across the faces
  tl.to(S, { shadow: 0.13, duration: 2.5, ease: "sine.inOut" }, 2.5);
  tl.to(S, { side: 0.12, duration: 0.8, ease: "sine.inOut" }, 2.9); // bevels fade to a light rim
  tl.to(S, { sheen: 0, duration: 2.5, ease: "sine.inOut" }, 3.0); // soft sheen deepens to flat blue
  tl.to(S, { camZ: 12.41, duration: 2.75, ease: "sine.inOut" }, 3.0); // camera pulls back
  tl.to(S, { ripple: 0, kd: 0.03, ke: 0.95, duration: 2.8, ease: "sine.inOut" }, 4.5); // gloss settles
  tl.to(capMat, { roughness: 0.6, clearcoat: 0, duration: 2.8, ease: "sine.inOut" }, 4.5);
  tl.to(sideMat, { roughness: 0.4, clearcoat: 0.2, duration: 2.8, ease: "sine.inOut" }, 4.5);
  tl.to({}, { duration: 0.01 }, END - 0.01);

  // Same framing as the 16:9 reference at any screen shape.
  let fit = 1;
  const draw = () => {
    capU.uKd.value.copy(BRAND).multiplyScalar(S.kd);
    capU.uKe.value.copy(BRAND).multiplyScalar(S.ke);
    capMat.specularIntensity = S.sheen;
    sideMat.color.copy(WHITE).lerp(BRAND, S.side);
    capMat.clearcoatNormalScale.setScalar(S.ripple * 1.2);
    ripple.offset.set(S.envRot * 0.08, S.envRot * 0.05);
    scene.environmentIntensity = S.env;
    scene.environmentRotation.set(0.35, S.envRot, 0);
    catcher.material.opacity = S.shadow;
    camera.position.set(0, LOOK_Y * fit, S.camZ * fit);
    camera.lookAt(0, LOOK_Y, 0);
    renderer.render(scene, camera);
  };
  let running = false;
  const resize = () => {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    const aspect = w / h;
    fit = aspect >= 16 / 9 ? 1 : Math.max(1, (16 / 9 / aspect) * 0.62); // keeps the logo inside narrow screens
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!running) draw();
  };
  const tick = () => {
    draw();
    if (tl.progress() >= 1) stop();
  };
  const stop = () => {
    running = false;
    gsap.ticker.remove(tick);
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  // Compile every shader state up front, so the first frames never stutter.
  [START, 5, END].forEach((t) => {
    tl.time(t, false);
    draw();
  });
  tl.time(START, false);

  const onVisibility = () => {
    if (!running) return;
    if (document.hidden) tl.pause();
    else tl.resume();
  };
  document.addEventListener("visibilitychange", onVisibility);

  if (reduced) {
    tl.progress(1).pause();
    draw();
  } else {
    draw();
    gsap.ticker.lagSmoothing(500, 33);
    running = true;
    gsap.ticker.add(tick);
    tl.play(START);
  }

  return {
    destroy() {
      tl.kill();
      gsap.ticker.remove(tick);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      geometries.forEach((g) => g.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
