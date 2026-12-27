import * as THREE from 'three';

const canvas = document.querySelector('#scene');
const loading = document.querySelector('#loading');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: innerWidth > 700, alpha: true, powerPreference: 'high-performance' });
} catch {
  document.querySelector('#error').hidden = false;
  loading.remove();
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.35 : 1.65));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, .1, 100);
camera.position.set(0, 1.1, 7.4);
camera.lookAt(0, -.05, 0);
scene.add(new THREE.AmbientLight(0xffb0c1, .7));
const key = new THREE.PointLight(0xff174b, 38, 12);
key.position.set(1, 2, 3);
scene.add(key);
const rim = new THREE.PointLight(0x8e315f, 20, 10);
rim.position.set(-3, 1, -2);
scene.add(rim);
const fill = new THREE.PointLight(0xffb1c2, 12, 9);
fill.position.set(-2, -1, 3);
scene.add(fill);

const root = new THREE.Group();
scene.add(root);
const rose = new THREE.Group();
root.add(rose);
const stemMat = new THREE.MeshStandardMaterial({ color: 0x153624, roughness: .7, metalness: .08 });
function tube(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, radius, 7, false), material);
  rose.add(mesh);
  return mesh;
}
tube([[0, -.2, 0], [.02, -.7, 0], [-.04, -1.2, .03], [.02, -1.75, .04]], .035, stemMat);
function leaf(x, y, z, angle) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.z = angle;
  const geometry = new THREE.SphereGeometry(1, 20, 12);
  geometry.scale(.35, .1, .055);
  group.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x21462e, roughness: .65 })));
  rose.add(group);
}
leaf(-.02, -.75, 0, -.55);
leaf(.01, -1.15, 0, .52);

const bloom = new THREE.Group();
bloom.position.set(0, .12, 0);
rose.add(bloom);
const petalColors = [0xff3c68, 0xd90a3b, 0xb60534];
const petalMaterials = petalColors.map((color, index) => new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(color).multiplyScalar(.25),
  roughness: .4,
  metalness: .1,
  clearcoat: .7,
  clearcoatRoughness: .25,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: .075,
  depthWrite: false,
  emissive: index === 0 ? 0x28000c : 0x160008,
  emissiveIntensity: index === 0 ? .36 : .25
}));

function makePetal(length, width) {
  const vertices = [];
  const indices = [];
  const rows = 22;
  const columns = 16;
  for (let row = 0; row <= rows; row++) {
    const u = row / rows;
    for (let column = 0; column <= columns; column++) {
      const v = column / columns * 2 - 1;
      const profile = Math.pow(Math.sin(Math.PI * (.035 + .46 * u)), .84);
      const w = width * profile * (1 + .08 * Math.cos(v * Math.PI));
      const x = v * w * .5;
      const y = length * u - .11 * Math.abs(v) * u;
      const z = .18 * Math.sin(Math.PI * u) - .12 * v * v * Math.sin(Math.PI * u) - .03 * u;
      vertices.push(x, y, z);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const petalParticleMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    attribute float aSize;
    attribute float aAlpha;
    attribute float aSeed;
    attribute vec3 aColor;
    uniform float uTime;
    varying float vAlpha;
    varying float vSeed;
    varying vec3 vColor;
    void main() {
      vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * viewPosition;
      gl_PointSize = aSize * (225.0 / -viewPosition.z);
      vAlpha = aAlpha;
      vSeed = aSeed;
      vColor = aColor;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying float vAlpha;
    varying float vSeed;
    varying vec3 vColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float r2 = dot(p, p);
      float halo = exp(-r2 * 22.0);
      float core = smoothstep(0.16, 0.0, sqrt(r2));
      float pulse = 0.78 + 0.22 * sin(uTime * 2.6 + vSeed * 18.0);
      float alpha = vAlpha * (halo * 0.58 + core * 0.88) * pulse;
      if (alpha < 0.015) discard;
      gl_FragColor = vec4(vColor, alpha);
    }
  `
});

function makePetalParticles(length, width, count, layer) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const seeds = new Float32Array(count);
  const palette = layer === 0
    ? [new THREE.Color(0xff174a), new THREE.Color(0xff536f), new THREE.Color(0xffa4af)]
    : layer === 1
      ? [new THREE.Color(0xd90735), new THREE.Color(0xff244d), new THREE.Color(0xff7890)]
      : [new THREE.Color(0x9c062d), new THREE.Color(0xe91440), new THREE.Color(0xff526d)];
  for (let i = 0; i < count; i++) {
    // Keep an airy edge and a denser, glowing heart rather than a dotted mesh grid.
    const u = .055 + Math.random() * .91;
    const v = (Math.random() * 2 - 1) * (Math.random() < .18 ? .98 : .82);
    const profile = Math.pow(Math.sin(Math.PI * (.035 + .46 * u)), .84);
    const w = width * profile * (1 + .08 * Math.cos(v * Math.PI));
    const offset = i * 3;
    positions[offset] = v * w * .5;
    positions[offset + 1] = length * u - .11 * Math.abs(v) * u;
    positions[offset + 2] = .18 * Math.sin(Math.PI * u) - .12 * v * v * Math.sin(Math.PI * u) - .03 * u + (Math.random() - .5) * .075;
    const color = palette[Math.floor(Math.random() * palette.length)].clone();
    color.multiplyScalar(.72 + Math.random() * .6);
    colors[offset] = color.r;
    colors[offset + 1] = color.g;
    colors[offset + 2] = color.b;
    sizes[i] = .045 + Math.random() * .095;
    alphas[i] = .28 + Math.random() * .64;
    seeds[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

const petals = [];
const layers = [
  { count: 8, length: .68, width: .43, angle: .34, radius: .015, color: 0 },
  { count: 10, length: .93, width: .57, angle: .55, radius: .035, color: 1 },
  { count: 12, length: 1.12, width: .68, angle: .76, radius: .055, color: 2 }
];
for (let layer = 0; layer < layers.length; layer++) {
  const config = layers[layer];
  for (let i = 0; i < config.count; i++) {
    const angle = i / config.count * Math.PI * 2 + layer * .31;
    const group = new THREE.Group();
    group.rotation.y = angle;
    group.position.set(Math.sin(angle) * config.radius, .035 - layer * .025, Math.cos(angle) * config.radius);
    const geometry = makePetal(config.length, config.width);
    const petal = new THREE.Mesh(geometry, petalMaterials[config.color]);
    const sparkles = new THREE.Points(makePetalParticles(config.length, config.width, innerWidth < 700 ? 190 : 275, layer), petalParticleMaterial);
    const surface = new THREE.Group();
    surface.rotation.x = .02;
    surface.add(petal, sparkles);
    group.add(surface);
    group.userData = { surface, open: config.angle, delay: layer * .22 };
    bloom.add(group);
    petals.push(group);
  }
}

const heart = new THREE.Mesh(
  new THREE.SphereGeometry(.12, 12, 8),
  new THREE.MeshBasicMaterial({ color: 0xff3155, transparent: true, opacity: .42, blending: THREE.AdditiveBlending })
);
heart.scale.set(1, .75, .8);
heart.position.y = .12;
bloom.add(heart);

// Fine holographic traces stay within the bloom instead of orbiting around it.
for (let ring = 0; ring < 3; ring++) {
  const points = [];
  const radius = .28 + ring * .16;
  for (let step = 0; step <= 120; step++) {
    const angle = step / 120 * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, .12 + Math.sin(angle) * .1, Math.sin(angle) * radius));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0xff6d8d, transparent: true, opacity: .035, blending: THREE.AdditiveBlending })
  );
  line.rotation.x = .35 + ring * .24;
  line.rotation.z = (ring - 1) * .16;
  bloom.add(line);
}

const count = innerWidth < 700 ? 560 : 900;
const positions = new Float32Array(count * 3);
const seeds = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 1.05 + Math.random() * 2.6;
  positions[i * 3] = Math.cos(angle) * radius;
  positions[i * 3 + 1] = (Math.random() - .5) * 4.3;
  positions[i * 3 + 2] = Math.sin(angle) * radius;
  seeds[i * 3] = Math.random() * 8;
  seeds[i * 3 + 1] = Math.random() * 6;
  seeds[i * 3 + 2] = .45 + Math.random() * .85;
}
const particleGeometry = new THREE.BufferGeometry();
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
const particles = new THREE.Points(particleGeometry, new THREE.PointsMaterial({
  color: 0xff8099,
  size: .014,
  transparent: true,
  opacity: .58,
  blending: THREE.AdditiveBlending,
  depthWrite: false
}));
scene.add(particles);

let dragging = false;
let lastX = 0;
let lastY = 0;
let targetRotY = 0;
let targetRotX = 0;
let paused = false;
canvas.addEventListener('pointerdown', event => {
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!dragging) return;
  targetRotY += (event.clientX - lastX) * .009;
  targetRotX += (event.clientY - lastY) * .005;
  targetRotX = THREE.MathUtils.clamp(targetRotX, -.4, .4);
  lastX = event.clientX;
  lastY = event.clientY;
});
canvas.addEventListener('pointerup', () => dragging = false);
canvas.addEventListener('pointercancel', () => dragging = false);
document.querySelector('#soundless').addEventListener('click', event => {
  paused = !paused;
  event.currentTarget.querySelector('span').textContent = paused ? '▶' : 'Ⅱ';
  event.currentTarget.setAttribute('aria-label', paused ? 'Возобновить движение' : 'Приостановить движение');
});

const clock = new THREE.Clock();
let elapsed = 0;
function resize() {
  const width = innerWidth;
  const height = innerHeight;
  camera.aspect = width / height;
  camera.position.z = width < 700 ? 8.15 : 7.4;
  camera.position.y = 1.1;
  camera.lookAt(0, -.05, 0);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, width < 700 ? 1.35 : 1.65));
  renderer.setSize(width, height, false);
}
addEventListener('resize', resize, { passive: true });

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), .04);
  if (!paused) elapsed += dt;
  const time = elapsed;
  petalParticleMaterial.uniforms.uTime.value = time;
  root.position.x = 0;
  root.position.y = -.16 + Math.sin(time * .62) * .035;
  root.rotation.y += (targetRotY + time * .1 - root.rotation.y) * .035;
  root.rotation.x += (targetRotX + Math.sin(time * .3) * .035 - root.rotation.x) * .035;
  for (const group of petals) {
    const progress = THREE.MathUtils.clamp((time - group.userData.delay) / 2.7, 0, 1);
    const smooth = progress * progress * (3 - 2 * progress);
    group.userData.surface.rotation.x = THREE.MathUtils.damp(group.userData.surface.rotation.x, group.userData.open * smooth, 2.1, dt);
  }
  bloom.rotation.y = Math.sin(time * .35) * .055;
  petalMaterials[0].emissiveIntensity = .28 + Math.sin(time * 1.6) * .06;
  particles.rotation.y = time * .012;
  const attribute = particleGeometry.attributes.position;
  for (let i = 0; i < count; i++) {
    const offset = i * 3;
    attribute.array[offset + 1] += dt * (.06 + seeds[offset + 2] * .1);
    if (attribute.array[offset + 1] > 2.3) attribute.array[offset + 1] = -2.3;
    attribute.array[offset] += Math.sin(time + seeds[offset]) * .0005;
  }
  attribute.needsUpdate = true;
  renderer.render(scene, camera);
  if (time > 3.2) loading.classList.add('done');
}
animate();
