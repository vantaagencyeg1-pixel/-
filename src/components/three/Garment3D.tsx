import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import {
  createDrapedSleeveGeometry,
  createJacketTorsoGeometry,
  createNotchLapelGeometry,
  createShirtCollarGeometry,
  createShirtTorsoGeometry,
  createTeeTorsoGeometry,
  createToteBodyGeometry,
  createTrouserLegGeometry,
} from './garmentGeometries';
import { getWardrobeTextures } from './wardrobeMaterials';
import type { GarmentType, Product } from '../../types/store';

const DRACO_DECODER_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.6/';

function useFabricMaterial(
  colorHex: string,
  garmentType: GarmentType,
  highlighted: boolean,
  equipped: boolean,
) {
  const { fabricBump, fabricTint } = useMemo(() => getWardrobeTextures(), []);

  return useMemo(() => {
    const baseColor = new THREE.Color(colorHex || '#B99264');
    const isLeather = garmentType === 'accessory';
    const isPoplin = garmentType === 'shirt';
    const isWool = garmentType === 'jacket' || garmentType === 'trousers';
    // Subtle self-tinted sheen so dark fabrics stay rich instead of looking washed out
    const sheenTint = baseColor.clone().lerp(new THREE.Color('#FFFFFF'), 0.28);

    return new THREE.MeshPhysicalMaterial({
      color: baseColor,
      map: fabricTint,
      roughness: isLeather ? 0.34 : isPoplin ? 0.72 : isWool ? 0.88 : 0.84,
      metalness: isLeather ? 0.05 : 0.0,
      bumpMap: fabricBump,
      bumpScale: isLeather ? 0.005 : isPoplin ? 0.008 : 0.016,
      sheen: isLeather ? 0.16 : 0.26,
      sheenRoughness: isLeather ? 0.45 : 0.78,
      sheenColor: sheenTint,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(
        highlighted ? '#463726' : equipped ? '#322614' : '#000000',
      ),
      emissiveIntensity: highlighted ? 0.22 : equipped ? 0.12 : 0,
    });
  }, [colorHex, garmentType, highlighted, equipped, fabricBump, fabricTint]);
}

function ContouredWoodHanger({ dark = false }: { dark?: boolean }) {
  const woodMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: dark ? '#3D3127' : '#7A593E',
        roughness: 0.36,
        metalness: 0.06,
      }),
    [dark],
  );
  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C8A96E',
        roughness: 0.22,
        metalness: 0.92,
      }),
    [],
  );

  const hookGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015, 0),
      new THREE.Vector3(0, 0.132, 0),
      new THREE.Vector3(0.032, 0.177, 0),
      new THREE.Vector3(0, 0.207, 0),
      new THREE.Vector3(-0.028, 0.182, 0),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.005, 8, false);
  }, []);

  // Anatomical contoured wooden hanger bar nested inside the garment collar/shoulders
  const shoulderArcGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.175, -0.075, 0.002),
      new THREE.Vector3(-0.09, -0.024, 0.0),
      new THREE.Vector3(0, 0.006, 0),
      new THREE.Vector3(0.09, -0.024, 0.0),
      new THREE.Vector3(0.175, -0.075, 0.002),
    ]);
    return new THREE.TubeGeometry(curve, 22, 0.012, 10, false);
  }, []);

  return (
    <group position={[0, 0.398, 0]}>
      <mesh geometry={hookGeo} material={brassMat} castShadow />
      <mesh position={[0, 0.014, 0]} material={brassMat} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 0.022, 12]} />
      </mesh>
      <mesh geometry={shoulderArcGeo} material={woodMat} castShadow />
    </group>
  );
}

function ProceduralJacket({
  product,
  colorHex,
  highlighted,
  equipped,
}: {
  product: Product;
  colorHex: string;
  highlighted: boolean;
  equipped: boolean;
}) {
  const cropped = /blouson|cropped/i.test(product.name);
  const fabricMat = useFabricMaterial(colorHex, 'jacket', highlighted, equipped);
  const buttonMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#191614',
        roughness: 0.25,
        metalness: 0.22,
      }),
    [],
  );
  const liningMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2A231E',
        roughness: 0.42,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const torsoGeo = useMemo(() => createJacketTorsoGeometry(cropped), [cropped]);
  const leftSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: -1,
        shoulderX: 0.2,
        shoulderY: 0.345,
        length: cropped ? 0.51 : 0.59,
        topRadius: 0.058,
        cuffRadius: 0.044,
      }),
    [cropped],
  );
  const rightSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: 1,
        shoulderX: 0.2,
        shoulderY: 0.345,
        length: cropped ? 0.51 : 0.59,
        topRadius: 0.058,
        cuffRadius: 0.044,
      }),
    [cropped],
  );
  const leftLapelGeo = useMemo(() => createNotchLapelGeometry(-1), []);
  const rightLapelGeo = useMemo(() => createNotchLapelGeometry(1), []);

  return (
    <group>
      <ContouredWoodHanger />
      <mesh geometry={torsoGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={leftSleeveGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={rightSleeveGeo} material={fabricMat} castShadow receiveShadow />

      {/* Satin interior collar lining */}
      <mesh position={[0, 0.365, -0.015]} material={liningMat}>
        <cylinderGeometry args={[0.072, 0.062, 0.1, 18, 1, true, Math.PI * 0.4, Math.PI * 1.2]} />
      </mesh>

      {!cropped ? (
        <>
          <mesh position={[-0.012, 0.2, 0.1]} geometry={leftLapelGeo} material={fabricMat} castShadow />
          <mesh position={[0.012, 0.2, 0.1]} geometry={rightLapelGeo} material={fabricMat} castShadow />
          {/* Horn front buttons positioned below lapel V-meeting point */}
          {[0.05, -0.08, -0.21].map((yPos, idx) => (
            <mesh key={idx} position={[0.012, yPos, 0.112]} rotation={[Math.PI / 2, 0, 0]} material={buttonMat}>
              <cylinderGeometry args={[0.0145, 0.0145, 0.012, 16]} />
            </mesh>
          ))}
          {/* Welted chest pocket & flap pockets */}
          <mesh position={[0.105, 0.16, 0.095]} rotation={[0, 0.18, -0.08]} material={fabricMat}>
            <boxGeometry args={[0.075, 0.016, 0.012]} />
          </mesh>
          <mesh position={[-0.125, -0.15, 0.098]} rotation={[0, -0.22, 0]} material={fabricMat}>
            <boxGeometry args={[0.11, 0.032, 0.014]} />
          </mesh>
          <mesh position={[0.125, -0.15, 0.098]} rotation={[0, 0.22, 0]} material={fabricMat}>
            <boxGeometry args={[0.11, 0.032, 0.014]} />
          </mesh>
        </>
      ) : (
        <>
          {/* Blouson collar & brushed zip placket */}
          <mesh position={[0, 0.41, 0.01]} rotation={[0.15, 0, 0]} material={fabricMat} castShadow>
            <cylinderGeometry args={[0.082, 0.088, 0.065, 22, 1, true, Math.PI * 0.18, Math.PI * 1.64]} />
          </mesh>
          <mesh position={[0, 0.07, 0.096]} material={buttonMat}>
            <boxGeometry args={[0.012, 0.61, 0.01]} />
          </mesh>
        </>
      )}
    </group>
  );
}

function ProceduralShirt({
  colorHex,
  highlighted,
  equipped,
}: {
  colorHex: string;
  highlighted: boolean;
  equipped: boolean;
}) {
  const fabricMat = useFabricMaterial(colorHex, 'shirt', highlighted, equipped);
  const buttonMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#EAE2D2',
        roughness: 0.2,
        metalness: 0.12,
      }),
    [],
  );

  const torsoGeo = useMemo(() => createShirtTorsoGeometry(), []);
  const collarGeo = useMemo(() => createShirtCollarGeometry(), []);
  const leftSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: -1,
        shoulderX: 0.188,
        shoulderY: 0.345,
        length: 0.54,
        topRadius: 0.05,
        cuffRadius: 0.037,
      }),
    [],
  );
  const rightSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: 1,
        shoulderX: 0.188,
        shoulderY: 0.345,
        length: 0.54,
        topRadius: 0.05,
        cuffRadius: 0.037,
      }),
    [],
  );

  return (
    <group>
      <ContouredWoodHanger />
      <mesh geometry={torsoGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={collarGeo} material={fabricMat} castShadow />
      <mesh geometry={leftSleeveGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={rightSleeveGeo} material={fabricMat} castShadow receiveShadow />

      {/* Center front button placket */}
      <mesh position={[0, 0.055, 0.076]} material={fabricMat}>
        <boxGeometry args={[0.028, 0.65, 0.008]} />
      </mesh>
      {[0.29, 0.17, 0.05, -0.07, -0.19].map((yPos, idx) => (
        <mesh key={idx} position={[0, yPos, 0.082]} rotation={[Math.PI / 2, 0, 0]} material={buttonMat}>
          <cylinderGeometry args={[0.0075, 0.0075, 0.007, 12]} />
        </mesh>
      ))}
    </group>
  );
}

function ProceduralTshirt({
  colorHex,
  highlighted,
  equipped,
}: {
  colorHex: string;
  highlighted: boolean;
  equipped: boolean;
}) {
  const fabricMat = useFabricMaterial(colorHex, 'tshirt', highlighted, equipped);
  const torsoGeo = useMemo(() => createTeeTorsoGeometry(), []);
  const leftSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: -1,
        shoulderX: 0.192,
        shoulderY: 0.35,
        length: 0.21,
        topRadius: 0.062,
        cuffRadius: 0.058,
        shortSleeve: true,
      }),
    [],
  );
  const rightSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: 1,
        shoulderX: 0.192,
        shoulderY: 0.35,
        length: 0.21,
        topRadius: 0.062,
        cuffRadius: 0.058,
        shortSleeve: true,
      }),
    [],
  );

  return (
    <group>
      <ContouredWoodHanger dark />
      <mesh geometry={torsoGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={leftSleeveGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={rightSleeveGeo} material={fabricMat} castShadow receiveShadow />
      {/* Ribbed crew collar band */}
      <mesh position={[0, 0.395, 0.006]} rotation={[Math.PI / 2.25, 0, 0]} material={fabricMat}>
        <torusGeometry args={[0.072, 0.013, 12, 26]} />
      </mesh>
    </group>
  );
}

function ProceduralTrousers({
  colorHex,
  highlighted,
  equipped,
}: {
  colorHex: string;
  highlighted: boolean;
  equipped: boolean;
}) {
  const fabricMat = useFabricMaterial(colorHex, 'trousers', highlighted, equipped);
  const woodMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#7A593E',
        roughness: 0.36,
        metalness: 0.06,
      }),
    [],
  );
  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C8A96E',
        roughness: 0.22,
        metalness: 0.92,
      }),
    [],
  );

  const leftLegGeo = useMemo(() => createTrouserLegGeometry(-1), []);
  const rightLegGeo = useMemo(() => createTrouserLegGeometry(1), []);

  const hookGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.01, 0),
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0.028, 0.125, 0),
      new THREE.Vector3(0, 0.155, 0),
      new THREE.Vector3(-0.025, 0.13, 0),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.005, 8, false);
  }, []);

  return (
    <group>
      {/* Walnut & Brass Clamp Trouser Hanger */}
      <group position={[0, 0.46, 0]}>
        <mesh geometry={hookGeo} material={brassMat} castShadow />
        <mesh position={[0, 0, 0]} material={woodMat} castShadow>
          <boxGeometry args={[0.37, 0.026, 0.026]} />
        </mesh>
        {[-0.135, 0.135].map((xPos, idx) => (
          <mesh key={idx} position={[xPos, -0.024, 0]} material={brassMat}>
            <boxGeometry args={[0.028, 0.042, 0.036]} />
          </mesh>
        ))}
      </group>

      {/* Tailored waistband */}
      <mesh position={[0, 0.375, 0]} material={fabricMat} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.056, 0.11]} />
      </mesh>
      {/* Horn waistband closure button */}
      <mesh position={[0.02, 0.375, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <cylinderGeometry args={[0.01, 0.01, 0.008, 12]} />
      </mesh>

      {/* Sculpted pleated legs */}
      <mesh geometry={leftLegGeo} material={fabricMat} castShadow receiveShadow />
      <mesh geometry={rightLegGeo} material={fabricMat} castShadow receiveShadow />
    </group>
  );
}

function ProceduralAccessory({
  colorHex,
  highlighted,
  equipped,
}: {
  colorHex: string;
  highlighted: boolean;
  equipped: boolean;
}) {
  const leatherMat = useFabricMaterial(colorHex, 'accessory', highlighted, equipped);
  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C8A96E',
        roughness: 0.2,
        metalness: 0.94,
      }),
    [],
  );

  const bodyGeo = useMemo(() => createToteBodyGeometry(), []);
  const handleGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.088, 0.135, 0),
      new THREE.Vector3(-0.072, 0.275, 0),
      new THREE.Vector3(0, 0.312, 0),
      new THREE.Vector3(0.072, 0.275, 0),
      new THREE.Vector3(0.088, 0.135, 0),
    ]);
    return new THREE.TubeGeometry(curve, 22, 0.011, 12, false);
  }, []);

  return (
    <group position={[0, -0.01, 0]}>
      <mesh geometry={bodyGeo} material={leatherMat} castShadow receiveShadow />
      <mesh position={[0, 0, 0.048]} geometry={handleGeo} material={leatherMat} castShadow />
      <mesh position={[0, 0, -0.048]} geometry={handleGeo} material={leatherMat} castShadow />
      {[-0.088, 0.088].map((xPos, idx) => (
        <mesh key={idx} position={[xPos, 0.132, 0.056]} material={brassMat}>
          <boxGeometry args={[0.024, 0.028, 0.012]} />
        </mesh>
      ))}
      <mesh position={[0, 0.118, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <cylinderGeometry args={[0.012, 0.012, 0.014, 14]} />
      </mesh>
    </group>
  );
}

function UploadedGLTFModel({
  url,
  highlighted,
}: {
  url: string;
  highlighted: boolean;
}) {
  const { invalidate } = useThree();
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_DECODER_PATH);
    loader.setDRACOLoader(draco);
  });

  const normalizedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const targetScale = 0.88 / maxDim;
    clone.scale.setScalar(targetScale);
    clone.position.set(
      -center.x * targetScale,
      -center.y * targetScale,
      -center.z * targetScale,
    );
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material && 'emissive' in mesh.material) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          mat.emissive.set(highlighted ? '#4E3E2D' : '#000000');
          mat.emissiveIntensity = highlighted ? 0.2 : 0;
        }
      }
    });
    return clone;
  }, [gltf, highlighted]);

  useEffect(() => {
    invalidate();
  }, [normalizedScene, invalidate]);

  return <primitive object={normalizedScene} />;
}

export interface Garment3DProps {
  product: Product;
  basePosition: [number, number, number];
  restRotationY?: number;
  selected: boolean;
  hovered: boolean;
  equipped?: boolean;
  activeColorHex?: string;
  turntable?: boolean;
  onHover: (hovering: boolean) => void;
  onSelect: () => void;
}

export function Garment3D({
  product,
  basePosition,
  restRotationY = 0,
  selected,
  hovered,
  equipped = false,
  activeColorHex,
  turntable = false,
  onHover,
  onSelect,
}: Garment3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const colorHex =
    activeColorHex ||
    product.colors?.[0]?.hex ||
    product.variants[0]?.colorHex ||
    '#B99264';

  const targetPos = useMemo(() => {
    if (selected) {
      return new THREE.Vector3(
        basePosition[0],
        basePosition[1] + 0.04,
        basePosition[2] + 0.44,
      );
    }
    return new THREE.Vector3(
      basePosition[0],
      basePosition[1] + (hovered ? 0.045 : 0),
      basePosition[2] + (hovered ? 0.16 : 0),
    );
  }, [basePosition, selected, hovered]);

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const step = 1 - Math.exp(-8 * Math.min(delta, 0.05));
    const prevDist = g.position.distanceTo(targetPos);
    g.position.lerp(targetPos, step);

    const targetScale = selected ? 1.08 : hovered ? 1.04 : 1.0;
    const nextScale = THREE.MathUtils.lerp(g.scale.x, targetScale, step);
    g.scale.setScalar(nextScale);

    if (turntable) {
      g.rotation.y += delta * 0.55;
      invalidate();
    } else {
      const targetRotY = selected ? restRotationY + 0.18 : restRotationY;
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, targetRotY, step);
    }

    if (prevDist > 0.002 || Math.abs(nextScale - targetScale) > 0.002) {
      invalidate();
    }
  });

  useEffect(() => {
    invalidate();
  }, [selected, hovered, equipped, colorHex, turntable, invalidate]);

  const highlighted = selected || hovered;

  const proceduralBody = useMemo(() => {
    switch (product.garmentType) {
      case 'jacket':
        return (
          <ProceduralJacket
            product={product}
            colorHex={colorHex}
            highlighted={highlighted}
            equipped={equipped}
          />
        );
      case 'shirt':
        return (
          <ProceduralShirt
            colorHex={colorHex}
            highlighted={highlighted}
            equipped={equipped}
          />
        );
      case 'tshirt':
        return (
          <ProceduralTshirt
            colorHex={colorHex}
            highlighted={highlighted}
            equipped={equipped}
          />
        );
      case 'trousers':
        return (
          <ProceduralTrousers
            colorHex={colorHex}
            highlighted={highlighted}
            equipped={equipped}
          />
        );
      case 'accessory':
        return (
          <ProceduralAccessory
            colorHex={colorHex}
            highlighted={highlighted}
            equipped={equipped}
          />
        );
    }
  }, [product, colorHex, highlighted, equipped]);

  return (
    <group
      ref={groupRef}
      position={basePosition}
      rotation={[0, restRotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        onHover(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'auto';
        onHover(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {product.modelUrl ? (
        <Suspense fallback={proceduralBody}>
          <UploadedGLTFModel url={product.modelUrl} highlighted={highlighted} />
        </Suspense>
      ) : (
        proceduralBody
      )}
    </group>
  );
}
