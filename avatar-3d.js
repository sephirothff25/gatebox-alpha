// =========================================================
// 8. SCENE 3D VRM & ANIMATIONS CORPORELLES / FACIALES / VEILLE
// =========================================================
const GLTFLoaderCtor = THREE.GLTFLoader || window.GLTFLoader;
const VrmNs = window.THREE_VRM || THREE;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 20);
camera.position.set(0, 0.72, 3.30);
camera.lookAt(0, 0.68, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1);
renderer.outputEncoding = THREE.sRGBEncoding;
stage.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(1, 2.5, 2);
scene.add(dirLight);

// =========================================================
// RUBAN HORAIRE HOLOGRAPHIQUE 3D ORBITAL (MODE NUIT UNIQUEMENT)
// =========================================================
const clockCanvas = document.createElement('canvas');
clockCanvas.width = 2048;
clockCanvas.height = 192;
const clockCtx = clockCanvas.getContext('2d');

const clockTexture = new THREE.CanvasTexture(clockCanvas);
clockTexture.wrapS = THREE.RepeatWrapping;
clockTexture.wrapT = THREE.ClampToEdgeWrapping;
clockTexture.minFilter = THREE.LinearFilter;

const clockBandMat = new THREE.MeshBasicMaterial({
  map: clockTexture,
  transparent: true,
  opacity: 0.75,
  side: THREE.DoubleSide,
  depthWrite: false,
  blending: THREE.AdditiveBlending
});

const clockBandGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.125, 96, 1, true);
const clockBandMesh = new THREE.Mesh(clockBandGeo, clockBandMat);
clockBandMesh.position.y = 0.08;
clockBandMesh.rotation.z = 0.04;
clockBandMesh.visible = isNightMode;
scene.add(clockBandMesh);

let lastClockStamp = '';
function update3DClockTexture(forceRedraw) {
  if (!isNightMode) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateStr = now.toLocaleDateString('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short'
  }).toUpperCase();

  const stamp = hh + ':' + mm + ':' + ss + '|' + dateStr;
  if (!forceRedraw && stamp === lastClockStamp) return;
  lastClockStamp = stamp;

  const w = clockCanvas.width;
  const h = clockCanvas.height;
  clockCtx.clearRect(0, 0, w, h);

  const mainColor = '#4b86cc';
  const subColor = '#76a9e6';

  clockCtx.strokeStyle = mainColor;
  clockCtx.lineWidth = 3;
  clockCtx.globalAlpha = 0.55;
  clockCtx.beginPath();
  clockCtx.moveTo(0, 12);
  clockCtx.lineTo(w, 12);
  clockCtx.moveTo(0, h - 12);
  clockCtx.lineTo(w, h - 12);
  clockCtx.stroke();
  clockCtx.globalAlpha = 1.0;

  clockCtx.textAlign = 'center';
  clockCtx.textBaseline = 'middle';
  clockCtx.shadowColor = mainColor;
  clockCtx.shadowBlur = 10;

  for (let i = 0; i < 2; i++) {
    const cx = w * (0.25 + i * 0.5);

    clockCtx.font = 'bold 74px system-ui, -apple-system, sans-serif';
    clockCtx.fillStyle = '#dcecff';
    clockCtx.fillText(hh + ':' + mm + ':' + ss, cx - 150, h * 0.52);

    clockCtx.font = 'bold 38px system-ui, -apple-system, sans-serif';
    clockCtx.fillStyle = subColor;
    clockCtx.fillText('•  ' + dateStr, cx + 195, h * 0.53);
  }

  clockTexture.needsUpdate = true;
}
update3DClockTexture(true);

// =========================================================
// PARTICULES HOLOGRAPHIQUES "z Z z" AU-DESSUS DE LA TETE
// =========================================================
function createZzzTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#66b3ff';
  ctx.shadowBlur = 18;
  ctx.font = 'italic bold 82px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#cbe6ff';
  ctx.fillText('Z', 64, 68);
  return new THREE.CanvasTexture(c);
}

const zzzTexture = createZzzTexture();
const zzzSprites = [];
for (let i = 0; i < 3; i++) {
  const mat = new THREE.SpriteMaterial({
    map: zzzTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const spr = new THREE.Sprite(mat);
  spr.visible = false;
  scene.add(spr);
  zzzSprites.push({
    sprite: spr,
    phaseOffset: i / 3
  });
}

window.updateSceneLighting = function(night) {
  clockBandMesh.visible = Boolean(night);
  if (night) {
    ambientLight.color.setHex(0x6e9cd4);
    ambientLight.intensity = 0.65;
    dirLight.color.setHex(0x8cb8eb);
    dirLight.intensity = 0.55;
    update3DClockTexture(true);
  } else {
    ambientLight.color.setHex(0xffffff);
    ambientLight.intensity = 1.4;
    dirLight.color.setHex(0xffffff);
    dirLight.intensity = 1.2;
    for (let i = 0; i < zzzSprites.length; i++) {
      zzzSprites[i].sprite.visible = false;
    }
  }
};
window.updateSceneLighting(isNightMode);

const ringInner = new THREE.Mesh(
  new THREE.RingGeometry(0.34, 0.37, 64),
  new THREE.MeshBasicMaterial({ color: 0x00d9ff, side: THREE.DoubleSide })
);
ringInner.rotation.x = -Math.PI / 2;
ringInner.position.y = 0.005;
scene.add(ringInner);

const ringOuter = new THREE.Mesh(
  new THREE.RingGeometry(0.43, 0.45, 64),
  new THREE.MeshBasicMaterial({ color: 0x0077ff, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
);
ringOuter.rotation.x = -Math.PI / 2;
ringOuter.position.y = 0.003;
scene.add(ringOuter);

let userYaw = 0, lastX = null, touchMoved = false, lastTap = 0;

renderer.domElement.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) {
    lastX = e.touches[0].clientX;
    touchMoved = false;
  }
  if (autoStandby && !isListening && !isSpeaking) {
    startStandbyMic();
  }
});

renderer.domElement.addEventListener('touchmove', (e) => {
  if (e.touches.length === 1 && lastX !== null) {
    const dx = e.touches[0].clientX - lastX;
    if (Math.abs(dx) > 4) touchMoved = true;
    userYaw += dx * 0.012;
    lastX = e.touches[0].clientX;
  }
});

renderer.domElement.addEventListener('touchend', () => {
  const now = Date.now();
  if (!touchMoved) {
    if (now - lastTap < 320) {
      const isClean = document.body.classList.toggle('fullscreen-clean');
      if (isClean && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (!isClean && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } else {
      const tapAnims = ['wave', 'happyJump', 'winkCheer', 'handsOnHips', 'bow'];
      const pick = tapAnims[Math.floor(Math.random() * tapAnims.length)];
      triggerAnimation(pick, 2.4);
    }
  }
  lastTap = now;
  lastX = null;
});

function curlFinger(hum, fingerName, a1, a2, a3) {
  const l1 = hum.getNormalizedBoneNode('left' + fingerName + 'Proximal');
  const l2 = hum.getNormalizedBoneNode('left' + fingerName + 'Intermediate');
  const l3 = hum.getNormalizedBoneNode('left' + fingerName + 'Distal');
  if (l1) l1.rotation.z = -a1;
  if (l2) l2.rotation.z = -a2;
  if (l3) l3.rotation.z = -a3;

  const r1 = hum.getNormalizedBoneNode('right' + fingerName + 'Proximal');
  const r2 = hum.getNormalizedBoneNode('right' + fingerName + 'Intermediate');
  const r3 = hum.getNormalizedBoneNode('right' + fingerName + 'Distal');
  if (r1) r1.rotation.z = a1;
  if (r2) r2.rotation.z = a2;
  if (r3) r3.rotation.z = a3;
}

function relaxAllFingers(hum) {
  curlFinger(hum, 'Index', 0.25, 0.30, 0.20);
  curlFinger(hum, 'Middle', 0.32, 0.38, 0.25);
  curlFinger(hum, 'Ring', 0.38, 0.44, 0.30);
  curlFinger(hum, 'Little', 0.45, 0.50, 0.35);

  const lThumbM = hum.getNormalizedBoneNode('leftThumbMetacarpal');
  const lThumb1 = hum.getNormalizedBoneNode('leftThumbProximal');
  const lThumb2 = hum.getNormalizedBoneNode('leftThumbIntermediate');
  const rThumbM = hum.getNormalizedBoneNode('rightThumbMetacarpal');
  const rThumb1 = hum.getNormalizedBoneNode('rightThumbProximal');
  const rThumb2 = hum.getNormalizedBoneNode('rightThumbIntermediate');

  if (lThumbM) { lThumbM.rotation.x = 0.20; lThumbM.rotation.y = 0.15; }
  if (lThumb1) { lThumb1.rotation.x = 0.20; lThumb1.rotation.y = 0.20; lThumb1.rotation.z = 0.12; }
  if (lThumb2) { lThumb2.rotation.y = 0.22; }

  if (rThumbM) { rThumbM.rotation.x = 0.20; rThumbM.rotation.y = -0.15; }
  if (rThumb1) { rThumb1.rotation.x = 0.20; rThumb1.rotation.y = -0.20; rThumb1.rotation.z = -0.12; }
  if (rThumb2) { rThumb2.rotation.y = -0.22; }
}

let currentVrm = null;
let bones = {};
let humRef = null;
statusEl.textContent = 'Chargement de Miku...';

const loader = new GLTFLoaderCtor();
loader.register((parser) => new VrmNs.VRMLoaderPlugin(parser));

function applyRestPose() {
  if (!humRef) return;
  if (bones.hips) {
    bones.hips.rotation.z = 0.025;
    bones.hips.rotation.y = 0;
    bones.hips.rotation.x = 0;
  }
  if (bones.spine) {
    bones.spine.rotation.z = -0.02;
    bones.spine.rotation.x = 0;
    bones.spine.rotation.y = 0;
  }
  if (bones.chest) {
    bones.chest.rotation.x = 0;
    bones.chest.rotation.z = 0;
    bones.chest.rotation.y = 0;
  }
  if (bones.neck) {
    bones.neck.rotation.x = 0;
    bones.neck.rotation.y = 0;
    bones.neck.rotation.z = 0;
  }
  if (bones.lShoulder) { bones.lShoulder.rotation.z = -0.06; bones.lShoulder.rotation.y = 0; }
  if (bones.rShoulder) { bones.rShoulder.rotation.z = 0.06; bones.rShoulder.rotation.y = 0; }

  if (bones.lUpperArm) {
    bones.lUpperArm.rotation.z = -1.14;
    bones.lUpperArm.rotation.x = 0.14;
bones.lUpperArm.rotation.y = -0.15;
}
if (bones.rUpperArm) {
bones.rUpperArm.rotation.z = 1.14;
bones.rUpperArm.rotation.x = 0.14;
bones.rUpperArm.rotation.y = 0.15;
}
if (bones.lLowerArm) {
bones.lLowerArm.rotation.y = -0.38;
bones.lLowerArm.rotation.x = -0.15;
bones.lLowerArm.rotation.z = 0;
}
if (bones.rLowerArm) {
bones.rLowerArm.rotation.y = 0.38;
bones.rLowerArm.rotation.x = -0.15;
bones.rLowerArm.rotation.z = 0;
}
if (bones.lHand) {
bones.lHand.rotation.x = -0.12;
bones.lHand.rotation.y = 0.25;
bones.lHand.rotation.z = 0.12;
}
if (bones.rHand) {
bones.rHand.rotation.x = -0.12;
bones.rHand.rotation.y = -0.25;
bones.rHand.rotation.z = -0.12;
}
relaxAllFingers(humRef);
}
function onAvatarLoaded(gltf) {
const vrm = gltf.userData.vrm;
if (vrm && VrmNs.VRMUtils && VrmNs.VRMUtils.rotateVRM0) {
VrmNs.VRMUtils.rotateVRM0(vrm);
}
const hum = vrm ? vrm.humanoid : null;
humRef = hum;
if (hum) {
bones = {
hips: hum.getNormalizedBoneNode('hips'),
spine: hum.getNormalizedBoneNode('spine'),
chest: hum.getNormalizedBoneNode('chest'),
neck: hum.getNormalizedBoneNode('neck'),
head: hum.getNormalizedBoneNode('head'),
lShoulder: hum.getNormalizedBoneNode('leftShoulder'),
rShoulder: hum.getNormalizedBoneNode('rightShoulder'),
lUpperArm: hum.getNormalizedBoneNode('leftUpperArm'),
rUpperArm: hum.getNormalizedBoneNode('rightUpperArm'),
lLowerArm: hum.getNormalizedBoneNode('leftLowerArm'),
rLowerArm: hum.getNormalizedBoneNode('rightLowerArm'),
lHand: hum.getNormalizedBoneNode('leftHand'),
rHand: hum.getNormalizedBoneNode('rightHand')
};
applyRestPose();
}
if (vrm && vrm.lookAt) {
vrm.lookAt.target = camera;
}
if (vrm && vrm.scene) {
vrm.scene.scale.setScalar(0.80);
scene.add(vrm.scene);
}
currentVrm = vrm;
nextIdleAnimTime = 7.0;
triggerAnimation('wave', 2.6);
startStandbyMic();
}
loader.load(
'avatar.vrm',
onAvatarLoaded,
(progress) => {
if (progress.total > 0) {
const pct = Math.min(100, Math.round((progress.loaded / progress.total) * 100));
statusEl.textContent = 'Chargement Miku : ' + pct + ' %';
}
},
() => {
loader.load('avatar.glb', onAvatarLoaded, undefined, () => {
statusEl.textContent = 'Erreur chargement modele 3D (avatar.vrm / avatar.glb introuvable)';
});
}
);
function setVrm(vrm, name1, name0, value) {
if (vrm.expressionManager) {
vrm.expressionManager.setValue(name1, value);
} else if (vrm.blendShapeProxy) {
vrm.blendShapeProxy.setValue(name0, value);
}
}
function smoothEnvelope(p, riseRatio = 0.25, fallRatio = 0.28) {
const rise = Math.min(1, p / riseRatio);
const fall = Math.min(1, (1 - p) / fallRatio);
const raw = Math.min(rise, fall);
return raw * raw * (3 - 2 * raw);
}
const clock = new THREE.Clock();
let nextBlinkTime = 2.0;
function animate() {
requestAnimationFrame(animate);
const dt = clock.getDelta();
const t = clock.elapsedTime;
const nowSec = performance.now() / 1000;
if (isNightMode) {
update3DClockTexture(false);
clockBandMesh.rotation.y = -t * 0.42;
}
const isAwake = Date.now() < awakeUntil;
const isSleeping = isNightMode && !isSpeaking && !isMusicPlaying && !currentAnim && !isAwake;
// Animation des petits "z Z z" flottants au-dessus de sa tete pendant le sommeil
for (let i = 0; i < zzzSprites.length; i++) {
const item = zzzSprites[i];
if (isSleeping && currentVrm) {
item.sprite.visible = true;
const p = ((t * 0.34) + item.phaseOffset) % 1.0;
const fade = Math.sin(p * Math.PI);
const scale = 0.045 + p * 0.055;
item.sprite.scale.set(scale, scale, 1);
item.sprite.position.set(
0.10 + p * 0.13 + Math.sin(t * 2.2 + i * 1.5) * 0.015,
1.27 + p * 0.22,
0.05
);
item.sprite.material.opacity = fade * 0.88;
} else {
item.sprite.visible = false;
}
}
// En sommeil, on desactive les animations de veille agitees
if (currentVrm && !isSleeping && !currentAnim && !isSpeaking && !isMusicPlaying && t >= nextIdleAnimTime) {
const idlePool = [
{ name: 'idleLookAround', dur: 3.6 },
{ name: 'idleStretch', dur: 3.4 },
{ name: 'idleHandsHips', dur: 3.8 },
{ name: 'idleSway', dur: 3.8 },
{ name: 'idleCurious', dur: 3.0 },
{ name: 'winkCheer', dur: 2.4 }
];
let choice = idlePool[Math.floor(Math.random() * idlePool.length)];
if (choice.name === lastIdlePick) {
choice = idlePool[(idlePool.indexOf(choice) + 1) % idlePool.length];
}
lastIdlePick = choice.name;
triggerAnimation(choice.name, choice.dur);
nextIdleAnimTime = t + choice.dur + 6.5 + Math.random() * 6.5;
}
let animProgress = 0;
if (currentAnim) {
const elapsed = nowSec - animStartTime;
if (elapsed >= animDuration) {
currentAnim = null;
applyRestPose();
} else {
animProgress = elapsed / animDuration;
}
}
ringInner.material.color.setHex(
isAwake ? 0x00ffaa : (isMusicPlaying ? 0xff44cc : (currentAnim === 'happyJump' ? 0xffaa00 : (isNightMode ? 0x265999 : 0x00d9ff)))
);
ringOuter.material.opacity = isNightMode ? 0.35 : 0.7;
const pulse = 1 + Math.sin(t * (isSpeaking || isMusicPlaying ? 8.5 : (isSleeping ? 1.2 : 2.5))) * 0.03;
ringInner.scale.set(pulse, pulse, 1);
if (currentVrm) {
applyRestPose();
let baseY = Math.sin(t * 2.0) * 0.005;
let sceneYawOffset = Math.sin(t * 0.5) * 0.05;
let headX = isSpeaking ? Math.sin(t * 7.5) * 0.035 : Math.sin(t * 1.25) * 0.035;
let headY = Math.sin(t * 0.8) * 0.07;
let headZ = 0.03 + Math.sin(t * 0.55) * 0.03;
let exprHappy = 0.20;
let exprSurprised = 0;
let exprRelaxed = isNightMode ? 0.35 : 0;
let exprAngry = 0;
let winkLeft = 0;
let mouthSmileO = 0;
if (isSleeping) {
// Respiration lente et profonde de sommeil
const breath = Math.sin(t * 1.15);
baseY = breath * 0.0035;
sceneYawOffset = Math.sin(t * 0.25) * 0.02;
headX = 0.14 + breath * 0.025;
headY = -0.05 + Math.sin(t * 0.35) * 0.025;
headZ = 0.13 + Math.sin(t * 0.4) * 0.02;
exprHappy = 0.28;
exprRelaxed = 0.65;
mouthSmileO = Math.max(0, breath) * 0.18;
if (bones.spine) bones.spine.rotation.x = 0.03 + breath * 0.02;
if (bones.chest) bones.chest.rotation.x = 0.04 + breath * 0.035;
if (bones.neck) {
bones.neck.rotation.x = 0.05;
bones.neck.rotation.z = 0.04;
}
if (bones.lUpperArm) bones.lUpperArm.rotation.z = -1.16 - breath * 0.025;
if (bones.rUpperArm) bones.rUpperArm.rotation.z = 1.16 + breath * 0.025;
if (bones.lLowerArm) bones.lLowerArm.rotation.y = -0.44;
if (bones.rLowerArm) bones.rLowerArm.rotation.y = 0.44;
} else {
if (bones.spine) bones.spine.rotation.x = Math.sin(t * 2.0) * 0.015;
if (bones.chest) bones.chest.rotation.x = Math.sin(t * 2.0 - 0.3) * 0.025;
if (bones.neck) bones.neck.rotation.y = Math.sin(t * 0.65) * 0.04;
if (bones.lUpperArm) bones.lUpperArm.rotation.z = -1.14 - Math.sin(t * 2.0) * 0.02;
if (bones.rUpperArm) bones.rUpperArm.rotation.z = 1.14 + Math.sin(t * 2.0) * 0.02;
if (bones.lLowerArm) bones.lLowerArm.rotation.y = -0.38 - Math.sin(t * 2.0 - 0.4) * 0.03;
if (bones.rLowerArm) bones.rLowerArm.rotation.y = 0.38 + Math.sin(t * 2.0 - 0.4) * 0.03;
if (bones.lHand) bones.lHand.rotation.z = 0.12 + Math.sin(t * 1.7) * 0.04;
if (bones.rHand) bones.rHand.rotation.z = -0.12 - Math.sin(t * 1.7) * 0.04;
}
if (isMusicPlaying && !currentAnim) {
baseY += Math.abs(Math.sin(t * 4.2)) * 0.015;
headZ = Math.sin(t * 4.2) * 0.10;
headX += Math.sin(t * 8.4) * 0.03;
exprHappy = 0.55;
if (bones.hips) bones.hips.rotation.z = Math.sin(t * 4.2) * 0.05;
if (bones.spine) bones.spine.rotation.z = -Math.sin(t * 4.2) * 0.04;
if (bones.lUpperArm) bones.lUpperArm.rotation.z = -1.02 + Math.sin(t * 4.2) * 0.10;
if (bones.rUpperArm) bones.rUpperArm.rotation.z = 1.02 + Math.sin(t * 4.2) * 0.10;
}
if (currentAnim === 'wave' && bones.rUpperArm && bones.rLowerArm && bones.rHand) {
const p = animProgress;
const env = smoothEnvelope(p, 0.25, 0.28);
const wavePhase = Math.max(0, p - 0.15) * Math.PI * 5.2;
const armSwing = Math.sin(wavePhase) * 0.24 * env;
const handSwing = Math.sin(wavePhase - 0.55) * 0.28 * env;
if (bones.rShoulder) {
bones.rShoulder.rotation.z = 0.06 - 0.14 * env;
bones.rShoulder.rotation.y = 0.14 * env;
}
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.12 * env;
bones.rUpperArm.rotation.x = 0.14 * (1 - env) - 0.15 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.55 * env;
bones.rLowerArm.rotation.x = -0.15 * (1 - env);
bones.rLowerArm.rotation.y = 0.38 * (1 - env);
bones.rLowerArm.rotation.z = (-1.85 + armSwing) * env;
bones.rHand.rotation.x = -0.12 * (1 - env) - 1.35 * env;
bones.rHand.rotation.y = -0.25 * (1 - env) + handSwing;
bones.rHand.rotation.z = -0.12 * (1 - env);
if (bones.spine) bones.spine.rotation.z = -0.02 + 0.03 * env;
headZ += -0.08 * env + armSwing * 0.08;
exprHappy = Math.max(exprHappy, 0.72 * env);
if (humRef) {
const f1 = 0.25 * (1 - env) + 0.05 * env;
const f2 = 0.32 * (1 - env) + 0.06 * env;
const f3 = 0.38 * (1 - env) + 0.08 * env;
const f4 = 0.45 * (1 - env) + 0.10 * env;
curlFinger(humRef, 'Index', f1, f1 * 1.1, f1 * 0.8);
curlFinger(humRef, 'Middle', f2, f2 * 1.1, f2 * 0.8);
curlFinger(humRef, 'Ring', f3, f3 * 1.1, f3 * 0.8);
curlFinger(humRef, 'Little', f4, f4 * 1.1, f4 * 0.8);
}
}
if (currentAnim === 'happyJump') {
const env = smoothEnvelope(animProgress, 0.20, 0.25);
const bounce = Math.abs(Math.sin(animProgress * Math.PI * 3));
baseY += bounce * 0.048 * env;
headZ = Math.sin(animProgress * Math.PI * 4) * 0.09 * env;
headX = -0.06 * env;
exprHappy = Math.max(exprHappy, 0.88 * env);
mouthSmileO = 0.35 * env;
if (bones.rUpperArm && bones.lUpperArm) {
bones.rUpperArm.rotation.z = 1.14 * (1 - env) - 0.35 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.42 * env;
bones.lUpperArm.rotation.z = -1.14 * (1 - env) + 0.35 * env;
bones.lUpperArm.rotation.y = -0.15 * (1 - env) - 0.42 * env;
}
if (bones.rLowerArm && bones.lLowerArm) {
bones.rLowerArm.rotation.z = (-1.35 + Math.sin(animProgress * Math.PI * 6) * 0.18) * env;
bones.rLowerArm.rotation.y = 0.38 * (1 - env);
bones.lLowerArm.rotation.z = (1.35 - Math.sin(animProgress * Math.PI * 6) * 0.18) * env;
bones.lLowerArm.rotation.y = -0.38 * (1 - env);
}
}
if (currentAnim === 'nod') {
const env = smoothEnvelope(animProgress, 0.20, 0.25);
headX += Math.sin(animProgress * Math.PI * 4) * 0.15 * env;
if (bones.chest) bones.chest.rotation.x += Math.sin(animProgress * Math.PI * 4) * 0.03 * env;
exprHappy = Math.max(exprHappy, 0.55 * env);
exprRelaxed = 0.35 * env;
}
if (currentAnim === 'think') {
const env = smoothEnvelope(animProgress, 0.24, 0.26);
headZ = 0.17 * env;
headX = -0.09 * env;
headY = 0.12 * env;
exprHappy = 0.12;
exprAngry = 0.18 * env;
if (bones.rUpperArm && bones.rLowerArm && bones.rHand) {
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.58 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.72 * env;
bones.rUpperArm.rotation.x = 0.14 * (1 - env) - 0.15 * env;
bones.rLowerArm.rotation.z = -2.05 * env;
bones.rLowerArm.rotation.y = 0.38 * (1 - env) + 0.45 * env;
bones.rLowerArm.rotation.x = -0.15 * (1 - env);
bones.rHand.rotation.x = -0.12 * (1 - env) - 0.45 * env;
bones.rHand.rotation.z = -0.12 * (1 - env) - 0.25 * env;
}
if (bones.lUpperArm && bones.lLowerArm) {
bones.lUpperArm.rotation.z = -1.14 * (1 - env) - 0.95 * env;
bones.lLowerArm.rotation.y = -0.38 * (1 - env) - 0.75 * env;
}
}
if (currentAnim === 'winkCheer') {
const env = smoothEnvelope(animProgress, 0.22, 0.26);
winkLeft = env;
exprHappy = Math.max(exprHappy, 0.75 * env);
headZ = -0.13 * env;
headY = 0.08 * env;
if (bones.spine) bones.spine.rotation.z = -0.02 + 0.04 * env;
if (bones.rUpperArm && bones.rLowerArm) {
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.32 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.45 * env;
bones.rLowerArm.rotation.z = -1.65 * env;
bones.rLowerArm.rotation.y = 0.38 * (1 - env);
}
}
if (currentAnim === 'handsOnHips' || currentAnim === 'idleHandsHips') {
const env = smoothEnvelope(animProgress, 0.24, 0.26);
exprHappy = Math.max(exprHappy, 0.52 * env);
headZ = -0.07 * env + Math.sin(t * 2.2) * 0.03 * env;
if (bones.hips) bones.hips.rotation.z = 0.025 + 0.05 * env;
if (bones.spine) bones.spine.rotation.z = -0.02 - 0.04 * env;
if (bones.lUpperArm && bones.rUpperArm && bones.lLowerArm && bones.rLowerArm) {
bones.lUpperArm.rotation.z = -1.14 * (1 - env) - 0.68 * env;
bones.lUpperArm.rotation.y = -0.15 * (1 - env) + 0.28 * env;
bones.lLowerArm.rotation.z = 1.45 * env;
bones.lLowerArm.rotation.y = -0.38 * (1 - env) - 0.20 * env;
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.68 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) - 0.28 * env;
bones.rLowerArm.rotation.z = -1.45 * env;
bones.rLowerArm.rotation.y = 0.38 * (1 - env) + 0.20 * env;
}
}
if (currentAnim === 'bow') {
const env = smoothEnvelope(animProgress, 0.28, 0.30);
exprHappy = Math.max(exprHappy, 0.60 * env);
exprRelaxed = 0.50 * env;
if (bones.spine) bones.spine.rotation.x += 0.20 * env;
if (bones.chest) bones.chest.rotation.x += 0.16 * env;
headX = 0.18 * env;
if (bones.lUpperArm && bones.rUpperArm) {
bones.lUpperArm.rotation.z = -1.14 * (1 - env) - 1.24 * env;
bones.lUpperArm.rotation.y = -0.15 * (1 - env) - 0.25 * env;
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 1.24 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.25 * env;
}
}
if (currentAnim === 'surprised' || currentAnim === 'idleCurious') {
const env = smoothEnvelope(animProgress, 0.20, 0.30);
exprSurprised = (currentAnim === 'surprised' ? 0.85 : 0.45) * env;
exprHappy = 0.10;
headX = -0.08 * env;
headZ = (currentAnim === 'surprised' ? -0.10 : 0.14) * env;
baseY += 0.012 * env;
if (bones.lUpperArm && bones.rUpperArm && bones.lLowerArm && bones.rLowerArm) {
bones.lUpperArm.rotation.z = -1.14 * (1 - env) - 0.88 * env;
bones.lLowerArm.rotation.z = 0.85 * env;
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.88 * env;
bones.rLowerArm.rotation.z = -0.85 * env;
}
}
if (currentAnim === 'idleLookAround') {
const env = smoothEnvelope(animProgress, 0.22, 0.22);
const scan = Math.sin(animProgress * Math.PI * 2);
headY = scan * 0.34 * env;
headZ = -scan * 0.08 * env;
sceneYawOffset += scan * 0.14 * env;
if (bones.chest) bones.chest.rotation.y = scan * 0.10 * env;
exprHappy = 0.35 * env;
}
if (currentAnim === 'idleStretch') {
const env = smoothEnvelope(animProgress, 0.28, 0.28);
exprRelaxed = 0.75 * env;
exprHappy = 0.42 * env;
baseY += 0.014 * env;
headX = -0.10 * env;
headZ = 0.06 * env;
if (bones.chest) bones.chest.rotation.x -= 0.08 * env;
if (bones.lUpperArm && bones.rUpperArm && bones.lLowerArm && bones.rLowerArm) {
bones.lUpperArm.rotation.z = -1.14 * (1 - env) - 0.25 * env;
bones.lUpperArm.rotation.y = -0.15 * (1 - env) - 0.30 * env;
bones.lLowerArm.rotation.z = 0.65 * env;
bones.rUpperArm.rotation.z = 1.14 * (1 - env) + 0.25 * env;
bones.rUpperArm.rotation.y = 0.15 * (1 - env) + 0.30 * env;
bones.rLowerArm.rotation.z = -0.65 * env;
}
}
if (currentAnim === 'idleSway') {
const env = smoothEnvelope(animProgress, 0.24, 0.24);
const sway = Math.sin(animProgress * Math.PI * 3);
if (bones.hips) bones.hips.rotation.z = 0.025 + sway * 0.06 * env;
if (bones.spine) bones.spine.rotation.z = -0.02 - sway * 0.05 * env;
headZ = sway * 0.10 * env;
exprHappy = 0.48 * env;
exprRelaxed = 0.30 * env;
if (bones.lUpperArm && bones.rUpperArm) {
bones.lUpperArm.rotation.z = -1.14 + sway * 0.08 * env;
bones.rUpperArm.rotation.z = 1.14 + sway * 0.08 * env;
}
}
currentVrm.scene.rotation.y = userYaw + sceneYawOffset;
currentVrm.scene.position.y = baseY;
if (bones.head) {
bones.head.rotation.y = headY;
bones.head.rotation.x = headX;
bones.head.rotation.z = headZ;
}
let blinkVal = 0;
if (isSleeping) {
// Yeux completement fermes pendant le sommeil
blinkVal = 1.0;
} else if (t >= nextBlinkTime) {
const blinkPhase = (t - nextBlinkTime) / 0.16;
if (blinkPhase < 1.0) {
blinkVal = Math.sin(blinkPhase * Math.PI);
} else {
nextBlinkTime = t + 2.5 + Math.random() * 3.0;
}
}
if (!isSleeping && winkLeft > 0.01) {
setVrm(currentVrm, 'blinkLeft', 'Blink_L', winkLeft);
setVrm(currentVrm, 'blinkRight', 'Blink_R', blinkVal);
setVrm(currentVrm, 'blink', 'Blink', 0);
} else {
setVrm(currentVrm, 'blinkLeft', 'Blink_L', 0);
setVrm(currentVrm, 'blinkRight', 'Blink_R', 0);
setVrm(currentVrm, 'blink', 'Blink', blinkVal);
}
setVrm(currentVrm, 'surprised', 'Surprised', exprSurprised);
setVrm(currentVrm, 'relaxed', 'Fun', exprRelaxed);
setVrm(currentVrm, 'angry', 'Angry', exprAngry);
if (isSpeaking) {
const vA = Math.max(0, Math.sin(t * 15.5)) * 0.78;
const vO = Math.max(0, Math.cos(t * 11.2)) * 0.45;
const vE = Math.max(0, Math.sin(t * 8.7 + 1.2)) * 0.35;
setVrm(currentVrm, 'aa', 'A', vA);
setVrm(currentVrm, 'oh', 'O', vO);
setVrm(currentVrm, 'ee', 'E', vE);
setVrm(currentVrm, 'happy', 'Joy', Math.max(0.38, exprHappy));
} else {
setVrm(currentVrm, 'aa', 'A', 0);
setVrm(currentVrm, 'oh', 'O', Math.max(mouthSmileO, exprSurprised * 0.55));
setVrm(currentVrm, 'ee', 'E', 0);
setVrm(currentVrm, 'happy', 'Joy', exprHappy);
}
currentVrm.update(dt);
}
renderer.render(scene, camera);
}
animate();
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
