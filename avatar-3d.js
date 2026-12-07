const stage = document.getElementById('stage');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 20);
camera.position.set(0, 1.25, 2.35);
camera.lookAt(0, 1.18, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
else renderer.outputEncoding = THREE.sRGBEncoding;
stage.appendChild(renderer.domElement);

const hemiLight = new THREE.HemisphereLight(0xdff6ff, 0x102840, 1.15);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
dirLight.position.set(1.2, 2.2, 2.0);
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x00d9ff, 0.75);
rimLight.position.set(-1.5, 1.6, -1.5);
scene.add(rimLight);

window.updateSceneLighting = function (night) {
  if (night) {
    hemiLight.color.setHex(0x3a6496);
    hemiLight.intensity = 0.55;
    dirLight.color.setHex(0x6e9cd4);
    dirLight.intensity = 0.50;
    rimLight.color.setHex(0x144b85);
    rimLight.intensity = 0.45;
  } else {
    hemiLight.color.setHex(0xdff6ff);
    hemiLight.intensity = 1.15;
    dirLight.color.setHex(0xffffff);
    dirLight.intensity = 1.25;
    rimLight.color.setHex(0x00d9ff);
    rimLight.intensity = 0.75;
  }
};
if (M.isNightMode) window.updateSceneLighting(true);

const ringGeo = new THREE.RingGeometry(0.42, 0.46, 64);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0x00d9ff, side: THREE.DoubleSide, transparent: true, opacity: 0.45
});
const holoRing = new THREE.Mesh(ringGeo, ringMat);
holoRing.rotation.x = -Math.PI / 2;
holoRing.position.y = 0.01;
scene.add(holoRing);

let currentVrm = null;
let vrmBones = {};
let isVrm1 = false;

function getBone(name) {
  if (!currentVrm || !currentVrm.humanoid) return null;
  if (typeof currentVrm.humanoid.getNormalizedBoneNode === 'function') {
    return currentVrm.humanoid.getNormalizedBoneNode(name);
  }
  if (typeof currentVrm.humanoid.getBoneNode === 'function') {
    return currentVrm.humanoid.getBoneNode(name);
  }
  return null;
}

function setExpression(name, val) {
  if (!currentVrm) return;
  const v = Math.max(0, Math.min(1, val));
  if (currentVrm.expressionManager) {
    const map1 = {
      joy: 'happy', angry: 'angry', sorrow: 'sad', fun: 'relaxed',
      surprised: 'surprised', blink: 'blink', a: 'aa', i: 'ih', u: 'ou', e: 'ee', o: 'oh'
    };
    currentVrm.expressionManager.setValue(map1[name] || name, v);
  } else if (currentVrm.blendShapeProxy) {
    const map0 = {
      happy: 'joy', angry: 'angry', sad: 'sorrow', relaxed: 'fun',
      surprised: 'surprised', blink: 'blink', aa: 'a', ih: 'i', ou: 'u', ee: 'e', oh: 'o'
    };
    currentVrm.blendShapeProxy.setValue(map0[name] || name, v);
  }
}

const loader = new THREE.GLTFLoader();
if (THREE.VRMLoaderPlugin) {
  loader.register((parser) => new THREE.VRMLoaderPlugin(parser));
}

loader.load(
  'avatar.vrm',
  (gltf) => {
    const finishVrmSetup = (vrm) => {
      currentVrm = vrm;
      isVrm1 = !!(vrm.meta && vrm.meta.metaVersion === '1');
      if (THREE.VRMUtils && THREE.VRMUtils.rotateVRM0 && !isVrm1) {
        THREE.VRMUtils.rotateVRM0(vrm);
      }
      scene.add(vrm.scene);

      vrmBones = {
        hips: getBone('hips'),
        spine: getBone('spine'),
        chest: getBone('chest'),
        neck: getBone('neck'),
        head: getBone('head'),
        leftUpperArm: getBone('leftUpperArm'),
        rightUpperArm: getBone('rightUpperArm'),
        leftLowerArm: getBone('leftLowerArm'),
        rightLowerArm: getBone('rightLowerArm')
      };

      const box = new THREE.Box3().setFromObject(vrm.scene);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      if (size.y > 0.1) {
        camera.position.set(0, center.y + size.y * 0.18, size.y * 1.48);
        camera.lookAt(0, center.y + size.y * 0.14, 0);
      }

      setStatus('Miku prete ! Cliquez sur Micro ou touchez l ecran pour masquer les boutons.');
    };

    if (gltf.userData && gltf.userData.vrm) {
      finishVrmSetup(gltf.userData.vrm);
    } else if (THREE.VRM && THREE.VRM.from) {
      THREE.VRM.from(gltf).then(finishVrmSetup);
    } else {
      setStatus('Erreur : plugin VRM incompatible.');
    }
  },
  (xhr) => {
    if (xhr.total) {
      const pct = Math.round((xhr.loaded / xhr.total) * 100);
      setStatus('Chargement de Miku : ' + pct + '%');
    }
  },
  (err) => {
    setStatus('Erreur chargement avatar.vrm : ' + (err.message || err));
  }
);

stage.addEventListener('click', () => {
  document.body.classList.toggle('fullscreen-clean');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let nextBlinkAt = 2.5;
let blinkProgress = -1;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  holoRing.rotation.z = t * 0.35;
  ringMat.opacity = M.isNightMode ? 0.2 : (0.35 + Math.sin(t * 2) * 0.1);

  if (currentVrm) {
    if (M.moodUntil && performance.now() > M.moodUntil) {
      M.currentMood = 'neutral';
      M.moodUntil = 0;
    }

    const mood = M.isNightMode && M.currentMood === 'neutral' ? 'relaxed' : M.currentMood;
    setExpression('happy', mood === 'happy' ? 0.85 : 0);
    setExpression('sad', mood === 'sad' ? 0.75 : 0);
    setExpression('relaxed', mood === 'relaxed' ? 0.65 : 0);
    setExpression('surprised', mood === 'surprised' ? 0.75 : 0);

    if (t >= nextBlinkAt && blinkProgress < 0) {
      blinkProgress = 0;
      nextBlinkAt = t + 2.8 + Math.random() * 3.5;
    }
    if (blinkProgress >= 0) {
      blinkProgress += dt * 7.5;
      const bVal = blinkProgress <= 1 ? blinkProgress : Math.max(0, 2 - blinkProgress);
      setExpression('blink', bVal);
      if (blinkProgress >= 2) {
        blinkProgress = -1;
        setExpression('blink', 0);
      }
    }

    if (M.isTalking) {
      const wave = Math.abs(Math.sin(t * 14));
      const alt = Math.abs(Math.cos(t * 9.5));
      setExpression('aa', wave * 0.75);
      setExpression('ih', alt * 0.35);
      setExpression('ou', (1 - wave) * 0.3);
    } else {
      setExpression('aa', 0);
      setExpression('ih', 0);
      setExpression('ou', 0);
    }

    const armSign = isVrm1 ? -1 : 1;
    const breath = Math.sin(t * 1.7);
    const sway = Math.sin(t * 0.85);
    const danceBoost = M.isMediaPlaying ? 1.8 : 1.0;

    if (vrmBones.spine) {
      vrmBones.spine.rotation.x = breath * 0.025;
      vrmBones.spine.rotation.z = sway * 0.02 * danceBoost;
    }
    if (vrmBones.chest) {
      vrmBones.chest.rotation.x = breath * 0.03;
    }
    if (vrmBones.head) {
      vrmBones.head.rotation.y = Math.sin(t * 0.6) * 0.08 * danceBoost;
      vrmBones.head.rotation.z = Math.cos(t * 0.75) * 0.04 * danceBoost;
      vrmBones.head.rotation.x = (M.isNightMode ? 0.06 : 0) + (M.isTalking ? Math.sin(t * 6) * 0.035 : 0);
    }
    if (vrmBones.leftUpperArm) {
      vrmBones.leftUpperArm.rotation.z = armSign * (1.18 + breath * 0.04 + (M.isMediaPlaying ? Math.sin(t * 3.4) * 0.14 : 0));
      vrmBones.leftUpperArm.rotation.x = 0.08 + sway * 0.04;
    }
    if (vrmBones.rightUpperArm) {
      vrmBones.rightUpperArm.rotation.z = -armSign * (1.18 + breath * 0.04 + (M.isMediaPlaying ? Math.cos(t * 3.4) * 0.14 : 0));
      vrmBones.rightUpperArm.rotation.x = 0.08 - sway * 0.04;
    }
    if (vrmBones.leftLowerArm) {
      vrmBones.leftLowerArm.rotation.y = -armSign * (0.22 + (M.isTalking ? Math.abs(Math.sin(t * 4)) * 0.18 : 0));
    }
    if (vrmBones.rightLowerArm) {
      vrmBones.rightLowerArm.rotation.y = armSign * (0.22 + (M.isTalking ? Math.abs(Math.cos(t * 4)) * 0.18 : 0));
    }

    if (typeof currentVrm.update === 'function') {
      currentVrm.update(dt);
    }
  }

  renderer.render(scene, camera);
}
animate();

