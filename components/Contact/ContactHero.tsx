// components/Contact/ContactHero.tsx
"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SpaceBackdrop } from "@/components/sections/space-backdrop";

/* ================================================================== */
/*  EDIT THESE                                                         */
/* ================================================================== */

const CONTACT = {
  email: "hello@shivaytech.com", // <- your real email
  whatsapp: "910000000000", // <- country code + number, no "+" or spaces
  location: "Mohali, India",
  openHour: 9, // IST, you show as "Online now" between these hours
  closeHour: 21,
};

// Replace with your real numbers whenever you like
const STATS = [
  { to: 7, suffix: "", label: "Services, one team" },
  { to: 24, suffix: "h", label: "Reply time" },
  { to: 100, suffix: "%", label: "Custom-built" },
];

const GREETINGS = ["Hello", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "नमस्ते", "Hola", "Bonjour", "Ciao"];

/* Fixed ring pose (matches your screenshot) */
const RING_ROLL = 0.63; // diagonal lean (~36deg). Negative = leans the other way
const RING_OPEN = -0.21; // how open the ring looks. 0 = more open, -0.35 = razor thin edge-on

/* ================================================================== */
/*  QUALITY TIERS (adapts to the visitor's device so it never lags)    */
/* ================================================================== */

const SHADER_AST = 24; // only the biggest shards push ring particles (big perf win)
const SHADER_AST_MOBILE = 10; // fewer vertex-shader loop iterations on phones

type Quality = {
  tier: 0 | 1 | 2;
  particles: number;
  asteroids: number;
  trail: number;
  dpr: [number, number];
  shadows: boolean;
  seg: number;
  oct: number;
  camZ: number;
  reduce: boolean;
  mobile: boolean;
  ast: number;
};

const TIERS: Omit<Quality, "tier" | "camZ" | "reduce" | "mobile" | "ast">[] = [
  { particles: 12000, asteroids: 28, trail: 36, dpr: [1, 1], shadows: false, seg: 32, oct: 3 },
  { particles: 26000, asteroids: 48, trail: 56, dpr: [1, 1.5], shadows: false, seg: 48, oct: 4 },
  { particles: 42000, asteroids: 75, trail: 72, dpr: [1, 1.75], shadows: true, seg: 64, oct: 5 },
];

function detectQuality(): Quality {
  const w = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = coarse || w < 900;

  let tier: 0 | 1 | 2 = 2;
  if (coarse || w < 900 || cores <= 4) tier = 1;
  if (mem <= 2 || cores <= 2 || reduce) tier = 0;

  // desktop/tablet camera pulled back a bit so the planet is slightly smaller
  const camZ = w < 600 ? 12 : 11;

  let base = { ...TIERS[tier] };
  if (mobile) {
    // lighter scene for phones / tablets: fewer particles, cheaper shader, lower DPR
    base = {
      ...base,
      particles: tier === 0 ? 8000 : 15000,
      asteroids: tier === 0 ? 18 : 30,
      trail: tier === 0 ? 28 : 40,
      dpr: [1, 1.25],
      shadows: false,
      seg: 40,
      oct: 3,
    };
  }

  return {
    tier,
    camZ,
    reduce,
    mobile,
    ast: mobile ? SHADER_AST_MOBILE : SHADER_AST,
    ...base,
  };
}

/* ================================================================== */
/*  3D: shader planet, atmosphere, ring, crystal shards, comet,        */
/*  shockwave                                                          */
/* ================================================================== */

const RADIUS = 2.0;

type RingState = "hidden" | "animating" | "visible";

/* ---- the planet: banded ice giant with glowing neon contour veins ---- */
const PLANET_VERT = `
  uniform vec3 uLight;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;
  void main(){
    vPos = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vL = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
    gl_Position = projectionMatrix * mv;
  }`;

const PLANET_FRAG = `
  uniform float uTime;
  varying vec3 vPos;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vL;

  float hash(vec3 p){
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x){
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0.,0.,0.)), hash(i + vec3(1.,0.,0.)), f.x),
          mix(hash(i + vec3(0.,1.,0.)), hash(i + vec3(1.,1.,0.)), f.x), f.y),
      mix(mix(hash(i + vec3(0.,0.,1.)), hash(i + vec3(1.,0.,1.)), f.x),
          mix(hash(i + vec3(0.,1.,1.)), hash(i + vec3(1.,1.,1.)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p, int n){
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 5; i++){
      if (i >= n) break;
      s += a * noise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return s;
  }

  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    vec3 L = normalize(vL);
    vec3 p = normalize(vPos);
    float t = uTime;

    // warp field + detail field
    float w = fbm(p * 2.0 + vec3(0.0, t * 0.02, 0.0), 3);
    float h = fbm(p * 3.2 + w * 1.7 + vec3(t * 0.01, 0.0, 0.0), OCT);

    // swirling latitude bands
    float band = sin(p.y * 10.0 + w * 7.0 + h * 2.0) * 0.5 + 0.5;
    float k = clamp(band * 0.65 + h * 0.55 - 0.1, 0.0, 1.0);

    vec3 deep = vec3(0.012, 0.030, 0.110);
    vec3 mid  = vec3(0.070, 0.220, 0.780);
    vec3 ice  = vec3(0.620, 0.800, 1.000);
    vec3 col = mix(deep, mid, smoothstep(0.10, 0.50, k));
    col = mix(col, ice, smoothstep(0.55, 0.90, k));

    // neon contour veins (stay lit on the night side)
    float ridge = abs(h - 0.5);
    float vein = 1.0 - smoothstep(0.0, 0.018, ridge);
    float glow = 1.0 - smoothstep(0.0, 0.08, ridge);

    // lighting
    float ndl = dot(N, L);
    float term = smoothstep(-0.15, 0.4, ndl);
    vec3 lit = col * (0.10 + 1.15 * term);

    // atmosphere sheen
    float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    lit += vec3(0.18, 0.50, 1.00) * fr * (0.30 + 1.0 * term);

    // neon veins
    vec3 neon = mix(vec3(0.15, 0.50, 1.00), vec3(0.75, 0.95, 1.00), vein);
    float pulse = 0.75 + 0.25 * sin(t * 1.1 + h * 14.0);
    lit += neon * (vein * 1.5 + glow * 0.22) * (1.0 - 0.5 * term) * pulse;

    gl_FragColor = vec4(min(lit, vec3(1.0)), 1.0);
  }`;

const Planet = ({
  seg,
  oct,
  onClick,
}: {
  seg: number;
  oct: number;
  onClick: () => void;
}) => {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uLight: { value: new THREE.Vector3(8, 5, 5).normalize() },
        },
        vertexShader: PLANET_VERT,
        fragmentShader: PLANET_FRAG,
        defines: { OCT: oct },
      }),
    [oct]
  );
  useEffect(() => () => mat.dispose(), [mat]);

  useFrame((state, delta) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    if (ref.current) ref.current.rotation.y += delta * 0.05;
  });

  return (
    <mesh
      ref={ref}
      material={mat}
      onClick={onClick}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "auto")}
    >
      <sphereGeometry args={[RADIUS, seg, seg]} />
    </mesh>
  );
};

const ATMO_VERT = `
  varying vec3 vN;
  void main(){
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const ATMO_FRAG = `
  varying vec3 vN;
  void main(){
    float i = pow(clamp(0.6 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 5.0);
    gl_FragColor = vec4(0.25, 0.60, 1.0, 1.0) * i * 1.6;
  }`;

const Atmosphere = () => (
  <mesh scale={1.07}>
    <sphereGeometry args={[RADIUS, 32, 32]} />
    <shaderMaterial
      vertexShader={ATMO_VERT}
      fragmentShader={ATMO_FRAG}
      side={THREE.BackSide}
      blending={THREE.AdditiveBlending}
      transparent
      depthWrite={false}
    />
  </mesh>
);

/* glowing comet that loops around the planet on a tilted orbit */
const COMET_TILT = new THREE.Euler(0.9, 0, 0.45);

const Comet = ({ count }: { count: number }) => {
  const head = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Points>(null);
  const hist = useMemo(() => new Float32Array(count * 3), [count]);
  const cols = useMemo(() => {
    const c = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const f = Math.pow(1 - i / count, 2);
      c[i * 3] = 0.35 * f;
      c[i * 3 + 1] = 0.7 * f;
      c[i * 3 + 2] = 1.0 * f;
    }
    return c;
  }, [count]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const angle = useRef(Math.random() * Math.PI * 2);

  useFrame((_, delta) => {
    angle.current += delta * 0.6;
    tmp
      .set(Math.cos(angle.current) * 3.3, 0, Math.sin(angle.current) * 3.3)
      .applyEuler(COMET_TILT);
    head.current?.position.copy(tmp);

    hist.copyWithin(3, 0, (count - 1) * 3);
    hist[0] = tmp.x;
    hist[1] = tmp.y;
    hist[2] = tmp.z;
    if (trail.current) trail.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <>
      <points ref={trail} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[hist, 3]}
            usage={THREE.DynamicDrawUsage}
          />
          <bufferAttribute attach="attributes-color" args={[cols, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.07}
          vertexColors
          transparent
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
      <group ref={head}>
        <mesh>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshBasicMaterial color="#e0f2fe" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.2, 12, 12]} />
          <meshBasicMaterial
            color="#60a5fa"
            transparent
            opacity={0.35}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  );
};

/* expanding energy ring, fired on load and every time the planet is tapped */
const Shockwave = ({ trigger }: { trigger: number }) => {
  const ref = useRef<THREE.Mesh>(null);
  const t = useRef(99);

  useEffect(() => {
    if (trigger > 0) t.current = 0;
  }, [trigger]);

  useFrame((state, delta) => {
    const m = ref.current;
    if (!m) return;
    if (t.current >= 1.4) return; // idle: no per-frame work
    t.current += delta;
    const p = t.current / 1.4;
    if (p >= 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.quaternion.copy(state.camera.quaternion);
    const s = 2.2 + p * 5.5;
    m.scale.set(s, s, s);
    (m.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
  });

  return (
    <mesh ref={ref} visible={false}>
      <ringGeometry args={[0.94, 1, 96]} />
      <meshBasicMaterial
        color="#60a5fa"
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

function makeRing(count: number) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const rnd = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const rDist = Math.pow(Math.random(), 1.5);
    const radius = 2.2 + rDist * 2.2;
    const thickness = 0.4 - rDist * 0.2;
    const ySpread = Math.random() + Math.random() + Math.random() - 1.5;

    pos[i * 3] = Math.cos(angle) * radius;
    pos[i * 3 + 1] = ySpread * thickness;
    pos[i * 3 + 2] = Math.sin(angle) * radius;

    const intensity = (1.0 - rDist) * 0.85;
    const t = Math.random();
    let r: number, g: number, b: number;
    if (t < 0.72) { r = 0.32; g = 0.45; b = 0.7; } // icy blue-grey
    else if (t < 0.92) { r = 0.08; g = 0.45; b = 1.0; } // neon blue
    else { r = 0.85; g = 0.93; b = 1.0; } // silver sparkle

    r = Math.min(1, Math.max(0, r + (Math.random() - 0.5) * 0.08));
    g = Math.min(1, Math.max(0, g + (Math.random() - 0.5) * 0.08));
    b = Math.min(1, Math.max(0, b + (Math.random() - 0.5) * 0.08));

    const sparkle = Math.random() > 0.95 ? 2.5 : 1.0;
    col[i * 3] = r * intensity * sparkle;
    col[i * 3 + 1] = g * intensity * sparkle;
    col[i * 3 + 2] = b * intensity * sparkle;
    rnd[i] = Math.random();
  }
  return { pos, col, rnd };
}

const ParticleRing = ({
  ringState,
  asteroidsRef,
  count,
  shaderAst,
}: {
  ringState: RingState;
  asteroidsRef: React.MutableRefObject<Float32Array>;
  count: number;
  shaderAst: number;
}) => {
  const pointsRef = useRef<THREE.Points>(null);
  const { pos, col, rnd } = useMemo(() => makeRing(count), [count]);
  const size = 0.008 * Math.sqrt(60000 / count);

  const uniforms = useRef({
    uProgress: { value: 0.0 },
    uAsteroids: { value: new Float32Array(shaderAst * 4) },
    time: { value: 0 },
  });

  const invMat = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const local = useMemo(() => new Float32Array(shaderAst * 4), [shaderAst]);

  useFrame((state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y -= delta * 0.02;
      pointsRef.current.updateMatrix();
      invMat.copy(pointsRef.current.matrix).invert();

      const src = asteroidsRef.current;
      for (let i = 0; i < shaderAst; i++) {
        tmp.set(src[i * 4], src[i * 4 + 1], src[i * 4 + 2]).applyMatrix4(invMat);
        local[i * 4] = tmp.x;
        local[i * 4 + 1] = tmp.y;
        local[i * 4 + 2] = tmp.z;
        local[i * 4 + 3] = src[i * 4 + 3];
      }
      uniforms.current.uAsteroids.value = local;
    }
    uniforms.current.time.value = state.clock.elapsedTime;

    if (ringState === "animating") {
      uniforms.current.uProgress.value = Math.min(
        1,
        uniforms.current.uProgress.value + delta * 0.35
      );
    } else if (ringState === "visible") {
      uniforms.current.uProgress.value = 1.0;
    } else {
      uniforms.current.uProgress.value = 0.0;
    }
  });

  const onBeforeCompile = useMemo(
    () => (shader: any) => {
      shader.uniforms.uProgress = uniforms.current.uProgress;
      shader.uniforms.uAsteroids = uniforms.current.uAsteroids;
      shader.uniforms.time = uniforms.current.time;

      shader.vertexShader = `
        uniform float uProgress;
        uniform vec4 uAsteroids[${shaderAst}];
        uniform float time;
        attribute float aRandom;
        varying float vProgress;
        ${shader.vertexShader}
      `;

      shader.vertexShader = shader.vertexShader.replace(
        `#include <begin_vertex>`,
        `
        vec3 transformed = vec3(position);

        float angle = atan(transformed.x, transformed.z);
        float normalizedAngle = abs(angle) / 3.14159265359;
        float spawnThreshold = 1.0 - normalizedAngle;

        float progressValue = (uProgress * 1.4) - spawnThreshold;
        float particleProgress = smoothstep(0.0, 0.4, progressValue);
        vProgress = particleProgress;

        transformed.y += sin(angle * 10.0 + time) * 0.05 * aRandom;

        if (uProgress > 0.5) {
          for (int i = 0; i < ${shaderAst}; i++) {
            vec4 astData = uAsteroids[i];
            vec3 delta = transformed - astData.xyz;
            float dist = length(delta);
            float rad = astData.w * 2.0 + 0.15;
            if (dist < rad) {
              float force = pow((rad - dist) / rad, 2.0);
              transformed += normalize(delta) * force * 0.4;
              transformed.y += force * 0.20 * (aRandom - 0.5);
            }
          }
        }

        float swirl = (1.0 - particleProgress) * 4.0;
        float s = sin(swirl);
        float c = cos(swirl);
        transformed.xz = mat2(c, -s, s, c) * transformed.xz;

        transformed.y += (1.0 - particleProgress) * (transformed.y >= 0.0 ? 1.0 : -1.0);

        vec3 moonSurface = normalize(transformed) * 2.1;
        transformed = mix(moonSurface, transformed, particleProgress);
        `
      );

      shader.fragmentShader = `
        varying float vProgress;
        ${shader.fragmentShader}
      `;
      shader.fragmentShader = shader.fragmentShader.replace(
        `#include <color_fragment>`,
        `
        #include <color_fragment>
        diffuseColor.a *= vProgress;
        `
      );
    },
    [shaderAst]
  );

  return (
    <points ref={pointsRef} rotation={[-Math.PI / 2, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[col, 3]} />
        <bufferAttribute attach="attributes-aRandom" args={[rnd, 1]} />
      </bufferGeometry>
      <pointsMaterial
        size={size}
        vertexColors
        transparent
        opacity={0.8}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        onBeforeCompile={onBeforeCompile}
      />
    </points>
  );
};

function makeAsteroids(count: number) {
  const data = [];
  for (let i = 0; i < count; i++) {
    data.push({
      angle: Math.random() * Math.PI * 2,
      baseRadius: 2.8 + Math.random() * 2.0,
      radialAmplitude: 0.5 + Math.random() * 1.5,
      radialSpeed: 0.15 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      zOffset: (Math.random() - 0.5) * 0.8,
      speed: (0.04 + Math.random() * 0.08) * (Math.random() > 0.5 ? 1 : -1),
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      rsx: (Math.random() - 0.5) * 0.05,
      rsy: (Math.random() - 0.5) * 0.05,
      rsz: (Math.random() - 0.5) * 0.05,
      scale: 0.02 + Math.pow(Math.random(), 4) * 0.18,
    });
  }
  data.sort((a, b) => b.scale - a.scale); // biggest first (the shader uses the first N)
  return data;
}

/* glowing ice-crystal shards */
const AsteroidBelt = ({
  ringState,
  asteroidsRef,
  count,
  shaderAst,
}: {
  ringState: RingState;
  asteroidsRef: React.MutableRefObject<Float32Array>;
  count: number;
  shaderAst: number;
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const [asteroids] = useState(() => makeAsteroids(count));
  const scaleRef = useRef(0);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const target = ringState === "hidden" ? 0 : 1;
    const speed = ringState === "hidden" ? 5 : 2;
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, target, delta * speed);

    if (scaleRef.current < 0.01) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;

    for (let i = 0; i < asteroids.length; i++) {
      const ast = asteroids[i];
      ast.angle += ast.speed * delta;
      ast.phase += ast.radialSpeed * delta;
      let r = ast.baseRadius + Math.sin(ast.phase) * ast.radialAmplitude;
      if (r < 2.15) r = 2.15 + (2.15 - r) * 0.85;

      const x = Math.cos(ast.angle) * r;
      const y = Math.sin(ast.angle) * r;

      if (i < shaderAst) {
        const a = asteroidsRef.current;
        a[i * 4] = x;
        a[i * 4 + 1] = y;
        a[i * 4 + 2] = ast.zOffset;
        a[i * 4 + 3] = ast.scale;
      }

      ast.rx += ast.rsx;
      ast.ry += ast.rsy;
      ast.rz += ast.rsz;

      const s = ast.scale * scaleRef.current;
      dummy.position.set(x, y, ast.zOffset);
      dummy.rotation.set(ast.rx, ast.ry, ast.rz);
      dummy.scale.set(s, s * 1.8, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        color="#a5c8ff"
        metalness={0.55}
        roughness={0.22}
        emissive="#1e40af"
        emissiveIntensity={0.45}
        flatShading
      />
    </instancedMesh>
  );
};

/* wrapper group (mouse parallax removed) */
const Rig = ({ children }: { children: ReactNode }) => <group>{children}</group>;

const PlanetScene = memo(function PlanetScene({
  q,
  active,
  onReady,
}: {
  q: Quality;
  active: boolean;
  onReady: () => void;
}) {
  const [ring, setRing] = useState<RingState>("hidden");
  const [pulse, setPulse] = useState(0);
  const asteroidsRef = useRef(new Float32Array(SHADER_AST * 4));
  const replayTimer = useRef<number | undefined>(undefined);

  // the ring opens by itself shortly after the planet appears
  useEffect(() => {
    const id = window.setTimeout(
      () => {
        setRing("animating");
        setPulse((p) => p + 1);
      },
      q.reduce ? 100 : 1100
    );
    return () => window.clearTimeout(id);
  }, [q.reduce]);

  useEffect(() => () => window.clearTimeout(replayTimer.current), []);

  const replay = useCallback(() => {
    setRing("hidden");
    setPulse((p) => p + 1);
    window.clearTimeout(replayTimer.current);
    replayTimer.current = window.setTimeout(() => setRing("animating"), 140);
  }, []);

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={q.dpr}
      camera={{ position: [0, 4, q.camZ], fov: 45 }}
      gl={{
        alpha: true,
        antialias: q.tier > 0 && !q.mobile,
        powerPreference: "high-performance",
      }}
      onCreated={onReady}
      /* vertical swipes on the planet always scroll the page (no scroll-jacking) */
      style={{ touchAction: "manipulation" }}
    >
      <hemisphereLight args={["#9bbcff", "#05070f", 0.55]} />
      <directionalLight position={[8, 5, 5]} intensity={2.1} />
      <directionalLight position={[-6, -3, -5]} intensity={0.5} color="#3b82f6" />

      {/* rotation is locked, so no OrbitControls: it also blocked touch scrolling on phones */}

      <Rig>
        {/* roll = diagonal lean of the whole system */}
        <group rotation={[0, 0, RING_ROLL]}>
          <Planet seg={q.seg} oct={q.oct} onClick={replay} />
          <Atmosphere />
          {/* ring + shards: laid flat around the planet, then tilted toward the camera */}
          <group rotation={[RING_OPEN, 0, 0]}>
            <group rotation={[Math.PI / 2, 0, 0]}>
              <ParticleRing
                ringState={ring}
                asteroidsRef={asteroidsRef}
                count={q.particles}
                shaderAst={q.ast}
              />
              <AsteroidBelt
                ringState={ring}
                asteroidsRef={asteroidsRef}
                count={q.asteroids}
                shaderAst={q.ast}
              />
            </group>
          </group>
          {!q.reduce && <Comet count={q.trail} />}
        </group>
      </Rig>

      <Shockwave trigger={pulse} />
    </Canvas>
  );
});

/* ================================================================== */
/*  SMALL UI PIECES (each owns its own state, so nothing re-renders    */
/*  the 3D scene)                                                      */
/* ================================================================== */

function Greeting() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % GREETINGS.length), 2600);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="ct-hello ct-r2">
      <span className="ct-wave" aria-hidden="true">👋</span>
      <span className="ct-greet" aria-hidden="true">
        <span key={i} className="ct-gw">{GREETINGS[i]}</span>
      </span>
      <span className="ct-hello-rest">welcome to ShivayTech</span>
    </p>
  );
}

function LiveStatus() {
  const [s, setS] = useState<{ time: string; online: boolean } | null>(null);
  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      const now = new Date();
      const time = new Intl.DateTimeFormat("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata",
      })
        .format(now)
        .toUpperCase();
      const hr = Number(
        new Intl.DateTimeFormat("en-GB", {
          hour: "numeric",
          hourCycle: "h23",
          timeZone: "Asia/Kolkata",
        }).format(now)
      );
      const online = hr >= CONTACT.openHour && hr < CONTACT.closeHour;
      setS((prev) =>
        prev && prev.time === time && prev.online === online ? prev : { time, online }
      );
    };
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, []);

  const online = s ? s.online : true;
  return (
    <span className="ct-chip ct-r1">
      <i className={`ct-dot ${online ? "" : "ct-dot-away"}`} />
      {s
        ? online
          ? `Online now · ${CONTACT.location} · ${s.time}`
          : `Away · back at ${CONTACT.openHour} AM IST · ${s.time}`
        : "Open for new projects"}
    </span>
  );
}

function Stat({ to, suffix, label }: { to: number; suffix: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const num = numRef.current;
    if (!el || !num) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      num.textContent = String(to);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started) return;
        started = true;
        io.disconnect();
        const t0 = performance.now();
        // writes straight to the DOM: zero React re-renders during the count-up
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / 1600);
          num.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);

  return (
    <div className="ct-stat" ref={ref}>
      <b>
        <span ref={numRef}>0</span>
        {suffix}
      </b>
      <span>{label}</span>
    </div>
  );
}

/* plain wrapper (the magnetic cursor-follow effect is removed) */
function Magnetic({ children }: { children: ReactNode }) {
  return <span className="ct-mag">{children}</span>;
}

function Split({ text, start }: { text: string; start: number }) {
  let n = start;
  const words = text.split(" ");
  return (
    <>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span className="ct-w">
            {w.split("").map((ch) => {
              const i = n++;
              return (
                <span key={i} className="ct-c" style={{ "--i": i } as CSSProperties}>
                  {ch}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </>
  );
}

/* ================================================================== */
/*  HERO                                                               */
/* ================================================================== */

export default function ContactHero() {
  const heroRef = useRef<HTMLElement>(null);

  const [q, setQ] = useState<Quality | null>(null);
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  // detect device quality, then mount the 3D scene only once the browser is idle
  // (text + CSS planet paint instantly, 3D fades in after)
  useEffect(() => {
    setQ(detectQuality());
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const start = () => setMount(true);
    let id: number;
    if (w.requestIdleCallback) id = w.requestIdleCallback(start, { timeout: 700 });
    else id = window.setTimeout(start, 250);
    return () => {
      if (w.cancelIdleCallback) w.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, []);

  // pause rendering when the hero is off-screen
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      threshold: 0.02,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // pause rendering when the tab / app is in the background (saves battery on phones)
  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis, { passive: true } as AddEventListenerOptions);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const onReady = useCallback(() => setReady(true), []);

  const wa = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(
    "Hi ShivayTech! I’d like to talk about a project."
  )}`;

  return (
    <section
      ref={heroRef}
      className={`ct-hero ${inView ? "" : "ct-paused"}`}
      id="ct-hero"
    >
      <style>{CSS}</style>

      <div className="ct-bg" aria-hidden="true">
        <SpaceBackdrop lite />
      </div>

      <div className="ct-shoots" aria-hidden="true">
        <span style={{ "--x": "8%", "--y": "10%", "--dl": "1s" } as CSSProperties} />
        <span style={{ "--x": "38%", "--y": "4%", "--dl": "4.5s" } as CSSProperties} />
        <span style={{ "--x": "62%", "--y": "14%", "--dl": "8s" } as CSSProperties} />
        <span style={{ "--x": "24%", "--y": "28%", "--dl": "11.5s" } as CSSProperties} />
      </div>

      {/* ---------------- 3D stage ---------------- */}
      <div className={`ct-scene ${ready ? "ct-ready" : ""}`}>
        <div className="ct-halo" aria-hidden="true" />
        <div className="ct-halo ct-halo2" aria-hidden="true" />

        {/* "sending a signal" radar rings */}
        <span className="ct-ping" style={{ "--pd": "1.5s" } as CSSProperties} aria-hidden="true" />
        <span className="ct-ping" style={{ "--pd": "3.3s" } as CSSProperties} aria-hidden="true" />
        <span className="ct-ping" style={{ "--pd": "5.1s" } as CSSProperties} aria-hidden="true" />

        <div className="ct-fallback" aria-hidden="true" />

        <div className="ct-cv">
          {q && mount && <PlanetScene q={q} active={inView && tabVisible} onReady={onReady} />}
        </div>

        {/* paper plane delivering your message */}
        <div className="ct-plane-wrap" aria-hidden="true">
          <svg className="ct-plane" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 2 11 13" />
            <path d="M22 2l-7 20-4-9-9-4 20-7z" />
          </svg>
        </div>

        <div className="ct-bubble" role="note">
          <span className="ct-av" aria-hidden="true">ST</span>
          <div className="ct-bub-body">
            <span className="ct-typing" aria-hidden="true"><i /><i /><i /></span>
            <p>Hi! 👋 Got a project in mind? Tell us, we’d love to hear it.</p>
          </div>
        </div>

        <span className="ct-drag" aria-hidden="true">✦ Tap the planet</span>
      </div>

      {/* ---------------- copy ---------------- */}
      <div className="ct-inner">
        <div className="ct-copy">
          <LiveStatus />
          <Greeting />

          <h1 className="ct-title" aria-label="Got an idea? Let’s build it together.">
            <span className="ct-l1" aria-hidden="true">
              <Split text="Got an idea?" start={0} />
            </span>
            <span className="ct-l2" aria-hidden="true">
              <Split text="Let’s build it together." start={12} />
            </span>
          </h1>

          <p className="ct-sub ct-r4">
            No pressure, no jargon. Tell us what you’re dreaming up and we’ll help turn it into a
            website that ranks, loads fast and converts.
          </p>

          <div className="ct-cta ct-r5">
            <Magnetic>
              <a href="#ct-form" className="ct-btn ct-btn-primary">
                <span className="ct-btn-in">
                  Start your project
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </a>
            </Magnetic>
            <Magnetic>
              <a href={wa} target="_blank" rel="noopener noreferrer" className="ct-btn ct-btn-ghost">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
                </svg>
                Chat on WhatsApp
              </a>
            </Magnetic>
          </div>

          <p className="ct-mail ct-r5">
            Prefer email? <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          </p>

          <div className="ct-stats ct-r6">
            {STATS.map((s) => (
              <Stat key={s.label} {...s} />
            ))}
          </div>
        </div>

        <a href="#ct-form" className="ct-scroll ct-r6" aria-label="Scroll to the contact form">
          <span className="ct-mouse" aria-hidden="true" />
          Scroll to the form
        </a>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  STYLES                                                             */
/* ================================================================== */

const CSS = `
.ct-hero{
  position:relative;width:100%;
  min-height:100vh;min-height:100svh;
  background:#000;overflow:hidden;isolation:isolate;
  color:#fff;font-family:inherit;
}
.ct-bg{position:absolute;inset:0;z-index:0;pointer-events:none}

/* stop every CSS animation while the hero is off-screen (free performance) */
.ct-paused *,.ct-paused *::before,.ct-paused *::after{animation-play-state:paused !important}

/* shooting stars (pure CSS) */
.ct-shoots{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.ct-shoots span{
  position:absolute;left:var(--x);top:var(--y);
  width:140px;height:1.5px;opacity:0;
  background:linear-gradient(90deg,rgba(147,197,253,0),#dbeafe);
  transform:translate3d(0,0,0) rotate(30deg);
  animation:ct-shoot 12s linear infinite;animation-delay:var(--dl);
}
@keyframes ct-shoot{
  0%{opacity:0;transform:translate3d(0,0,0) rotate(30deg)}
  1.5%{opacity:1}
  7%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
  100%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
}

/* ---------- stage (pushed right + a bit narrower = gap from the text) ---------- */
.ct-scene{position:absolute;top:0;right:-3%;width:56%;height:100%;z-index:1}
.ct-halo{
  position:absolute;left:50%;top:50%;width:92%;aspect-ratio:1;max-height:130%;
  translate:-50% -50%;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle,rgba(37,99,235,.28) 0%,rgba(37,99,235,.1) 38%,transparent 68%);
  animation:ct-halo 6s ease-in-out infinite;
}
.ct-halo2{
  width:58%;translate:-28% -62%;
  background:radial-gradient(circle,rgba(124,58,237,.22),transparent 65%);
  animation-duration:8s;animation-delay:-3s;
}
@keyframes ct-halo{0%,100%{opacity:.75;scale:1}50%{opacity:1;scale:1.08}}

/* radar "signal" rings */
.ct-ping{
  position:absolute;left:50%;top:50%;height:44%;aspect-ratio:1;translate:-50% -50%;
  border-radius:50%;border:1.5px solid rgba(96,165,250,.55);
  pointer-events:none;opacity:0;
  animation:ct-ping 5.4s ease-out infinite;animation-delay:var(--pd,0s);
}
@keyframes ct-ping{0%{opacity:.6;scale:1}100%{opacity:0;scale:2.3}}

/* instant CSS planet, fades out once the 3D planet is ready */
.ct-fallback{
  position:absolute;left:50%;top:50%;height:44%;aspect-ratio:1;translate:-50% -50%;
  border-radius:50%;pointer-events:none;
  background:radial-gradient(circle at 32% 28%,#7dd3fc 0,#2563eb 30%,#0b1c5c 62%,#020617 100%);
  box-shadow:0 0 70px rgba(59,130,246,.45),inset -22px -22px 55px rgba(0,0,0,.65);
  animation:ct-fb 1.1s ease-out both;
}
.ct-ready .ct-fallback{animation:ct-fb-out .8s ease forwards}
@keyframes ct-fb{from{opacity:0;scale:.6}to{opacity:1;scale:1}}
@keyframes ct-fb-out{from{opacity:1}to{opacity:0;visibility:hidden}}

.ct-cv{
  position:absolute;left:0;top:0;width:88%;height:88%;
  opacity:0;
  transition:opacity 1.2s ease;
}
.ct-ready .ct-cv{opacity:1}
.ct-cv canvas{
  display:block;
  transform:scale(.9);
  transition:transform 1.7s cubic-bezier(.2,.8,.2,1);
}
.ct-ready .ct-cv canvas{transform:none}

/* paper plane */
.ct-plane-wrap{position:absolute;inset:0;z-index:3;pointer-events:none}
.ct-plane{
  position:absolute;left:0;top:0;color:#dbeafe;
  filter:drop-shadow(0 0 8px #60a5fa);
  offset-path:path("M20,560 C160,300 300,520 430,300 S650,120 780,40");
  offset-rotate:auto 45deg;offset-distance:0%;opacity:0;
  animation:ct-fly 16s linear 3.5s infinite;
}
@keyframes ct-fly{
  0%{offset-distance:0%;opacity:0}
  4%{opacity:1}
  34%{offset-distance:100%;opacity:1}
  38%{offset-distance:100%;opacity:0}
  100%{offset-distance:100%;opacity:0}
}

/* welcome chat bubble */
.ct-bubble{
  position:absolute;right:4%;bottom:5%;z-index:3;
  display:flex;gap:10px;align-items:flex-start;
  width:min(285px,82%);padding:12px 14px;
  border-radius:18px 18px 18px 4px;
  background:rgba(10,18,40,.86);
  border:1px solid rgba(96,165,250,.35);
  box-shadow:0 12px 40px rgba(0,0,0,.5),0 0 30px rgba(37,99,235,.25);
  opacity:0;transform:translateY(16px) scale(.96);
  animation:ct-bub .7s cubic-bezier(.2,.9,.3,1.2) 2.3s forwards;
  pointer-events:none;
}
.ct-av{
  flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;
  font-size:12px;font-weight:800;color:#fff;
  background:linear-gradient(135deg,#2563eb,#7c3aed);
  box-shadow:0 0 14px rgba(59,130,246,.6);
}
.ct-bub-body{position:relative;min-width:0}
.ct-bub-body p{margin:0;font-size:13px;line-height:1.45;color:#e2e8f0;font-weight:600;opacity:0;animation:ct-fadein .6s ease 4.2s forwards}
.ct-typing{position:absolute;left:0;top:7px;display:flex;gap:5px;opacity:0;animation:ct-typ 1.8s ease 2.6s both}
.ct-typing i{width:7px;height:7px;border-radius:50%;background:#93c5fd;animation:ct-dot 1s ease-in-out infinite}
.ct-typing i:nth-child(2){animation-delay:.15s}
.ct-typing i:nth-child(3){animation-delay:.3s}
@keyframes ct-bub{to{opacity:1;transform:none}}
@keyframes ct-fadein{to{opacity:1}}
@keyframes ct-typ{0%{opacity:0}12%,88%{opacity:1}100%{opacity:0}}
@keyframes ct-dot{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-4px);opacity:1}}

.ct-drag{
  position:absolute;left:50%;bottom:2.5%;translate:-50% 0;z-index:2;
  font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.45);
  white-space:nowrap;pointer-events:none;
}

/* ---------- copy ---------- */
.ct-inner{
  position:relative;z-index:3;
  min-height:100vh;min-height:100svh;
  display:flex;align-items:center;
  max-width:1280px;margin:0 auto;
  padding:120px clamp(20px,5vw,64px) 96px;
  pointer-events:none;
}
.ct-copy{max-width:540px;pointer-events:none;margin-left:clamp(-64px,-3.5vw,-16px)}
.ct-copy a,.ct-mag,.ct-scroll{pointer-events:auto}

.ct-r1,.ct-r2,.ct-r4,.ct-r5,.ct-r6{
  opacity:0;transform:translateY(24px);
  animation:ct-rise .9s cubic-bezier(.2,.7,.2,1) forwards;
}
.ct-r1{animation-delay:.1s}
.ct-r2{animation-delay:.25s}
.ct-r4{animation-delay:1s}
.ct-r5{animation-delay:1.2s}
.ct-r6{animation-delay:1.4s}
@keyframes ct-rise{to{opacity:1;transform:none}}

.ct-chip{
  display:inline-flex;align-items:center;gap:10px;
  padding:8px 16px;border-radius:999px;
  font-size:12.5px;font-weight:700;letter-spacing:.02em;color:rgba(255,255,255,.88);
  background:rgba(12,20,44,.7);border:1px solid rgba(255,255,255,.14);
}
.ct-dot{width:8px;height:8px;border-radius:50%;background:#34d399;animation:ct-pulse 2s infinite}
.ct-dot-away{background:#fbbf24;animation:none}
@keyframes ct-pulse{
  0%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}
  70%{box-shadow:0 0 0 10px rgba(52,211,153,0)}
  100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}
}

.ct-hello{
  display:flex;align-items:center;gap:10px;margin:24px 0 10px;
  font-size:clamp(17px,1.7vw,21px);font-weight:700;color:#93c5fd;
}
.ct-wave{display:inline-block;transform-origin:70% 70%;animation:ct-wave 2.4s ease-in-out infinite}
.ct-greet{display:inline-block;width:12ch;height:1.5em;overflow:hidden;position:relative}
.ct-gw{display:block;white-space:nowrap;line-height:1.5;animation:ct-gin .55s cubic-bezier(.2,.8,.2,1) both}
.ct-hello-rest{color:rgba(147,197,253,.6);font-weight:600}
@keyframes ct-gin{from{transform:translateY(100%);opacity:0}to{transform:none;opacity:1}}
@keyframes ct-wave{
  0%,60%,100%{transform:rotate(0)}
  10%,30%{transform:rotate(16deg)}
  20%,40%{transform:rotate(-10deg)}
  50%{transform:rotate(8deg)}
}

.ct-title{
  margin:0 0 22px;
  font-size:clamp(2.5rem,5.6vw,4.6rem);
  font-weight:800;letter-spacing:-.035em;line-height:1.04;
}
.ct-l1,.ct-l2{display:block}
.ct-w{display:inline-block;white-space:nowrap}
.ct-c{
  display:inline-block;opacity:0;
  transform:translateY(.6em) scale(.9);filter:blur(8px);
  transform-origin:50% 100%;
  animation:ct-char .9s cubic-bezier(.2,.8,.2,1) forwards;
  animation-delay:calc(.35s + var(--i) * .035s);
}
.ct-l1 .ct-c{color:#fafafa}
.ct-l2{filter:drop-shadow(0 0 26px rgba(59,130,246,.35))}
.ct-l2 .ct-c{
  background:linear-gradient(180deg,#fff 0%,#bfdbfe 40%,#3b82f6 100%);
  -webkit-background-clip:text;background-clip:text;
  -webkit-text-fill-color:transparent;color:transparent;
}
@keyframes ct-char{to{opacity:1;transform:none;filter:blur(0)}}
@keyframes ct-char-m{
  from{opacity:0;transform:translateY(.6em) scale(.9)}
  to{opacity:1;transform:none}
}

.ct-sub{
  margin:0 0 30px;max-width:490px;
  font-size:clamp(15px,1.35vw,18px);line-height:1.65;color:#a1a1aa;font-weight:500;
}

.ct-cta{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:18px}
.ct-mag{display:inline-block;transition:transform .3s cubic-bezier(.2,.7,.2,1)}
.ct-btn{
  display:inline-flex;align-items:center;gap:10px;
  font-size:15px;font-weight:700;text-decoration:none;border-radius:999px;
}
.ct-btn svg{transition:transform .25s ease}
.ct-btn:hover svg{transform:translateX(4px)}

.ct-btn-primary{
  position:relative;overflow:hidden;isolation:isolate;color:#fff;
  box-shadow:0 10px 40px rgba(37,99,235,.45);
}
.ct-btn-primary::before{
  content:"";position:absolute;left:50%;top:50%;width:300%;aspect-ratio:1;translate:-50% -50%;z-index:-2;
  background:conic-gradient(from 0deg,transparent 0 60%,#bfdbfe 80%,transparent 100%);
  animation:ct-spin 3s linear infinite;
}
.ct-btn-primary::after{
  content:"";position:absolute;inset:2px;border-radius:inherit;z-index:-1;
  background:linear-gradient(135deg,#1d4ed8,#3b82f6);transition:background .25s ease;
}
.ct-btn-primary:hover::after{background:linear-gradient(135deg,#2563eb,#60a5fa)}
.ct-btn-in{display:flex;align-items:center;gap:10px;padding:16px 28px}
@keyframes ct-spin{to{rotate:360deg}}

.ct-btn-ghost{
  padding:16px 24px;color:#d1fae5;
  border:1px solid rgba(52,211,153,.45);background:rgba(6,40,30,.4);
  transition:background .25s ease,border-color .25s ease,box-shadow .25s ease;
}
.ct-btn-ghost:hover{background:rgba(16,185,129,.18);border-color:#6ee7b7;box-shadow:0 0 30px rgba(16,185,129,.25)}

.ct-mail{margin:0 0 4px;font-size:13.5px;color:#8b8b95;font-weight:500}
.ct-mail a{color:#93c5fd;text-decoration:none;border-bottom:1px solid rgba(147,197,253,.35);transition:color .2s,border-color .2s}
.ct-mail a:hover{color:#fff;border-color:#fff}

.ct-stats{
  display:flex;margin-top:30px;max-width:490px;
  border:1px solid rgba(96,165,250,.22);border-radius:18px;overflow:hidden;
  background:linear-gradient(180deg,rgba(15,23,42,.72),rgba(2,6,23,.72));
}
.ct-stat{flex:1;padding:14px 16px}
.ct-stat+.ct-stat{border-left:1px solid rgba(96,165,250,.18)}
.ct-stat b{display:block;font-size:clamp(20px,2.4vw,28px);font-weight:800;letter-spacing:-.02em;color:#fff;font-variant-numeric:tabular-nums}
.ct-stat span{display:block;margin-top:2px;font-size:11.5px;color:#8b93a7;font-weight:600}
.ct-stat b span{display:inline;margin:0;font-size:inherit;color:inherit;font-weight:inherit}

.ct-scroll{
  position:absolute;left:clamp(20px,5vw,64px);bottom:30px;
  display:flex;align-items:center;gap:12px;
  font-size:11px;letter-spacing:.14em;text-transform:uppercase;
  color:rgba(255,255,255,.55);text-decoration:none;transition:color .2s;
}
.ct-scroll:hover{color:#fff}
.ct-mouse{position:relative;width:20px;height:32px;border:1.5px solid rgba(255,255,255,.4);border-radius:12px}
.ct-mouse::after{
  content:"";position:absolute;left:50%;top:6px;width:3px;height:7px;margin-left:-1.5px;
  border-radius:2px;background:#60a5fa;animation:ct-wheel 1.8s ease-in-out infinite;
}
@keyframes ct-wheel{0%{opacity:0;transform:translateY(0)}30%{opacity:1}100%{opacity:0;transform:translateY(12px)}}

/* ================================================================== */
/*  TABLET + MOBILE: text on top, planet below                         */
/* ================================================================== */
@media (max-width:900px){
  .ct-hero{
    display:flex;flex-direction:column;
    touch-action:manipulation;                 /* native vertical scroll + pinch zoom, no double-tap delay */
    -webkit-tap-highlight-color:transparent;
    -webkit-text-size-adjust:100%;text-size-adjust:100%;
    contain:layout paint;                      /* isolate repaint cost from the rest of the page */
  }
  .ct-inner{
    min-height:0;order:1;
    padding:calc(104px + env(safe-area-inset-top,0px)) max(22px,env(safe-area-inset-right,0px)) 0 max(22px,env(safe-area-inset-left,0px));
  }
  .ct-copy{max-width:100%;margin-left:0}
  .ct-scroll{display:none}
  .ct-scene{
    position:relative;order:2;right:auto;
    width:100%;height:clamp(340px,72vw,520px);margin-top:18px;
    contain:layout paint;touch-action:manipulation;
  }
  .ct-cv canvas{touch-action:manipulation}
  .ct-fallback,.ct-ping{height:41%}

  /* lighter effects on touch devices */
  .ct-c{filter:none;animation-name:ct-char-m}          /* no per-letter blur */
  .ct-l2{filter:none}                                   /* no big drop-shadow on text */
  .ct-halo2{display:none}
  .ct-ping:nth-of-type(3){display:none}
  .ct-shoots span:nth-child(n+3){display:none}
  .ct-fallback{box-shadow:0 0 44px rgba(59,130,246,.42),inset -18px -18px 40px rgba(0,0,0,.65)}
  .ct-chip{max-width:100%;line-height:1.35}
  .ct-dot{flex:none}
  .ct-btn{min-height:48px}
}

@media (max-width:600px){
  .ct-fallback,.ct-ping{height:38%}
  .ct-drag{display:none}
  .ct-plane-wrap{display:none}                          /* main-thread animation, skipped on phones */
  .ct-bubble{right:auto;left:50%;bottom:3%;margin-left:calc(min(285px,82%) / -2);width:min(285px,82%)}
  .ct-sub{margin-bottom:24px}
  .ct-stats{margin-top:24px}
}

@media (max-width:480px){
  .ct-inner{padding-top:calc(92px + env(safe-area-inset-top,0px))}
  .ct-cta{gap:10px}
  .ct-cta .ct-mag{display:block;flex:1 1 100%}
  .ct-btn{width:100%;justify-content:center}
  .ct-btn-in{justify-content:center}
  .ct-stat{padding:12px 10px}
  .ct-hello-rest{display:none}
  .ct-hello{margin:20px 0 8px}
  .ct-mail{word-break:break-word}
}

/* small phones (iPhone SE, Galaxy A-series, etc.) */
@media (max-width:380px){
  .ct-inner{padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
  .ct-title{font-size:clamp(2.1rem,11vw,2.5rem);margin-bottom:18px}
  .ct-chip{font-size:11.5px;padding:7px 12px;gap:8px}
  .ct-sub{font-size:14.5px}
  .ct-btn{font-size:14.5px}
  .ct-btn-in{padding:15px 20px}
  .ct-btn-ghost{padding:15px 20px}
  .ct-stat b{font-size:18px}
  .ct-stat span{font-size:10.5px}
  .ct-bubble{padding:10px 12px}
  .ct-bub-body p{font-size:12.5px}
}

/* phones in landscape: shorter stage so the text isn't pushed off-screen */
@media (max-width:900px) and (orientation:landscape) and (max-height:520px){
  .ct-inner{padding-top:calc(76px + env(safe-area-inset-top,0px))}
  .ct-scene{height:clamp(260px,62vh,380px)}
  .ct-title{font-size:clamp(2rem,6vw,2.8rem)}
}

@media (prefers-reduced-motion:reduce){
  .ct-r1,.ct-r2,.ct-r4,.ct-r5,.ct-r6,.ct-c,.ct-bubble,.ct-bub-body p{
    animation:none;opacity:1;transform:none;filter:none;
  }
  .ct-halo,.ct-dot,.ct-wave,.ct-shoots span,.ct-btn-primary::before,.ct-mouse::after,.ct-gw{animation:none}
  .ct-ping,.ct-plane,.ct-typing{display:none}
  .ct-cv{opacity:1;transform:none;transition:none}
}
`;