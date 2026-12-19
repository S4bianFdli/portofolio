import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { usePortfolio, useT } from './PortfolioContext';

export const ThreeTechSphere: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme, data } = usePortfolio();
  const t = useT();
  const dynamicTechKey = data.techStack
    .flatMap((c) => c.items.map((i) => i.name.trim()))
    .filter(Boolean)
    .slice(0, 16)
    .join('|');

  useEffect(() => {
    // Pembuatan WebGL bisa gagal di HP tertentu (lama/hemat daya/browser dalam aplikasi). Jangan sampai merusak seluruh halaman.
    try {
      return (() => {
      const container = containerRef.current;
      if (!container) return;

      const width = container.clientWidth;
      const height = container.clientHeight;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
      camera.position.z = 11;

      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);

      const isDark = theme === 'dark';
      const mainColor = isDark ? 0x7dd3fc : 0x0284c7;
      const secondaryColor = isDark ? 0x93c5fd : 0x64748b;

      const techGroup = new THREE.Group();
      scene.add(techGroup);

      const sphereGeo = new THREE.SphereGeometry(3.2, 18, 18);
      const sphereMat = new THREE.MeshBasicMaterial({
        color: mainColor,
        wireframe: true,
        transparent: true,
        opacity: isDark ? 0.22 : 0.18
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      techGroup.add(sphereMesh);

      const cageGeo = new THREE.DodecahedronGeometry(4.0, 0);
      const cageMat = new THREE.MeshBasicMaterial({
        color: secondaryColor,
        wireframe: true,
        transparent: true,
        opacity: isDark ? 0.35 : 0.24
      });
      const cageMesh = new THREE.Mesh(cageGeo, cageMat);
      techGroup.add(cageMesh);

      const techItems = dynamicTechKey ? dynamicTechKey.split('|') : [];

      const nodeMeshes: THREE.Mesh[] = [];
      const textSprites: THREE.Sprite[] = [];

      const createTextSprite = (text: string) => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
          ctx.font = 'bold 26px Plus Jakarta Sans, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, 128, 32);
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const spriteMat = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          opacity: isDark ? 0.9 : 0.85,
          depthWrite: false
        });
        const sprite = new THREE.Sprite(spriteMat);
        sprite.scale.set(2.4, 0.6, 1);
        return sprite;
      };

      const count = techItems.length;
      const offset = 2 / count;
      const increment = Math.PI * (3 - Math.sqrt(5));

      for (let i = 0; i < count; i++) {
        const y = i * offset - 1 + offset / 2;
        const r = Math.sqrt(1 - y * y);
        const phi = i * increment;
        const radius = 3.8;

        const x = Math.cos(phi) * r * radius;
        const z = Math.sin(phi) * r * radius;
        const py = y * radius;

        const dotGeo = new THREE.SphereGeometry(0.12, 8, 8);
        const dotMat = new THREE.MeshBasicMaterial({ color: mainColor });
        const dotMesh = new THREE.Mesh(dotGeo, dotMat);
        dotMesh.position.set(x, py, z);
        techGroup.add(dotMesh);
        nodeMeshes.push(dotMesh);

        const sprite = createTextSprite(techItems[i]);
        sprite.position.set(x * 1.18, py * 1.18, z * 1.18);
        techGroup.add(sprite);
        textSprites.push(sprite);
      }

      let isDragging = false;
      let previousMousePosition = { x: 0, y: 0 };
      let targetRotationX = 0;
      let targetRotationY = 0;

      const onPointerDown = (e: PointerEvent) => {
        isDragging = true;
        previousMousePosition = { x: e.clientX, y: e.clientY };
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        const deltaX = e.clientX - previousMousePosition.x;
        const deltaY = e.clientY - previousMousePosition.y;

        targetRotationY += deltaX * 0.007;
        targetRotationX += deltaY * 0.007;

        previousMousePosition = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = () => {
        isDragging = false;
      };

      const domEl = renderer.domElement;
      domEl.style.cursor = 'grab';
      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      let animationId: number;
      const clock = new THREE.Clock();

      const animate = () => {
        animationId = requestAnimationFrame(animate);
        const delta = clock.getDelta();
        const time = clock.getElapsedTime();

        if (!isDragging) {
          targetRotationY += 0.35 * delta;
          targetRotationX += Math.sin(time * 0.4) * 0.08 * delta;
        }

        techGroup.rotation.y = THREE.MathUtils.damp(techGroup.rotation.y, targetRotationY, 6, delta);
        techGroup.rotation.x = THREE.MathUtils.damp(techGroup.rotation.x, targetRotationX, 6, delta);

        cageMesh.rotation.y = -time * 0.15;
        cageMesh.rotation.z = Math.sin(time * 0.2) * 0.1;

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(animationId);
        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', handleResize);

        sphereGeo.dispose();
        sphereMat.dispose();
        cageGeo.dispose();
        cageMat.dispose();
        nodeMeshes.forEach((m) => {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
        textSprites.forEach((s) => {
          s.material.map?.dispose();
          s.material.dispose();
        });
        renderer.dispose();

        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
      })();
    } catch (err) {
      console.warn('[3D] dimatikan karena WebGL tidak tersedia/gagal:', err);
      containerRef.current?.replaceChildren();
      return undefined;
    }
  }, [theme, dynamicTechKey]);

  return (
    <div className="flex flex-col items-center justify-center relative w-full h-[360px] sm:h-[420px] rounded-3xl liquid-glass p-4 overflow-hidden group select-none">
      <div ref={containerRef} className="w-full h-full active:cursor-grabbing" />

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full liquid-glass-pill text-[11px] font-semibold text-slate-600 dark:text-slate-200 flex items-center gap-2 pointer-events-none">
        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-400" />
        <span>{t('tech.drag')}</span>
      </div>
    </div>
  );
};
