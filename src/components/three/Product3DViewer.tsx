import { Suspense, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Garment3D } from './Garment3D';
import { getWardrobeTextures } from './wardrobeMaterials';
import { detectSoftwareWebGL } from './webglUtils';
import type { Product } from '../../types/store';

function ViewerEnv() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    return () => {
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function NeroPedestal() {
  const { travertineTex } = useMemo(() => getWardrobeTextures(), []);
  return (
    <group position={[0, -0.62, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.38, 40]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          map={travertineTex}
          roughness={0.2}
          metalness={0.06}
          clearcoat={0.68}
          clearcoatRoughness={0.14}
        />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.34, 0.008, 10, 48]} />
        <meshStandardMaterial color="#D4B475" roughness={0.22} metalness={0.92} />
      </mesh>
    </group>
  );
}

export interface Product3DViewerProps {
  product: Product;
  activeColorHex: string;
  turntable?: boolean;
}

export function Product3DViewer({
  product,
  activeColorHex,
  turntable = false,
}: Product3DViewerProps) {
  const softwareGl = useMemo(() => detectSoftwareWebGL(), []);

  return (
    <div className="relative h-full w-full bg-[#0C0C0E]" data-testid="product-3d-viewer">
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center text-sm text-[#A19B91]">
            Preparing 3D studio view...
          </div>
        }
      >
        <Canvas
          frameloop="demand"
          dpr={softwareGl ? 1 : [1, 2]}
          shadows={!softwareGl}
          camera={{ position: [0.28, 0.16, 1.72], fov: 38, near: 0.1, far: 20 }}
          gl={{
            antialias: !softwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <color attach="background" args={['#0C0C0E']} />
          <ViewerEnv />
          <hemisphereLight args={['#EEF2F8', '#221E1A', 0.68]} />
          <directionalLight
            position={[2.4, 3.5, 3]}
            intensity={1.55}
            color="#FFF2DC"
            castShadow={!softwareGl}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-2.5, 1.5, -2]} intensity={0.62} color="#C9D8EC" />
          <pointLight position={[0, 1.1, 1.5]} intensity={0.65} color="#FFF1DB" />

          <NeroPedestal />

          <Garment3D
            product={product}
            basePosition={[0, 0, 0]}
            restRotationY={0.18}
            selected={false}
            hovered={false}
            activeColorHex={activeColorHex}
            turntable={turntable}
            onHover={() => {}}
            onSelect={() => {}}
          />

          <OrbitControls
            enableDamping={!softwareGl}
            dampingFactor={0.08}
            enablePan={false}
            minDistance={1.05}
            maxDistance={3.2}
          />
        </Canvas>
      </Suspense>
    </div>
  );
}
