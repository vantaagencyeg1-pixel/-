import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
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

export interface EquippedOutfit {
  outerwear?: { product: Product; colorHex: string };
  top?: { product: Product; colorHex: string };
  bottom?: { product: Product; colorHex: string };
  accessory?: { product: Product; colorHex: string };
}

function useFittedFabricMaterial(colorHex: string, garmentType: GarmentType) {
  const { fabricBump, fabricTint } = useMemo(() => getWardrobeTextures(), []);
  return useMemo(() => {
    const baseColor = new THREE.Color(colorHex || '#B99264');
    const isLeather = garmentType === 'accessory';
    const isPoplin = garmentType === 'shirt';
    const isWool = garmentType === 'jacket' || garmentType === 'trousers';
    const sheenTint = baseColor.clone().lerp(new THREE.Color('#FFFFFF'), 0.26);

    return new THREE.MeshPhysicalMaterial({
      color: baseColor,
      map: fabricTint,
      roughness: isLeather ? 0.34 : isPoplin ? 0.72 : isWool ? 0.88 : 0.84,
      metalness: isLeather ? 0.05 : 0.0,
      bumpMap: fabricBump,
      bumpScale: isLeather ? 0.005 : 0.015,
      sheen: isLeather ? 0.14 : 0.22,
      sheenRoughness: 0.78,
      sheenColor: sheenTint,
      side: THREE.DoubleSide,
    });
  }, [colorHex, garmentType, fabricBump, fabricTint]);
}

function buildHumanTorsoGeometry(): THREE.BufferGeometry {
  const rows = 20;
  const cols = 33;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1); // 0 shoulders (1.42) -> 1 hips (0.86)
    const y = THREE.MathUtils.lerp(1.42, 0.86, t);
    // Athletic tailored fashion silhouette
    const rx =
      t < 0.16
        ? THREE.MathUtils.lerp(0.068, 0.19, Math.pow(t / 0.16, 0.65))
        : t < 0.62
          ? THREE.MathUtils.lerp(0.19, 0.152, (t - 0.16) / 0.46)
          : THREE.MathUtils.lerp(0.152, 0.168, (t - 0.62) / 0.38);
    const rz =
      t < 0.22
        ? THREE.MathUtils.lerp(0.058, 0.102, t / 0.22)
        : t < 0.64
          ? THREE.MathUtils.lerp(0.102, 0.084, (t - 0.22) / 0.42)
          : THREE.MathUtils.lerp(0.084, 0.095, (t - 0.64) / 0.36);

    for (let c = 0; c < cols; c++) {
      const phi = (c / (cols - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const shoulderSlope = Math.max(0, 1 - t * 4.5) * Math.pow(Math.abs(sinP), 1.5) * 0.045;
      positions.push(rx * sinP, y - shoulderSlope, rz * cosP * (cosP > 0 ? 1.08 : 0.92));
      uvs.push(c / (cols - 1), t);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = r * cols + (c + 1);
      const e = (r + 1) * cols + (c + 1);
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildHumanArmGeometry(side: -1 | 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.185, 1.37, 0.0),
    new THREE.Vector3(side * 0.232, 1.24, 0.008),
    new THREE.Vector3(side * 0.248, 1.06, 0.025),
    new THREE.Vector3(side * 0.256, 0.85, 0.042),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.036, 14, false);
}

function buildHumanLegGeometry(side: -1 | 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.085, 0.88, 0.0),
    new THREE.Vector3(side * 0.092, 0.56, 0.012),
    new THREE.Vector3(side * 0.096, 0.32, 0.002),
    new THREE.Vector3(side * 0.098, 0.08, 0.0),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.052, 16, false);
}

function WornTop({
  product,
  colorHex,
  underOuterwear,
}: {
  product: Product;
  colorHex: string;
  underOuterwear: boolean;
}) {
  const mat = useFittedFabricMaterial(colorHex, product.garmentType);
  const isTee = product.garmentType === 'tshirt';
  const buttonMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#EAE2D2', roughness: 0.2 }),
    [],
  );

  const torsoGeo = useMemo(
    () => (isTee ? createTeeTorsoGeometry() : createShirtTorsoGeometry()),
    [isTee],
  );
  const collarGeo = useMemo(() => createShirtCollarGeometry(), []);
  const leftSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: -1,
        shoulderX: underOuterwear ? 0.175 : 0.19,
        shoulderY: 0.35,
        length: isTee ? 0.18 : 0.51,
        topRadius: underOuterwear ? 0.034 : isTee ? 0.058 : 0.049,
        cuffRadius: underOuterwear ? 0.026 : isTee ? 0.052 : 0.037,
        shortSleeve: isTee,
      }),
    [isTee, underOuterwear],
  );
  const rightSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: 1,
        shoulderX: underOuterwear ? 0.175 : 0.19,
        shoulderY: 0.35,
        length: isTee ? 0.18 : 0.51,
        topRadius: underOuterwear ? 0.034 : isTee ? 0.058 : 0.049,
        cuffRadius: underOuterwear ? 0.026 : isTee ? 0.052 : 0.037,
        shortSleeve: isTee,
      }),
    [isTee, underOuterwear],
  );

  return (
    <group
      position={[0, 1.03, 0]}
      scale={underOuterwear ? [0.92, 0.96, 1.06] : [0.98, 0.98, 1.18]}
    >
      <mesh geometry={torsoGeo} material={mat} castShadow receiveShadow />
      {!underOuterwear && (
        <>
          <mesh geometry={leftSleeveGeo} material={mat} castShadow />
          <mesh geometry={rightSleeveGeo} material={mat} castShadow />
        </>
      )}
      {isTee ? (
        <mesh position={[0, 0.395, 0.006]} rotation={[Math.PI / 2.25, 0, 0]} material={mat}>
          <torusGeometry args={[0.072, 0.013, 12, 26]} />
        </mesh>
      ) : (
        <>
          <mesh geometry={collarGeo} material={mat} castShadow />
          <mesh position={[0, 0.055, 0.076]} material={mat}>
            <boxGeometry args={[0.026, 0.64, 0.008]} />
          </mesh>
          {[0.28, 0.16, 0.04, -0.08, -0.2].map((yPos, idx) => (
            <mesh key={idx} position={[0, yPos, 0.082]} rotation={[Math.PI / 2, 0, 0]} material={buttonMat}>
              <cylinderGeometry args={[0.007, 0.007, 0.007, 10]} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

function WornOuterwear({ product, colorHex }: { product: Product; colorHex: string }) {
  const cropped = /blouson|cropped/i.test(product.name);
  const mat = useFittedFabricMaterial(colorHex, 'jacket');
  const buttonMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.25, metalness: 0.2 }),
    [],
  );

  const torsoGeo = useMemo(() => createJacketTorsoGeometry(cropped), [cropped]);
  const leftSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: -1,
        shoulderX: 0.205,
        shoulderY: 0.345,
        length: cropped ? 0.52 : 0.58,
        topRadius: 0.064,
        cuffRadius: 0.048,
      }),
    [cropped],
  );
  const rightSleeveGeo = useMemo(
    () =>
      createDrapedSleeveGeometry({
        side: 1,
        shoulderX: 0.205,
        shoulderY: 0.345,
        length: cropped ? 0.52 : 0.58,
        topRadius: 0.064,
        cuffRadius: 0.048,
      }),
    [cropped],
  );
  const leftLapelGeo = useMemo(() => createNotchLapelGeometry(-1), []);
  const rightLapelGeo = useMemo(() => createNotchLapelGeometry(1), []);

  // Larger scale so coat/blouson wraps cleanly around any worn shirt/tee
  return (
    <group position={[0, 1.03, 0.008]} scale={[1.08, 1.01, 1.28]}>
      <mesh geometry={torsoGeo} material={mat} castShadow receiveShadow />
      <mesh geometry={leftSleeveGeo} material={mat} castShadow receiveShadow />
      <mesh geometry={rightSleeveGeo} material={mat} castShadow receiveShadow />
      {!cropped ? (
        <>
          <mesh position={[-0.012, 0.2, 0.1]} geometry={leftLapelGeo} material={mat} castShadow />
          <mesh position={[0.012, 0.2, 0.1]} geometry={rightLapelGeo} material={mat} castShadow />
          {[0.05, -0.08, -0.21].map((yPos, idx) => (
            <mesh key={idx} position={[0.012, yPos, 0.112]} rotation={[Math.PI / 2, 0, 0]} material={buttonMat}>
              <cylinderGeometry args={[0.014, 0.014, 0.012, 14]} />
            </mesh>
          ))}
        </>
      ) : (
        <>
          <mesh position={[0, 0.41, 0.01]} rotation={[0.15, 0, 0]} material={mat}>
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

function WornBottom({ colorHex }: { colorHex: string }) {
  const mat = useFittedFabricMaterial(colorHex, 'trousers');
  const brassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#D4B475', roughness: 0.22, metalness: 0.9 }),
    [],
  );
  const leftLegGeo = useMemo(() => createTrouserLegGeometry(-1), []);
  const rightLegGeo = useMemo(() => createTrouserLegGeometry(1), []);

  return (
    <group position={[0, 0.56, 0]} scale={[1.06, 0.98, 1.32]}>
      <mesh position={[0, 0.375, 0]} material={mat} castShadow receiveShadow>
        <boxGeometry args={[0.33, 0.06, 0.115]} />
      </mesh>
      <mesh position={[0.02, 0.375, 0.064]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <cylinderGeometry args={[0.01, 0.01, 0.008, 12]} />
      </mesh>
      <mesh geometry={leftLegGeo} material={mat} castShadow receiveShadow />
      <mesh geometry={rightLegGeo} material={mat} castShadow receiveShadow />
    </group>
  );
}

function WornBag({ colorHex }: { colorHex: string }) {
  const mat = useFittedFabricMaterial(colorHex, 'accessory');
  const brassMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#D4B475', roughness: 0.2, metalness: 0.94 }),
    [],
  );
  const bodyGeo = useMemo(() => createToteBodyGeometry(), []);
  const handleGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, 0.135, 0),
      new THREE.Vector3(-0.07, 0.27, 0),
      new THREE.Vector3(0, 0.305, 0),
      new THREE.Vector3(0.07, 0.27, 0),
      new THREE.Vector3(0.085, 0.135, 0),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.011, 10, false);
  }, []);

  // Held in the right hand of the model
  return (
    <group position={[0.295, 0.55, 0.05]} rotation={[0, Math.PI / 2.2, 0]} scale={0.92}>
      <mesh geometry={bodyGeo} material={mat} castShadow receiveShadow />
      <mesh position={[0, 0, 0.048]} geometry={handleGeo} material={mat} castShadow />
      <mesh position={[0, 0, -0.048]} geometry={handleGeo} material={mat} castShadow />
      <mesh position={[0, 0.118, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <cylinderGeometry args={[0.012, 0.012, 0.014, 14]} />
      </mesh>
    </group>
  );
}

export interface HumanModel3DProps {
  position: [number, number, number];
  outfit: EquippedOutfit;
  turntable: boolean;
  onClickModel: () => void;
}

export function HumanModel3D({
  position,
  outfit,
  turntable,
  onClickModel,
}: HumanModel3DProps) {
  const modelRef = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const { travertineTex } = useMemo(() => getWardrobeTextures(), []);

  // Warm sculpted fashion-model finish
  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#C79F82',
        roughness: 0.56,
        metalness: 0.02,
      }),
    [],
  );
  const hairMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#191716',
        roughness: 0.65,
      }),
    [],
  );
  const baseGarmentMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1C1C20',
        roughness: 0.82,
      }),
    [],
  );
  const shoeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#101012',
        roughness: 0.24,
        metalness: 0.12,
      }),
    [],
  );
  const podiumMarbleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: travertineTex,
        roughness: 0.24,
        metalness: 0.08,
      }),
    [travertineTex],
  );
  const brassMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D4B475',
        roughness: 0.22,
        metalness: 0.92,
      }),
    [],
  );

  const torsoGeo = useMemo(() => buildHumanTorsoGeometry(), []);
  const leftArmGeo = useMemo(() => buildHumanArmGeometry(-1), []);
  const rightArmGeo = useMemo(() => buildHumanArmGeometry(1), []);
  const leftLegGeo = useMemo(() => buildHumanLegGeometry(-1), []);
  const rightLegGeo = useMemo(() => buildHumanLegGeometry(1), []);

  useFrame((_, delta) => {
    const g = modelRef.current;
    if (!g) return;
    if (turntable) {
      g.rotation.y += delta * 0.6;
      invalidate();
    } else {
      const targetRot = -0.22;
      if (Math.abs(g.rotation.y - targetRot) > 0.002) {
        g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, targetRot, 1 - Math.exp(-7 * Math.min(delta, 0.05)));
        invalidate();
      }
    }
  });

  useEffect(() => {
    invalidate();
  }, [outfit, turntable, invalidate]);

  return (
    <group position={position}>
      {/* Illuminated Nero Marquina Fitting Podium */}
      <mesh position={[0, 0.04, 0]} material={podiumMarbleMat} receiveShadow castShadow>
        <cylinderGeometry args={[0.64, 0.68, 0.08, 40]} />
      </mesh>
      <mesh position={[0, 0.082, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <torusGeometry args={[0.62, 0.01, 10, 48]} />
      </mesh>

      {/* Rotatable Human Figure + Dressed 3D Outfit */}
      <group
        ref={modelRef}
        position={[0, 0.08, 0]}
        rotation={[0, -0.22, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onClickModel();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        {/* Sculpted Editorial Head, Facial Contour, Neck & Hair */}
        <group position={[0, 1.59, 0.01]}>
          {/* Cranium & Face */}
          <mesh scale={[0.88, 1.12, 0.96]} material={skinMat} castShadow>
            <sphereGeometry args={[0.093, 24, 24]} />
          </mesh>
          {/* Subtle Jawline & Chin Sculpt */}
          <mesh position={[0, -0.055, 0.025]} scale={[0.76, 0.72, 0.85]} material={skinMat} castShadow>
            <sphereGeometry args={[0.066, 18, 16]} />
          </mesh>
          {/* Sculpted Nose Bridge */}
          <mesh position={[0, -0.008, 0.088]} rotation={[0.25, 0, 0]} material={skinMat}>
            <boxGeometry args={[0.015, 0.036, 0.024]} />
          </mesh>
          {/* Ears */}
          <mesh position={[-0.082, -0.005, -0.005]} scale={[0.35, 0.85, 0.6]} material={skinMat}>
            <sphereGeometry args={[0.022, 10, 10]} />
          </mesh>
          <mesh position={[0.082, -0.005, -0.005]} scale={[0.35, 0.85, 0.6]} material={skinMat}>
            <sphereGeometry args={[0.022, 10, 10]} />
          </mesh>
          {/* Sculpted Hairline + Swept Crown */}
          <mesh position={[0, 0.032, -0.014]} scale={[0.92, 0.94, 0.98]} material={hairMat} castShadow>
            <sphereGeometry args={[0.096, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          </mesh>
          <mesh position={[0.018, 0.072, 0.024]} rotation={[0.18, 0.15, -0.2]} scale={[0.95, 0.42, 0.85]} material={hairMat} castShadow>
            <sphereGeometry args={[0.076, 18, 14]} />
          </mesh>
        </group>
        {/* Neck */}
        <mesh position={[0, 1.455, 0]} material={skinMat} castShadow>
          <cylinderGeometry args={[0.045, 0.054, 0.12, 16]} />
        </mesh>

        {/* Torso (underneath / base studio singlet) */}
        <mesh
          geometry={torsoGeo}
          material={outfit.top || outfit.outerwear ? skinMat : baseGarmentMat}
          castShadow
          receiveShadow
        />

        {/* Arms & Hands (tucked cleanly inside coat sleeves when outerwear worn) */}
        {!outfit.outerwear && (
          <>
            <mesh geometry={leftArmGeo} material={skinMat} castShadow />
            <mesh geometry={rightArmGeo} material={skinMat} castShadow />
          </>
        )}
        <mesh position={[-0.258, 0.825, 0.045]} scale={[0.8, 1.2, 0.9]} material={skinMat} castShadow>
          <sphereGeometry args={[0.032, 12, 12]} />
        </mesh>
        <mesh position={[0.258, 0.825, 0.045]} scale={[0.8, 1.2, 0.9]} material={skinMat} castShadow>
          <sphereGeometry args={[0.032, 12, 12]} />
        </mesh>

        {/* Base Studio Shorts when no trousers worn */}
        {!outfit.bottom && (
          <mesh position={[0, 0.85, 0]} material={baseGarmentMat} castShadow>
            <boxGeometry args={[0.31, 0.16, 0.16]} />
          </mesh>
        )}

        {/* Legs */}
        <mesh geometry={leftLegGeo} material={skinMat} castShadow />
        <mesh geometry={rightLegGeo} material={skinMat} castShadow />

        {/* Polished Obsidian Atelier Loafers */}
        {[-0.098, 0.098].map((xFoot, idx) => (
          <group key={idx} position={[xFoot, 0.035, 0.035]}>
            <mesh scale={[0.85, 0.6, 1.85]} material={shoeMat} castShadow>
              <sphereGeometry args={[0.056, 16, 14]} />
            </mesh>
          </group>
        ))}

        {/* Equipped 3D Garments Layered Naturally on the Human Body */}
        {outfit.bottom && <WornBottom colorHex={outfit.bottom.colorHex} />}
        {outfit.top && (
          <WornTop
            product={outfit.top.product}
            colorHex={outfit.top.colorHex}
            underOuterwear={Boolean(outfit.outerwear)}
          />
        )}
        {outfit.outerwear && (
          <WornOuterwear
            product={outfit.outerwear.product}
            colorHex={outfit.outerwear.colorHex}
          />
        )}
        {outfit.accessory && <WornBag colorHex={outfit.accessory.colorHex} />}
      </group>
    </group>
  );
}
