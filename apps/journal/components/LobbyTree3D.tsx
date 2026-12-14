"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

type Props = { growth: number; branchColors: string[] };

const CANOPY = [
  [-0.82, 2.45, 0.13, 0.67], [0.76, 2.58, -0.08, 0.7],
  [-0.18, 3.03, -0.08, 0.76], [0.02, 2.22, 0.43, 0.72],
  [-1.17, 1.98, -0.11, 0.52], [1.18, 2.04, 0.13, 0.56],
  [-0.55, 1.78, -0.44, 0.55], [0.55, 1.82, -0.42, 0.56],
  [0.03, 2.66, 0.49, 0.62],
] as const;

function makeSegment(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.43, radius, direction.length(), 7),
    material,
  );
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Small original WebGL scene: a procedural 3D skill tree, grown from branch activity. */
export default function LobbyTree3D({ growth, branchColors }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = host.current;
    const surface = canvas.current;
    if (!root || !surface) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: surface, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      root.dataset.ready = "fallback";
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 3.55, 8.8);
    camera.lookAt(0, 1.55, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene.add(new THREE.HemisphereLight(0xe4f8ff, 0x73917a, 2.05));
    const sun = new THREE.DirectionalLight(0xfff4d8, 3.3);
    sun.position.set(-4, 8, 5);
    scene.add(sun);
    const rim = new THREE.PointLight(0x73d9ef, 13, 12, 2);
    rim.position.set(3.3, 3.7, 2.2);
    scene.add(rim);

    const world = new THREE.Group();
    scene.add(world);
    const tree = new THREE.Group();
    world.add(tree);
    const growthRatio = THREE.MathUtils.clamp(growth / 100, 0.12, 1);
    tree.scale.setScalar(0.84 + growthRatio * 0.2);

    const bark = new THREE.MeshStandardMaterial({ color: 0x916c49, roughness: 0.88, metalness: 0.02 });
    const barkLight = new THREE.MeshStandardMaterial({ color: 0xb18a5d, roughness: 0.82 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.28, 2.55, 10), bark);
    trunk.position.y = 1.17;
    trunk.castShadow = true;
    tree.add(trunk);

    const branchEnds: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(0, 1.14, 0), new THREE.Vector3(-0.88, 2.23, 0.02)],
      [new THREE.Vector3(0, 1.48, 0), new THREE.Vector3(0.91, 2.46, -0.05)],
      [new THREE.Vector3(0, 1.84, 0), new THREE.Vector3(-0.58, 2.83, -0.07)],
      [new THREE.Vector3(0, 2.16, 0), new THREE.Vector3(0.56, 3.0, 0.08)],
      [new THREE.Vector3(0, 1.0, 0.03), new THREE.Vector3(0.58, 1.85, 0.43)],
      [new THREE.Vector3(0, 1.32, 0), new THREE.Vector3(-0.65, 1.93, -0.42)],
    ];
    branchEnds.forEach(([a, b], index) => {
      tree.add(makeSegment(a, b, index < 2 ? 0.13 : 0.1, index % 2 ? bark : barkLight));
    });

    const leafMaterials = [0x4f9d79, 0x68b78b, 0x86c997, 0x419171].map((color) =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0.01, flatShading: true }),
    );
    const crownGeometry = new THREE.IcosahedronGeometry(0.61, 1);
    CANOPY.forEach(([x, y, z, size], index) => {
      const crown = new THREE.Mesh(crownGeometry, leafMaterials[index % leafMaterials.length]);
      crown.position.set(x, y, z);
      crown.scale.set(size * 1.05, size * 0.86, size);
      crown.castShadow = true;
      crown.userData.sway = 0.13 + index * 0.012;
      crown.userData.phase = index * 0.78;
      tree.add(crown);
    });

    // Fine, individually placed leaves make the crown feel volumetric while
    // keeping the scene small enough for mid-range phones.
    const leafGeometry = new THREE.IcosahedronGeometry(0.075, 0);
    const leafCount = Math.round(220 * growthRatio);
    const leaves = leafMaterials.map((material) => new THREE.InstancedMesh(leafGeometry, material, leafCount));
    const random = (() => { let seed = 97531; return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; })();
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let attempt = 0; attempt < leafCount * 8 && placed < leafCount; attempt++) {
      const clusterIndex = Math.floor(random() * CANOPY.length);
      const [cx, cy, cz, size] = CANOPY[clusterIndex];
      const x = (random() * 2 - 1) * size;
      const y = (random() * 2 - 1) * size * 0.84;
      const z = (random() * 2 - 1) * size;
      if ((x * x) / (size * size) + (y * y) / (size * size * 0.72) + (z * z) / (size * size) > 1) continue;
      dummy.position.set(cx + x, cy + y, cz + z);
      dummy.rotation.set(random() * 3, random() * 6, random() * 3);
      const leafSize = 0.56 + random() * 0.76;
      dummy.scale.set(leafSize, leafSize * (0.65 + random() * 0.5), leafSize);
      dummy.updateMatrix();
      leaves[placed % leaves.length].setMatrixAt(Math.floor(placed / leaves.length), dummy.matrix);
      placed++;
    }
    leaves.forEach((mesh, index) => {
      mesh.count = Math.ceil(placed / leaves.length);
      mesh.position.y = 0.015 * index;
      mesh.castShadow = true;
      tree.add(mesh);
    });

    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(2.18, 2.3, 0.28, 48),
      new THREE.MeshStandardMaterial({ color: 0x9ac9b3, roughness: 0.9, metalness: 0.02 }),
    );
    island.position.y = -0.16;
    island.receiveShadow = true;
    world.add(island);
    const islandEdge = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.035, 8, 56),
      new THREE.MeshStandardMaterial({ color: 0xa2d9e7, emissive: 0x398ca8, emissiveIntensity: 0.28, roughness: 0.35 }),
    );
    islandEdge.rotation.x = Math.PI / 2;
    islandEdge.position.y = -0.01;
    world.add(islandEdge);

    const questOrbs: THREE.Group[] = [];
    branchColors.slice(0, 5).forEach((value, index) => {
      const anchors = [[-1.42, 2.16, 0.58], [1.42, 2.38, 0.56], [-0.68, 3.08, 0.24], [0.73, 3.04, 0.22], [0.04, 1.6, 0.84]];
      let color = new THREE.Color(0x59acd3);
      try { color = new THREE.Color(value); } catch { /* use the sky-blue fallback */ }
      const group = new THREE.Group();
      group.position.set(anchors[index][0], anchors[index][1], anchors[index][2]);
      group.userData.phase = index * 1.15;
      group.userData.baseY = group.position.y;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 16, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.78, roughness: 0.2, metalness: 0.2 }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.16, 0.013, 8, 28),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.3 }),
      );
      ring.rotation.x = Math.PI / 2.7;
      group.add(orb, ring);
      world.add(group);
      questOrbs.push(group);
    });

    const starsGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(84 * 3);
    for (let i = 0; i < 84; i++) {
      starPositions[i * 3] = (random() - 0.5) * 5.6;
      starPositions[i * 3 + 1] = 0.3 + random() * 3.7;
      starPositions[i * 3 + 2] = (random() - 0.5) * 2.1 - 0.3;
    }
    starsGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starsGeometry, new THREE.PointsMaterial({ color: 0x8bcde0, size: 0.038, transparent: true, opacity: 0.72, sizeAttenuation: true }));
    world.add(stars);

    let width = 0;
    let height = 0;
    const resize = () => {
      if (!root.clientWidth || !root.clientHeight) return;
      width = root.clientWidth;
      height = root.clientHeight;
      camera.aspect = width / height;
      camera.position.z = width < 440 ? 9.5 : 8.8;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    resize();
    root.dataset.ready = "true";
    root.parentElement?.classList.add("webgl-ready");

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      if (prefersReducedMotion) return;
      frame = requestAnimationFrame(animate);
      const time = clock.getElapsedTime();
      tree.rotation.y = Math.sin(time * 0.19) * 0.12;
      tree.children.forEach((child) => {
        if (typeof child.userData.sway === "number") {
          child.rotation.z = Math.sin(time * 0.72 + child.userData.phase) * child.userData.sway;
        }
      });
      questOrbs.forEach((orb) => {
        const phase = orb.userData.phase as number;
        orb.position.y = (orb.userData.baseY as number) + Math.sin(time * 1.45 + phase) * 0.075;
        orb.rotation.y = time * 0.3 + phase;
      });
      stars.rotation.y = time * 0.018;
      renderer.render(scene, camera);
    };
    if (!prefersReducedMotion) animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.InstancedMesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      root.parentElement?.classList.remove("webgl-ready");
    };
  }, [branchColors, growth]);

  return (
    <div ref={host} className="lobby-tree-3d" aria-hidden="true">
      <canvas ref={canvas} aria-label="Arbre de compétences en 3D" />
    </div>
  );
}
