// The 3D tour. Scrolling moves the camera along a path through the house, dragging looks around.
// The house is a real 3D model (house.glb) with its light already worked out and stored in pictures.
import * as THREE from "/vendor/three/build/three.module.js";
import { GLTFLoader } from "/vendor/three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "/vendor/three/addons/loaders/DRACOLoader.js";

const { byId, make } = Site;
const home = PROPERTIES.find((item) => item.id === new URLSearchParams(location.search).get("id") && item.tour) || PROPERTIES.find((item) => item.tour);
const FOLDER = home.tour;
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = window.matchMedia("(pointer: coarse)").matches;

// ---------- The rooms ----------
// links: buttons that float in the room, with their place in metres (east, north, height).
// The first one is the next room, so it always stays on the screen.
const ROOMS = [
  { id: "entrance", name: "Entrance hall", links: [["living", 6.0, 3.9, 1.35], ["corridor", 9.0, 5.55, 1.5]] },
  { id: "living", name: "Living room", links: [["dining", 2.9, 6.9, 1.35], ["kitchen", 6.2, 7.3, 1.45], ["entrance", 6.0, 3.0, 1.35]] },
  { id: "dining", name: "Dining area", links: [["kitchen", 6.6, 9.9, 1.35], ["living", 2.6, 5.2, 1.3], ["garden", 2.5, 11, 1.55]] },
  { id: "kitchen", name: "Kitchen", links: [["corridor", 6.2, 4.6, 1.4], ["dining", 3.2, 9.0, 1.35], ["living", 4.4, 5.0, 1.3]] },
  { id: "corridor", name: "Hallway", links: [["bathroom", 10.35, 6.15, 1.45], ["bedroom", 10.62, 5.05, 1.45], ["bedroom2", 14.72, 6.15, 1.45], ["entrance", 8.6, 4.6, 1.4]] },
  { id: "bathroom", name: "Family bathroom", links: [["corridor", 10.35, 6.0, 1.4]] },
  { id: "bedroom", name: "Main bedroom", links: [["ensuite", 13.0, 3.95, 1.4], ["corridor", 10.62, 5.0, 1.45]] },
  { id: "ensuite", name: "En-suite bathroom", links: [["bedroom2", 14.65, 5.0, 1.45], ["bedroom", 13.0, 3.95, 1.4]] },
  { id: "bedroom2", name: "Second bedroom", links: [["garden", 14.7, 11.0, 1.45], ["corridor", 14.72, 6.2, 1.45]] },
  { id: "garden", name: "Garden", links: [["bedroom2", 14.7, 11.2, 1.5], ["dining", 2.5, 11.2, 1.6]] },
];
const roomIndex = Object.fromEntries(ROOMS.map((room, i) => [room.id, i]));

// ---------- The walk: where you stand, what you look at, which room it is ----------
const EYE = 1.55;
const WALK = [
  [7.5, 0.55, 7.0, 5.5, 1.35, "entrance", true], [7.45, 2.4, 5.4, 5.2, 1.35, "entrance"], [6.35, 3.9, 2.2, 3.4, 1.15, "living"],
  [5.15, 4.5, 1.0, 2.3, 0.95, "living", true], [4.9, 5.25, 1.4, 4.1, 1.05, "living"], [4.75, 6.1, 1.9, 8.6, 1.0, "dining"],
  [4.45, 6.9, 1.6, 9.6, 0.95, "dining", true], [4.35, 7.7, 4.6, 11, 1.15, "dining"], [4.35, 8.1, 8.2, 9.5, 1.05, "kitchen", true],
  [4.55, 9.75, 8.4, 7.9, 1.1, "kitchen"], [4.6, 8.2, 6.0, 5.4, 1.3, "kitchen"], [5.1, 6.0, 7.6, 4.6, 1.35, "corridor"], [6.0, 4.75, 9.6, 5.3, 1.4, "corridor"],
  [7.9, 5.1, 12, 5.65, 1.4, "corridor"], [9.2, 5.6, 16, 5.6, 1.25, "corridor", true], [9.95, 5.6, 10.7, 8, 1.3, "corridor"],
  [10.35, 6.3, 10.5, 10.5, 1.15, "bathroom"], [10.4, 6.85, 10.35, 10.6, 1.0, "bathroom", true], [10.4, 6.25, 10.8, 10, 1.2, "bathroom"],
  [10.5, 5.65, 12.6, 4.6, 1.25, "corridor"], [10.65, 5.05, 11.4, 1.5, 1.1, "bedroom"], [11.75, 4.3, 9.7, 1.7, 0.85, "bedroom", true],
  [12.1, 3.98, 13.6, 3.5, 1.2, "bedroom"], [12.95, 3.95, 15.2, 2.0, 1.1, "ensuite"], [13.5, 4.25, 15.0, 0.9, 0.95, "ensuite", true],
  [14.2, 4.3, 15.6, 5.2, 1.3, "ensuite"], [14.65, 5.1, 14.7, 8, 1.3, "corridor"], [14.72, 6.1, 13.8, 9.6, 1.1, "bedroom2"],
  [14.75, 6.85, 13.0, 9.3, 0.85, "bedroom2", true], [14.6, 8.3, 14.4, 12.5, 1.2, "bedroom2"], [14.65, 10.3, 13.2, 16, 1.0, "bedroom2"],
  [14.6, 11.5, 10, 18, 0.7, "garden"], [12.3, 12.4, 5.2, 19, 0.35, "garden", true], [10.6, 13.9, 5.5, 18.5, 0.2, "garden"], [10.5, 16.4, 5, 17, 0.4, "garden"], [10.45, 19.6, 6.6, 11.5, 1.1, "garden"], [11.2, 21.3, 7.0, 11, 1.5, "garden"],
];
const toWorld = (east, north, up) => new THREE.Vector3(east, up, -north);
const curve = new THREE.CatmullRomCurve3(WALK.map(([x, y]) => toWorld(x, y, EYE)), false, "centripetal");
const angles = WALK.map(([x, y, lx, ly, lz]) => {
  const d = toWorld(lx, ly, lz).sub(toWorld(x, y, EYE));
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
});
for (let i = 1; i < angles.length; i++) { // always turn the short way round
  while (angles[i].yaw - angles[i - 1].yaw > Math.PI) angles[i].yaw -= 2 * Math.PI;
  while (angles[i].yaw - angles[i - 1].yaw < -Math.PI) angles[i].yaw += 2 * Math.PI;
}
// Turning on the spot also needs some scrolling, not only walking.
const marks = [0];
for (let i = 1; i < WALK.length; i++) {
  const walked = Math.hypot(WALK[i][0] - WALK[i - 1][0], WALK[i][1] - WALK[i - 1][1]);
  marks.push(marks[i - 1] + walked + Math.abs(angles[i].yaw - angles[i - 1].yaw) * 0.9);
}
const LENGTH = marks.at(-1);
const PIXELS_PER_METRE = 230;
const stopOf = (roomId) => marks[WALK.findIndex((step) => step[5] === roomId && step[6])];

function smooth(values, i, t) { // soft curve through four neighbouring values
  const at = (k) => values(Math.min(Math.max(k, 0), WALK.length - 1));
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
}
function placeAt(distance) {
  const d = Math.min(Math.max(distance, 0), LENGTH);
  let i = 0;
  while (i < marks.length - 2 && d > marks[i + 1]) i++;
  const t = (d - marks[i]) / (marks[i + 1] - marks[i]);
  return { i, t, yaw: smooth((k) => angles[k].yaw, i, t), pitch: smooth((k) => angles[k].pitch, i, t), room: WALK[t < 0.5 ? i : i + 1][5], point: curve.getPoint((i + t) / (WALK.length - 1)) };
}

// ---------- Page parts ----------
const canvas = byId("view");
const problem = byId("problem");
const loading = byId("loading");
const roomButton = byId("room-button");
const roomList = byId("room-list");
const exitUrl = Site.homeUrl(home);
byId("tour-title").textContent = home.title;
document.title = `3D tour of ${home.title} | Elite Estates`;
byId("exit").href = exitUrl;

function showProblem(text) {
  running = false;
  byId("problem-text").textContent = text;
  problem.hidden = false;
  byId("show-pictures").focus();
}
byId("retry").addEventListener("click", () => location.reload());
byId("show-pictures").addEventListener("click", showPictures);
function showPictures() {
  running = false;
  document.body.classList.add("showing-pictures");
  document.body.style.height = "";
  byId("tour").querySelectorAll("canvas, .fade, .hotspots, .tour-hint, .tour-bottom, .tour-cover").forEach((part) => { part.hidden = true; });
  if (!byId("picture-list").children.length) {
    byId("picture-list").append(...ROOMS.map((room) => {
      const item = make("li");
      const image = make("img");
      image.width = 960; image.height = 566; image.loading = "lazy";
      image.src = `${FOLDER}/pictures/${room.id}.webp`;
      image.alt = `Picture of the 3D model: ${room.name.toLowerCase()}`;
      item.append(image, make("h2", "", room.name));
      return item;
    }));
  }
  byId("pictures").hidden = false;
  window.scrollTo(0, 0);
  byId("pictures-title").focus();
}

// Enquiry form, always within reach
const enquiry = byId("enquiry");
const contactForm = setupContactForm(byId("contact-form"));
byId("enquire").addEventListener("click", () => {
  contactForm.prefill("buying", `I'd like to know more about ${home.title} in ${home.area}.`);
  enquiry.showModal();
  document.documentElement.style.overflow = "hidden";
});
byId("enquiry-close").addEventListener("click", () => enquiry.close());
enquiry.addEventListener("click", (event) => { if (event.target === enquiry) enquiry.close(); });
enquiry.addEventListener("close", () => { document.documentElement.style.overflow = ""; });

// ---------- Movement ----------
let running = false;
let position = 0;            // how far along the walk the camera is now
let look = { yaw: 0, pitch: 0 }, lookGoal = { yaw: 0, pitch: 0 };
let dirty = true;
let glide = null;            // a room jump in progress
const track = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
const goal = () => (window.scrollY / track()) * LENGTH;
const scrollToDistance = (d) => window.scrollTo(0, (d / LENGTH) * track());

function goTo(roomId) {
  closeRooms();
  hideHint();
  lookGoal = { yaw: 0, pitch: 0 };
  const from = goal(), to = stopOf(roomId);
  const far = Math.abs(roomIndex[roomId] - roomIndex[currentRoom]) > 1;
  clearTimeout(goTo.timer);
  glide = null; // a new choice always replaces the walk in progress
  if (far || still) { // a long way: fade out and in, instead of rushing through walls and doors
    byId("fade").classList.add("on");
    goTo.timer = setTimeout(() => {
      scrollToDistance(to);
      position = to;
      look = { yaw: 0, pitch: 0 };
      dirty = true;
      setTimeout(() => byId("fade").classList.remove("on"), 60);
    }, still ? 0 : 300);
  } else {
    byId("fade").classList.remove("on");
    glide = { from, to, start: performance.now(), time: Math.min(4200, Math.max(1100, Math.abs(to - from) * 420)) };
  }
  canvas.focus({ preventScroll: true });
}
for (const type of ["wheel", "touchstart", "keydown"]) window.addEventListener(type, () => { glide = null; }, { passive: true });
window.addEventListener("scroll", () => { dirty = true; if (!glide && window.scrollY > 40) hideHint(); }, { passive: true });

// Drag with a mouse, or slide sideways with a finger, to look around.
let drag = null;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  closeRooms();
  drag = { x: event.clientX, y: event.clientY, yaw: lookGoal.yaw, pitch: lookGoal.pitch };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("dragging");
});
canvas.addEventListener("pointermove", (event) => {
  if (!drag) return;
  const speed = 0.0042 * (event.pointerType === "touch" ? 1.35 : 1);
  lookGoal.yaw = Math.max(-Math.PI, Math.min(Math.PI, drag.yaw + (event.clientX - drag.x) * speed));
  lookGoal.pitch = Math.max(-0.9, Math.min(0.9, drag.pitch + (event.clientY - drag.y) * speed));
  dirty = true;
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(type, () => { drag = null; canvas.classList.remove("dragging"); });
canvas.addEventListener("keydown", (event) => {
  const turn = { ArrowLeft: 0.22, ArrowRight: -0.22 }[event.key];
  if (!turn) return;
  event.preventDefault();
  lookGoal.yaw = Math.max(-Math.PI, Math.min(Math.PI, lookGoal.yaw + turn));
  dirty = true;
});

// ---------- Room menu, hotspots and progress ----------
let currentRoom = "entrance";
let roomSince = 0;
const visited = new Set();
const menuItems = ROOMS.map((room) => {
  const item = make("li");
  const button = make("button", "", room.name);
  button.type = "button";
  button.addEventListener("click", () => goTo(room.id));
  item.append(button);
  roomList.append(item);
  return button;
});
function closeRooms(refocus = false) {
  if (roomList.hidden) return;
  roomList.hidden = true;
  roomButton.setAttribute("aria-expanded", "false");
  if (refocus) roomButton.focus();
}
roomButton.addEventListener("click", () => {
  roomList.hidden = !roomList.hidden;
  roomButton.setAttribute("aria-expanded", String(!roomList.hidden));
});
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeRooms(true); });

let spots = [];
function setRoom(roomId, now) {
  currentRoom = roomId;
  roomSince = now;
  const room = ROOMS[roomIndex[roomId]];
  byId("room-name").textContent = room.name;
  menuItems.forEach((button, i) => (ROOMS[i].id === roomId ? button.setAttribute("aria-current", "true") : button.removeAttribute("aria-current")));
  spots = room.links.map(([to, ...at]) => {
    const button = make("button", "hotspot", ROOMS[roomIndex[to]].name);
    button.type = "button";
    button.setAttribute("aria-label", `Go to: ${ROOMS[roomIndex[to]].name}`);
    button.addEventListener("click", () => goTo(to));
    return { button, at: toWorld(...at) };
  });
  byId("hotspots").replaceChildren(...spots.map((spot) => spot.button));
}
function markVisited(roomId) {
  if (visited.has(roomId)) return;
  visited.add(roomId);
  menuItems[roomIndex[roomId]].append(make("small", "", "Seen"));
  const all = visited.size === ROOMS.length;
  byId("progress-text").textContent = all ? "You’ve seen the whole home" : `${visited.size} of ${ROOMS.length} rooms explored`;
  byId("progress-fill").style.transform = `scaleX(${visited.size / ROOMS.length})`;
  byId("progress-track").setAttribute("aria-valuemax", ROOMS.length);
  byId("progress-track").setAttribute("aria-valuenow", visited.size);
}
const spotPoint = new THREE.Vector3();
function placeSpots() {
  const w = window.innerWidth, h = window.innerHeight, used = [];
  for (const [index, { button, at }] of spots.entries()) {
    spotPoint.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const depth = -spotPoint.z;
    spotPoint.applyMatrix4(camera.projectionMatrix);
    const half = button.offsetWidth / 2 || 60;
    let x = (spotPoint.x * 0.5 + 0.5) * w, y = (0.5 - spotPoint.y * 0.5) * h;
    let visible = depth > 0.7 && x > half * 0.4 && x < w - half * 0.4 && y > 90 && y < h - 100;
    if (index === 0 && !visible) { // out of view: wait at the side you would turn to
      x = spotPoint.x * Math.sign(depth) < 0 ? 0 : w;
      y = h * 0.5;
      visible = true;
    }
    x = Math.min(Math.max(x, half + 10), w - half - 10);
    for (const other of used) if (visible && Math.abs(other.x - x) < other.half + half + 6 && Math.abs(other.y - y) < 50) y = other.y + 52;
    if (visible) used.push({ x, y, half });
    button.style.visibility = visible ? "visible" : "hidden";
    button.style.transform = `translate(${Math.round(x - half)}px, ${Math.round(y - 22)}px)`;
  }
}
const hint = byId("hint");
hint.textContent = touch ? "Swipe up to walk. Slide sideways to look around." : "Scroll to walk. Drag to look around.";
function hideHint() { hint.hidden = true; }

// ---------- 3D scene ----------
let renderer, camera, scene;
const quality = { levels: [], level: 0, time: 0, frames: 0, before: 0, from: 0, raised: false, settled: false };

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = camera.aspect > 1.2 ? 62 : camera.aspect > 0.8 ? 68 : 76; // wider view on upright phones
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(quality.levels[quality.level]);
  renderer.setSize(w, h, false);
  dirty = true;
}
// If the device struggles, draw fewer pixels. Movement stays smooth and only sharpness drops.
function watchSpeed(ms) {
  if (ms > 1500 || performance.now() < quality.from) return; // in the background, or still settling in after loading
  quality.frames++;
  quality.time += ms;
  if (quality.frames < 40 && quality.time < 2500) return; // very slow devices get help sooner
  const average = quality.time / quality.frames;
  quality.frames = quality.time = 0;
  if (quality.settled) return;
  if (average < 22 && quality.level > 0) { // plenty of power left, so try sharper again
    quality.level--;
    quality.raised = true;
    quality.before = 0;
    return resize();
  }
  if (average < 40) return; // 25 pictures a second or more is fine
  if (quality.before && average > quality.before * 0.9) { // fewer pixels did not help, so go back to sharp
    quality.level--;
    quality.settled = true;
    resize();
  } else if (quality.level < quality.levels.length - 1) {
    quality.before = average;
    quality.level++;
    quality.settled = quality.raised; // sharper was too much, so stay here
    resize();
  }
}

// Mirrors: each one shows a picture of its own room, taken inside the 3D model.
// Rooms are boxes [west, east, south, north], "from" is where the picture is taken.
const MIRRORS = [
  { zone: "A", box: [6, 9, 0, 6.2], from: [7.9, 2.4] },
  { zone: "D", box: [9.06, 11.94, 6.26, 11], from: [10.2, 8.2] },
  { zone: "D", box: [13.06, 16, 0, 4.94], from: [14.9, 2.9] },
];
function addMirrors(meshes) {
  for (const { zone, box, from } of MIRRORS) {
    const source = meshes.find((mesh) => mesh.userData.zone === zone);
    if (!source) continue;
    const place = toWorld(from[0], from[1], 1.5);
    const target = new THREE.WebGLCubeRenderTarget(touch ? 384 : 768, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cube = new THREE.CubeCamera(0.05, 60, target);
    cube.position.copy(place);
    cube.update(renderer, scene);
    const mirror = new THREE.Mesh(source.geometry, new THREE.ShaderMaterial({
      uniforms: { room: { value: target.texture }, place: { value: place }, low: { value: toWorld(box[0], box[3], 0) }, high: { value: toWorld(box[1], box[2], 2.8) } },
      vertexShader: "varying vec3 vAt; varying vec3 vNormalW; void main() { vec4 at = modelMatrix * vec4( position, 1.0 ); vAt = at.xyz; vNormalW = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * at; }",
      fragmentShader: `uniform samplerCube room; uniform vec3 place; uniform vec3 low; uniform vec3 high; varying vec3 vAt; varying vec3 vNormalW;
        void main() {
          if ( vAt.x < low.x - 0.1 || vAt.x > high.x + 0.1 ) discard;
          vec3 ray = reflect( normalize( vAt - cameraPosition ), normalize( vNormalW ) );
          vec3 far = max( ( high - vAt ) / ray, ( low - vAt ) / ray );
          vec3 seen = vAt + ray * min( min( far.x, far.y ), far.z ) - place;
          gl_FragColor = vec4( textureCube( room, seen ).rgb * 0.92, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    mirror.matrixAutoUpdate = false;
    source.parent.add(mirror);
    mirror.matrix.copy(source.matrix);
    source.visible = false;
  }
}

const LIGHT_RANGE = { A: 2, B: 2, C: 2, D: 2, E: 4, V: 4 }; // must match 4_bake_and_export.py
function prepare(model, lightMaps) {
  const cache = new Map();
  prepare.mirrors = [];
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    let node = mesh;
    while (node && !/^light_[A-Z]/.test(node.name)) node = node.parent;
    const zone = node ? node.name[6] : "N";
    mesh.matrixAutoUpdate = false;
    const key = zone + mesh.material.name;
    if (mesh.material.name === "mirror") { mesh.userData.zone = zone; prepare.mirrors.push(mesh); }
    if (!cache.has(key)) cache.set(key, makeMaterial(mesh.material, zone, lightMaps));
    mesh.material = cache.get(key);
    if (mesh.material.transparent) mesh.renderOrder = 2;
  });
  return [...cache.entries()];
}
function makeMaterial(source, zone, lightMaps) {
  const material = source.clone();
  if (material.map) material.map.anisotropy = 4;
  if (/^(leaf|fern)/.test(material.name)) Object.assign(material, { alphaTest: 0.5, transparent: false, depthWrite: true, side: THREE.DoubleSide });
  if (zone === "N") return material;
  const strength = (LIGHT_RANGE[zone] * Math.PI).toFixed(4);
  if (lightMaps[zone]) material.lightMap = lightMaps[zone];
  material.vertexColors = zone === "V";
  // Use the stored light instead of live lamps, and keep reflections weaker in dark corners.
  material.onBeforeCompile = (shader) => {
    const stored = zone === "V" ? "vec3 storedLight = vColor.rgb;" : "vec3 storedLight = texture2D( lightMap, vLightMapUv ).rgb;";
    const chunk = THREE.ShaderChunk.lights_fragment_maps
      .replace("irradiance += getIBLIrradiance( geometryNormal );", "")
      .replace("vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;", "vec3 lightMapIrradiance = vec3( 0.0 );")
      .replace("radiance += iblRadiance;", "radiance += iblRadiance * clamp( dot( storedLight, vec3( 0.5 ) ) + 0.12, 0.0, 1.0 );");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <color_fragment>", "")
      .replace("#include <lights_fragment_maps>", `${stored}\nstoredLight *= storedLight;\nirradiance += storedLight * ${strength};\n${chunk}`);
  };
  material.customProgramCacheKey = () => "stored-light-" + (zone === "V" ? "V" : strength);
  return material;
}
// Photographs the model from inside one spot so shiny surfaces reflect the real room.
function reflectionsFrom(point) {
  const target = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const cube = new THREE.CubeCamera(0.1, 60, target);
  cube.position.copy(point);
  scene.add(cube);
  cube.update(renderer, scene);
  scene.remove(cube);
  const maker = new THREE.PMREMGenerator(renderer);
  const result = maker.fromCubemap(target.texture).texture;
  maker.dispose();
  target.dispose();
  return result;
}

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  const ms = now - (frame.last || now);
  frame.last = now;
  if (document.hidden) return;
  if (glide) {
    const t = Math.min(1, (now - glide.start) / glide.time);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    scrollToDistance(glide.from + (glide.to - glide.from) * eased);
    if (t === 1) glide = null;
  }
  const wanted = goal(), before = position, follow = still ? 1 : 1 - Math.exp(-ms / 190), turn = still ? 1 : 1 - Math.exp(-ms / 90);
  position += (wanted - position) * follow;
  if (Math.abs(wanted - position) < 0.0008) position = wanted;
  const moved = Math.abs(position - before);
  if (moved && !drag) { // walking on gently turns your head back to the path
    const back = Math.exp(-moved * 0.75);
    lookGoal.yaw *= back; lookGoal.pitch *= back;
  }
  look.yaw += (lookGoal.yaw - look.yaw) * turn;
  look.pitch += (lookGoal.pitch - look.pitch) * turn;
  const turning = Math.abs(lookGoal.yaw - look.yaw) + Math.abs(lookGoal.pitch - look.pitch) > 0.0004;
  const place = placeAt(position);
  if (place.room !== currentRoom) { setRoom(place.room, now); dirty = true; }
  if (!visited.has(currentRoom) && now - roomSince > 700 && !loading.dataset.busy) markVisited(currentRoom);
  if (!moved && !turning && !dirty) { quality.frames = quality.time = 0; return; } // nothing changed, so save battery
  dirty = false;
  camera.position.copy(place.point);
  camera.rotation.set(Math.max(-1.3, Math.min(1.3, place.pitch + look.pitch)), place.yaw + look.yaw, 0, "YXZ");
  camera.updateMatrixWorld();
  renderer.render(scene, camera);
  placeSpots();
  watchSpeed(ms);
}

async function download(url, onBytes) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  const reader = response.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    onBytes(value.length);
  }
  return new Blob(parts);
}

async function start() {
  loading.dataset.busy = "yes";
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch {
    loading.hidden = true;
    return showProblem("This device or browser can’t show 3D. You can still see pictures of every room.");
  }
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    showProblem("Your device stopped the 3D view, usually because it ran low on memory. Try again, or see pictures of every room.");
  });
  const sharp = Math.min(window.devicePixelRatio || 1, touch ? 1.75 : 2);
  quality.levels = [sharp, ...[1.25, 1, 0.8, 0.6].filter((level) => level < sharp - 0.1)];
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.06, 80);

  let downloaded = false;
  try {
    const sizes = JSON.parse(await (await download(`${FOLDER}/files.json`, () => {})).text());
    const total = Object.values(sizes).reduce((sum, size) => sum + size, 0);
    let got = 0, last = performance.now();
    const onBytes = (bytes) => {
      got += bytes; last = performance.now();
      const part = Math.min(1, got / total);
      byId("loading-fill").style.transform = `scaleX(${part})`;
      byId("loading-text").textContent = part < 1 ? `Loading the 3D home: ${Math.round(part * 100)}% of ${(total / 1e6).toFixed(1)} MB` : "Arranging the furniture…";
    };
    const stalled = new Promise((_, reject) => {
      const timer = setInterval(() => {
        if (got >= total) clearInterval(timer);
        else if (performance.now() - last > 25000) { clearInterval(timer); reject(new Error("stalled")); }
      }, 1000);
    });
    const files = Promise.all(Object.keys(sizes).map(async (name) => [name, await download(`${FOLDER}/${name}`, onBytes)]));
    const blobs = Object.fromEntries(await Promise.race([files, stalled]));

    downloaded = true;

    const lightMaps = {};
    let sky;
    await Promise.all(Object.entries(blobs).filter(([name]) => name.endsWith(".webp")).map(async ([name, blob]) => {
      const url = URL.createObjectURL(blob);
      const texture = await new THREE.TextureLoader().loadAsync(url);
      URL.revokeObjectURL(url);
      if (name === "sky.webp") { texture.mapping = THREE.EquirectangularReflectionMapping; texture.colorSpace = THREE.SRGBColorSpace; sky = texture; }
      else { texture.flipY = false; texture.channel = 1; texture.colorSpace = THREE.NoColorSpace; texture.anisotropy = 2; lightMaps[name[6]] = texture; }
    }));
    const draco = new DRACOLoader().setDecoderPath("/vendor/three/addons/libs/draco/gltf/");
    const gltf = await new GLTFLoader().setDRACOLoader(draco).parseAsync(await blobs["house.glb"].arrayBuffer(), "");
    draco.dispose();
    scene.background = sky;
    scene.backgroundRotation.y = -THREE.MathUtils.degToRad(109);
    const materials = prepare(gltf.scene, lightMaps);
    scene.add(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    const inside = reflectionsFrom(toWorld(5.0, 6.2, 1.5)), outside = reflectionsFrom(toWorld(9, 14, 1.6));
    for (const [key, material] of materials) {
      material.envMap = key[0] === "E" ? outside : inside;
      material.envMapIntensity = key[0] === "E" && material.name !== "water" ? 0.35 : 0.8;
      material.needsUpdate = true;
    }
    addMirrors(prepare.mirrors);
    gltf.scene.updateMatrixWorld(true);
    document.body.style.height = `${Math.round(LENGTH * PIXELS_PER_METRE + window.innerHeight)}px`;
    window.scrollTo(0, 0);
    window.addEventListener("resize", resize);
    resize();
    await renderer.compileAsync(scene, camera);
    renderer.compile(scene, camera);
  } catch (error) {
    console.error("The 3D tour could not load:", error);
    loading.hidden = true;
    return showProblem(downloaded
      ? "The 3D home was downloaded, but this device couldn’t open it. It may be low on memory. Close other tabs or programs and try again, or see pictures of every room."
      : "The 3D home didn’t finish downloading. Check your internet connection and try again, or see pictures of every room.");
  }
  byId("tour-bottom").hidden = false;
  hint.hidden = false;
  setRoom("entrance", performance.now());
  running = true;
  requestAnimationFrame((now) => {
    frame(now);
    loading.classList.add("done");
    delete loading.dataset.busy;
    roomSince = now;
    quality.from = now + 2500;
    canvas.focus({ preventScroll: true });
  });
}
start();
