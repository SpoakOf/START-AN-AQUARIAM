import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const PALETTE = { Guppy: 0xffb45f, Goldfish: 0xff8a42, 'Neon Tetra': 0x49dce8, Molly: 0x9ca8b8, Betta: 0xd77bff, Angelfish: 0xffe5a0 };

function makeFish(species, index) {
  const group = new THREE.Group();
  const color = PALETTE[species] || 0x55cfc2;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.08 }));
  body.scale.set(1.35, 0.72, 0.62);
  group.add(body);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0); tailShape.lineTo(-0.58, 0.38); tailShape.lineTo(-0.48, 0); tailShape.lineTo(-0.58, -0.38); tailShape.closePath();
  const tail = new THREE.Mesh(new THREE.ShapeGeometry(tailShape), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.45 }));
  tail.position.x = -0.48; tail.position.z = -0.01; group.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 3), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
  fin.position.set(-0.05, 0.28, 0); fin.rotation.z = Math.PI; group.add(fin);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x07151b });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeMat);
    eye.position.set(0.34, 0.08, side * 0.19); group.add(eye);
  }
  group.userData = { tail, index, phase: index * 1.7, species };
  return group;
}

export default function Aquarium3D({ fish = [], cleaned = false, decorations = 0, tankLevel = 1 }) {
  const host = useRef(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { element.dataset.failed = 'true'; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(element.clientWidth, element.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a3445);
    const camera = new THREE.PerspectiveCamera(38, element.clientWidth / element.clientHeight, 0.1, 100);
    camera.position.set(0, 3.3, 9.5);
    camera.lookAt(0, 0.1, 0);
    scene.add(new THREE.HemisphereLight(0xbceeff, 0x173a32, 2.1));
    const key = new THREE.DirectionalLight(0xfff0d2, 2.4); key.position.set(-4, 7, 5); scene.add(key);
    const blue = new THREE.PointLight(0x37c9e8, 18, 12); blue.position.set(3, 1.8, 2); scene.add(blue);

    const tankWidth = 9.5 + Math.min(2, tankLevel - 1) * 0.45;
    const tankDepth = 3.8;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(tankWidth, 0.22, tankDepth), new THREE.MeshStandardMaterial({ color: 0xc1ae7c, roughness: 0.9 }));
    floor.position.y = -2.05; scene.add(floor);
    const water = new THREE.Mesh(new THREE.BoxGeometry(tankWidth, 3.8, tankDepth), new THREE.MeshPhysicalMaterial({ color: 0x1594b4, transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0.05, transmission: 0.18, side: THREE.DoubleSide }));
    water.position.y = -0.1; scene.add(water);
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(tankWidth, 4, tankDepth)), new THREE.LineBasicMaterial({ color: 0x9deaff, transparent: true, opacity: 0.38 }));
    frame.position.y = -0.05; scene.add(frame);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x657c7b, roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (i % 3) * 0.08, 0), rockMat);
      rock.position.set(-4.1 + i * 1.02, -1.83, (i % 2 ? -0.9 : 0.9));
      rock.scale.y = 0.65; scene.add(rock);
    }
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x319b70, roughness: 0.8 });
    const plantCount = decorations ? 7 : 3;
    for (let i = 0; i < plantCount; i++) {
      const x = -4.15 + i * (8.3 / Math.max(1, plantCount - 1));
      for (let leaf = 0; leaf < 3; leaf++) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, -1.86, -0.9 + leaf * 0.42),
          new THREE.Vector3(x + (leaf - 1) * 0.13, -1.1, -0.9 + leaf * 0.42),
          new THREE.Vector3(x + (leaf - 1) * 0.32, -0.5 + (leaf % 2) * 0.2, -0.9 + leaf * 0.42)
        ]);
        scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 5, false), plantMat));
      }
    }

    const fishMeshes = fish.slice(0, 14).map((item, i) => {
      const model = makeFish(item.species, i);
      model.position.set(-3.8 + (i % 5) * 1.7, -0.8 + (i % 3) * 0.72, (i % 2 ? 0.7 : -0.7));
      scene.add(model);
      return model;
    });
    const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xb5f6ff, transparent: true, opacity: 0.45 });
    const bubbles = Array.from({ length: 18 }, (_, i) => {
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.018, 8, 8), bubbleMat);
      bubble.position.set(-4 + (i * 0.73) % 8, -1.7 + (i % 6) * 0.55, -1.25 + (i % 4) * 0.8);
      scene.add(bubble); return bubble;
    });

    const resize = () => {
      if (!element.clientWidth || !element.clientHeight) return;
      camera.aspect = element.clientWidth / element.clientHeight; camera.updateProjectionMatrix();
      renderer.setSize(element.clientWidth, element.clientHeight);
    };
    const observer = new ResizeObserver(resize); observer.observe(element);
    const clock = new THREE.Clock();
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      fishMeshes.forEach((model, i) => {
        const phase = model.userData.phase;
        const x = Math.sin(t * (0.22 + i * 0.012) + phase) * (3.7 + (i % 3) * 0.25);
        const z = Math.cos(t * 0.31 + phase) * 1.15;
        const y = -0.25 + Math.sin(t * 0.8 + phase) * 0.85;
        model.position.set(x, y, z);
        model.rotation.y = Math.cos(t * 0.22 + phase) >= 0 ? 0 : Math.PI;
        model.rotation.z = Math.sin(t * 0.8 + phase) * 0.08;
        model.userData.tail.rotation.y = Math.sin(t * 9 + phase) * 0.48;
      });
      bubbles.forEach((bubble, i) => {
        bubble.position.y += 0.012 + (i % 3) * 0.003;
        if (bubble.position.y > 1.9) bubble.position.y = -1.85;
      });
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(frameId); observer.disconnect();
      scene.traverse(object => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose());
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === element) element.removeChild(renderer.domElement);
    };
  }, [fish.map(item => item.id + item.species).join('|'), cleaned, decorations, tankLevel]);

  return <div className="aquarium-3d" ref={host} role="img" aria-label={fish.length ? 'Three-dimensional aquarium with swimming fish' : 'Three-dimensional empty aquarium'}><div className="aquarium-3d-label">{cleaned ? 'LIVE AQUARIUM VIEW' : 'STARTER TANK · NEEDS CLEANING'}</div><div className="aquarium-3d-count">{fish.length} / {3 + (tankLevel - 1) * 3} fish</div><div className="aquarium-fallback">3D aquarium unavailable in this browser</div></div>;
}
