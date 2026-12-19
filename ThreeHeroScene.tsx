import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { usePortfolio } from './PortfolioContext';

const _vec3 = new THREE.Vector3();

export const ThreeHeroScene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { theme } = usePortfolio();

  useEffect(() => {
    // Pembuatan WebGL bisa gagal di HP tertentu (lama/hemat daya/browser dalam aplikasi). Jangan sampai merusak seluruh halaman.
    try {
      return (() => {
      const container = containerRef.current;
      if (!container) return;

      const isHeadless = navigator.webdriver || /HeadlessChrome/i.test(navigator.userAgent);
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
      camera.position.set(0, 0, 26);

      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isHeadless ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.22;
      container.appendChild(renderer.domElement);

      // Studio environment map for crisp liquid glass refraction & specular highlights
      let envTexture: THREE.Texture | null = null;
      try {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
        scene.environment = envTexture;
        roomEnv.dispose();
        pmremGenerator.dispose();
      } catch (envErr) {
        // GPU lemah/tanpa tekstur float: lanjut tanpa pantulan lingkungan.
        console.warn('[3D] environment map dilewati:', envErr);
      }

      const isDark = theme === 'dark';

      const keyLight = new THREE.DirectionalLight(0xf0f9ff, isDark ? 2.6 : 2.0);
      keyLight.position.set(12, 16, 14);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(isDark ? 0x38bdf8 : 0x0284c7, isDark ? 2.2 : 1.25);
      rimLight.position.set(-14, -10, -8);
      scene.add(rimLight);

      const hemiLight = new THREE.HemisphereLight(
        isDark ? 0xe0f2fe : 0xffffff,
        isDark ? 0x090d16 : 0xcbd5e1,
        0.95
      );
      scene.add(hemiLight);

      // Composite Liquid Glass Kinetic Sculpture
      const coreGroup = new THREE.Group();
      coreGroup.position.set(4.8, 0, -2);
      scene.add(coreGroup);

      // 1. Inner liquid mercury / iridescent chrome core
      const innerGeo = new THREE.IcosahedronGeometry(3.0, 2);
      const innerMat = new THREE.MeshPhysicalMaterial({
        color: isDark ? 0xe0f2fe : 0x334155,
        metalness: 0.96,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        iridescence: 0.85,
        iridescenceIOR: 1.35
      });
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      coreGroup.add(innerMesh);

      // 2. Thick optical Liquid Glass outer prism shell
      const glassGeo = new THREE.IcosahedronGeometry(4.85, 1);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: isDark ? 0xe0f2fe : 0xffffff,
        metalness: 0.02,
        roughness: 0.04,
        transmission: 0.94,
        ior: 1.48,
        thickness: 2.4,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        iridescence: 0.6,
        iridescenceIOR: 1.3,
        attenuationColor: new THREE.Color(isDark ? 0x38bdf8 : 0xbae6fd),
        attenuationDistance: 6.5,
        transparent: true,
        opacity: isDark ? 0.65 : 0.55
      });
      const glassMesh = new THREE.Mesh(glassGeo, glassMat);
      coreGroup.add(glassMesh);

      // 3. Fine crystalline wireframe edge cage
      const edgesGeo = new THREE.EdgesGeometry(glassGeo);
      const edgesMat = new THREE.LineBasicMaterial({
        color: isDark ? 0x7dd3fc : 0x64748b,
        transparent: true,
        opacity: isDark ? 0.28 : 0.18
      });
      const edgesLines = new THREE.LineSegments(edgesGeo, edgesMat);
      glassMesh.add(edgesLines);

      // 4. Translucent glass orbital rings + luminous droplets
      const ringMat = new THREE.MeshPhysicalMaterial({
        color: isDark ? 0xbae6fd : 0x475569,
        metalness: 0.35,
        roughness: 0.08,
        transmission: 0.6,
        ior: 1.45,
        clearcoat: 1.0,
        transparent: true,
        opacity: isDark ? 0.72 : 0.55
      });

      const torusGeo1 = new THREE.TorusGeometry(6.8, 0.055, 20, 128);
      const torusMesh1 = new THREE.Mesh(torusGeo1, ringMat);
      torusMesh1.rotation.x = Math.PI / 3;
      coreGroup.add(torusMesh1);

      const torusGeo2 = new THREE.TorusGeometry(8.5, 0.04, 20, 128);
      const torusMesh2 = new THREE.Mesh(torusGeo2, ringMat);
      torusMesh2.rotation.y = Math.PI / 4;
      torusMesh2.rotation.x = -Math.PI / 5;
      coreGroup.add(torusMesh2);

      const satGeo = new THREE.SphereGeometry(0.22, 20, 20);
      const satMat = new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: isDark ? 0x0284c7 : 0x0369a1,
        emissiveIntensity: 0.85,
        metalness: 0.2,
        roughness: 0.08,
        clearcoat: 1.0
      });
      const sat1 = new THREE.Mesh(satGeo, satMat);
      sat1.position.set(6.8, 0, 0);
      torusMesh1.add(sat1);

      const sat2 = new THREE.Mesh(satGeo, satMat);
      sat2.position.set(-8.5, 0, 0);
      torusMesh2.add(sat2);

      // 5. Instanced crystalline dust droplets
      const starCount = 85;
      const starGeo = new THREE.OctahedronGeometry(0.095, 1);
      const starMat = new THREE.MeshPhysicalMaterial({
        color: isDark ? 0xbae6fd : 0x475569,
        metalness: 0.2,
        roughness: 0.1,
        transmission: 0.6,
        transparent: true,
        opacity: isDark ? 0.62 : 0.32
      });
      const starInstanced = new THREE.InstancedMesh(starGeo, starMat, starCount);
      const dummy = new THREE.Object3D();

      for (let i = 0; i < starCount; i++) {
        const radius = 8 + Math.random() * 16;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(Math.random() * 2 - 1);
        dummy.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.sin(phi) * Math.sin(theta) * 0.7,
          radius * Math.cos(phi) * 0.6 - 4
        );
        const s = 0.65 + Math.random() * 1.1;
        dummy.scale.set(s, s, s);
        dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        dummy.updateMatrix();
        starInstanced.setMatrixAt(i, dummy.matrix);
      }
      starInstanced.instanceMatrix.needsUpdate = true;
      starInstanced.computeBoundingSphere();
      scene.add(starInstanced);

      const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };

      const handleMouseMove = (e: MouseEvent) => {
        const rect = container.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        mouse.targetX = nx * 0.65;
        mouse.targetY = ny * 0.45;
      };

      window.addEventListener('mousemove', handleMouseMove, { passive: true });

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === 0 || h === 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      window.addEventListener('resize', handleResize);
      renderer.compile(scene, camera);

      let animationFrameId: number;
      const clock = new THREE.Clock();

      const animate = () => {
        animationFrameId = requestAnimationFrame(animate);
        const delta = Math.min(clock.getDelta(), 0.05);
        const t = clock.getElapsedTime();

        mouse.x = THREE.MathUtils.damp(mouse.x, mouse.targetX, 4.5, delta);
        mouse.y = THREE.MathUtils.damp(mouse.y, mouse.targetY, 4.5, delta);

        const responsiveOffsetX = window.innerWidth >= 1024 ? 4.8 : 0;
        coreGroup.position.x = THREE.MathUtils.damp(coreGroup.position.x, responsiveOffsetX + mouse.x * 0.8, 4, delta);
        coreGroup.position.y = THREE.MathUtils.damp(coreGroup.position.y, Math.sin(t * 0.8) * 0.35 + mouse.y * 0.6, 4, delta);

        coreGroup.rotation.y = t * 0.16 + mouse.x * 0.65;
        coreGroup.rotation.x = Math.sin(t * 0.25) * 0.12 + mouse.y * 0.45;

        innerMesh.rotation.y = -t * 0.3;
        innerMesh.rotation.z = t * 0.18;

        glassMesh.rotation.x = t * 0.11;
        glassMesh.rotation.y = t * 0.19;

        torusMesh1.rotation.z = t * 0.42;
        torusMesh2.rotation.z = -t * 0.3;

        starInstanced.rotation.y = t * 0.03 + mouse.x * 0.15;
        starInstanced.rotation.x = mouse.y * 0.1;

        _vec3.setScalar(1 + Math.sin(t * 1.4) * 0.04);
        innerMesh.scale.copy(_vec3);

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(animationFrameId);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('resize', handleResize);

        envTexture?.dispose();
        innerGeo.dispose();
        innerMat.dispose();
        glassGeo.dispose();
        glassMat.dispose();
        edgesGeo.dispose();
        edgesMat.dispose();
        torusGeo1.dispose();
        torusGeo2.dispose();
        ringMat.dispose();
        satGeo.dispose();
        satMat.dispose();
        starGeo.dispose();
        starMat.dispose();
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
  }, [theme]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 pointer-events-none -z-0 opacity-95 transition-opacity duration-700 overflow-hidden"
      aria-hidden="true"
    />
  );
};
