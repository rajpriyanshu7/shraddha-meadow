import { useEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { createRng, fbm2D, getMeadowHeight } from '../math/terrain';

/**
 * Rolling meadow ground mesh with multi-scale organic grass shading (preventing visible tiling
 * from drone height), darkened moss under the central "BABY" rose emblem, and foothill hedgerows.
 */
export function MeadowTerrain() {
  const [colorMap, normalMap] = useTexture([
    '/assets/textures/grass_diff.jpg',
    '/assets/textures/grass_nor.jpg',
  ]);

  useMemo(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    [colorMap, normalMap].forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(42, 42);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    });
  }, [colorMap, normalMap]);

  const geometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(290, 270, 150, 140);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) + 12;
      pos.setZ(i, z);
      const y = getMeadowHeight(x, z);
      pos.setY(i, y);

      const macroVar = 0.88 + 0.22 * fbm2D(x * 0.04 + 2.1, z * 0.04 - 1.5, 3);
      const inBabyBed =
        Math.abs(x) < 14.5 && Math.abs(z) < 6.0
          ? Math.exp(-Math.pow(x / 14.5, 4) - Math.pow(z / 6.2, 4))
          : 0;
      const shade = (0.82 - inBabyBed * 0.36) * macroVar;
      const horizonFade = z < -68 ? Math.max(0.45, 1 - (-z - 68) / 60) : 1;

      colors[i * 3] = shade * 0.88 * horizonFade;
      colors[i * 3 + 1] = shade * 1.06 * horizonFade;
      colors[i * 3 + 2] = shade * 0.80 * horizonFade;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  // Soft distant meadow trees / foliage silhouettes along the foothill perimeter
  const treeCanopies = useMemo(() => {
    const rng = createRng(8842);
    const trees: Array<{ pos: [number, number, number]; scale: [number, number, number] }> = [];
    for (let i = 0; i < 65; i++) {
      const x = (rng() - 0.5) * 195;
      // Keep center saddle open for clear mountain vista
      if (Math.abs(x) < 26 && rng() < 0.72) continue;
      const z = -66 - rng() * 34;
      const y = getMeadowHeight(x, z);
      const s = 1.6 + rng() * 2.4;
      trees.push({
        pos: [x, y + s * 1.1, z],
        scale: [s * 0.9, s * 1.9, s * 0.9],
      });
    }
    return trees;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          map={colorMap}
          normalMap={normalMap}
          normalScale={new THREE.Vector2(0.9, 0.9)}
          vertexColors
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Distant pine & cypress silhouettes framing the valley foothills */}
      {treeCanopies.map((tree, idx) => (
        <mesh key={idx} position={tree.pos} scale={tree.scale}>
          <coneGeometry args={[1, 2.2, 7]} />
          <meshStandardMaterial color="#182b1e" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}
