import * as THREE from 'three';

/**
 * Build a smooth lofted mesh from an array of cross-section rings (top to bottom).
 * Each ring must contain the same number of points ordered around Y with
 * phi = 0 at front (+Z) increasing toward +X (right).
 */
function buildLoftedMesh(
  rings: THREE.Vector3[][],
  capTop = false,
  capBottom = false,
): THREE.BufferGeometry {
  const numRings = rings.length;
  const cols = rings[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < numRings; r++) {
    const v = r / Math.max(1, numRings - 1);
    for (let c = 0; c < cols; c++) {
      const p = rings[r][c];
      positions.push(p.x, p.y, p.z);
      uvs.push(c / Math.max(1, cols - 1), v);
    }
  }

  for (let r = 0; r < numRings - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = r * cols + (c + 1);
      const e = (r + 1) * cols + (c + 1);

      indices.push(a, b, e);
      indices.push(a, e, d);
    }
  }

  if (capTop) {
    const centerIdx = positions.length / 3;
    const topCenter = new THREE.Vector3();
    for (let c = 0; c < cols - 1; c++) topCenter.add(rings[0][c]);
    topCenter.divideScalar(cols - 1);
    positions.push(topCenter.x, topCenter.y, topCenter.z);
    uvs.push(0.5, 0);
    for (let c = 0; c < cols - 1; c++) {
      indices.push(centerIdx, c, c + 1);
    }
  }

  if (capBottom) {
    const centerIdx = positions.length / 3;
    const botCenter = new THREE.Vector3();
    const lastRing = rings[numRings - 1];
    for (let c = 0; c < cols - 1; c++) botCenter.add(lastRing[c]);
    botCenter.divideScalar(cols - 1);
    positions.push(botCenter.x, botCenter.y, botCenter.z);
    uvs.push(0.5, 1);
    const base = (numRings - 1) * cols;
    for (let c = 0; c < cols - 1; c++) {
      indices.push(centerIdx, base + c + 1, base + c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tailored coat or cropped blouson torso with realistic shoulder slope,
 * chest contour, waist suppression, gravity drape folds, and open collar V-dip.
 */
export function createJacketTorsoGeometry(cropped: boolean): THREE.BufferGeometry {
  const rowCount = 26;
  const colCount = 41; // last wraps to 0
  const topY = 0.44;
  const botY = cropped ? -0.25 : -0.49;

  const rings: THREE.Vector3[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1); // 0 top -> 1 hem
    const ring: THREE.Vector3[] = [];

    // Width profile: shoulders -> tapered waist -> slight hem flare
    let rx: number;
    if (cropped) {
      rx =
        t < 0.2
          ? THREE.MathUtils.lerp(0.11, 0.225, Math.pow(t / 0.2, 0.65))
          : THREE.MathUtils.lerp(0.225, 0.2, (t - 0.2) / 0.8) +
            Math.sin(t * Math.PI) * 0.015;
    } else {
      rx =
        t < 0.18
          ? THREE.MathUtils.lerp(0.115, 0.23, Math.pow(t / 0.18, 0.65))
          : t < 0.55
            ? THREE.MathUtils.lerp(0.23, 0.212, (t - 0.18) / 0.37)
            : THREE.MathUtils.lerp(0.212, 0.252, (t - 0.55) / 0.45);
    }

    // Depth profile (chest & drape fullness)
    const rzBase =
      t < 0.2
        ? THREE.MathUtils.lerp(0.055, 0.088, t / 0.2)
        : THREE.MathUtils.lerp(0.088, cropped ? 0.072 : 0.098, (t - 0.2) / 0.8);

    for (let c = 0; c < colCount; c++) {
      const phi = (c / (colCount - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      // Natural shoulder drop toward the sides at the upper yoke
      const shoulderFactor = Math.max(0, 1 - t * 3.8);
      const shoulderDrop = shoulderFactor * Math.pow(Math.abs(sinP), 1.6) * 0.065;

      // V-neck collar scoop on front center
      const frontMask = Math.max(0, cosP);
      const neckV =
        t < 0.26
          ? Math.max(0, 1 - t / 0.26) * Math.pow(frontMask, 2.2) * (cropped ? 0.09 : 0.14)
          : 0;

      // Subtle vertical fabric drape waves toward hem
      const drapeAmp = Math.pow(t, 1.35) * (cropped ? 0.008 : 0.016);
      const drapeWave =
        (Math.sin(phi * 5 + 0.5) * 0.65 + Math.cos(phi * 3 - 0.4) * 0.35) * drapeAmp;

      // Center front coat overlap step
      const overlap =
        cosP > 0.88 && t > 0.24 ? Math.sin((phi + 0.15) * 4) * 0.004 : 0;

      const x = rx * sinP * (1 + drapeWave * 0.4);
      const y = THREE.MathUtils.lerp(topY, botY, t) - shoulderDrop - neckV;
      // Front slightly fuller at chest; back softly curved
      const chestCurve = cosP > 0 ? 1.12 : 0.88;
      const z = rzBase * cosP * chestCurve + drapeWave + overlap;

      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }

  return buildLoftedMesh(rings, false, true);
}

/**
 * Curved natural sleeve hanging from armhole with deltoid cap,
 * subtle elbow curve, and tapered cuff.
 */
export function createDrapedSleeveGeometry(options: {
  side: -1 | 1;
  shoulderX: number;
  shoulderY: number;
  length: number;
  topRadius: number;
  cuffRadius: number;
  shortSleeve?: boolean;
}): THREE.BufferGeometry {
  const {
    side,
    shoulderX,
    shoulderY,
    length,
    topRadius,
    cuffRadius,
    shortSleeve = false,
  } = options;

  // Start inside the torso armhole seam so sleeve blends seamlessly with zero gap
  const curve = shortSleeve
    ? new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (shoulderX - 0.045), shoulderY - 0.025, 0.0),
        new THREE.Vector3(side * (shoulderX + 0.02), shoulderY - 0.075, 0.006),
        new THREE.Vector3(side * (shoulderX + 0.068), shoulderY - length, 0.012),
      ])
    : new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (shoulderX - 0.05), shoulderY - 0.025, -0.002),
        new THREE.Vector3(side * (shoulderX + 0.018), shoulderY - 0.09, 0.006),
        new THREE.Vector3(side * (shoulderX + 0.045), shoulderY - length * 0.54, 0.026),
        new THREE.Vector3(side * (shoulderX + 0.052), shoulderY - length, 0.042),
      ]);

  const frames = curve.computeFrenetFrames(18, false);
  const segs = 19;
  const radial = 20;
  const rings: THREE.Vector3[][] = [];

  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1);
    const center = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Taper smoothly from armhole cap to cuff, with natural inner-arm crease
    const capBulge = Math.sin(Math.min(1, t * 2.5) * Math.PI) * 0.008;
    const r = THREE.MathUtils.lerp(topRadius, cuffRadius, Math.pow(t, 0.85)) + capBulge;

    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < radial; j++) {
      const a = (j / (radial - 1)) * Math.PI * 2;
      const crease =
        !shortSleeve && t > 0.35 && t < 0.72 ? Math.sin(a * 3 + t * 8) * 0.0025 : 0;
      const rx = (r + crease) * Math.cos(a);
      const rz = (r * 0.88 + crease) * Math.sin(a);
      const p = center
        .clone()
        .addScaledVector(N, rx)
        .addScaledVector(B, rz);
      ring.push(p);
    }
    rings.push(ring);
  }

  return buildLoftedMesh(rings, true, true);
}

/**
 * Sculpted 3D tailored notch lapel resting smoothly over chest contour.
 */
export function createNotchLapelGeometry(side: -1 | 1): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.21);
  shape.lineTo(side * 0.048, 0.19);
  shape.lineTo(side * 0.036, 0.14);
  shape.lineTo(side * 0.068, 0.125); // notch peak
  shape.lineTo(side * 0.045, 0.0);
  shape.lineTo(side * 0.008, -0.07);
  shape.lineTo(0, 0.21);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.003,
    bevelThickness: 0.004,
  });

  // Bend slightly backward along top so it hugs shoulder curvature
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const bend = -Math.pow(Math.max(0, y - 0.04), 1.6) * 0.35 - Math.abs(x) * 0.14;
    pos.setZ(i, pos.getZ(i) + bend);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Crisp tailored shirt torso with curved shirttail hem and yoke drape.
 */
export function createShirtTorsoGeometry(): THREE.BufferGeometry {
  const rowCount = 24;
  const colCount = 39;
  const rings: THREE.Vector3[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1);
    const ring: THREE.Vector3[] = [];
    const rx =
      t < 0.18
        ? THREE.MathUtils.lerp(0.105, 0.21, Math.pow(t / 0.18, 0.65))
        : THREE.MathUtils.lerp(0.21, 0.205, (t - 0.18) / 0.82) +
          Math.sin(t * Math.PI) * 0.008;
    const rzBase =
      t < 0.2
        ? THREE.MathUtils.lerp(0.048, 0.068, t / 0.2)
        : THREE.MathUtils.lerp(0.068, 0.062, (t - 0.2) / 0.8);

    for (let c = 0; c < colCount; c++) {
      const phi = (c / (colCount - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const shoulderDrop = Math.max(0, 1 - t * 4.2) * Math.pow(Math.abs(sinP), 1.5) * 0.055;
      const neckScoop =
        t < 0.2
          ? Math.max(0, 1 - t / 0.2) * Math.pow(Math.max(0, cosP), 2.0) * 0.055
          : 0;
      // Curved shirttail hem at bottom (dips lower in front/back center, higher at sides)
      const shirtTailDip = t > 0.7 ? ((t - 0.7) / 0.3) * Math.cos(phi * 2) * 0.025 : 0;
      const drape = Math.pow(t, 1.3) * Math.sin(phi * 6) * 0.007;

      const x = rx * sinP;
      const y = THREE.MathUtils.lerp(0.43, -0.31, t) - shoulderDrop - neckScoop - shirtTailDip;
      const z = rzBase * cosP * (cosP > 0 ? 1.08 : 0.92) + drape;

      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }

  return buildLoftedMesh(rings, false, true);
}

/**
 * Curved shirt collar stand & folded collar points wrapping around the neck.
 */
export function createShirtCollarGeometry(): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = [];
  const rows = 8;
  const cols = 29;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1); // 0 inner base -> 1 outer folded collar edge
    const ring: THREE.Vector3[] = [];
    for (let c = 0; c < cols; c++) {
      // Leave small opening at front center (phi from 0.16 to 2*PI - 0.16)
      const u = c / (cols - 1);
      const phi = THREE.MathUtils.lerp(0.18, Math.PI * 2 - 0.18, u);
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const rad = THREE.MathUtils.lerp(0.072, 0.096, Math.pow(t, 0.8));
      const pointDrop = cosP > 0.35 ? t * Math.pow(cosP, 1.5) * 0.042 : 0;
      const y = 0.44 - Math.sin(t * Math.PI * 0.5) * 0.022 - pointDrop + (t < 0.35 ? t * 0.035 : 0.012);

      ring.push(new THREE.Vector3(rad * 1.12 * sinP, y, rad * 0.92 * cosP));
    }
    rings.push(ring);
  }
  return buildLoftedMesh(rings, false, false);
}

/**
 * Heavyweight combed jersey T-shirt torso with organic folds and crew neckline.
 */
export function createTeeTorsoGeometry(): THREE.BufferGeometry {
  const rowCount = 22;
  const colCount = 39;
  const rings: THREE.Vector3[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1);
    const ring: THREE.Vector3[] = [];
    const rx =
      t < 0.16
        ? THREE.MathUtils.lerp(0.105, 0.215, Math.pow(t / 0.16, 0.65))
        : THREE.MathUtils.lerp(0.215, 0.218, (t - 0.16) / 0.84);
    const rzBase =
      t < 0.18
        ? THREE.MathUtils.lerp(0.045, 0.064, t / 0.18)
        : THREE.MathUtils.lerp(0.064, 0.068, (t - 0.18) / 0.82);

    for (let c = 0; c < colCount; c++) {
      const phi = (c / (colCount - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      const shoulderDrop = Math.max(0, 1 - t * 4.5) * Math.pow(Math.abs(sinP), 1.5) * 0.052;
      const crewScoop =
        t < 0.22
          ? Math.max(0, 1 - t / 0.22) * Math.pow(Math.max(0, cosP), 1.8) * 0.068
          : 0;
      const drape = Math.pow(t, 1.25) * Math.sin(phi * 5 - 0.3) * 0.008;

      ring.push(
        new THREE.Vector3(
          rx * sinP,
          THREE.MathUtils.lerp(0.415, -0.3, t) - shoulderDrop - crewScoop,
          rzBase * cosP + drape,
        ),
      );
    }
    rings.push(ring);
  }
  return buildLoftedMesh(rings, false, true);
}

/**
 * Sculpted tailored pleated trouser leg with crisp center-front knife pleat & cuff.
 */
export function createTrouserLegGeometry(side: -1 | 1): THREE.BufferGeometry {
  const rowCount = 24;
  const colCount = 29;
  const rings: THREE.Vector3[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1);
    const ring: THREE.Vector3[] = [];

    const y = THREE.MathUtils.lerp(0.36, -0.49, t);
    const rx =
      t < 0.22
        ? THREE.MathUtils.lerp(0.088, 0.084, t / 0.22)
        : THREE.MathUtils.lerp(0.084, 0.078, (t - 0.22) / 0.78);
    const rz = THREE.MathUtils.lerp(0.056, 0.052, t);
    // Subtle outward leg hang
    const cx = side * THREE.MathUtils.lerp(0.088, 0.104, t);
    // Slight cuff swell at bottom 6%
    const cuffScale = t > 0.92 ? 1.08 : 1.0;

    for (let c = 0; c < colCount; c++) {
      const phi = (c / (colCount - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      // Sharp pressed front crease & back crease
      const frontCrease = Math.pow(Math.max(0, cosP), 10) * 0.014;
      const backCrease = Math.pow(Math.max(0, -cosP), 10) * 0.01;
      const clothRipple = Math.sin(t * Math.PI * 3 + phi * 2) * 0.0025;

      ring.push(
        new THREE.Vector3(
          cx + rx * cuffScale * sinP,
          y,
          rz * cuffScale * cosP + frontCrease - backCrease + clothRipple,
        ),
      );
    }
    rings.push(ring);
  }
  return buildLoftedMesh(rings, true, true);
}

/**
 * Architectural rounded calfskin tote body with soft gusset taper.
 */
export function createToteBodyGeometry(): THREE.BufferGeometry {
  const rowCount = 14;
  const colCount = 33;
  const rings: THREE.Vector3[][] = [];

  for (let r = 0; r < rowCount; r++) {
    const t = r / (rowCount - 1); // 0 top opening -> 1 rounded base
    const ring: THREE.Vector3[] = [];
    const y = THREE.MathUtils.lerp(0.145, -0.145, t);
    const rx = THREE.MathUtils.lerp(0.185, 0.195, Math.sin(t * Math.PI * 0.65));
    const rz = THREE.MathUtils.lerp(0.068, 0.082, Math.sin(t * Math.PI * 0.6));

    for (let c = 0; c < colCount; c++) {
      const phi = (c / (colCount - 1)) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      // Superellipse squircle cross-section for rounded leather corners
      const sgnX = Math.sign(sinP);
      const sgnZ = Math.sign(cosP);
      const x = rx * sgnX * Math.pow(Math.abs(sinP), 0.72);
      const z = rz * sgnZ * Math.pow(Math.abs(cosP), 0.72);
      ring.push(new THREE.Vector3(x, y, z));
    }
    rings.push(ring);
  }
  return buildLoftedMesh(rings, true, true);
}
