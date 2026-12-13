import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Garment3D } from './Garment3D';
import { HumanModel3D, type EquippedOutfit } from './HumanModel3D';
import { getWardrobeTextures } from './wardrobeMaterials';
import { detectSoftwareWebGL } from './webglUtils';
import type { Product } from '../../types/store';

export type CameraPreset =
  | 'salon'
  | 'model'
  | 'outerwear'
  | 'essentials'
  | 'tailoring';

export interface CameraCommand {
  type: 'zoomIn' | 'zoomOut' | 'reset';
  nonce: number;
}

const WARDROBE_OFFSET_X = -1.15;
const MODEL_POSITION: [number, number, number] = [2.95, 0, 0.48];

function SceneEnvironment() {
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

function WardrobeArchitecture() {
  const { walnutTex, flutedOakTex, travertineTex } = useMemo(
    () => getWardrobeTextures(),
    [],
  );

  // Glossy piano-black ebonized lacquer for the luxury wardrobe cabinetry
  const pianoEbonyMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: walnutTex,
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
      }),
    [walnutTex],
  );

  // Architectural fluted obsidian back paneling
  const flutedObsidianMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: flutedOakTex,
        roughness: 0.42,
        metalness: 0.08,
      }),
    [flutedOakTex],
  );

  // Glossy Nero Marquina black marble floor & plinth
  const neroMarbleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#88888F',
        map: travertineTex,
        roughness: 0.14,
        metalness: 0.1,
        clearcoat: 0.85,
        clearcoatRoughness: 0.09,
      }),
    [travertineTex],
  );

  const obsidianWallMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#070709',
        roughness: 0.36,
        metalness: 0.08,
        clearcoat: 0.48,
        clearcoatRoughness: 0.18,
      }),
    [],
  );

  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D4B475',
        roughness: 0.2,
        metalness: 0.94,
      }),
    [],
  );

  const ledStripMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFF5E0',
        emissive: new THREE.Color('#FFE0A8'),
        emissiveIntensity: 2.4,
        roughness: 0.18,
      }),
    [],
  );

  const linenBoxMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2A2930',
        roughness: 0.85,
      }),
    [],
  );

  const knitLightMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#DDD5C7',
        roughness: 0.9,
      }),
    [],
  );

  const knitTaupeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#7A7064',
        roughness: 0.9,
      }),
    [],
  );

  const knitCharcoalMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2B2B30',
        roughness: 0.9,
      }),
    [],
  );

  return (
    <group>
      {/* Glossy Nero Marquina Salon Floor */}
      <mesh
        position={[0.4, 0, 0.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={neroMarbleMat}
        receiveShadow
      >
        <planeGeometry args={[18, 12]} />
      </mesh>

      {/* Architectural Obsidian Salon Wall */}
      <mesh position={[0.4, 2.3, -1.38]} material={obsidianWallMat} receiveShadow>
        <boxGeometry args={[18, 5.2, 0.14]} />
      </mesh>

      {/* Brass wall dado trim extending across salon */}
      <mesh position={[0.4, 0.04, -1.29]} material={brassMat}>
        <boxGeometry args={[16, 0.04, 0.02]} />
      </mesh>

      {/* 3-Bay Glossy Piano-Black Wardrobe Unit */}
      <group position={[WARDROBE_OFFSET_X, 0, 0]}>
        {/* Fluted Obsidian Interior Back Paneling */}
        <mesh position={[0, 1.72, -1.16]} material={flutedObsidianMat} receiveShadow>
          <boxGeometry args={[6.76, 3.3, 0.08]} />
        </mesh>

        {/* Lower Built-In Drawer Bank Base */}
        <mesh position={[0, 0.26, -0.78]} material={pianoEbonyMat} castShadow receiveShadow>
          <boxGeometry args={[6.88, 0.52, 0.78]} />
        </mesh>
        {/* Brushed Champagne Brass Plinth Kickplate */}
        <mesh position={[0, 0.03, -0.39]} material={brassMat}>
          <boxGeometry args={[6.84, 0.06, 0.02]} />
        </mesh>

        {/* Recessed Glossy Drawer Fronts with Champagne Brass Pulls (2 rows x 3 bays) */}
        {[-2.24, 0, 2.24].map((xBay, bIdx) =>
          [0.16, 0.38].map((yDrawer, dIdx) => (
            <group key={`${bIdx}-${dIdx}`} position={[xBay, yDrawer, -0.382]}>
              <mesh material={pianoEbonyMat} castShadow>
                <boxGeometry args={[2.08, 0.185, 0.028]} />
              </mesh>
              <mesh position={[0, 0.015, 0.026]} material={brassMat}>
                <boxGeometry args={[0.38, 0.012, 0.018]} />
              </mesh>
            </group>
          )),
        )}

        {/* Mezzanine Shelf above Hanging Rails */}
        <mesh position={[0, 2.58, -0.78]} material={pianoEbonyMat} castShadow receiveShadow>
          <boxGeometry args={[6.72, 0.055, 0.72]} />
        </mesh>

        {/* Top Architectural Crown Cornice with Brass Inlay */}
        <mesh position={[0, 3.08, -0.78]} material={pianoEbonyMat} castShadow receiveShadow>
          <boxGeometry args={[6.92, 0.1, 0.8]} />
        </mesh>
        <mesh position={[0, 3.03, -0.375]} material={brassMat}>
          <boxGeometry args={[6.88, 0.014, 0.014]} />
        </mesh>

        {/* Vertical Lacquered Dividers & Outer End Gables */}
        {[-3.38, -1.12, 1.12, 3.38].map((xPos, idx) => (
          <mesh
            key={idx}
            position={[xPos, 1.78, -0.78]}
            material={pianoEbonyMat}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.085, 2.66, 0.76]} />
          </mesh>
        ))}

        {/* Concealed 2700K LED Cove Strips + Brass Hanging Rails */}
        {[-2.24, 0, 2.24].map((xCenter, idx) => (
          <group key={`bay-${idx}`}>
            <mesh position={[xCenter, 2.548, -0.62]} material={ledStripMat}>
              <boxGeometry args={[2.12, 0.014, 0.026]} />
            </mesh>
            <pointLight
              position={[xCenter, 2.42, -0.4]}
              intensity={0.95}
              distance={3.4}
              decay={1.8}
              color="#FFE6BF"
            />

            <group position={[xCenter, 2.24, -0.68]}>
              <mesh rotation={[0, 0, Math.PI / 2]} material={brassMat} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 2.16, 16]} />
              </mesh>
              <mesh position={[-1.02, 0.17, 0]} material={brassMat}>
                <cylinderGeometry args={[0.01, 0.01, 0.34, 10]} />
              </mesh>
              <mesh position={[1.02, 0.17, 0]} material={brassMat}>
                <cylinderGeometry args={[0.01, 0.01, 0.34, 10]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Upper Mezzanine Archival Boxes & Folded Knitwear */}
        <group position={[-2.62, 2.7, -0.76]}>
          <mesh material={linenBoxMat} castShadow receiveShadow>
            <boxGeometry args={[0.48, 0.17, 0.38]} />
          </mesh>
          <mesh position={[0, 0.01, 0.195]} material={brassMat}>
            <boxGeometry args={[0.09, 0.032, 0.008]} />
          </mesh>
        </group>
        <group position={[-1.84, 2.68, -0.76]}>
          <mesh material={linenBoxMat} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.14, 0.36]} />
          </mesh>
          <mesh position={[0, 0.01, 0.185]} material={brassMat}>
            <boxGeometry args={[0.08, 0.028, 0.008]} />
          </mesh>
        </group>

        <group position={[-0.35, 2.64, -0.74]}>
          <mesh position={[0, 0, 0]} material={knitCharcoalMat} castShadow>
            <boxGeometry args={[0.36, 0.055, 0.3]} />
          </mesh>
          <mesh position={[0.01, 0.058, 0]} material={knitTaupeMat} castShadow>
            <boxGeometry args={[0.34, 0.055, 0.29]} />
          </mesh>
          <mesh position={[-0.01, 0.116, 0]} material={knitLightMat} castShadow>
            <boxGeometry args={[0.33, 0.055, 0.28]} />
          </mesh>
        </group>
        <group position={[0.42, 2.68, -0.76]}>
          <mesh material={linenBoxMat} castShadow receiveShadow>
            <boxGeometry args={[0.46, 0.15, 0.36]} />
          </mesh>
          <mesh position={[0, 0.01, 0.185]} material={brassMat}>
            <boxGeometry args={[0.09, 0.03, 0.008]} />
          </mesh>
        </group>

        <group position={[2.24, 2.64, -0.74]}>
          <mesh position={[-0.36, 0.05, 0]} material={knitLightMat} castShadow>
            <boxGeometry args={[0.35, 0.055, 0.28]} />
          </mesh>
          <mesh position={[-0.36, 0.105, 0]} material={knitTaupeMat} castShadow>
            <boxGeometry args={[0.33, 0.052, 0.27]} />
          </mesh>
          <mesh position={[0.34, 0.06, 0]} material={linenBoxMat} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.14, 24]} />
          </mesh>
        </group>

        {/* Right-Bay Glossy Nero Marquina Accessory Plinth */}
        <group position={[2.24, 0.52, 0.16]}>
          <mesh position={[0, 0.24, 0]} material={neroMarbleMat} castShadow receiveShadow>
            <boxGeometry args={[0.7, 0.48, 0.5]} />
          </mesh>
          <mesh position={[0, 0.482, 0]} material={brassMat}>
            <boxGeometry args={[0.66, 0.008, 0.46]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function getPresetCamera(
  preset: CameraPreset,
  hasPanel: boolean,
  isNarrowViewport: boolean,
) {
  switch (preset) {
    case 'model':
      return {
        pos: new THREE.Vector3(
          hasPanel && !isNarrowViewport ? 3.25 : MODEL_POSITION[0],
          1.34,
          isNarrowViewport ? 3.2 : 2.88,
        ),
        lookAt: new THREE.Vector3(
          hasPanel && !isNarrowViewport ? 3.25 : MODEL_POSITION[0],
          1.05,
          MODEL_POSITION[2],
        ),
      };
    case 'outerwear':
      return {
        pos: new THREE.Vector3(WARDROBE_OFFSET_X - 2.05, 1.7, isNarrowViewport ? 3.1 : 2.35),
        lookAt: new THREE.Vector3(WARDROBE_OFFSET_X - 2.24, 1.58, -0.65),
      };
    case 'essentials':
      return {
        pos: new THREE.Vector3(WARDROBE_OFFSET_X + 0.12, 1.7, isNarrowViewport ? 3.1 : 2.35),
        lookAt: new THREE.Vector3(WARDROBE_OFFSET_X, 1.58, -0.65),
      };
    case 'tailoring':
      return {
        pos: new THREE.Vector3(WARDROBE_OFFSET_X + 2.1, 1.66, isNarrowViewport ? 3.2 : 2.5),
        lookAt: new THREE.Vector3(WARDROBE_OFFSET_X + 2.24, 1.4, -0.35),
      };
    default:
      return isNarrowViewport
        ? {
            pos: new THREE.Vector3(0.05, 1.85, 14.2),
            lookAt: new THREE.Vector3(-0.1, 1.32, 0),
          }
        : {
            pos: new THREE.Vector3(-0.35, 1.66, 6.25),
            lookAt: new THREE.Vector3(-0.4, 1.38, -0.2),
          };
  }
}

function CameraChoreographer({
  preset,
  hasPanel,
  cameraCommand,
  controlsRef,
}: {
  preset: CameraPreset;
  hasPanel: boolean;
  cameraCommand?: CameraCommand | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera, size, invalidate } = useThree();
  const isNarrowViewport = size.width < 680;
  const transitionActive = useRef(false);
  const targetRef = useRef({
    pos: new THREE.Vector3(-0.35, 1.66, 6.25),
    lookAt: new THREE.Vector3(-0.4, 1.38, -0.2),
  });

  useEffect(() => {
    targetRef.current = getPresetCamera(preset, hasPanel, isNarrowViewport);
    transitionActive.current = true;
    invalidate();
  }, [preset, hasPanel, isNarrowViewport, invalidate]);

  useEffect(() => {
    if (!cameraCommand) return;
    if (cameraCommand.type === 'reset') {
      targetRef.current = getPresetCamera(preset, hasPanel, isNarrowViewport);
      transitionActive.current = true;
      invalidate();
      return;
    }

    const lookAt =
      controlsRef.current?.target.clone() ?? targetRef.current.lookAt.clone();
    const offset = camera.position.clone().sub(lookAt);
    const currentDist = offset.length();
    const factor = cameraCommand.type === 'zoomIn' ? 0.78 : 1.26;
    const nextDist = THREE.MathUtils.clamp(currentDist * factor, 1.6, 15.5);
    offset.setLength(nextDist);
    targetRef.current = {
      pos: lookAt.clone().add(offset),
      lookAt,
    };
    transitionActive.current = true;
    invalidate();
  }, [cameraCommand, preset, hasPanel, isNarrowViewport, camera, controlsRef, invalidate]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const stopScripted = () => {
      transitionActive.current = false;
    };
    controls.addEventListener('start', stopScripted);
    return () => controls.removeEventListener('start', stopScripted);
  }, [controlsRef]);

  useFrame((_, delta) => {
    if (!transitionActive.current) return;
    const step = 1 - Math.exp(-7 * Math.min(delta, 0.05));
    camera.position.lerp(targetRef.current.pos, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetRef.current.lookAt, step);
      controlsRef.current.update();
    }
    if (
      camera.position.distanceTo(targetRef.current.pos) < 0.015 &&
      (!controlsRef.current ||
        controlsRef.current.target.distanceTo(targetRef.current.lookAt) < 0.015)
    ) {
      transitionActive.current = false;
    } else {
      invalidate();
    }
  });

  return null;
}

export interface VirtualWardrobeSceneProps {
  products: Product[];
  selectedProductId: string | null;
  hoveredProductId: string | null;
  equippedOutfit: EquippedOutfit;
  equippedIds: Set<string>;
  activeColorHexById: Record<string, string>;
  preset: CameraPreset;
  turntable: boolean;
  modelTurntable: boolean;
  cameraCommand?: CameraCommand | null;
  onHoverProduct: (id: string | null) => void;
  onSelectProduct: (id: string) => void;
  onSelectModelPreset: () => void;
}

export function VirtualWardrobeScene({
  products,
  selectedProductId,
  hoveredProductId,
  equippedOutfit,
  equippedIds,
  activeColorHexById,
  preset,
  turntable,
  modelTurntable,
  cameraCommand,
  onHoverProduct,
  onSelectProduct,
  onSelectModelPreset,
}: VirtualWardrobeSceneProps) {
  const softwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const placements = useMemo(() => {
    const outerwear = products.filter((p) => p.wardrobeRail === 'outerwear').slice(0, 2);
    const essentials = products.filter((p) => p.wardrobeRail === 'essentials').slice(0, 3);
    const tailoring = products.filter((p) => p.wardrobeRail === 'tailoring').slice(0, 2);
    const plinth = products.filter((p) => p.wardrobeRail === 'plinth').slice(0, 1);

    const items: Array<{ product: Product; pos: [number, number, number]; yaw: number }> = [];

    outerwear.forEach((p, idx) => {
      const x = WARDROBE_OFFSET_X - 2.62 + idx * 0.8;
      items.push({ product: p, pos: [x, 1.62, -0.68], yaw: idx === 0 ? 0.16 : 0.1 });
    });

    essentials.forEach((p, idx) => {
      const x = WARDROBE_OFFSET_X - 0.64 + idx * 0.64;
      items.push({ product: p, pos: [x, 1.64, -0.68], yaw: (idx - 1) * 0.08 });
    });

    tailoring.forEach((p, idx) => {
      const x = WARDROBE_OFFSET_X + 1.85 + idx * 0.74;
      items.push({ product: p, pos: [x, 1.62, -0.68], yaw: -0.1 });
    });

    plinth.forEach((p) => {
      items.push({ product: p, pos: [WARDROBE_OFFSET_X + 2.24, 1.15, 0.16], yaw: -0.24 });
    });

    return items;
  }, [products]);

  return (
    <Canvas
      data-testid="wardrobe-canvas"
      frameloop="demand"
      dpr={softwareGl ? 1 : [1, 2]}
      shadows={!softwareGl}
      camera={{ position: [-0.35, 1.66, 6.25], fov: 40, near: 0.1, far: 40 }}
      gl={{
        antialias: !softwareGl,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.06,
      }}
      onPointerMissed={() => {
        if (selectedProductId) onSelectProduct('');
      }}
    >
      <color attach="background" args={['#0B0B0E']} />
      <fog attach="fog" args={['#0B0B0E', 9.5, 20]} />
      <SceneEnvironment />

      {/* Luxury Obsidian Atelier Lighting */}
      <hemisphereLight args={['#EEF2F8', '#221E1A', 0.68]} />
      <directionalLight
        position={[3.6, 5.8, 4.8]}
        intensity={1.55}
        color="#FFF2DC"
        castShadow={!softwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={4}
        shadow-camera-bottom={-1}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-5, 3.2, 3]} intensity={0.62} color="#C9D8EC" />
      {/* Dedicated Warm Spotlight on the 3D Fashion Model Podium */}
      <pointLight
        position={[MODEL_POSITION[0] + 0.5, 2.8, MODEL_POSITION[2] + 1.8]}
        intensity={1.75}
        distance={6}
        decay={1.6}
        color="#FFF1DB"
      />
      <pointLight
        position={[MODEL_POSITION[0] - 1.0, 1.9, MODEL_POSITION[2] - 0.8]}
        intensity={0.8}
        distance={5}
        decay={1.8}
        color="#D8E4F4"
      />

      <WardrobeArchitecture />

      {placements.map(({ product, pos, yaw }) => (
        <Garment3D
          key={product.id}
          product={product}
          basePosition={pos}
          restRotationY={yaw}
          selected={selectedProductId === product.id}
          hovered={hoveredProductId === product.id}
          equipped={equippedIds.has(product.id)}
          activeColorHex={activeColorHexById[product.id]}
          turntable={selectedProductId === product.id ? turntable : false}
          onHover={(h) => onHoverProduct(h ? product.id : null)}
          onSelect={() => onSelectProduct(product.id)}
        />
      ))}

      <HumanModel3D
        position={MODEL_POSITION}
        outfit={equippedOutfit}
        turntable={modelTurntable}
        onClickModel={onSelectModelPreset}
      />

      <OrbitControls
        ref={controlsRef}
        enableDamping={!softwareGl}
        dampingFactor={0.08}
        enablePan
        screenSpacePanning
        minDistance={1.5}
        maxDistance={16}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2 - 0.04}
        minAzimuthAngle={-Math.PI / 2.6}
        maxAzimuthAngle={Math.PI / 2.6}
      />

      <CameraChoreographer
        preset={preset}
        hasPanel={Boolean(selectedProductId)}
        cameraCommand={cameraCommand}
        controlsRef={controlsRef}
      />
    </Canvas>
  );
}
