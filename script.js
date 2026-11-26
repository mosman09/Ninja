let THREE;
try {
  THREE = await import('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js');
} catch {
  try {
    THREE = await import('https://unpkg.com/three@0.187.0/build/three.module.js');
  } catch (error) {
    const startScreen = document.getElementById('start-panel');
    const errorScreen = document.getElementById('error-panel');
    startScreen.hidden = true;
    errorScreen.hidden = false;
    errorScreen.querySelector('p:not(.eyebrow)').textContent = 'The 3D engine could not load. Check your internet connection, then refresh the page.';
    throw new Error('Could not load Three.js from either CDN.', { cause: error });
  }
}

const canvas = document.getElementById('c');
const hudScore = document.getElementById('score');
const hudBest = document.getElementById('best');
const hudEnemies = document.getElementById('enemies');
const hudCoins = document.getElementById('coins');
const hudLevel = document.getElementById('level');
const hudPower = document.getElementById('power');
const startPanel = document.getElementById('start-panel');
const overPanel = document.getElementById('over-panel');
const pausePanel = document.getElementById('pause-panel');
const errorPanel = document.getElementById('error-panel');
const finalScore = document.getElementById('final-score');
const finalCoins = document.getElementById('final-coins');
const finalEnemies = document.getElementById('final-enemies');
const bestLine = document.getElementById('best-line');
const soundButton = document.getElementById('sound-button');
const pauseButton = document.getElementById('pause-button');
const fullscreenButton = document.getElementById('fullscreen-button');
const runButton = document.getElementById('run-button');
const retryButton = document.getElementById('retry-button');
const resumeButton = document.getElementById('resume-button');
const actionButtons = document.querySelectorAll('[data-action]');
const bossHud = document.getElementById('boss-hud');
const bossName = document.getElementById('boss-name');
const bossHealthText = document.getElementById('boss-health-text');
const bossHealthFill = document.getElementById('boss-health-fill');
const bossHealthTrack = bossHealthFill.parentElement;
const BEST_KEY = 'sn_best_3d';
const GRAVITY = 25;
const JUMP_SPEED = 10.6;
const SECOND_JUMP_SPEED = 9.1;
const RUN_SPEED = {
  start: 10.5,
  maximum: 17,
  perLevel: 0.38,
  perSecond: 0.022
};
const WORLD_DEPTH = 4;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
} catch (error) {
  errorPanel.hidden = false;
  startPanel.hidden = true;
  throw new Error('Three.js could not create a WebGL renderer.', { cause: error });
}

const scene = new THREE.Scene();
scene.background = new THREE.Color('#06130f');
scene.fog = new THREE.FogExp2('#071610', 0.012);
const camera = new THREE.OrthographicCamera(-10, 10, 4.5, -4.5, 0.1, 160);
camera.position.set(0, 4.8, 24);
camera.lookAt(0, 3.1, 0);
scene.add(new THREE.HemisphereLight('#b2ffe4', '#07130f', 1.55));
const keyLight = new THREE.DirectionalLight('#ddfff1', 3.2);
keyLight.position.set(-7, 13, 10);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -35;
keyLight.shadow.camera.right = 35;
keyLight.shadow.camera.top = 24;
keyLight.shadow.camera.bottom = -24;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);
scene.add(keyLight.target);
const rimLight = new THREE.PointLight('#18f3a8', 38, 32, 2);
rimLight.position.set(0, 4, 4);
scene.add(rimLight);

const geometry = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 16, 12),
  capsule: new THREE.CapsuleGeometry(0.26, 0.45, 4, 8),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
  cone: new THREE.ConeGeometry(0.5, 1, 8),
  torus: new THREE.TorusGeometry(0.42, 0.075, 8, 20),
  floor: new THREE.PlaneGeometry(2000, 100)
};
const material = {
  ground: new THREE.MeshStandardMaterial({ color: '#07120f', roughness: 0.95, metalness: 0.08 }),
  platformSide: new THREE.MeshStandardMaterial({ color: '#102a25', roughness: 0.48, metalness: 0.28, emissive: '#03140f', emissiveIntensity: 0.5 }),
  platformTop: new THREE.MeshStandardMaterial({ color: '#17483a', roughness: 0.72, metalness: 0.14 }),
  emerald: new THREE.MeshStandardMaterial({ color: '#48ffc0', emissive: '#0aa975', emissiveIntensity: 1.5, roughness: 0.3 }),
  emeraldDim: new THREE.MeshStandardMaterial({ color: '#0a6650', emissive: '#06452f', emissiveIntensity: 0.75, roughness: 0.44 }),
  ninja: new THREE.MeshStandardMaterial({ color: '#101a1d', roughness: 0.68, metalness: 0.22 }),
  ninjaHood: new THREE.MeshStandardMaterial({ color: '#171322', roughness: 0.62, metalness: 0.18 }),
  ninjaMask: new THREE.MeshStandardMaterial({ color: '#090b12', roughness: 0.9, metalness: 0.05 }),
  ninjaWrap: new THREE.MeshStandardMaterial({ color: '#a32045', emissive: '#5b071c', emissiveIntensity: 0.6, roughness: 0.48 }),
  ninjaTrim: new THREE.MeshStandardMaterial({ color: '#48324c', roughness: 0.46, metalness: 0.32 }),
  ninjaRed: new THREE.MeshStandardMaterial({ color: '#f13e62', emissive: '#760e2c', emissiveIntensity: 0.75, roughness: 0.34 }),
  armor: new THREE.MeshStandardMaterial({ color: '#1f3632', roughness: 0.42, metalness: 0.42 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#14bd87', emissive: '#064c36', emissiveIntensity: 0.7, roughness: 0.56 }),
  scarf: new THREE.MeshStandardMaterial({ color: '#ef4260', emissive: '#650d2b', emissiveIntensity: 0.42, roughness: 0.48 }),
  eye: new THREE.MeshStandardMaterial({ color: '#d7fff1', emissive: '#56ffd1', emissiveIntensity: 2.2 }),
  steel: new THREE.MeshStandardMaterial({ color: '#d8fff6', emissive: '#3acba0', emissiveIntensity: 0.72, metalness: 0.88, roughness: 0.18 }),
  gold: new THREE.MeshStandardMaterial({ color: '#ffd45e', emissive: '#a85805', emissiveIntensity: 1.4, metalness: 0.62, roughness: 0.22 }),
  cream: new THREE.MeshStandardMaterial({ color: '#fff0cb', roughness: 0.55 }),
  mushroom: new THREE.MeshStandardMaterial({ color: '#ff6bcb', emissive: '#821958', emissiveIntensity: 0.95, roughness: 0.35 }),
  red: new THREE.MeshStandardMaterial({ color: '#fc425d', emissive: '#7c0826', emissiveIntensity: 0.85, roughness: 0.4 }),
  whiteSpot: new THREE.MeshStandardMaterial({ color: '#fff0e3', emissive: '#ffbad4', emissiveIntensity: 0.35 }),
  blue: new THREE.MeshStandardMaterial({ color: '#58dcff', emissive: '#0667cf', emissiveIntensity: 1.4, roughness: 0.25 }),
  violet: new THREE.MeshStandardMaterial({ color: '#cd78ff', emissive: '#5810ae', emissiveIntensity: 1.2, roughness: 0.3 }),
  spike: new THREE.MeshStandardMaterial({ color: '#ff8d71', emissive: '#8e1a25', emissiveIntensity: 0.7, roughness: 0.38 }),
  bark: new THREE.MeshStandardMaterial({ color: '#142721', roughness: 0.8 }),
  skyline: new THREE.MeshStandardMaterial({ color: '#0b2720', emissive: '#04130e', emissiveIntensity: 0.8, roughness: 0.7 }),
  window: new THREE.MeshStandardMaterial({ color: '#1aa47b', emissive: '#08704d', emissiveIntensity: 1.25, roughness: 0.25 })
};

function mesh(parent, shape, mat, position, scale, rotation = [0, 0, 0], castShadow = true) {
  const object = new THREE.Mesh(shape, mat);
  object.position.set(position[0], position[1], position[2]);
  object.scale.set(scale[0], scale[1], scale[2]);
  object.rotation.set(rotation[0], rotation[1], rotation[2]);
  object.castShadow = castShadow;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

const ground = new THREE.Mesh(geometry.floor, material.ground);
ground.rotation.x = -Math.PI / 2;
ground.position.set(500, -4, -20);
ground.receiveShadow = true;
scene.add(ground);
const groundGrid = new THREE.Group();
scene.add(groundGrid);
for (let index = 0; index < 24; index++) {
  mesh(groundGrid, geometry.box, material.emeraldDim, [index * 8, -3.93, -12], [0.045, 0.025, 34], [0, 0, 0], false);
}
for (let index = 0; index < 10; index++) {
  mesh(groundGrid, geometry.box, material.emeraldDim, [84, -3.93, -28 + index * 4], [192, 0.025, 0.035], [0, 0, 0], false);
}
const moon = mesh(scene, geometry.sphere, new THREE.MeshBasicMaterial({ color: '#39b989' }), [24, 8.7, -28], [2.8, 2.8, 0.25], [0, 0, 0], false);
moon.material.transparent = true;
moon.material.opacity = 0.19;
const skyline = [];
let skylineCursor = -32;

function addSkylineSection(centerX) {
  const group = new THREE.Group();
  group.position.set(centerX, 0, -9 - Math.random() * 2);
  const width = 4.5 + Math.random() * 5;
  const height = 2.5 + Math.random() * 5;
  mesh(group, geometry.box, material.skyline, [0, -1.8 + height / 2, 0], [width, height, 1.5], [0, 0, 0], false);
  for (let row = 0; row < Math.floor(height / 1.1); row++) {
    for (let column = 0; column < Math.floor(width / 1.25); column++) {
      if (Math.random() > 0.45) {
        mesh(group, geometry.box, material.window, [-width / 2 + 0.65 + column * 1.2, -1.5 + row * 1.05, 0.79], [0.12, 0.34, 0.035], [0, 0, 0], false);
      }
    }
  }
  mesh(group, geometry.box, material.emeraldDim, [0, 1.4 + height, 0], [0.1, 1.2, 0.12], [0, 0, 0], false);
  scene.add(group);
  skyline.push({ group, x: centerX });
}

function updateSkyline(cameraX) {
  while (skylineCursor < cameraX + 110) {
    addSkylineSection(skylineCursor);
    skylineCursor += 7 + Math.random() * 8;
  }
  for (let index = skyline.length - 1; index >= 0; index--) {
    if (skyline[index].x < cameraX - 48) {
      scene.remove(skyline[index].group);
      skyline.splice(index, 1);
    }
  }
}

const ninja = new THREE.Group();
const ninjaBody = new THREE.Group();
ninja.add(ninjaBody);
mesh(ninjaBody, geometry.capsule, material.ninja, [0, 0.97, 0], [1.08, 1.08, 0.9]);
mesh(ninjaBody, geometry.box, material.ninjaHood, [0, 1.12, 0.32], [0.78, 0.46, 0.22], [0, 0, -0.06]);
mesh(ninjaBody, geometry.box, material.ninjaWrap, [0, 1.18, 0.45], [0.72, 0.12, 0.06], [0, 0, -0.08]);
mesh(ninjaBody, geometry.box, material.ninjaTrim, [0, 0.83, 0.43], [0.78, 0.13, 0.07]);
mesh(ninjaBody, geometry.box, material.gold, [0, 0.83, 0.48], [0.12, 0.17, 0.035]);

const head = new THREE.Group();
head.position.set(0, 0.12, 0.03);
ninjaBody.add(head);
mesh(head, geometry.sphere, material.ninjaHood, [0, 1.64, 0], [0.75, 0.79, 0.7]);
mesh(head, geometry.sphere, material.ninja, [0, 1.71, -0.14], [0.79, 0.78, 0.67]);
mesh(head, geometry.box, material.ninjaRed, [0, 1.89, 0.24], [0.91, 0.14, 0.53], [0, 0, -0.04]);
mesh(head, geometry.box, material.ninjaMask, [0, 1.43, 0.55], [0.69, 0.31, 0.2], [0, 0, -0.04]);
mesh(head, geometry.box, material.ninjaWrap, [0, 1.33, 0.57], [0.49, 0.075, 0.08], [0, 0, -0.04]);
mesh(head, geometry.box, material.eye, [0.17, 1.68, 0.615], [0.2, 0.055, 0.035], [0, 0, -0.14]);
mesh(head, geometry.box, material.eye, [-0.15, 1.68, 0.615], [0.17, 0.055, 0.035], [0, 0, 0.12]);
mesh(head, geometry.box, material.ninjaTrim, [-0.68, 1.7, 0], [0.13, 0.55, 0.67], [0, 0, -0.2]);
mesh(head, geometry.sphere, material.ninjaRed, [-0.51, 1.94, 0.12], [0.16, 0.11, 0.18], [0, 0, 0], false);

const scarfTail = new THREE.Group();
scarfTail.position.set(-0.42, 1.93, -0.02);
ninjaBody.add(scarfTail);
mesh(scarfTail, geometry.box, material.ninjaRed, [-0.48, 0.02, 0], [1.05, 0.13, 0.14], [0, 0, -0.14]);
mesh(scarfTail, geometry.cone, material.ninjaWrap, [-0.95, -0.07, 0], [0.15, 0.18, 0.12], [0, 0, -Math.PI / 2 - 0.14]);
mesh(scarfTail, geometry.box, material.ninjaWrap, [-0.4, -0.16, -0.07], [0.82, 0.09, 0.1], [0, 0, 0.08]);

const legPivots = [];
for (const side of [-1, 1]) {
  const pivot = new THREE.Group();
  pivot.position.set(side * 0.22, 0.67, 0);
  ninjaBody.add(pivot);
  mesh(pivot, geometry.capsule, material.ninja, [0, -0.25, 0], [0.72, 0.78, 0.76]);
  mesh(pivot, geometry.box, material.armor, [0.18, -0.53, 0.13], [0.55, 0.16, 0.65]);
  mesh(pivot, geometry.box, material.ninjaWrap, [0.18, -0.43, 0.2], [0.49, 0.095, 0.48], [0, 0, -0.1]);
  legPivots.push(pivot);
}
for (const side of [-1, 1]) {
  mesh(ninjaBody, geometry.sphere, material.ninjaTrim, [side * 0.51, 1.25, 0.03], [0.28, 0.28, 0.35]);
  mesh(ninjaBody, geometry.box, material.ninjaRed, [side * 0.48, 1.25, 0.3], [0.14, 0.3, 0.08], [0, 0, side * 0.16]);
}
const armPivot = new THREE.Group();
armPivot.position.set(0.31, 1.2, 0.25);
ninjaBody.add(armPivot);
mesh(armPivot, geometry.capsule, material.armor, [0.18, -0.09, 0.04], [0.65, 0.58, 0.68], [0, 0, -0.75]);
mesh(armPivot, geometry.box, material.ninjaWrap, [0.37, -0.23, 0.13], [0.35, 0.13, 0.3], [0, 0, -0.75]);
const swordPivot = new THREE.Group();
swordPivot.position.set(0.48, 1.13, 0.48);
ninjaBody.add(swordPivot);
mesh(swordPivot, geometry.box, material.steel, [0.68, 0.03, 0], [1.23, 0.095, 0.105], [0, 0, 0.15]);
mesh(swordPivot, geometry.cone, material.steel, [1.31, 0.03, 0], [0.095, 0.12, 0.08], [0, 0, -Math.PI / 2]);
mesh(swordPivot, geometry.box, material.gold, [0.08, 0.02, 0], [0.13, 0.32, 0.17], [0, 0, 0.1]);
mesh(swordPivot, geometry.cylinder, material.ninjaWrap, [-0.04, -0.16, 0], [0.13, 0.4, 0.13], [0, 0, 0.2]);
scene.add(ninja);

const palettes = [
  { background: '#06130f', fog: '#081a14', accent: '#23e49e' },
  { background: '#0d101b', fog: '#141629', accent: '#a87bff' },
  { background: '#1a0e16', fog: '#27121b', accent: '#ff855f' }
];
let gameState = 'start';
let paused = false;
let muted = false;
let bestScore = 0;
let score = 0;
let collectedCoins = 0;
let defeatedEnemies = 0;
let bossBonus = 0;
let level = 1;
let bossSpawnedLevel = 0;
let elapsed = 0;
let speed = 6.5;
let cameraX = 0;
let player;
let platforms = [];
let pickups = [];
let enemies = [];
let hazards = [];
let particles = [];
let platformOrdinal = 0;
let nextPlatformStart = 12;
let hudTimer = 0;
let newRecord = false;
let audioContext;
let audioGain;
let previousFrame = performance.now();
let pointerStart = null;

try {
  bestScore = Number(localStorage.getItem(BEST_KEY)) || Number(localStorage.getItem('sn_best')) || 0;
} catch (error) {
  bestScore = 0;
}

function initAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioGain = audioContext.createGain();
    audioGain.gain.value = 0.2;
    audioGain.connect(audioContext.destination);
  } catch (error) {
    audioContext = null;
  }
}

function tone(frequency, duration, waveform = 'triangle', volume = 0.1) {
  if (!audioContext || muted) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = waveform;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioGain);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function playSound(kind) {
  if (kind === 'jump') tone(340, 0.14, 'square', 0.07);
  else if (kind === 'coin') {
    tone(880, 0.08, 'square');
    setTimeout(() => tone(1320, 0.09, 'triangle', 0.07), 45);
  } else if (kind === 'power') {
    tone(520, 0.12);
    setTimeout(() => tone(790, 0.16, 'triangle', 0.09), 75);
  } else if (kind === 'slash') {
    tone(920, 0.08, 'sawtooth', 0.11);
    setTimeout(() => tone(520, 0.11, 'triangle', 0.075), 45);
  } else if (kind === 'hit') tone(115, 0.33, 'sawtooth', 0.17);
  else if (kind === 'defeat') {
    tone(760, 0.1, 'triangle');
    setTimeout(() => tone(1080, 0.14, 'triangle'), 65);
  } else if (kind === 'level') tone(660, 0.21, 'triangle', 0.1);
}

function makePlatform(start, end, top) {
  const group = new THREE.Group();
  group.position.set((start + end) / 2, top - 0.27, 0);
  const width = end - start;
  mesh(group, geometry.box, material.platformSide, [0, 0, 0], [width, 0.54, WORLD_DEPTH], [0, 0, 0]);
  mesh(group, geometry.box, material.platformTop, [0, 0.29, 0], [width, 0.08, WORLD_DEPTH], [0, 0, 0]);
  mesh(group, geometry.box, material.emerald, [0, -0.02, WORLD_DEPTH / 2 + 0.018], [width, 0.055, 0.045], [0, 0, 0], false);
  mesh(group, geometry.box, material.emeraldDim, [0, -0.37, WORLD_DEPTH / 2 + 0.018], [width, 0.035, 0.04], [0, 0, 0], false);
  scene.add(group);
  const platform = { start, end, top, group };
  platforms.push(platform);
  return platform;
}

function makeCoin(x, y) {
  const group = new THREE.Group();
  group.position.set(x, y, -0.5);
  mesh(group, geometry.torus, material.gold, [0, 0, 0], [0.76, 0.76, 0.76], [0, 0, 0], false);
  mesh(group, geometry.sphere, material.gold, [0, 0, 0], [0.2, 0.2, 0.16], [0, 0, 0], false);
  scene.add(group);
  pickups.push({ type: 'coin', x, y, group, got: false, spin: Math.random() * 6 });
}

function makePowerup(x, y, type) {
  const group = new THREE.Group();
  group.position.set(x, y, -0.38);
  if (type === 'mushroom') {
    mesh(group, geometry.cylinder, material.cream, [0, -0.07, 0], [0.35, 0.38, 0.35]);
    mesh(group, geometry.sphere, material.mushroom, [0, 0.19, 0], [0.72, 0.42, 0.72]);
    mesh(group, geometry.sphere, material.whiteSpot, [-0.18, 0.29, 0.37], [0.14, 0.14, 0.06], [0, 0, 0], false);
    mesh(group, geometry.sphere, material.whiteSpot, [0.2, 0.28, 0.35], [0.13, 0.13, 0.06], [0, 0, 0], false);
  } else if (type === 'shield') {
    mesh(group, geometry.sphere, material.blue, [0, 0, 0], [0.65, 0.65, 0.65]);
    mesh(group, geometry.torus, material.steel, [0, 0, 0], [1.16, 1.16, 1.16], [Math.PI / 2, 0, 0], false);
  } else {
    mesh(group, geometry.torus, material.violet, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    mesh(group, geometry.box, material.violet, [0.17, 0, 0], [0.62, 0.16, 0.16], [0, 0, 0], false);
    mesh(group, geometry.sphere, material.gold, [-0.24, 0, 0], [0.2, 0.2, 0.2]);
  }
  scene.add(group);
  pickups.push({ type, x, y, group, got: false, spin: Math.random() * 6 });
}

function makeMushroomEnemy(x, y, boss = false) {
  const group = new THREE.Group();
  group.position.set(x, y, 0);
  const size = boss ? 1.55 : 1;
  mesh(group, geometry.capsule, material.armor, [0, 0.45 * size, 0], [0.92 * size, 0.92 * size, 0.9 * size]);
  mesh(group, geometry.cylinder, material.cream, [0, 0.83 * size, 0], [0.88 * size, 0.58 * size, 0.82 * size]);
  mesh(group, geometry.sphere, material.red, [0, 1.12 * size, 0], [1.26 * size, 0.63 * size, 1.22 * size]);
  for (const spot of [[-0.31, 1.3, 0.48], [0.18, 1.48, 0.47], [0.42, 1.19, 0.36]]) {
    mesh(group, geometry.sphere, material.whiteSpot, [spot[0] * size, spot[1] * size, spot[2] * size], [0.16 * size, 0.16 * size, 0.08 * size], [0, 0, 0], false);
  }
  mesh(group, geometry.sphere, material.eye, [-0.22 * size, 0.55 * size, 0.45 * size], [0.14 * size, 0.15 * size, 0.07 * size], [0, 0, 0], false);
  mesh(group, geometry.sphere, material.eye, [0.19 * size, 0.55 * size, 0.45 * size], [0.14 * size, 0.15 * size, 0.07 * size], [0, 0, 0], false);
  if (boss) {
    mesh(group, geometry.cone, material.gold, [0, 1.86 * size, 0], [0.22 * size, 0.58 * size, 0.22 * size]);
    mesh(group, geometry.torus, material.violet, [0, 0.18 * size, 0.1], [1.1 * size, 1.1 * size, 1.1 * size], [0, 0, 0], false);
  }
  scene.add(group);
  const health = boss ? Math.min(7, 3 + Math.floor(level / 3)) : 1;
  const enemy = { x, y, group, boss, health, maxHealth: health, dead: false, lastSlashSequence: -1, kind: boss ? 'Mushroom Oni' : 'Red cap' };
  enemies.push(enemy);
  return enemy;
}

function makeHazard(x, y, type) {
  const group = new THREE.Group();
  group.position.set(x, y, 0);
  if (type === 'spikes') {
    for (let index = -1; index <= 1; index++) {
      mesh(group, geometry.cone, material.spike, [index * 0.34, 0.4, 0.18], [0.28, 0.88, 0.42], [0, 0, 0]);
    }
    mesh(group, geometry.box, material.red, [0, 0.05, 0.18], [1.15, 0.13, 0.72]);
  } else {
    for (const side of [-0.58, 0.58]) {
      mesh(group, geometry.box, material.armor, [side, 1.05, 0], [0.22, 2.1, 0.3]);
      mesh(group, geometry.box, material.emerald, [side, 1.05, 0.18], [0.06, 1.9, 0.04], [0, 0, 0], false);
    }
    mesh(group, geometry.box, material.armor, [0, 1.95, 0], [1.38, 0.28, 0.4]);
    mesh(group, geometry.box, material.emerald, [0, 1.95, 0.23], [1.22, 0.06, 0.035], [0, 0, 0], false);
  }
  scene.add(group);
  hazards.push({ x, y, type, group, checked: false });
}

function populatePlatform(platform, ordinal) {
  const { start, end, top } = platform;
  if (ordinal === 0) {
    makePowerup(Math.max(start + 4.3, 3.2), top + 1.1, 'mushroom');
  } else if (ordinal % 2 === 0) {
    makePowerup(start + 3.1, top + 1.12, 'mushroom');
  }
  const coinStart = ordinal === 0 ? Math.max(start + 1.3, 5.45) : start + 1.3;
  for (let index = 0; index < 5; index++) makeCoin(coinStart + index * 1.25, top + 1.22 + (index === 2 ? 0.42 : 0));
  if (ordinal > 1 && ordinal % 4 === 2) {
    makeMushroomEnemy(start + Math.min(6.4, (end - start) * 0.64), top);
  }
  if (ordinal > 0 && ordinal % 5 === 3) {
    const type = ordinal % 10 === 3 ? 'spikes' : 'gate';
    makeHazard(start + (end - start) * 0.72, top, type);
  }
  if (ordinal > 0 && ordinal % 3 === 1 && Math.random() < 0.7) {
    makePowerup(start + (end - start) * 0.78, top + 1.15, Math.random() < 0.55 ? 'shield' : 'magnet');
  }
}

function ensurePlatforms() {
  while (nextPlatformStart < player.x + 55) {
    const last = platforms[platforms.length - 1];
    const gap = 1.35 + Math.random() * 1.75;
    const start = last.end + gap;
    const top = THREE.MathUtils.clamp(last.top + (Math.random() - 0.48) * 1.25, -0.65, 1.1);
    const length = 9 + Math.random() * 3.7;
    const platform = makePlatform(start, start + length, top);
    platformOrdinal++;
    populatePlatform(platform, platformOrdinal);
    nextPlatformStart = platform.end;
  }
}

function spawnBoss() {
  ensurePlatforms();
  const platform = platforms.find(item => item.start > player.x + 12 && item.start < player.x + 54) || platforms[platforms.length - 1];
  const x = Math.min(platform.end - 1.3, Math.max(platform.start + 3.5, player.x + 27));
  makeMushroomEnemy(x, platform.top, true);
  bossSpawnedLevel = level;
}

function addBurst(x, y, color, count = 12) {
  const mat = color === 'gold' ? material.gold : color === 'blue' ? material.blue : color === 'red' ? material.red : material.mushroom;
  for (let index = 0; index < count; index++) {
    const piece = mesh(scene, geometry.sphere, mat, [x, y, (Math.random() - 0.5) * 1.2], [0.08, 0.08, 0.08], [0, 0, 0], false);
    particles.push({ mesh: piece, vx: (Math.random() - 0.5) * 5, vy: 1.5 + Math.random() * 4, life: 0.55 + Math.random() * 0.45 });
  }
}

function cleanupObjects() {
  for (const collection of [platforms, pickups, enemies, hazards, particles]) {
    for (const item of collection) scene.remove(item.group || item.mesh);
    collection.length = 0;
  }
}

function resetGame() {
  cleanupObjects();
  score = 0;
  collectedCoins = 0;
  defeatedEnemies = 0;
  bossBonus = 0;
  level = 1;
  bossSpawnedLevel = 0;
  elapsed = 0;
  speed = RUN_SPEED.start;
  cameraX = 0;
  platformOrdinal = 0;
  nextPlatformStart = 12;
  newRecord = false;
  player = { x: 0, y: 0, vy: 0, grounded: true, jumps: 0, slideTimer: 0, slashTimer: 0, slashSequence: 0, swordCharges: 0, shield: 0, magnet: 0, invulnerable: 0, platformTop: 0 };
  ninja.visible = true;
  ninja.scale.set(1, 1, 1);
  ninja.position.set(player.x, player.y, 0);
  makePlatform(-10, 12, 0);
  populatePlatform(platforms[0], 0);
  updateHud(true);
  updateBossHud();
}

function setGameState(nextState) {
  gameState = nextState;
  startPanel.hidden = nextState !== 'start';
  overPanel.hidden = nextState !== 'over';
  pausePanel.hidden = !(paused && nextState === 'play');
  pauseButton.setAttribute('aria-pressed', String(paused));
  pauseButton.textContent = paused ? 'Resume' : 'Pause';
}

function startGame() {
  initAudio();
  resetGame();
  paused = false;
  setGameState('play');
  playSound('power');
  canvas.focus({ preventScroll: true });
}

function endGame() {
  if (gameState !== 'play') return;
  gameState = 'over';
  newRecord = score > bestScore;
  if (newRecord) {
    bestScore = score;
    try {
      localStorage.setItem(BEST_KEY, String(bestScore));
    } catch (error) {
      // Local storage is optional; the run and score remain available.
    }
  }
  finalScore.textContent = String(score);
  finalCoins.textContent = String(collectedCoins);
  finalEnemies.textContent = String(defeatedEnemies);
  bestLine.textContent = newRecord ? 'NEW PERSONAL BEST' : `BEST ${bestScore}`;
  startPanel.hidden = true;
  overPanel.hidden = false;
  pausePanel.hidden = true;
  bossHud.hidden = true;
  playSound('hit');
}

function beginJump() {
  initAudio();
  if (gameState !== 'play') {
    if (gameState === 'start') startGame();
    return;
  }
  if (paused || player.jumps >= 2) return;
  player.vy = player.jumps === 0 ? JUMP_SPEED : SECOND_JUMP_SPEED;
  player.jumps++;
  player.grounded = false;
  player.slideTimer = 0;
  playSound('jump');
}

function beginSlide() {
  if (gameState !== 'play' || paused) return;
  player.slideTimer = 0.62;
  if (player.swordCharges > 0) {
    player.slashTimer = 0.42;
    player.slashSequence++;
    playSound('slash');
  }
}

function togglePause() {
  if (gameState !== 'play') return;
  paused = !paused;
  setGameState('play');
}

function absorbHit(item) {
  if (player.shield <= 0 || player.invulnerable > 0) return false;
  player.shield = 0;
  player.invulnerable = 1.1;
  item.dead = true;
  scene.remove(item.group);
  addBurst(item.x, item.y + 0.7, 'blue', 18);
  playSound('power');
  return true;
}

function landOnPlatforms(oldY) {
  if (player.vy > 0) return;
  for (const platform of platforms) {
    const overlapsX = player.x + 0.34 > platform.start && player.x - 0.34 < platform.end;
    const crossedTop = oldY >= platform.top - 0.06 && player.y <= platform.top + 0.04;
    if (overlapsX && crossedTop) {
      player.y = platform.top;
      player.vy = 0;
      player.grounded = true;
      player.jumps = 0;
      player.platformTop = platform.top;
      return;
    }
  }
}

function collectPickups() {
  for (const item of pickups) {
    if (item.got) continue;
    const distanceX = Math.abs(item.x - player.x);
    const magnetReach = item.type === 'coin' && player.magnet > 0 && distanceX < 7.5;
    const inReach = distanceX < (magnetReach ? 7.5 : 0.82) && Math.abs(item.y - (player.y + 1.08)) < (magnetReach ? 3.6 : 1.55);
    if (!inReach) continue;
    item.got = true;
    scene.remove(item.group);
    if (item.type === 'coin') {
      collectedCoins++;
      addBurst(item.x, item.y, 'gold', 5);
      playSound('coin');
    } else {
      if (item.type === 'mushroom') player.swordCharges = Math.min(12, player.swordCharges + 1);
      else if (item.type === 'shield') player.shield = 10;
      else player.magnet = 10;
      addBurst(item.x, item.y, item.type === 'shield' ? 'blue' : 'red', 14);
      playSound('power');
    }
  }
  pickups = pickups.filter(item => !item.got && item.x > player.x - 18);
}

function resolveEnemyCollisions() {
  for (const enemy of enemies) {
    if (enemy.dead) continue;
    const dx = enemy.x - player.x;
    const dy = Math.abs(enemy.y - player.y);
    const withinSlash = Math.abs(dx) < (enemy.boss ? 3.05 : 2.35) && dy < (enemy.boss ? 2.4 : 1.8);
    if (withinSlash && player.slashTimer > 0 && player.swordCharges > 0 && enemy.lastSlashSequence !== player.slashSequence) {
      enemy.lastSlashSequence = player.slashSequence;
      player.swordCharges--;
      enemy.health--;
      addBurst(enemy.x, enemy.y + 1, enemy.health <= 0 ? 'gold' : 'red', enemy.boss ? 18 : 14);
      if (enemy.health <= 0) {
        enemy.dead = true;
        scene.remove(enemy.group);
        defeatedEnemies++;
        if (enemy.boss) bossBonus += 220;
        playSound('defeat');
      } else {
        playSound('hit');
      }
    }
    const contact = Math.abs(dx) < (enemy.boss ? 1.35 : 0.74) && dy < 0.55;
    if (enemy.boss && !enemy.dead && dx > 0 && dx < 2.7 && player.y <= enemy.y + 0.25) {
      player.x = Math.min(player.x, enemy.x - 2.7);
    }
    if (contact && !enemy.dead && player.invulnerable <= 0) {
      if (!enemy.boss && player.y > enemy.y + 1.15) continue;
      if (!absorbHit(enemy)) {
        endGame();
        return;
      }
    }
  }
  enemies = enemies.filter(enemy => !enemy.dead && enemy.x > player.x - 22);
}

function resolveHazards() {
  for (const hazard of hazards) {
    if (hazard.checked || Math.abs(hazard.x - player.x) > 0.83 || Math.abs(hazard.y - player.y) > 0.48) continue;
    hazard.checked = true;
    const cleared = hazard.type === 'gate' ? player.slideTimer > 0.06 || player.y > hazard.y + 1.8 : player.y > hazard.y + 0.92;
    if (!cleared && player.invulnerable <= 0 && !absorbHit(hazard)) {
      endGame();
      return;
    }
  }
  hazards = hazards.filter(hazard => hazard.x > player.x - 16);
}

function updateBossHud() {
  const activeBoss = enemies.find(enemy => enemy.boss && !enemy.dead && enemy.x - player.x < 48);
  bossHud.hidden = !activeBoss || gameState === 'over';
  if (!activeBoss) return;
  bossName.textContent = activeBoss.kind;
  bossHealthText.textContent = `${activeBoss.health} / ${activeBoss.maxHealth}`;
  const ratio = activeBoss.health / activeBoss.maxHealth;
  bossHealthFill.style.width = `${ratio * 100}%`;
  bossHealthTrack.setAttribute('aria-valuenow', ratio.toFixed(2));
}

function updateHud(force = false) {
  if (!force && hudTimer > 0) return;
  hudScore.textContent = String(score);
  hudBest.textContent = `BEST ${Math.max(bestScore, score)}`;
  hudEnemies.textContent = String(defeatedEnemies);
  hudCoins.textContent = String(collectedCoins);
  hudLevel.textContent = `LV ${level}`;
  const powers = [`SWORD ×${player ? player.swordCharges : 0}`];
  if (player && player.shield > 0) powers.push(`SHIELD ${Math.ceil(player.shield)}s`);
  if (player && player.magnet > 0) powers.push(`MAGNET ${Math.ceil(player.magnet)}s`);
  hudPower.textContent = powers.join(' · ');
  document.body.dataset.stage = String((level - 1) % palettes.length);
  hudTimer = 0.1;
}

function updateGame(deltaTime) {
  elapsed += deltaTime;
  player.slideTimer = Math.max(0, player.slideTimer - deltaTime);
  player.slashTimer = Math.max(0, player.slashTimer - deltaTime);
  player.shield = Math.max(0, player.shield - deltaTime);
  player.magnet = Math.max(0, player.magnet - deltaTime);
  player.invulnerable = Math.max(0, player.invulnerable - deltaTime);
  const oldY = player.y;
  const activeBoss = enemies.find(enemy => enemy.boss && !enemy.dead);
  const nextX = player.x + speed * deltaTime;
  player.x = nextX;
  if (activeBoss && activeBoss.x - player.x < 2.7 && activeBoss.x > player.x) player.x = activeBoss.x - 2.7;
  player.vy -= GRAVITY * deltaTime;
  player.y += player.vy * deltaTime;
  player.grounded = false;
  landOnPlatforms(oldY);
  ensurePlatforms();
  collectPickups();
  resolveEnemyCollisions();
  resolveHazards();
  if (gameState !== 'play') return;
  if (player.y < -5) {
    endGame();
    return;
  }
  speed = Math.min(RUN_SPEED.maximum, RUN_SPEED.start + (level - 1) * RUN_SPEED.perLevel + elapsed * RUN_SPEED.perSecond);
  score = Math.floor(Math.max(0, player.x) * 4 + collectedCoins * 10 + defeatedEnemies * 50 + bossBonus);
  const nextLevel = 1 + Math.floor(score / 420);
  if (nextLevel > level) {
    level = nextLevel;
    playSound('level');
    if (level >= 3 && level % 3 === 0 && bossSpawnedLevel < level) spawnBoss();
  }
  if (level >= 3 && level % 3 === 0 && bossSpawnedLevel < level) spawnBoss();
  for (const item of pickups) {
    item.group.rotation.y += deltaTime * 1.8;
    item.group.position.y = item.y + Math.sin(elapsed * 3 + item.spin) * 0.12;
  }
  for (const enemy of enemies) {
    enemy.group.position.y = enemy.y + Math.sin(elapsed * 2.8 + enemy.x) * 0.055;
    enemy.group.rotation.z = Math.sin(elapsed * 3.4 + enemy.x) * 0.035;
  }
  for (const particle of particles) {
    particle.life -= deltaTime;
    particle.mesh.position.x += particle.vx * deltaTime;
    particle.mesh.position.y += particle.vy * deltaTime;
    particle.vy -= 8 * deltaTime;
    particle.mesh.scale.multiplyScalar(Math.max(0.94, 1 - deltaTime * 0.35));
  }
  particles = particles.filter(particle => {
    if (particle.life > 0) return true;
    scene.remove(particle.mesh);
    return false;
  });
  platforms = platforms.filter(platform => {
    if (platform.end > player.x - 18) return true;
    scene.remove(platform.group);
    return false;
  });
  cameraX += (player.x + 3.5 - cameraX) * Math.min(1, deltaTime * 3.2);
  camera.position.x = cameraX;
  keyLight.position.set(cameraX - 7, 13, 10);
  keyLight.target.position.set(cameraX + 1.5, 0, 0);
  camera.lookAt(cameraX, 3.05, 0);
  rimLight.position.set(cameraX, 3.8, 4);
  ninja.position.set(player.x, player.y, 0);
  ninja.visible = player.invulnerable <= 0 || Math.floor(elapsed * 16) % 2 === 0;
  const running = player.grounded && player.slideTimer <= 0;
  const stride = running ? Math.sin(elapsed * (9 + speed * 0.2)) * 0.58 : 0;
  scarfTail.rotation.z = running ? Math.sin(elapsed * 13) * 0.16 : player.y > 0.1 ? 0.2 : 0;
  scarfTail.rotation.y = Math.sin(elapsed * 7) * 0.08;
  for (let index = 0; index < legPivots.length; index++) legPivots[index].rotation.z = running ? stride * (index === 0 ? 1 : -1) : 0;
  ninjaBody.rotation.z = player.slideTimer > 0 ? -0.58 : player.grounded ? Math.sin(elapsed * 8) * 0.025 : -0.08;
  ninjaBody.scale.y = player.slideTimer > 0 ? 0.72 : 1;
  swordPivot.rotation.z = player.slashTimer > 0 ? -1.8 + (1 - player.slashTimer / 0.42) * 2.5 : (player.swordCharges > 0 ? Math.sin(elapsed * 4) * 0.08 : 0.1);
  updateSkyline(cameraX);
  scene.background.set(palettes[(level - 1) % palettes.length].background);
  scene.fog.color.set(palettes[(level - 1) % palettes.length].fog);
  material.emerald.emissive.set(palettes[(level - 1) % palettes.length].accent);
  updateBossHud();
  hudTimer -= deltaTime;
  updateHud(false);
}

function resizeRenderer() {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  const halfHeight = 5.35;
  const halfWidth = halfHeight * width / height;
  camera.left = -halfWidth;
  camera.right = halfWidth;
  camera.top = halfHeight;
  camera.bottom = -halfHeight;
  camera.updateProjectionMatrix();
}

function frame(now) {
  const deltaTime = Math.min(0.04, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  if (gameState === 'play' && !paused) updateGame(deltaTime);
  else {
    camera.position.x = cameraX;
    camera.lookAt(cameraX, 3.05, 0);
    updateSkyline(cameraX);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

runButton.addEventListener('click', startGame);
retryButton.addEventListener('click', startGame);
resumeButton.addEventListener('click', togglePause);
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', () => {
  muted = !muted;
  soundButton.textContent = muted ? 'Sound off' : 'Sound on';
  soundButton.setAttribute('aria-pressed', String(muted));
  if (!muted) initAudio();
});
fullscreenButton.addEventListener('click', async () => {
  try {
    if (!document.fullscreenElement) await document.getElementById('game').requestFullscreen();
    else await document.exitFullscreen();
  } catch (error) {
    fullscreenButton.textContent = 'Fullscreen unavailable';
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  resizeRenderer();
});
for (const button of actionButtons) {
  button.addEventListener('click', () => button.dataset.action === 'jump' ? beginJump() : beginSlide());
}
canvas.addEventListener('pointerdown', event => {
  pointerStart = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
});
canvas.addEventListener('pointerup', event => {
  if (!pointerStart) return;
  const deltaY = event.clientY - pointerStart.y;
  if (deltaY > 24) beginSlide();
  else beginJump();
  pointerStart = null;
  event.preventDefault();
});
canvas.addEventListener('pointercancel', () => { pointerStart = null; });
window.addEventListener('keydown', event => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'w'].includes(key)) {
    event.preventDefault();
    beginJump();
  } else if (['arrowdown', 's', 'x'].includes(key)) {
    event.preventDefault();
    beginSlide();
  } else if (key === 'p' || key === 'escape') {
    event.preventDefault();
    togglePause();
  } else if (key === 'm') {
    soundButton.click();
  } else if (key === 'f') {
    fullscreenButton.click();
  }
});
window.addEventListener('resize', resizeRenderer);
if ('ResizeObserver' in window) new ResizeObserver(resizeRenderer).observe(document.getElementById('game'));

resizeRenderer();
resetGame();
updateSkyline(0);
requestAnimationFrame(frame);
