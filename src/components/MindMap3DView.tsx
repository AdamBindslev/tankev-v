import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import type { MindMapDocument, ThemeMode } from '../types';
import { computeGraphMetrics } from '../utils/graphMetrics';

interface MindMap3DViewProps {
  doc: MindMapDocument;
  theme: ThemeMode;
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}

interface ProjectedLabel {
  id: string;
  title: string;
  x: number;
  y: number;
  color: string;
  scale: number;
  visible: boolean;
  isCenter: boolean;
}

export const MindMap3DView: React.FC<MindMap3DViewProps> = ({
  doc,
  theme,
  selectedNodeId,
  onSelectNode,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const metrics = useMemo(() => computeGraphMetrics(doc), [doc]);
  const sphericalRef = useRef({ theta: 0.42, phi: 1.15, radius: 21.5 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const resetCamera = () => {
    sphericalRef.current = { theta: 0.42, phi: 1.15, radius: 21.5 };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme === 'dark' ? '#1F1B17' : '#F7F2E8');

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 200);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Warm studio lighting
    const ambient = new THREE.AmbientLight(0xfff6ea, theme === 'dark' ? 0.72 : 0.88);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xfff0dc, 0.9);
    keyLight.position.set(12, 18, 12);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x88a8c0, 0.35);
    rimLight.position.set(-14, -8, -10);
    scene.add(rimLight);

    // Compute 3D node positions using 2D XY + depth ring Z layers
    const posMap = new Map<string, THREE.Vector3>();
    const meshList: { id: string; mesh: THREE.Mesh; color: string; title: string; isCenter: boolean }[] = [];

    const scaleFactor = 0.015;
    doc.nodes.forEach((node, idx) => {
      const m = metrics[node.id];
      const depth = m?.depth ?? 1;
      const x = node.x * scaleFactor;
      const y = -node.y * scaleFactor * 0.55 + (depth === 0 ? 0.8 : depth === 1 ? 0.2 : -0.6);
      const z =
        node.z !== undefined
          ? node.z * scaleFactor
          : depth === 0
            ? 0
            : Math.sin(idx * 1.618) * (1.8 + depth * 1.25);

      const pos = new THREE.Vector3(x, y, z);
      posMap.set(node.id, pos);

      const isCenter = node.kind === 'center';
      const isSelected = selectedNodeId === node.id;
      const baseRadius = isCenter ? 0.95 : depth === 1 ? 0.58 : 0.42;

      const geo =
        node.kind === 'relational' || node.kind === 'argument'
          ? new THREE.BoxGeometry(baseRadius * 1.85, baseRadius * 1.15, baseRadius * 1.15)
          : new THREE.SphereGeometry(baseRadius, 28, 20);

      const colorHex = isCenter
        ? theme === 'dark'
          ? '#F4EDE3'
          : '#2B231D'
        : m?.color || '#6E6659';

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.42,
        metalness: 0.06,
        emissive: isSelected ? new THREE.Color('#B85D3B') : new THREE.Color(0x000000),
        emissiveIntensity: isSelected ? 0.35 : 0,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      mesh.userData = { nodeId: node.id };
      scene.add(mesh);
      meshList.push({
        id: node.id,
        mesh,
        color: colorHex,
        title: node.title,
        isCenter,
      });
    });

    // Subtle concentric depth ring guide
    const ringMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x5c4f42 : 0xd5c8b5,
      transparent: true,
      opacity: 0.5,
    });
    for (const r of [4.2, 8.2]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, -1.6, Math.sin(a) * r));
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
    }

    // Add edges as smooth quadratic 3D curves
    for (const edge of doc.edges) {
      const p1 = posMap.get(edge.sourceId);
      const p2 = posMap.get(edge.targetId);
      if (!p1 || !p2) continue;

      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      mid.y += edge.type === 'cross-link' ? 1.8 : 0.45;

      const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
      const points = curve.getPoints(24);
      const geom = new THREE.BufferGeometry().setFromPoints(points);

      let colorHex = metrics[edge.targetId]?.color || '#6E6659';
      if (edge.type === 'argument') {
        colorHex = edge.polarity === 'refutes' ? '#B53A32' : '#2F7A4D';
      } else if (edge.type === 'cross-link') {
        colorHex = theme === 'dark' ? '#CBBDAE' : '#7A6B5C';
      }

      if (edge.type === 'cross-link') {
        const mat = new THREE.LineDashedMaterial({
          color: colorHex,
          dashSize: 0.3,
          gapSize: 0.2,
          transparent: true,
          opacity: 0.78,
        });
        const line = new THREE.Line(geom, mat);
        line.computeLineDistances();
        scene.add(line);
      } else {
        const mat = new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.76,
        });
        scene.add(new THREE.Line(geom, mat));
      }
    }

    // Pointer interaction for orbiting
    const el = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;
      sphericalRef.current.theta -= dx * 0.007;
      sphericalRef.current.phi = Math.max(
        0.25,
        Math.min(Math.PI - 0.25, sphericalRef.current.phi - dy * 0.007)
      );
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      sphericalRef.current.radius = Math.max(
        6,
        Math.min(34, sphericalRef.current.radius + e.deltaY * 0.015)
      );
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let lastLabelUpdate = 0;

    const animate = (time: number) => {
      frameId = requestAnimationFrame(animate);
      // Very gentle idle drift when not dragging
      if (!dragRef.current.active) {
        sphericalRef.current.theta += 0.0008;
      }

      const { theta, phi, radius } = sphericalRef.current;
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta)
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);

      // Update projected HTML labels at ~30fps for smooth crisp text
      if (time - lastLabelUpdate > 32) {
        lastLabelUpdate = time;
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextLabels: ProjectedLabel[] = meshList.map((item) => {
          const v = item.mesh.position.clone().project(camera);
          const x = (v.x * 0.5 + 0.5) * w;
          const y = (-v.y * 0.5 + 0.5) * h;
          const dist = camera.position.distanceTo(item.mesh.position);
          const scale = Math.max(0.72, Math.min(1.12, 13 / Math.max(dist, 5)));
          return {
            id: item.id,
            title: item.title,
            x,
            y: y - (item.isCenter ? 28 : 18),
            color: item.color,
            scale,
            visible: v.z < 1 && x > -80 && x < w + 80 && y > -40 && y < h + 40,
            isCenter: item.isCenter,
          };
        });
        setLabels(nextLabels);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [doc, metrics, theme, selectedNodeId]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%', cursor: 'grab', touchAction: 'none' }} />

      {/* Projected clickable labels */}
      {labels.map(
        (lbl) =>
          lbl.visible && (
            <button
              key={lbl.id}
              type="button"
              onClick={() => onSelectNode(lbl.id)}
              style={{
                position: 'absolute',
                left: lbl.x,
                top: lbl.y,
                transform: `translate(-50%, -100%) scale(${lbl.scale})`,
                padding: lbl.isCenter ? '4px 11px' : '2px 8px',
                borderRadius: 999,
                border: `1.5px solid ${lbl.color}`,
                background: 'var(--bg-elevated)',
                color: 'var(--ink-primary)',
                fontSize: lbl.isCenter ? 12.5 : 11,
                fontFamily: lbl.isCenter ? 'var(--font-display)' : 'var(--font-sans)',
                fontWeight: 600,
                boxShadow: 'var(--shadow-xs)',
                whiteSpace: 'nowrap',
                zIndex: selectedNodeId === lbl.id ? 20 : 10,
                cursor: 'pointer',
              }}
            >
              {lbl.title}
            </button>
          )
      )}

      {/* Subtle 3D control chip */}
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '7px 14px',
          borderRadius: 999,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          boxShadow: 'var(--shadow-sm)',
          fontSize: 12,
          color: 'var(--ink-secondary)',
          zIndex: 25,
        }}
      >
        <span>Træk for at rotere · Scroll for at zoome · Klik på en node for detaljer</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={resetCamera}>
          <RotateCcw size={13} /> Nulstil
        </button>
      </div>
    </div>
  );
};
