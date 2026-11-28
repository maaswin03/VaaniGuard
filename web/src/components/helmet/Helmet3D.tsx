"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, RoundedBox } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { LEVEL_COLOR, LEVEL_LABEL, worst, type Level, type SensorId } from "@/lib/sensors";

export interface HelmetVisualState {
  status: Level;
  gasLevel: Level;
  envLevel: Level;
  vitalsLevel: Level;
  readings: Record<SensorId, number>;
  levels: Record<SensorId, Level>;
  listening: boolean;
  speaking: boolean;
  sos: boolean;
  headlamp: boolean;
  showLabels: boolean;
  autoRotate: boolean;
  // Off on the home page, so scrolling the page doesn't zoom the helmet.
  zoom?: boolean;
}

const HELMET_Y = 0.12;
const SHELL_SCALE: [number, number, number] = [1, 1.1, 1.15];
const SHELL_YELLOW = "#f2b705";
const CHARCOAL = "#22262b";
const GUNMETAL = "#2c3238";
const ORANGE = "#ea580c";
const DEG = Math.PI / 180;

// Position and orientation of a part sitting on the shell; the part's local +z faces outward.
function onShell(azDeg: number, elDeg: number, offset = 0) {
  const az = azDeg * DEG;
  const el = elDeg * DEG;
  const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const n = new THREE.Vector3(d.x / SHELL_SCALE[0], d.y / SHELL_SCALE[1], d.z / SHELL_SCALE[2]).normalize();
  const p = new THREE.Vector3(d.x * SHELL_SCALE[0], d.y * SHELL_SCALE[1], d.z * SHELL_SCALE[2]).addScaledVector(n, offset);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
  return { position: p, quaternion: q, normal: n };
}

const MOUNTS = {
  lamp: onShell(0, 30),
  camera: onShell(0, 13),
};

interface LabelDef {
  id: string;
  position: [number, number, number];
  text: string;
}

const LABELS: LabelDef[] = [
  { id: "lamp", position: [0, 0.92, 1.1], text: "Headlamp" },
  { id: "camera", position: [0.4, 0.08, 1.36], text: "Camera" },
  { id: "gas", position: [1.3, 0.66, 0], text: "Gas · temp · humidity monitor" },
  { id: "bio", position: [1.34, -0.8, 0.42], text: "HR · SpO₂ ear-clip" },
  { id: "speaker", position: [-1.42, -0.38, 0.05], text: "Speaker" },
  { id: "mic", position: [-0.3, -0.92, 1.22], text: "Microphone" },
  { id: "beacon", position: [0, 1.3, -0.72], text: "Status beacon" },
];

export default function Helmet3D(props: HelmetVisualState) {
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const monitorLevel = worst(props.gasLevel, props.envLevel);

  function labelState(id: string): { dot?: string; active?: boolean } {
    if (id === "gas") return { dot: LEVEL_COLOR[monitorLevel] };
    if (id === "bio") return { dot: LEVEL_COLOR[props.vitalsLevel] };
    if (id === "beacon") return { dot: LEVEL_COLOR[props.sos ? "danger" : props.status] };
    if (id === "speaker") return { active: props.speaking };
    if (id === "mic") return { active: props.listening };
    return {};
  }

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [4.1, 1.3, 4.7], fov: 32 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.25} />
        <directionalLight position={[4, 6, 5]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-5, 2, -4]} intensity={0.7} color={props.sos ? "#ff3b3b" : "#7dd3fc"} />

        <Environment resolution={256}>
          <Lightformer form="rect" intensity={2.5} position={[0, 5, 2]} scale={[8, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[-5, 1, 0]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
          <Lightformer form="rect" intensity={1.2} position={[5, 1, 0]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
          <Lightformer form="ring" intensity={1.5} color="#fde68a" position={[0, 2, -5]} scale={3} />
        </Environment>

        <group position={[0, HELMET_Y, 0]}>
          <Shell />
          <Headlamp on={props.headlamp} />
          <CameraModule />
          <GasMonitor readings={props.readings} levels={props.levels} level={monitorLevel} />
          <EarCup side={-1} speaking={props.speaking} />
          <EarCup side={1} speaking={props.speaking} />
          <BioClip heartRate={props.readings.hr} level={props.vitalsLevel} />
          <MicBoom listening={props.listening} />
          <Beacon status={props.status} sos={props.sos} />
          {props.sos && <SosHalo />}
        </group>
        {props.showLabels && <LabelProjector refs={labelRefs} />}

        <ContactShadows position={[0, -0.95, 0]} opacity={0.55} scale={6} blur={2.6} far={2.5} />

        <OrbitControls
          enablePan={false}
          enableZoom={props.zoom ?? true}
          minDistance={2.8}
          maxDistance={8}
          minPolarAngle={0.35}
          maxPolarAngle={Math.PI / 1.8}
          target={[0, -0.06, 0.15]}
          autoRotate={props.autoRotate}
          autoRotateSpeed={0.7}
        />
      </Canvas>

      {props.showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {LABELS.map((l, i) => (
            <div
              key={l.id}
              ref={(el) => {
                labelRefs.current[i] = el;
              }}
              className="absolute left-0 top-0 opacity-0 transition-opacity duration-300"
            >
              <PartLabel text={l.text} {...labelState(l.id)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LabelProjector({ refs }: { refs: React.RefObject<(HTMLDivElement | null)[]> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const cam = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera, size }) => {
    cam.copy(camera.position).setY(camera.position.y - HELMET_Y).normalize();
    LABELS.forEach((l, i) => {
      const el = refs.current[i];
      if (!el) return;
      v.set(l.position[0], l.position[1] + HELMET_Y, l.position[2]);
      dir.set(l.position[0], l.position[1], l.position[2]).normalize();
      const facing = dir.dot(cam);
      v.project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.opacity = facing < -0.1 ? "0.18" : "1";
    });
  });
  return null;
}

function Shell() {
  const brimGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const mid = -Math.PI / 2;
    const half = 1.05;
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const t = mid - half + (2 * half * i) / steps;
      const r = 1 + 0.34 * Math.pow(Math.max(0, Math.cos(((t - mid) / half) * (Math.PI / 2))), 1.4);
      if (i === 0) shape.moveTo(Math.cos(t) * r, Math.sin(t) * r);
      else shape.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    for (let i = steps; i >= 0; i--) {
      const t = mid - half + (2 * half * i) / steps;
      shape.lineTo(Math.cos(t) * 0.96, Math.sin(t) * 0.96);
    }
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 3,
      curveSegments: 24,
    });
  }, []);

  const bandRadius = (y: number) => Math.sqrt(1 - y * y) + 0.006;

  return (
    <group scale={SHELL_SCALE}>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[1, 96, 64, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color={SHELL_YELLOW} roughness={0.32} clearcoat={1} clearcoatRoughness={0.15} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.965, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#1a1c1f" roughness={0.9} side={THREE.BackSide} />
      </mesh>

      {[-0.32, 0, 0.32].map((tilt) => (
        <group key={tilt} rotation={[0, 0, tilt]}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[1.004, tilt === 0 ? 0.05 : 0.03, 16, 96, Math.PI]} />
            <meshPhysicalMaterial color={SHELL_YELLOW} roughness={0.3} clearcoat={1} />
          </mesh>
        </group>
      ))}

      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[bandRadius(0.34), bandRadius(0.26), 0.08, 96, 1, true]} />
        <meshStandardMaterial
          color="#d4d8dd"
          metalness={0.7}
          roughness={0.22}
          emissive="#9ca3af"
          emissiveIntensity={0.15}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.035, 12, 96]} />
        <meshPhysicalMaterial color={SHELL_YELLOW} roughness={0.35} clearcoat={0.8} />
      </mesh>

      <mesh geometry={brimGeometry} rotation={[-Math.PI / 2 - 0.12, 0, 0]} position={[0, -0.02, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={SHELL_YELLOW} roughness={0.34} clearcoat={1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Headlamp({ on }: { on: boolean }) {
  const beamMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uColor: { value: new THREE.Color("#fff3c4") }, uStrength: { value: 0.32 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying vec2 vUv;
          void main(){ float a = pow(vUv.y, 2.2) * uStrength; gl_FragColor = vec4(uColor * a, a); }`,
      }),
    [],
  );
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0, 4);
    return o;
  }, []);

  return (
    <group position={MOUNTS.lamp.position} quaternion={MOUNTS.lamp.quaternion}>
      <RoundedBox args={[0.24, 0.15, 0.03]} radius={0.012} position={[0, 0, 0.012]} castShadow>
        <meshStandardMaterial color={CHARCOAL} roughness={0.6} />
      </RoundedBox>
      {[-0.135, 0.135].map((x) => (
        <mesh key={x} position={[x, 0, 0.004]}>
          <boxGeometry args={[0.04, 0.05, 0.012]} />
          <meshStandardMaterial color="#111316" roughness={0.9} />
        </mesh>
      ))}

      <group rotation={[0.66, 0, 0]} position={[0, 0, 0.03]}>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.045, 0.03]}>
          <cylinderGeometry args={[0.024, 0.024, 0.12, 20]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.3} />
        </mesh>

        <group position={[0, 0.1, 0.09]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.078, 0.15, 40]} />
            <meshStandardMaterial color={GUNMETAL} metalness={0.55} roughness={0.35} />
          </mesh>
          {[-0.045, -0.02, 0.005].map((z) => (
            <mesh key={z} position={[0, 0, z]}>
              <torusGeometry args={[0.086, 0.006, 8, 40]} />
              <meshStandardMaterial color="#1b1f24" metalness={0.6} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.075]}>
            <torusGeometry args={[0.09, 0.016, 16, 48]} />
            <meshStandardMaterial color="#aab2bb" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.05]}>
            <coneGeometry args={[0.078, 0.05, 32, 1, true]} />
            <meshStandardMaterial
              color="#e5e7eb"
              metalness={1}
              roughness={0.08}
              emissive="#fff1b8"
              emissiveIntensity={on ? 0.8 : 0}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, 0.042]}>
            <sphereGeometry args={[0.018, 16, 12]} />
            <meshStandardMaterial color="#fffbea" emissive="#fff1b8" emissiveIntensity={on ? 5 : 0} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.077]}>
            <circleGeometry args={[0.078, 40]} />
            <meshPhysicalMaterial
              color="#ffffff"
              transparent
              opacity={on ? 0.85 : 0.25}
              roughness={0}
              clearcoat={1}
              emissive="#fff1b8"
              emissiveIntensity={on ? 1.6 : 0}
            />
          </mesh>
          <mesh position={[0, 0, -0.076]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[0.078, 32]} />
            <meshStandardMaterial color="#15181c" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.088, -0.02]}>
            <cylinderGeometry args={[0.018, 0.02, 0.016, 16]} />
            <meshStandardMaterial color={ORANGE} roughness={0.5} />
          </mesh>

          {on && (
            <>
              <mesh material={beamMaterial} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.58]}>
                <coneGeometry args={[0.75, 3, 48, 1, true]} />
              </mesh>
              <primitive object={target} />
              <spotLight
                position={[0, 0, 0.08]}
                target={target}
                angle={0.45}
                penumbra={0.6}
                intensity={18}
                distance={7}
                color="#fff3c4"
              />
            </>
          )}
        </group>
      </group>
    </group>
  );
}

function CameraModule() {
  const recRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (recRef.current) recRef.current.emissiveIntensity = Math.sin(clock.elapsedTime * 3) > 0 ? 2.5 : 0.2;
  });

  return (
    <group position={MOUNTS.camera.position} quaternion={MOUNTS.camera.quaternion}>
      <RoundedBox args={[0.34, 0.11, 0.025]} radius={0.01} position={[0, 0, 0.01]} castShadow>
        <meshStandardMaterial color={CHARCOAL} roughness={0.6} />
      </RoundedBox>

      <group rotation={[0.24, 0, 0]} position={[0, 0, 0.02]}>
        <RoundedBox args={[0.29, 0.125, 0.1]} radius={0.025} position={[0, 0, 0.055]} castShadow>
          <meshStandardMaterial color="#1d2126" metalness={0.35} roughness={0.45} />
        </RoundedBox>
        <RoundedBox args={[0.265, 0.1, 0.012]} radius={0.004} position={[0, 0, 0.105]}>
          <meshPhysicalMaterial color="#0d0f12" roughness={0.15} clearcoat={1} />
        </RoundedBox>

        <group position={[0.035, 0, 0.11]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.02]}>
            <cylinderGeometry args={[0.048, 0.052, 0.045, 40]} />
            <meshStandardMaterial color="#121418" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.043]}>
            <torusGeometry args={[0.046, 0.006, 12, 48]} />
            <meshStandardMaterial color="#aab2bb" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.0435]}>
            <circleGeometry args={[0.04, 40]} />
            <meshPhysicalMaterial color="#06122a" metalness={0.9} roughness={0.05} clearcoat={1} />
          </mesh>
          <mesh position={[0, 0, 0.044]}>
            <circleGeometry args={[0.017, 32]} />
            <meshStandardMaterial color="#1d4ed8" emissive="#1e3a8a" emissiveIntensity={0.7} roughness={0.1} />
          </mesh>
          <mesh position={[0.012, 0.012, 0.0445]}>
            <circleGeometry args={[0.005, 12]} />
            <meshBasicMaterial color="#cbd5e1" />
          </mesh>
        </group>

        {[-0.055, 0.115].map((x) => (
          <mesh key={x} position={[x, 0, 0.1115]}>
            <circleGeometry args={[0.012, 20]} />
            <meshStandardMaterial color="#3b0a0a" emissive="#b91c1c" emissiveIntensity={0.5} roughness={0.2} />
          </mesh>
        ))}
        <mesh position={[-0.11, 0.03, 0.1115]}>
          <circleGeometry args={[0.007, 16]} />
          <meshStandardMaterial ref={recRef} color="#ef4444" emissive="#ef4444" emissiveIntensity={2} toneMapped={false} />
        </mesh>
        {[-0.12, -0.105, -0.09].map((x) => (
          <mesh key={x} position={[x, -0.025, 0.1115]}>
            <circleGeometry args={[0.0035, 10]} />
            <meshBasicMaterial color="#000000" />
          </mesh>
        ))}
        <mesh position={[-0.08, 0.066, 0.06]}>
          <cylinderGeometry args={[0.013, 0.015, 0.012, 16]} />
          <meshStandardMaterial color={ORANGE} roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

const LCD_COLOR: Record<Level, string> = { safe: "#86efac", warning: "#fbbf24", danger: "#f87171" };

const LCD_CELLS: { id: SensorId; label: string; unit: string; digits: number }[] = [
  { id: "h2s", label: "H2S", unit: "ppm", digits: 1 },
  { id: "ch4", label: "CH4", unit: "%LEL", digits: 0 },
  { id: "co", label: "CO", unit: "ppm", digits: 0 },
  { id: "o2", label: "O2", unit: "%", digits: 1 },
  { id: "temp", label: "TEMP", unit: "°C", digits: 1 },
  { id: "humidity", label: "RH", unit: "%", digits: 0 },
];

const LCD_W = 360;
const LCD_H = 208;

// Upright clip-on monitor on the right side of the shell; local +z faces outward (+x world).
function GasMonitor({
  readings,
  levels,
  level,
}: {
  readings: Record<SensorId, number>;
  levels: Record<SensorId, Level>;
  level: Level;
}) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const lcdMaterial = useRef<THREE.MeshBasicMaterial>(null);
  const lcd = useRef<{ canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } | null>(null);
  const color = LEVEL_COLOR[level];

  useEffect(() => {
    if (!lcd.current) {
      const c = document.createElement("canvas");
      c.width = LCD_W;
      c.height = LCD_H;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      lcd.current = { canvas: c, texture: t };
    }
    const { canvas, texture } = lcd.current;
    if (lcdMaterial.current && lcdMaterial.current.map !== texture) {
      lcdMaterial.current.map = texture;
      lcdMaterial.current.color.set("#ffffff");
      lcdMaterial.current.needsUpdate = true;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#07130c";
    ctx.fillRect(0, 0, LCD_W, LCD_H);
    ctx.font = "bold 18px ui-monospace, Menlo, monospace";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#6ee7a0";
    ctx.fillText("GAS + ENV", 12, 24);
    ctx.textAlign = "right";
    ctx.fillStyle = LCD_COLOR[level];
    ctx.fillText(LEVEL_LABEL[level].toUpperCase(), LCD_W - 12, 24);
    ctx.textAlign = "left";
    ctx.fillStyle = "#1f3a2a";
    ctx.fillRect(12, 33, LCD_W - 24, 2);
    ctx.fillRect(12, 120, LCD_W - 24, 1);
    ctx.fillRect(126, 44, 1, 156);
    ctx.fillRect(240, 44, 1, 156);

    LCD_CELLS.forEach((cell, i) => {
      const x = 16 + (i % 3) * 114;
      const y = i < 3 ? 58 : 144;
      ctx.font = "14px ui-monospace, Menlo, monospace";
      ctx.fillStyle = "#4ade80aa";
      ctx.fillText(cell.label, x, y);
      ctx.font = "bold 34px ui-monospace, Menlo, monospace";
      ctx.fillStyle = LCD_COLOR[levels[cell.id]];
      ctx.fillText(readings[cell.id].toFixed(cell.digits), x, y + 40);
      ctx.font = "12px ui-monospace, Menlo, monospace";
      ctx.fillStyle = "#4ade8099";
      ctx.textAlign = "right";
      ctx.fillText(cell.unit, x + 104, y);
      ctx.textAlign = "left";
    });
    texture.needsUpdate = true;
  }, [readings, levels, level]);

  useEffect(() => () => lcd.current?.texture.dispose(), []);

  useFrame(({ clock }) => {
    if (!ledRef.current) return;
    const t = clock.elapsedTime;
    ledRef.current.emissiveIntensity =
      level === "danger"
        ? Math.sin(t * 12) > 0
          ? 3.5
          : 0.2
        : 1.2 + Math.sin(t * (level === "warning" ? 4 : 1.2)) * (level === "safe" ? 0.4 : 1.4);
  });

  const D = 0.055;
  return (
    <group position={[1.03, 0.32, 0]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 0, -0.07]}>
        <boxGeometry args={[0.11, 0.12, 0.09]} />
        <meshStandardMaterial color="#8b939c" metalness={0.8} roughness={0.3} />
      </mesh>

      <RoundedBox args={[0.4, 0.27, D]} radius={0.02} castShadow>
        <meshStandardMaterial color="#1c2024" roughness={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.045, D + 0.014]} radius={0.018} position={[0, 0.125, 0]}>
        <meshStandardMaterial color={ORANGE} roughness={0.65} />
      </RoundedBox>
      <RoundedBox args={[0.42, 0.05, D + 0.014]} radius={0.018} position={[0, -0.125, 0]}>
        <meshStandardMaterial color={ORANGE} roughness={0.65} />
      </RoundedBox>
      {[-0.195, 0.195].map((x) => (
        <RoundedBox key={x} args={[0.035, 0.27, D + 0.014]} radius={0.014} position={[x, 0, 0]}>
          <meshStandardMaterial color={ORANGE} roughness={0.65} />
        </RoundedBox>
      ))}

      <mesh position={[-0.025, 0.004, D / 2 + 0.0005]}>
        <planeGeometry args={[0.285, 0.172]} />
        <meshStandardMaterial color="#0a0c0e" roughness={0.3} />
      </mesh>
      <mesh position={[-0.025, 0.004, D / 2 + 0.0015]}>
        <planeGeometry args={[0.27, 0.156]} />
        <meshBasicMaterial ref={lcdMaterial} color="#07130c" toneMapped={false} />
      </mesh>

      {[0.04, -0.03].map((y) => (
        <mesh key={y} rotation={[Math.PI / 2, 0, 0]} position={[0.148, y, D / 2 + 0.004]}>
          <cylinderGeometry args={[0.015, 0.015, 0.01, 20]} />
          <meshStandardMaterial color="#30363d" roughness={0.6} />
        </mesh>
      ))}

      <mesh position={[0, 0.125, D / 2 + 0.0075]}>
        <boxGeometry args={[0.22, 0.014, 0.004]} />
        <meshStandardMaterial ref={ledRef} color={color} emissive={color} emissiveIntensity={1.2} toneMapped={false} />
      </mesh>

      {[-0.15, -0.09, -0.03, 0.03].map((x) => (
        <group key={x} position={[x, -0.125, D / 2 + 0.0075]}>
          <mesh>
            <circleGeometry args={[0.012, 20]} />
            <meshStandardMaterial color="#0b0c0e" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0, 0.001]}>
            <ringGeometry args={[0.012, 0.016, 20]} />
            <meshStandardMaterial color="#3f454d" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0.1 + i * 0.016, -0.125, D / 2 + 0.0075]}>
          <planeGeometry args={[0.007, 0.03]} />
          <meshStandardMaterial color="#0b0c0e" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// Earlobe pulse-oximeter clip: two spring-loaded arms with facing silicone pads (red/IR emitter + detector).
function BioClip({ heartRate, level }: { heartRate: number; level: Level }) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const glowRef = useRef<THREE.MeshStandardMaterial>(null);
  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.1, -0.55, 0.21),
      new THREE.Vector3(1.11, -0.6, 0.26),
      new THREE.Vector3(1.04, -0.605, 0.275),
      new THREE.Vector3(0.995, -0.6, 0.27),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.008, 8, false);
  }, []);

  useFrame(({ clock }) => {
    const beats = (clock.elapsedTime * heartRate) / 60;
    const pulse = beats - Math.floor(beats) < 0.14;
    if (ledRef.current) ledRef.current.emissiveIntensity = pulse ? 4 : 0.6;
    if (glowRef.current) glowRef.current.emissiveIntensity = pulse ? 2.2 : 0.8;
  });

  const status = LEVEL_COLOR[level];
  const BODY = "#2f343b";
  const PAD = "#cbd5e1";

  return (
    <group>
      <mesh geometry={cable}>
        <meshStandardMaterial color="#2a2e33" roughness={0.6} />
      </mesh>
      <group position={[0.995, -0.69, 0.27]} scale={1.5}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.055, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.052, 16]} />
          <meshStandardMaterial color="#9aa3ad" metalness={0.85} roughness={0.25} />
        </mesh>
        {[-0.016, 0, 0.016].map((z) => (
          <mesh key={z} position={[0, 0.055, z]}>
            <torusGeometry args={[0.015, 0.003, 8, 20]} />
            <meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}
        <mesh position={[0, 0.072, 0]}>
          <cylinderGeometry args={[0.009, 0.011, 0.02, 12]} />
          <meshStandardMaterial color="#1f2328" roughness={0.6} />
        </mesh>

        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.02, 0.055, 0]} rotation={[0, 0, s * 0.18]}>
            <RoundedBox args={[0.016, 0.1, 0.044]} radius={0.007} position={[0, -0.04, 0]} castShadow>
              <meshStandardMaterial color={BODY} roughness={0.5} />
            </RoundedBox>
            <RoundedBox args={[0.02, 0.035, 0.05]} radius={0.008} position={[s * 0.004, 0.012, 0]}>
              <meshStandardMaterial color={BODY} roughness={0.5} />
            </RoundedBox>
            {[0.004, 0.014, 0.024].map((y) => (
              <mesh key={y} position={[s * 0.0145, y, 0]}>
                <boxGeometry args={[0.002, 0.003, 0.04]} />
                <meshStandardMaterial color="#111316" />
              </mesh>
            ))}
          </group>
        ))}

        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.013, -0.045, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.024, 0.024, 0.012, 28]} />
              <meshStandardMaterial color={PAD} roughness={0.85} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} position={[s * -0.0065, 0, 0]}>
              <cylinderGeometry args={[0.009, 0.009, 0.002, 16]} />
              <meshStandardMaterial
                ref={s === 1 ? glowRef : undefined}
                color="#7f1d1d"
                emissive="#ef4444"
                emissiveIntensity={0.8}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        <mesh position={[0.036, -0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.005, 12]} />
          <meshStandardMaterial ref={ledRef} color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} toneMapped={false} />
        </mesh>
        <mesh position={[0.034, 0.0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.004, 12]} />
          <meshStandardMaterial color={status} emissive={status} emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function EarCup({ side, speaking }: { side: -1 | 1; speaking: boolean }) {
  const ringRef = useRef<THREE.MeshStandardMaterial>(null);
  const waves = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.emissiveIntensity = speaking ? 1.5 + Math.abs(Math.sin(t * 9)) * 2 : 0.25;
    }
    waves.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.9 + i / 3) % 1;
      m.visible = speaking;
      m.scale.setScalar(0.6 + p * 1.6);
      m.position.x = side * (0.09 + p * 0.35);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.55;
    });
  });

  return (
    <group position={[side * 1.06, -0.38, 0.04]}>
      <mesh position={[side * -0.005, 0.27, 0]} rotation={[0, 0, side * 0.08]}>
        <boxGeometry args={[0.05, 0.42, 0.07]} />
        <meshStandardMaterial color="#3a3f46" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.23, 0.25, 0.14, 40]} />
        <meshStandardMaterial color={CHARCOAL} roughness={0.55} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[side * 0.075, 0, 0]}>
        <cylinderGeometry args={[0.19, 0.21, 0.02, 40]} />
        <meshPhysicalMaterial color={SHELL_YELLOW} roughness={0.35} clearcoat={1} />
      </mesh>
      <mesh rotation={[0, (side * Math.PI) / 2, 0]} position={[side * 0.087, 0, 0]}>
        <circleGeometry args={[0.12, 40]} />
        <meshStandardMaterial color="#121417" roughness={0.95} />
      </mesh>
      <mesh rotation={[0, (side * Math.PI) / 2, 0]} position={[side * 0.089, 0, 0]}>
        <torusGeometry args={[0.135, 0.012, 12, 48]} />
        <meshStandardMaterial ref={ringRef} color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.25} toneMapped={false} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            waves.current[i] = m;
          }}
          rotation={[0, (side * Math.PI) / 2, 0]}
          visible={false}
        >
          <torusGeometry args={[0.15, 0.006, 8, 48]} />
          <meshBasicMaterial color="#67e8f9" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function MicBoom({ listening }: { listening: boolean }) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const tube = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.1, -0.42, 0.16),
      new THREE.Vector3(-1.06, -0.58, 0.55),
      new THREE.Vector3(-0.8, -0.7, 0.92),
      new THREE.Vector3(-0.38, -0.72, 1.1),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.02, 12, false);
  }, []);

  useFrame(({ clock }) => {
    if (!ledRef.current) return;
    const t = clock.elapsedTime;
    ledRef.current.emissiveIntensity = listening ? 1 + Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3)) * 3.5 : 0.15;
  });

  return (
    <group>
      <mesh geometry={tube} castShadow>
        <meshStandardMaterial color="#2a2e33" metalness={0.6} roughness={0.35} />
      </mesh>
      <group position={[-0.33, -0.725, 1.12]} rotation={[0, 0.9, 0]}>
        <mesh scale={[1, 1, 1.5]} castShadow>
          <sphereGeometry args={[0.062, 24, 16]} />
          <meshStandardMaterial color="#0e0f11" roughness={1} />
        </mesh>
        <mesh position={[0, 0, -0.085]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.045, 0.01, 10, 32]} />
          <meshStandardMaterial ref={ledRef} color="#22d3ee" emissive="#22d3ee" emissiveIntensity={0.15} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

const BEACON = onShell(180, 55, -0.005);

function Beacon({ status, sos }: { status: Level; sos: boolean }) {
  const domeRef = useRef<THREE.MeshStandardMaterial>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const color = sos ? LEVEL_COLOR.danger : LEVEL_COLOR[status];

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let k: number;
    if (sos) k = Math.sin(t * 18) > 0 ? 1 : 0.05;
    else if (status === "danger") k = 0.5 + 0.5 * Math.sin(t * 10);
    else if (status === "warning") k = 0.5 + 0.5 * Math.sin(t * 4);
    else k = 0.55 + 0.25 * Math.sin(t * 1.4);
    if (domeRef.current) domeRef.current.emissiveIntensity = 0.4 + k * 3;
    if (lightRef.current) lightRef.current.intensity = k * (sos ? 6 : 2.5);
  });

  return (
    <group position={BEACON.position} rotation={[Math.atan2(BEACON.normal.z, BEACON.normal.y), 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.07, 0.085, 0.04, 32]} />
        <meshStandardMaterial color={CHARCOAL} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <sphereGeometry args={[0.06, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          ref={domeRef}
          color={color}
          emissive={color}
          emissiveIntensity={1}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.12, 0]} color={color} distance={2.2} intensity={1} />
    </group>
  );
}

function SosHalo() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const p = (clock.elapsedTime * 0.8) % 1;
    ref.current.scale.setScalar(1 + p * 1.2);
    (ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.45;
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.05, 0]}>
      <ringGeometry args={[1.25, 1.33, 96]} />
      <meshBasicMaterial color="#ef4444" transparent opacity={0.4} depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  );
}

function PartLabel({ text, dot, active }: { text: string; dot?: string; active?: boolean }) {
  return (
    <div
      className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium tracking-wide backdrop-blur-sm transition-colors ${
        active ? "border-cyan-300/70 bg-cyan-400/20 text-cyan-100" : "border-white/15 bg-black/55 text-zinc-200"
      }`}
    >
      {(dot || active) && <span className="h-1.5 w-1.5 rounded-full" style={{ background: active ? "#22d3ee" : dot }} />}
      {text}
    </div>
  );
}
