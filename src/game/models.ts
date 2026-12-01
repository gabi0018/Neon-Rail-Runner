import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface CyberRunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  hairBack: THREE.Group;
  tailsGroup: THREE.Group;
  tails: THREE.Group[];
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shieldBubble: THREE.Group;
  magnetAura: THREE.Group;
  contactShadow: THREE.Mesh;
}

export function createCyberRunner(textures: ProceduralTextures): CyberRunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Stable, non-emissive, natural-toned materials (zero glow/bloom on the character)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a890,
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x9aa9bd,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.1,
  });

  const outfitMat = new THREE.MeshStandardMaterial({
    color: 0x1b2438,
    roughness: 0.76,
    metalness: 0.08,
    envMapIntensity: 0.1,
  });

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x141a29,
    roughness: 0.68,
    metalness: 0.14,
    envMapIntensity: 0.12,
  });

  const silverTrimMat = new THREE.MeshStandardMaterial({
    color: 0x6b7c94,
    roughness: 0.48,
    metalness: 0.35,
    envMapIntensity: 0.18,
  });

  const runeCyanMat = new THREE.MeshStandardMaterial({
    color: 0x269ec2,
    roughness: 0.55,
    metalness: 0.08,
    envMapIntensity: 0.1,
  });

  const earInnerMat = new THREE.MeshStandardMaterial({
    color: 0x3ea89c,
    roughness: 0.82,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.35,
    metalness: 0.05,
    envMapIntensity: 0.1,
  });

  const tailBaseMat = new THREE.MeshStandardMaterial({
    color: 0x99a9bd,
    roughness: 0.8,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });

  const tailCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x4ba3c4,
    roughness: 0.62,
    metalness: 0.06,
    envMapIntensity: 0.1,
  });

  // Ground contact shadow at y = 0.02
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.58,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  // Pelvis / Hips group (sits above legs at y = 0.84)
  const torso = new THREE.Group();
  torso.position.set(0, 0.92, 0);
  bodyPivot.add(torso);

  // Sculpted hips & shorts + side sash
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.2, 14), outfitMat);
  pelvis.scale.set(1.12, 1, 0.82);
  pelvis.position.set(0, -0.04, 0);
  pelvis.castShadow = true;
  torso.add(pelvis);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.022, 8, 18), silverTrimMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.08, 0.82, 1);
  belt.position.set(0, 0.04, 0);
  torso.add(belt);

  const beltGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), runeCyanMat);
  beltGem.position.set(0, 0.04, -0.15);
  torso.add(beltGem);

  // Side hip sash ribbons
  [-1, 1].forEach((side) => {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.12), outfitMat);
    sash.position.set(side * 0.2, -0.1, 0.02);
    sash.rotation.z = side * -0.18;
    torso.add(sash);
  });

  // Slender waist & upper abdomen (skin with subtle rune accent)
  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.24, 14), skinMat);
  abdomen.scale.set(1.05, 1, 0.78);
  abdomen.position.set(0, 0.15, 0);
  abdomen.castShadow = true;
  torso.add(abdomen);

  const navelRune = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), runeCyanMat);
  navelRune.scale.set(0.8, 1.4, 0.4);
  navelRune.position.set(0, 0.16, -0.105);
  torso.add(navelRune);

  // Upper chest & fitted dark indigo top
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.14, 0.22, 14), outfitMat);
  chest.scale.set(1.12, 1, 0.82);
  chest.position.set(0, 0.33, 0);
  chest.castShadow = true;
  torso.add(chest);

  // Bust silhouette + cyan rune trim lines
  [-0.082, 0.082].forEach((bx) => {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), outfitMat);
    cup.position.set(bx, 0.32, -0.09);
    cup.scale.set(0.95, 0.92, 0.9);
    torso.add(cup);

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.03), outfitMat);
    strap.position.set(bx * 1.15, 0.43, -0.06);
    strap.rotation.x = 0.25;
    torso.add(strap);
  });

  // Back rune line (visible while running without blowing out silhouette)
  const backRune = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.025), runeCyanMat);
  backRune.position.set(0, 0.32, 0.135);
  torso.add(backRune);

  // Neck & Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.065, 0.12, 10), skinMat);
  neck.position.set(0, 0.48, 0);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  torso.add(head);

  // Sculpted anime face/head
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 16), skinMat);
  skull.scale.set(0.94, 1.04, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Golden-amber eyes (facing -Z forward)
  [-0.062, 0.062].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.036, 0.02), eyeMat);
    eye.position.set(ex, -0.01, -0.148);
    head.add(eye);
  });

  // Hair cap & anime bangs
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.178, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairCap.rotation.x = 0.25;
  hairCap.position.set(0, 0.02, 0.01);
  hairCap.castShadow = true;
  head.add(hairCap);

  // Twin long side-front locks framing face
  [-1, 1].forEach((side) => {
    const sideLock = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.42, 8), hairMat);
    sideLock.rotation.x = Math.PI;
    sideLock.rotation.z = side * 0.12;
    sideLock.position.set(side * 0.155, -0.14, -0.06);
    head.add(sideLock);
  });

  // Tall pointed Kitsune fox ears (white outer + cyan-mint inner)
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.12, 0.18, 0.01);
    earGroup.rotation.z = side * -0.26;
    earGroup.rotation.x = 0.08;

    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.27, 6), hairMat);
    earOuter.position.set(0, 0.11, 0);
    earOuter.scale.set(0.85, 1, 0.55);
    earOuter.castShadow = true;
    earGroup.add(earOuter);

    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.19, 6), earInnerMat);
    earInner.position.set(0, 0.09, -0.022);
    earInner.scale.set(0.85, 1, 0.45);
    earGroup.add(earInner);

    head.add(earGroup);
  });

  // Flowing back silver hair strands (angled slightly behind shoulders so back & waist stay clear)
  const hairBack = new THREE.Group();
  hairBack.position.set(0, 0.02, 0.14);
  head.add(hairBack);

  const hairPanels: Array<{ x: number; w: number; len: number; rotY: number; rotZ: number }> = [
    { x: -0.11, w: 0.11, len: 0.52, rotY: -0.22, rotZ: -0.1 },
    { x: 0, w: 0.14, len: 0.56, rotY: 0, rotZ: 0 },
    { x: 0.11, w: 0.11, len: 0.52, rotY: 0.22, rotZ: 0.1 },
  ];
  hairPanels.forEach((hp) => {
    const strand = new THREE.Mesh(new THREE.BoxGeometry(hp.w, hp.len, 0.045), hairMat);
    strand.position.set(hp.x, -hp.len * 0.48, 0.03);
    strand.rotation.set(0.18, hp.rotY, hp.rotZ);
    strand.castShadow = true;
    hairBack.add(strand);
  });

  // Fanned Crystalline Kitsune Tails (5 sculpted tails fanned left & right behind hips)
  const tailsGroup = new THREE.Group();
  tailsGroup.position.set(0, -0.02, 0.15);
  torso.add(tailsGroup);

  const tails: THREE.Group[] = [];
  const tailAngles = [-0.95, -0.48, 0, 0.48, 0.95];
  const tailLengths = [0.68, 0.78, 0.84, 0.78, 0.68];

  tailAngles.forEach((ang, idx) => {
    const tPivot = new THREE.Group();
    tPivot.rotation.z = ang;
    tPivot.rotation.x = 0.65 + (idx === 2 ? 0.25 : 0.1);

    // Flared mid-section (silver-white fur)
    const furCone = new THREE.Mesh(new THREE.ConeGeometry(0.095, tailLengths[idx] * 0.55, 8), tailBaseMat);
    furCone.position.set(0, tailLengths[idx] * 0.27, 0);
    furCone.scale.set(0.85, 1, 0.65);
    tPivot.add(furCone);

    // Crystalline ice-cyan tapered tail blade tip
    const crystalTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.105, tailLengths[idx] * 0.62, 6),
      tailCrystalMat
    );
    crystalTip.position.set(0, tailLengths[idx] * 0.62, 0);
    crystalTip.scale.set(0.85, 1, 0.52);
    tPivot.add(crystalTip);

    tailsGroup.add(tPivot);
    tails.push(tPivot);
  });

  // Slender Articulated Arms
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.24, 0.39, 0);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), skinMat);
    armGroup.add(shoulder);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.2, 6, 8), skinMat);
    upperArm.position.set(0, -0.14, 0);
    upperArm.castShadow = true;
    armGroup.add(upperArm);

    const armBand = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 10), outfitMat);
    armBand.position.set(0, -0.12, 0);
    armGroup.add(armBand);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.19, 6, 8), skinMat);
    forearm.position.set(0, -0.34, -0.02);
    forearm.castShadow = true;
    armGroup.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 10), outfitMat);
    cuff.position.set(0, -0.39, -0.02);
    armGroup.add(cuff);

    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 12), runeCyanMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.set(0, -0.36, -0.02);
    armGroup.add(cuffTrim);

    return armGroup;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Articulated Legs (hip pivot at y = 0.84 so boot soles sit cleanly at y = 0)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.115, 0.84, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.25, 6, 10), skinMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = true;
    legGroup.add(thigh);

    // Subtle cyan rune garter on left thigh
    if (side === -1) {
      const garter = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.01, 6, 14), runeCyanMat);
      garter.rotation.x = Math.PI / 2;
      garter.position.set(0, -0.18, 0);
      legGroup.add(garter);
    }

    // Knee-high dark cyber boots
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.38, 10), bootMat);
    bootShaft.position.set(0, -0.5, 0);
    bootShaft.castShadow = true;
    legGroup.add(bootShaft);

    const bootRim = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.011, 6, 14), silverTrimMat);
    bootRim.rotation.x = Math.PI / 2;
    bootRim.position.set(0, -0.32, 0);
    legGroup.add(bootRim);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.23), bootMat);
    foot.position.set(0, -0.77, -0.04);
    foot.castShadow = true;
    legGroup.add(foot);

    const soleAccent = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.24), runeCyanMat);
    soleAccent.position.set(0, -0.825, -0.04);
    legGroup.add(soleAccent);

    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Shield power-up visual dome (subtle non-obscuring wireframe ring)
  const shieldBubble = new THREE.Group();
  shieldBubble.position.set(0, 0.96, 0);
  shieldBubble.visible = false;

  const domeMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05, 1),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.34,
    })
  );
  shieldBubble.add(domeMesh);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.025, 8, 32),
    runeCyanMat
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldBubble.add(shieldRing);
  root.add(shieldBubble);

  // Magnet power-up visual aura
  const magnetAura = new THREE.Group();
  magnetAura.position.set(0, 0.96, 0);
  magnetAura.visible = false;
  const magRingMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff2a6d,
    emissiveIntensity: 0.6,
  });
  const magRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.022, 8, 28), magRingMat);
  magRing1.rotation.x = Math.PI / 3;
  const magRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.022, 8, 28), runeCyanMat);
  magRing2.rotation.y = Math.PI / 3;
  magnetAura.add(magRing1, magRing2);
  root.add(magnetAura);

  return {
    root,
    bodyPivot,
    torso,
    head,
    hairBack,
    tailsGroup,
    tails,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shieldBubble,
    magnetAura,
    contactShadow,
  };
}

export type TrainVariant = 'express' | 'cargo' | 'ramp';

export const TRAIN_WIDTH = 2.55;
export const TRAIN_HEIGHT = 2.85;

export function createCyberTrain(
  variant: TrainVariant,
  length: number,
  textures: ProceduralTextures
): THREE.Group {
  const group = new THREE.Group();

  const accentHex =
    variant === 'express' ? 0xff2a6d : variant === 'ramp' ? 0x00f0ff : 0xffb800;

  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.trainSideAlbedo,
    color: variant === 'express' ? 0x20273d : variant === 'ramp' ? 0x1a283d : 0x242336,
    roughness: 0.42,
    metalness: 0.65,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x121826,
    roughness: 0.68,
    metalness: 0.35,
  });

  const trimMetalMat = new THREE.MeshStandardMaterial({
    color: 0x8ea4c8,
    roughness: 0.22,
    metalness: 0.88,
  });

  const neonMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.3,
    roughness: 0.2,
    metalness: 0.1,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x050912,
    roughness: 0.08,
    metalness: 0.85,
  });

  const bodyLen = variant === 'ramp' ? length - 3.6 : length;
  const bodyZOffset = variant === 'ramp' ? -1.8 : 0;

  // 1. Primary chassis body (elevated 0.45 above wheels)
  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH, TRAIN_HEIGHT - 0.52, bodyLen),
    hullMat
  );
  mainBody.position.set(0, 0.52 + (TRAIN_HEIGHT - 0.52) / 2, bodyZOffset);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // 2. Aerodynamic beveled nose facing player (+Z) if not ramp
  if (variant !== 'ramp') {
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0, 0);
    noseShape.lineTo(1.25, 0);
    noseShape.lineTo(1.25, 0.85);
    noseShape.lineTo(0.45, 2.25);
    noseShape.lineTo(0, 2.25);
    noseShape.closePath();

    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: TRAIN_WIDTH - 0.14,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    noseGeo.center();
    noseGeo.rotateY(-Math.PI / 2);

    const noseMesh = new THREE.Mesh(noseGeo, hullMat);
    noseMesh.position.set(0, 1.56, length / 2 + 0.42);
    noseMesh.castShadow = true;
    group.add(noseMesh);

    // Armored sloped windshield
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH - 0.46, 0.72, 0.25),
      glassMat
    );
    windshield.position.set(0, 2.02, length / 2 + 0.58);
    windshield.rotation.x = -0.38;
    group.add(windshield);

    // Twin glowing headlights + beam cones
    [-0.78, 0.78].forEach((hx) => {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), neonMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(hx, 0.96, length / 2 + 1.08);
      group.add(lamp);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 5.8, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(hx, 0.9, length / 2 + 3.95);
      group.add(cone);
    });

    // Front cowcatcher / bumper bar
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(TRAIN_WIDTH + 0.08, 0.22, 0.35),
      trimMetalMat
    );
    bumper.position.set(0, 0.46, length / 2 + 0.95);
    group.add(bumper);
  } else {
    // Boarding ramp on +Z end so player can jump & run up onto the train roof!
    const rampShape = new THREE.Shape();
    rampShape.moveTo(0, 0);
    rampShape.lineTo(3.8, 0);
    rampShape.lineTo(3.8, TRAIN_HEIGHT);
    rampShape.lineTo(0, 0.15);
    rampShape.closePath();

    const rampContainer = new THREE.Group();
    const rampGeo = new THREE.ExtrudeGeometry(rampShape, {
      depth: TRAIN_WIDTH - 0.1,
      bevelEnabled: false,
    });
    rampGeo.rotateY(Math.PI / 2);
    rampGeo.translate(-(TRAIN_WIDTH - 0.1) / 2, 0, length / 2);
    const rampMesh = new THREE.Mesh(rampGeo, roofMat);
    rampMesh.receiveShadow = true;
    rampContainer.add(rampMesh);

    // Glowing cyan guide strips along the ramp edges
    [-TRAIN_WIDTH / 2 + 0.14, TRAIN_WIDTH / 2 - 0.14].forEach((rx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 4.4), neonMat);
      strip.position.set(rx, TRAIN_HEIGHT * 0.5 + 0.08, length / 2 - 1.9);
      strip.rotation.x = Math.atan2(TRAIN_HEIGHT, 3.8);
      rampContainer.add(strip);
    });
    group.add(rampContainer);
  }

  // 3. Rooftop deck + AC vents (walkable top surface at y = TRAIN_HEIGHT)
  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(TRAIN_WIDTH - 0.12, 0.12, bodyLen - 0.2),
    roofMat
  );
  roofDeck.position.set(0, TRAIN_HEIGHT - 0.04, bodyZOffset);
  roofDeck.receiveShadow = true;
  group.add(roofDeck);

  // Side neon stripes along full hull
  [-TRAIN_WIDTH / 2 - 0.01, TRAIN_WIDTH / 2 + 0.01].forEach((sx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, bodyLen - 0.4), neonMat);
    rail.position.set(sx, 1.35, bodyZOffset);
    group.add(rail);
  });

  // 4. Bogies & steel wheels
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelCount = Math.max(2, Math.floor(bodyLen / 4.2));
  for (let i = 0; i < wheelCount; i++) {
    const wz = bodyZOffset - bodyLen * 0.38 + (i / Math.max(1, wheelCount - 1)) * (bodyLen * 0.76);
    [-TRAIN_WIDTH / 2 + 0.22, TRAIN_WIDTH / 2 - 0.22].forEach((wx) => {
      const wheel = new THREE.Mesh(wheelGeo, trimMetalMat);
      wheel.position.set(wx, 0.32, wz);
      group.add(wheel);
    });
  }

  // Contact shadow underneath train
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(TRAIN_WIDTH + 0.8, length + 1.5),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.025, 0);
  group.add(shadow);

  return group;
}

export function createLowBarrier(): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x222c42,
    roughness: 0.35,
    metalness: 0.78,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff2a6d,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const warnMat = new THREE.MeshStandardMaterial({
    color: 0xffb800,
    emissive: 0xffb800,
    emissiveIntensity: 1.2,
    roughness: 0.35,
    metalness: 0.4,
  });

  // Twin side stanchions grounded at y = 0
  [-1.15, 1.15].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.44), metalMat);
    base.position.set(px, 0.07, 0);
    group.add(base);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.22), metalMat);
    post.position.set(px, 0.56, 0);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.26), warnMat);
    cap.position.set(px, 1.12, 0);
    group.add(cap);
  });

  // Horizontal laser barrier bars (total height ~1.12 -> easily jumpable)
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 0.14), metalMat);
  topBeam.position.set(0, 0.96, 0);
  topBeam.castShadow = true;
  group.add(topBeam);

  const laserBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.15, 10), neonMat);
  laserBar.rotation.z = Math.PI / 2;
  laserBar.position.set(0, 0.62, 0);
  group.add(laserBar);

  return group;
}

export function createHighGantry(): THREE.Group {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x1a2236,
    roughness: 0.38,
    metalness: 0.78,
  });
  const neonAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffb800,
    emissive: 0xffb800,
    emissiveIntensity: 2.0,
    roughness: 0.2,
    metalness: 0.2,
  });
  const laserMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff2a6d,
    emissiveIntensity: 2.3,
    roughness: 0.15,
    metalness: 0.1,
  });

  // Tall side pillars grounded at y = 0
  [-1.25, 1.25].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.44), metalMat);
    base.position.set(px, 0.08, 0);
    group.add(base);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.85, 0.24), metalMat);
    pillar.position.set(px, 1.45, 0);
    pillar.castShadow = true;
    group.add(pillar);
  });

  // Overhead truss
  const topTruss = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.34), metalMat);
  topTruss.position.set(0, 2.82, 0);
  group.add(topTruss);

  // Hanging warning panel (bottom at y = 1.15 -> player must SLIDE underneath!)
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 0.18), metalMat);
  signBoard.position.set(0, 1.88, 0);
  signBoard.castShadow = true;
  group.add(signBoard);

  const neonBorder = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.14, 0.22), laserMat);
  neonBorder.position.set(0, 1.24, 0);
  group.add(neonBorder);

  const chevronBar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.22), neonAmberMat);
  chevronBar.position.set(0, 1.88, 0);
  group.add(chevronBar);

  return group;
}

export function createCoinMesh(): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xff9f1c,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.88,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveIntensity: 2.1,
    roughness: 0.2,
    metalness: 0.3,
  });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 10, 16), goldMat);
  group.add(rim);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), goldMat);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), coreMat);
  group.add(core);

  return group;
}

export function createPowerUpMesh(type: 'magnet' | 'shield'): THREE.Group {
  const group = new THREE.Group();

  if (type === 'magnet') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.28, 0),
      new THREE.Vector3(-0.26, -0.1, 0),
      new THREE.Vector3(0, -0.32, 0),
      new THREE.Vector3(0.26, -0.1, 0),
      new THREE.Vector3(0.26, 0.28, 0),
    ]);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0xff2a6d,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.75,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.8,
    });

    const uMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.1, 10, false), bodyMat);
    group.add(uMesh);

    const tipL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 10), tipMat);
    tipL.position.set(-0.26, 0.34, 0);
    const tipR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.15, 10), tipMat);
    tipR.position.set(0.26, 0.34, 0);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.025, 8, 24),
      tipMat
    );
    halo.rotation.x = Math.PI / 2.4;
    group.add(tipL, tipR, halo);
  } else {
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.5,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xd9e4f5,
      emissive: 0x00b4d8,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.9,
    });

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), coreMat);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 8, 24), ringMat);
    ring1.rotation.x = Math.PI / 3;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 8, 24), ringMat);
    ring2.rotation.y = Math.PI / 3;
    group.add(core, ring1, ring2);
  }

  return group;
}
