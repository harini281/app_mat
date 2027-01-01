"use client";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, DepthOfField, EffectComposer, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { type DepthOfFieldEffect, ToneMappingMode } from "postprocessing";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { araliyaPetal, band, brilliant, claw, facetPlanes } from "./geometry";
import { beamMaterial, diamondMaterial, petalMaterial, wallMaterial } from "./materials";

export type Progress = RefObject<number>;
type Props = { progress: Progress; lines: () => HTMLElement[]; onReady: () => void; lite: boolean; eventSource?: HTMLElement | null };

const { smoothstep, lerp, damp } = THREE.MathUtils;
const between = (p: number, a: number, b: number) => smoothstep(p, a, b);
const LAMP = new THREE.Vector3(3.6, 5.2, -2.4);
const WALL_Z = -3.2, CAM_Z = 8;
const STONE = 0.46;

/** Camera and framing at each point of the scroll. `y` is the height being looked at, `d` the distance. */
const SHOTS = [
  { p: 0.0, y: 0.0, d: 8, turn: -0.42, tilt: 0.1 }, { p: 0.12, y: 0.0, d: 8, turn: -0.2, tilt: 0.1 }, { p: 0.27, y: 0.5, d: 7.4, turn: 0.5, tilt: 0.2 },
  { p: 0.37, y: 2.5, d: 3.0, turn: 0.9, tilt: 0.3 }, { p: 0.52, y: 1.22, d: 3.7, turn: 1.9, tilt: 0.22 }, { p: 0.66, y: 1.9, d: 4.3, turn: 2.7, tilt: 0.5 },
  { p: 0.81, y: -0.35, d: 6.4, turn: 3.7, tilt: 0.1 }, { p: 1.0, y: 0.15, d: 7.2, turn: 5.2, tilt: 0.12 },
];
function shot(p: number) {
  let i = 0; while (i < SHOTS.length - 2 && p > SHOTS[i + 1].p) i++;
  const a = SHOTS[i], b = SHOTS[i + 1], t = between(p, a.p, b.p);
  return { y: lerp(a.y, b.y, t), d: lerp(a.d, b.d, t), turn: lerp(a.turn, b.turn, t), tilt: lerp(a.tilt, b.tilt, t) };
}

function World({ progress, lines, onReady, lite }: Props) {
  const { size, camera, gl } = useThree();
  const wide = size.width / size.height > 1;
  const p = useRef(0);
  const g = { rig: useRef<THREE.Group>(null), stone: useRef<THREE.Group>(null), halo: useRef<THREE.Group>(null), claws: useRef<THREE.Group>(null), head: useRef<THREE.Group>(null),
    band: useRef<THREE.Group>(null), liner: useRef<THREE.Group>(null), second: useRef<THREE.Group>(null), flowers: useRef<THREE.Group>(null) };
  const wallRef = useRef<THREE.Mesh>(null), dof = useRef<DepthOfFieldEffect>(null), pave = useRef<THREE.InstancedMesh>(null), haloStones = useRef<THREE.InstancedMesh>(null), petals = useRef<THREE.InstancedMesh>(null);

  const kit = useMemo(() => {
    const gem = brilliant(1), small = brilliant(1, 6);
    return {
      gem, small, big: diamondMaterial(facetPlanes(gem), lite ? 4 : 6), tiny: diamondMaterial(facetPlanes(small), 2),
      gold: new THREE.MeshPhysicalMaterial({ color: "#dcb463", metalness: 1, roughness: 0.17, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.15 }),
      rose: new THREE.MeshPhysicalMaterial({ color: "#d08c86", metalness: 1, roughness: 0.22, envMapIntensity: 1.1 }),
      wall: wallMaterial(), petal: petalMaterial(LAMP), petalGeo: araliyaPetal(),
      beam: beamMaterial(LAMP.clone().multiplyScalar(1.25), new THREE.Vector3(-0.7, -0.86, 0.14), 0.25, 15, lite ? 14 : 28),
      band: band(1, 0.17, 0.11), liner: band(0.935, 0.12, 0.035, 0), plain: band(1.02, 0.24, 0.1, 0.9), claw: claw(STONE), collet: band(STONE * 0.45, 0.08, 0.05), haloRim: band(STONE * 1.36, 0.05, 0.05),
    };
  }, [lite]);

  // The headline is painted from the real heading's own position, so the 3D type lands exactly where the HTML type was.
  useEffect(() => {
    let dead = false;
    const paint = async () => {
      await document.fonts.ready; if (dead) return;
      const k = Math.min(2, 2600 / size.width, window.devicePixelRatio * 1.25), c = document.createElement("canvas");
      c.width = size.width * k; c.height = size.height * k;
      const x = c.getContext("2d")!; x.scale(k, k); x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
      const box = gl.domElement.getBoundingClientRect();
      for (const el of lines()) {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el), m = (x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, x.letterSpacing = s.letterSpacing, x.measureText(el.textContent ?? ""));
        x.fillText(el.textContent ?? "", r.left - box.left, r.top - box.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
      }
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      kit.wall.uniforms.uText.value?.dispose(); kit.wall.uniforms.uText.value = t; kit.wall.uniforms.uShow.value = 1;
      requestAnimationFrame(() => requestAnimationFrame(() => !dead && onReady()));
    };
    paint(); return () => { dead = true; };
  }, [size, gl, kit, lines, onReady]);

  const far = CAM_Z * (wide ? 1 : 1.32) - WALL_Z, h = 2 * far * Math.tan(THREE.MathUtils.degToRad(15)), wallW = h * (size.width / size.height);
  const PAVE = 34, HALO = 22;
  const fl = useMemo(() => {
    const at: [number, number, number, number][] = wide
      ? [[-0.35, 2.02, -1.0, 0.2], [2.95, -1.72, 0.6, 0.3], [3.55, 1.85, -1.2, 0.26], [1.0, 0.56, 5.6, 0.17]]
      : [[-1.05, 2.5, 0.4, 0.22], [1.1, -1.75, 0.8, 0.26], [0.75, 2.75, -1.2, 0.2]];
    return at.map((a, i) => ({ at: new THREE.Vector3(a[0], a[1], a[2]), s: a[3], spin: i * 1.7, lean: 0.15 + ((i * 37) % 10) / 22, dir: i % 2 ? 1 : -1 }));
  }, [wide]);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), f: new THREE.Object3D(), m: new THREE.Matrix4(), look: new THREE.Vector3(), focus: new THREE.Vector3() }), []);

  useEffect(() => {
    const o = tmp.o;
    for (let i = 0; i < HALO; i++) { const a = (i / HALO) * Math.PI * 2, r = STONE * 1.36; o.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r); o.rotation.set(0, a, 0); o.scale.setScalar(0.082); o.updateMatrix(); haloStones.current!.setMatrixAt(i, o.matrix); }
    haloStones.current!.instanceMatrix.needsUpdate = true;
  }, [tmp, kit]);

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05);
    p.current = damp(p.current, progress.current ?? 0, 7, dt);
    const q = p.current, t = state.clock.elapsedTime, s = shot(q);
    const open = between(q, 0.17, 0.33) * (1 - between(q, 0.84, 0.97));
    const halo = open * (1 - 0.0), second = between(q, 0.7, 0.8);
    const aside = wide ? lerp(0.95, 1.25, between(q, 0.15, 0.3)) * (1 - between(q, 0.88, 1)) * (s.d / 8) : 0;
    const small = lerp(wide ? 0.86 : 0.74, 1, between(q, 0.06, 0.24) * (1 - between(q, 0.9, 1)));
    const lift = (1 - between(q, 0.06, 0.24)) * (wide ? -0.12 : -0.62) + (wide ? 0 : 0.11 * s.d * between(q, 0.14, 0.3) * (1 - between(q, 0.9, 1)) * 0.9);

    const spread = wide ? 1 : lerp(1.32, 1.75, between(q, 0.1, 0.3));
    camera.position.set(Math.sin(t * 0.18) * 0.07, s.y + s.d * Math.sin(s.tilt) * between(q, 0.1, 0.3), s.d * spread);
    tmp.look.set(0, s.y, 0); if (q < 0.1) camera.position.y = 0; camera.lookAt(tmp.look); camera.updateMatrixWorld();
    // The wall rides with the camera, so it fills the frame from every angle.
    wallRef.current!.quaternion.copy(camera.quaternion); wallRef.current!.position.set(0, 0, -far).applyMatrix4(camera.matrixWorld);

    const rig = g.rig.current!; rig.position.set(aside + (wide ? 0 : 0.28 * (1 - between(q, 0.06, 0.24))), lift, 0); rig.scale.setScalar(small);
    rig.rotation.set(0.1 * (1 - open), s.turn + Math.sin(t * 0.35) * 0.08, 0.16 * (1 - open) * (1 - between(q, 0.1, 0.2)));
    const float = (k: number) => Math.sin(t * 0.8 + k) * 0.018 * open;
    g.stone.current!.position.y = 1.4 + open * 1.25 + float(0); g.stone.current!.rotation.y = t * 0.12;
    g.halo.current!.position.y = 1.43 + halo * 0.62 + float(1); g.halo.current!.scale.setScalar(1 + halo * 0.35);
    g.claws.current!.position.y = 1.4 + open * 0.02 + float(2);
    g.claws.current!.children.forEach((c, i) => { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; c.position.set(Math.cos(a) * open * 0.3, 0, Math.sin(a) * open * 0.3); c.rotation.y = -a; });
    g.head.current!.position.y = 0.98 - open * 0.08;
    g.band.current!.position.y = -open * 0.42; g.liner.current!.position.set(0, -open * 0.42, open * 0.62);

    // The second band is linked at the start, drifts off while the first is open, and comes back to link again.
    const gone = between(q, 0.14, 0.26) * (1 - second), b2 = g.second.current!;
    b2.position.set(-0.98 - gone * 3.4 + second * 0.06, -0.36 - gone * 0.4 - open * 0.5 * second, gone * -1.6);
    b2.rotation.set(0.42, 1.18 + gone * 1.4, 0.5); b2.visible = gone < 0.985;

    const o = tmp.o;
    for (let i = 0; i < PAVE; i++) {
      const side = i % 2 ? 1 : -1, k = Math.floor(i / 2), a = Math.PI / 2 + side * (0.36 + k * 0.083), r = 1.066 + open * (0.16 + 0.1 * Math.sin(i * 2.4) ** 2);
      o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); o.rotation.set(0, 0, a - Math.PI / 2); o.scale.setScalar(0.05); o.updateMatrix(); pave.current!.setMatrixAt(i, o.matrix);
    }
    pave.current!.instanceMatrix.needsUpdate = true;

    let n = 0; const f = tmp.f;
    for (const w of fl) {
      const drift = q * (3.5 + w.at.z * 0.9);
      f.position.set(w.at.x + Math.sin(t * 0.2 + w.spin) * 0.07, w.at.y * (1 + between(q, 0.1, 0.3) * 0.45) + s.y + ((drift * w.dir) % 2) * 0.35 + Math.sin(t * 0.3 + w.spin) * 0.06, Math.min(w.at.z, s.d * 0.7));
      f.rotation.set(-0.3 - w.lean * 0.5 + Math.sin(t * 0.22 + w.spin) * 0.1, w.lean * w.dir + q * 2, w.spin + t * 0.05 * w.dir); f.scale.setScalar(w.s); f.updateMatrix();
      for (let i = 0; i < 5; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, (i / 5) * Math.PI * 2); o.scale.setScalar(1); o.updateMatrix(); petals.current!.setMatrixAt(n++, tmp.m.multiplyMatrices(f.matrix, o.matrix)); }
    }
    petals.current!.instanceMatrix.needsUpdate = true;

    const w = kit.wall.uniforms; w.uAspect.value = size.width / size.height; w.uShow.value = w.uText.value ? 1 - between(q, 0.1, 0.2) : 0;
    kit.beam.uniforms.uTime.value = t; kit.beam.uniforms.uPower.value = 1 + 0.5 * between(q, 0.15, 0.3);

    // Focus sits on the headline and rings at first, then pulls tight onto whichever part is being explained.
    if (dof.current) {
      const coc = dof.current.cocMaterial;
      // Keep a sharp slab in the middle of the focus range instead of a single plane.
      if (!coc.userData.slab) { coc.fragmentShader = coc.fragmentShader.replace("smoothstep(0.0,focusRange", "smoothstep(focusRange*0.5,focusRange*1.35"); coc.userData.slab = true; coc.needsUpdate = true; }
      const close = between(q, 0.2, 0.34) * (1 - between(q, 0.9, 1));
      tmp.focus.set(aside, s.y, 0);
      coc.focusDistance = camera.position.distanceTo(tmp.focus) + (1 - between(q, 0.08, 0.2)) * 1.6;
      coc.focusRange = lerp(4, 1.5, close);
      dof.current.bokehScale = lerp(5, 5.5, close);
    }
  });

  return (
    <>
      <mesh ref={wallRef} material={kit.wall} renderOrder={-2} frustumCulled={false}><planeGeometry args={[wallW, h]} /></mesh>
      <mesh material={kit.beam} renderOrder={5}><sphereGeometry args={[30, 16, 12]} /></mesh>
      <directionalLight position={LAMP.toArray()} intensity={2.4} color="#ffd9ac" />
      <pointLight position={[-4, 1.5, 4]} intensity={26} color="#ffe9e0" />
      <ambientLight intensity={0.25} color="#ffd8d8" />

      <group ref={g.rig}>
        <group ref={g.stone}><mesh geometry={kit.gem} material={kit.big} scale={STONE} /></group>
        <group ref={g.halo}><mesh geometry={kit.haloRim} material={kit.gold} /><instancedMesh ref={haloStones} args={[kit.small, kit.tiny, HALO]} frustumCulled={false} /></group>
        <group ref={g.claws}>{[0, 1, 2, 3].map((i) => <mesh key={i} geometry={kit.claw} material={kit.gold} />)}</group>
        <group ref={g.head}><mesh geometry={kit.collet} material={kit.gold} /></group>
        <group ref={g.band}><mesh geometry={kit.band} material={kit.gold} rotation-x={Math.PI / 2} /><instancedMesh ref={pave} args={[kit.small, kit.tiny, PAVE]} frustumCulled={false} /></group>
        <group ref={g.liner}><mesh geometry={kit.liner} material={kit.rose} rotation-x={Math.PI / 2} /></group>
        <group ref={g.second}><mesh geometry={kit.plain} material={kit.rose} rotation-x={Math.PI / 2} scale={1.08} /></group>
      </group>
      <instancedMesh key={fl.length} ref={petals} args={[kit.petalGeo, kit.petal, fl.length * 5]} frustumCulled={false} />

      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#1a070d"]} />
        <Lightformer intensity={5} position={[2, 5, 2]} scale={[5, 1.2, 1]} color="#fff0dc" />
        <Lightformer intensity={3.2} position={[-5, 1, 3]} scale={[1, 6, 1]} color="#ffffff" />
        <Lightformer intensity={4} position={[5, 0.5, -2]} scale={[1.2, 5, 1]} color="#ffb988" />
        <Lightformer intensity={1.6} position={[0, -4, 3]} scale={[6, 1, 1]} color="#b76e79" />
        <Lightformer intensity={1.6} position={[0, 1, 6]} scale={[2.5, 0.5, 1]} color="#fff7ee" />
      </Environment>

      <EffectComposer multisampling={0} enableNormalPass={false}>
        <DepthOfField ref={dof} focusDistance={0} focalLength={0.05} bokehScale={3} resolutionScale={lite ? 0.4 : 0.6} />
        <Bloom intensity={0.55} luminanceThreshold={0.95} luminanceSmoothing={0.3} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.22} darkness={0.55} />
        <SMAA />
      </EffectComposer>
    </>
  );
}

export default function RingScene(props: Props & { running: boolean }) {
  return (
    <Canvas aria-hidden="true" frameloop={props.running ? "always" : "never"} dpr={props.lite ? [1, 1.4] : [1, 1.75]} camera={{ position: [0, 0, CAM_Z], fov: 30, near: 0.5, far: 60 }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }} onCreated={({ gl }) => { gl.toneMapping = THREE.NoToneMapping; }}>
      <World {...props} />
    </Canvas>
  );
}
