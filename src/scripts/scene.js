import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const canvas = document.getElementById("c");
const R = new THREE.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: false,
  preserveDrawingBuffer: true,
});
R.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(30, 1, 1, 60);
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1850, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-3, 6, 5);
scene.add(sun);
const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
const WHITE = mat(0xf2eefb),
  PURPLE = mat(0x9b30ff),
  LILAC = mat(0xc78cff),
  DARK = mat(0x453374);

// smooth clay hand: blended capsules turned into one mesh (surface nets)
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const bones = [];
const bone = (a, b, r1, r2) => bones.push([a, b, r1, r2]);
const finger = (pts, r) => {
  for (let i = 0; i < pts.length - 1; i++) {
    bone(pts[i], pts[i + 1], r[i], r[i + 1]);
  }
};
// right hand: fingers point +y, thumb on the left, z is toward the viewer
const F = [
  [
    [-0.4, 0.12],
    [-0.5, 0.76],
    [-0.55, 1.2],
    [-0.57, 1.52],
  ],
  [
    [-0.06, 0.2],
    [-0.07, 0.93],
    [-0.07, 1.43],
    [-0.07, 1.78],
  ],
  [
    [0.28, 0.14],
    [0.36, 0.82],
    [0.4, 1.29],
    [0.42, 1.62],
  ],
  [
    [0.57, 0],
    [0.75, 0.52],
    [0.85, 0.88],
    [0.91, 1.15],
  ],
];
F.forEach((f, n) => {
  const r = n === 3 ? [0.17, 0.15, 0.13, 0.115] : [0.19, 0.168, 0.148, 0.128],
    z = [
      [0.3, 0.55, 0.43, 0.12],
      [0.34, 0.66, 0.53, 0.18],
      [0.3, 0.55, 0.42, 0.12],
      [0.22, 0.42, 0.32, 0.08],
    ][n];
  finger(
    f.map((p, i) => V(p[0], p[1], z[i])),
    r
  );
  bone(V(f[0][0] * 0.55, -0.95, 0.14), V(f[0][0], f[0][1], z[0] - 0.03), 0.3, 0.2);
});
const T = [V(-0.28, -0.95, 0.12), V(-0.74, -0.4, 0.18), V(-0.96, 0, 0.12), V(-1.02, 0.38, -0.04)];
finger(T, [0.34, 0.235, 0.175, 0.145]);
bone(V(-0.68, -0.42, 0.13), V(-0.42, 0.02, 0.24), 0.16, 0.13);
bone(V(0, -0.95, 0.14), V(0.05, -2.7, 0.12), 0.45, 0.55);
const seg = (p, [a, b, r1, r2]) => {
  const ab = b.clone().sub(a),
    t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t)) - (r1 + (r2 - r1) * t);
};
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const sdf = (p) => bones.reduce((d, s) => smin(d, seg(p, s), 0.07), 9);
function surfaceNets(min, max, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / h) + 1),
    val = new Float32Array(n[0] * n[1] * n[2]),
    id = (x, y, z) => x + n[0] * (y + n[1] * z),
    p = new THREE.Vector3();
  for (let z = 0; z < n[2]; z++)
    for (let y = 0; y < n[1]; y++)
      for (let x = 0; x < n[0]; x++)
        val[id(x, y, z)] = sdf(p.set(min[0] + x * h, min[1] + y * h, min[2] + z * h));
  const pos = [],
    vid = new Int32Array(val.length).fill(-1),
    idx = [];
  for (let z = 0; z < n[2] - 1; z++)
    for (let y = 0; y < n[1] - 1; y++)
      for (let x = 0; x < n[0] - 1; x++) {
        let s = [0, 0, 0],
          c = 0;
        for (let a = 0; a < 3; a++)
          for (let u = 0; u < 2; u++)
            for (let v = 0; v < 2; v++) {
              const o = [0, 0, 0];
              o[(a + 1) % 3] = u;
              o[(a + 2) % 3] = v;
              const q = o.slice();
              q[a] = 1;
              const d0 = val[id(x + o[0], y + o[1], z + o[2])],
                d1 = val[id(x + q[0], y + q[1], z + q[2])];
              if (d0 < 0 !== d1 < 0) {
                const t = d0 / (d0 - d1);
                for (let k = 0; k < 3; k++) s[k] += o[k] + (k === a ? t : 0);
                c++;
              }
            }
        if (c) {
          vid[id(x, y, z)] = pos.length / 3;
          pos.push(
            min[0] + (x + s[0] / c) * h,
            min[1] + (y + s[1] / c) * h,
            min[2] + (z + s[2] / c) * h
          );
        }
      }
  for (let z = 1; z < n[2] - 1; z++)
    for (let y = 1; y < n[1] - 1; y++)
      for (let x = 1; x < n[0] - 1; x++) {
        const o = [x, y, z],
          d0 = val[id(x, y, z)];
        for (let a = 0; a < 3; a++) {
          const q = o.slice();
          q[a]++;
          const d1 = val[id(...q)];
          if (d0 < 0 === d1 < 0) continue;
          const b = (a + 1) % 3,
            c = (a + 2) % 3,
            at = (du, dv) => {
              const r = o.slice();
              r[b] -= du;
              r[c] -= dv;
              return vid[id(...r)];
            };
          const k = [at(1, 1), at(0, 1), at(0, 0), at(1, 0)];
          if (d0 >= 0) k.reverse();
          idx.push(k[0], k[1], k[2], k[0], k[2], k[3]);
        }
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const clay = new THREE.Mesh(surfaceNets([-1.8, -3.5, -0.7], [1.4, 2.2, 0.9], 0.04), WHITE);

const rest = clay.geometry.attributes.position.array.slice(),
  rig = [];
for (let i = 0; i < rest.length; i += 3) {
  const p = V(rest[i], rest[i + 1], rest[i + 2]);
  let best = -1,
    bd = 0.07,
    w = 0;
  F.forEach((f, n) => {
    const a = V(f[0][0], f[0][1], p.z),
      b = V(f[3][0], f[3][1], p.z),
      ab = b.clone().sub(a),
      t = p.clone().sub(a).dot(ab) / ab.lengthSq(),
      d = p.distanceTo(a.clone().addScaledVector(ab, THREE.MathUtils.clamp(t, 0, 1))) - 0.19;
    if (d < bd) {
      bd = d;
      best = n;
      w = THREE.MathUtils.smoothstep(t, -0.05, 0.6);
    }
  });
  rig.push([best, w]);
}
function pose(geo, lift) {
  const a = geo.attributes.position.array;
  for (let i = 0, j = 0; i < a.length; i += 3, j++) {
    const [n, w] = rig[j];
    if (n < 0) continue;
    const py = F[n][0][1],
      pz = 0.3,
      q = lift[n] * w,
      c = Math.cos(q),
      sn = Math.sin(q),
      y = rest[i + 1] - py,
      z = rest[i + 2] - pz;
    a[i + 1] = py + y * c - z * sn;
    a[i + 2] = pz + y * sn + z * c;
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
}
const mk = (side) => {
  const g = new THREE.Group(),
    geo = clay.geometry.clone();
  g.add(new THREE.Mesh(geo, WHITE));
  g.userData.geo = geo;
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.7, 0.9, 40), PURPLE);
  cuff.position.set(0.045, -2.75, 0.12);
  g.add(cuff);
  g.scale.x = side;
  scene.add(g);
  return g;
};
const left = mk(-1),
  right = mk(1);

// keyboard
const kb = new THREE.Group();
scene.add(kb);
const base = new THREE.Mesh(new RoundedBoxGeometry(7.9, 3.3, 0.35, 3, 0.16), DARK);
kb.add(base);
const keys = [];
function label(ch, ink) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = ink;
  g.font = "italic bold 92px Helvetica,Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(ch, 62, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function key(x, y, w, ch, m) {
  const k = new THREE.Group();
  k.add(new THREE.Mesh(new RoundedBoxGeometry(w, 0.62, 0.34, 3, 0.09), m));
  if (ch) {
    const l = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.55),
      new THREE.MeshBasicMaterial({
        map: label(ch, m === WHITE ? "#14101f" : "#ffffff"),
        transparent: true,
      })
    );
    l.position.z = 0.18;
    l.layers.set(1);
    k.add(l);
  }
  k.position.set(x, y, 0.3);
  kb.add(k);
  keys.push({ k, ch });
}
for (let i = 0; i < 10; i++) {
  const x = -3.4 + i * 0.755;
  key(x, 1.12, 0.64, i > 1 && i < 8 ? "progsu"[i - 2] || "" : "", i > 1 && i < 8 ? PURPLE : LILAC);
  key(x, 0.37, 0.64, "", WHITE);
  key(x, -0.38, 0.64, "", WHITE);
}
key(0, -1.13, 3.4, "", LILAC);
[-3.4, -2.65, -1.9, 1.9, 2.65, 3.4].forEach((x) => key(x, -1.13, 0.64, "", WHITE));

// extra assets
const box = (w, h, d, m, x = 0, y = 0, z = 0, rad = 0.08) => {
  const o = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.1, h / 2.1, d / 2.1)),
    m
  );
  o.position.set(x, y, z);
  return o;
};
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};
const group = (...k) => {
  const g = new THREE.Group();
  g.add(...k);
  return g;
};
const BLACK = mat(0x241a3d);
const extrude = (pts, m, d = 0.3) => {
  const sh = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: d,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    bevelSegments: 3,
  });
  g.center();
  return new THREE.Mesh(g, m);
};
const make = {
  mug: () =>
    group(
      mesh(new THREE.CylinderGeometry(0.55, 0.48, 1.1, 40), PURPLE),
      mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 40), BLACK, 0, 0.57),
      mesh(new THREE.TorusGeometry(0.32, 0.11, 16, 32), PURPLE, 0.58, 0),
      ...[-0.18, 0.18].map((x, i) =>
        mesh(new THREE.CapsuleGeometry(0.12, 0.28, 6, 12), WHITE, x, 0.98 + i * 0.18)
      )
    ),
  floppy: () =>
    group(
      box(1.3, 1.3, 0.2, PURPLE),
      box(0.7, 0.42, 0.08, WHITE, 0, 0.38, 0.12),
      box(0.16, 0.28, 0.06, BLACK, 0.16, 0.38, 0.17),
      box(0.9, 0.55, 0.08, LILAC, 0, -0.3, 0.12)
    ),
  mouse: () => {
    const b = mesh(new THREE.SphereGeometry(0.6, 40, 28), WHITE);
    b.scale.set(0.82, 1.15, 0.55);
    return group(
      b,
      box(0.12, 0.34, 0.18, PURPLE, 0, 0.3, 0.31),
      mesh(new THREE.CapsuleGeometry(0.06, 0.5, 6, 12), LILAC, 0, 0.92, 0)
    );
  },
  cursor: () =>
    group(
      extrude(
        [
          [0, 0],
          [0, -1.5],
          [0.36, -1.16],
          [0.62, -1.7],
          [0.9, -1.56],
          [0.65, -1.04],
          [1.12, -1.02],
        ],
        PURPLE
      )
    ),
  code: () => {
    const bar = (x, y, a, l, m) => {
      const b = box(0.34, l, 0.34, m, x, y);
      b.rotation.z = a;
      return b;
    };
    return group(
      bar(-0.95, 0.24, -0.8, 0.72, LILAC),
      bar(-0.95, -0.24, 0.8, 0.72, LILAC),
      bar(0, 0, -0.38, 1.25, WHITE),
      bar(0.95, 0.24, 0.8, 0.72, LILAC),
      bar(0.95, -0.24, -0.8, 0.72, LILAC)
    );
  },
  star: () =>
    group(
      extrude(
        Array.from({ length: 10 }, (_, i) => {
          const r = i % 2 ? 0.34 : 0.8,
            a = (i * Math.PI) / 5 + Math.PI / 2;
          return [Math.cos(a) * r, Math.sin(a) * r];
        }),
        LILAC
      )
    ),
  laptop: () => {
    const lid = group(
      box(1.7, 1.15, 0.1, PURPLE),
      box(1.45, 0.9, 0.04, BLACK, 0, 0, 0.06),
      box(0.6, 0.08, 0.03, LILAC, -0.3, 0.2, 0.09),
      box(0.9, 0.08, 0.03, WHITE, -0.14, 0, 0.09),
      box(0.45, 0.08, 0.03, LILAC, -0.36, -0.2, 0.09)
    );
    lid.position.set(0, 0.55, -0.5);
    return group(lid, box(1.7, 0.12, 1, WHITE));
  },
};
const floaters = [
  ["mug", -5.5, 1.5, 0.8, 0.25, -0.4, 0.12],
  ["floppy", -5.6, -1.5, 0.8, 0.1, 0.4, -0.2],
  ["code", -3.5, 3.05, 0.62, 0, 0.2, 0.1],
  ["star", -6.8, 0.1, 0.55, 0, 0.3, 0.2],
  ["cursor", 5.4, 1.6, 0.9, 0, -0.4, 0.25],
  ["mouse", 5.5, -1.6, 0.95, 0.1, -0.3, -0.35],
  ["laptop", 3.7, 3, 0.62, 0.4, -0.45, -0.08],
  ["star", 6.8, 0, 0.45, 0, -0.3, -0.2],
].map(([n, x, y, k, rx, ry, rz]) => {
  const f = make[n]();
  f.scale.setScalar(k);
  f.position.set(x, y, 0.6);
  f.userData = { y, rx, ry, rz };
  scene.add(f);
  return f;
});

// outline pass, adapted from the moebius shader
const color = new THREE.WebGLRenderTarget(1, 1);
color.depthTexture = new THREE.DepthTexture(1, 1);
const normal = new THREE.WebGLRenderTarget(1, 1),
  nm = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
const post = new THREE.ShaderMaterial({
  blending: THREE.NoBlending,
  uniforms: {
    tC: { value: color.texture },
    tD: { value: color.depthTexture },
    tN: { value: normal.texture },
    res: { value: new THREE.Vector2() },
    dpr: { value: 1 },
    time: { value: 0 },
  },
  vertexShader:
    "varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `uniform sampler2D tC,tD,tN;uniform vec2 res;uniform float dpr,time;varying vec2 v;
float dp(vec2 u){float d=texture2D(tD,u).r;float z=d*2.-1.;return (60.+1.-z*59.)/120.;}
void main(){vec2 fc=gl_FragCoord.xy;vec2 w=dpr*vec2(sin(fc.y*.08/dpr+time),cos(fc.x*.08/dpr));vec2 u=(fc+w)/res,s=2.2*dpr/res;
float c=dp(u),l=dp(u-vec2(s.x,0)),r=dp(u+vec2(s.x,0)),b=dp(u-vec2(0,s.y)),t=dp(u+vec2(0,s.y));
float de=max(abs(l+r-2.*c),abs(b+t-2.*c))/max(c,1e-4);
vec3 gx=texture2D(tN,u+vec2(s.x,0)).rgb-texture2D(tN,u-vec2(s.x,0)).rgb,gy=texture2D(tN,u+vec2(0,s.y)).rgb-texture2D(tN,u-vec2(0,s.y)).rgb;
float edge=max(step(.012,de),step(.55,length(gx)+length(gy)));
vec4 sc=texture2D(tC,v);vec3 col=pow(sc.rgb/max(sc.a,.001),vec3(1./2.2));float lum=dot(col,vec3(.3,.59,.11));
col*=(floor(lum*5.+.5)/5.)/max(lum,.001);col=min(col,1.);vec3 ink=vec3(.045,.03,.08);
float h=0.;if(lum<.42)h=step(mod(fc.x+fc.y,6.*dpr),1.3*dpr);if(lum<.2)h=max(h,step(mod(fc.x-fc.y,6.*dpr),1.3*dpr));
col=mix(col,ink,h*.85);col=mix(col,ink,edge);float a=max(sc.a,edge);gl_FragColor=vec4(col*a,a);}`,
});
const qs = new THREE.Scene(),
  qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
let W, H, narrow;
function resize() {
  if (!canvas.clientWidth) return;
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  R.setSize(W, H, false);
  const v = R.getDrawingBufferSize(new THREE.Vector2());
  color.setSize(v.x, v.y);
  normal.setSize(v.x, v.y);
  post.uniforms.res.value.copy(v);
  post.uniforms.dpr.value = R.getPixelRatio() * Math.min(1, Math.max(0.4, W / 820));
  cam.aspect = W / H;
  cam.position.set(0, 0, Math.max(14.8, (W < 600 ? 24 : 19) / cam.aspect));
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
let mx = 0,
  my = 0;
addEventListener("pointermove", (e) => {
  mx = e.clientX / innerWidth - 0.5;
  my = e.clientY / innerHeight - 0.5;
});
const down = {};
addEventListener("keydown", (e) => (down[e.key.toLowerCase()] = performance.now()));
const ray = new THREE.Raycaster();
canvas.addEventListener("pointerdown", (e) => {
  const b = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new THREE.Vector2(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2
    ),
    cam
  );
  const hit = ray.intersectObject(kb, true)[0];
  if (hit) {
    const k = keys.find((k) => k.k === hit.object.parent);
    if (k) k.at = performance.now();
  }
});
function snapshots() {
  const els = [...document.querySelectorAll("img[data-asset]")];
  const hidden = scene.children.filter((o) => o.visible && !o.isLight);
  hidden.forEach((o) => (o.visible = false));
  const px = 256;
  R.setPixelRatio(1);
  R.setSize(px, px, false);
  color.setSize(px, px);
  normal.setSize(px, px);
  post.uniforms.res.value.set(px, px);
  post.uniforms.dpr.value = 1.3;
  const c = new THREE.PerspectiveCamera(30, 1, 1, 60);
  c.position.set(0, 0, 5);
  c.lookAt(0, 0, 0);
  els.forEach((el) => {
    const o = make[el.dataset.asset]();
    o.rotation.set(0.25, -0.4, 0);
    const b = new THREE.Box3().setFromObject(o),
      z = b.getSize(new THREE.Vector3()),
      k = 2.1 / Math.max(z.x, z.y);
    o.position.copy(b.getCenter(new THREE.Vector3())).multiplyScalar(-k);
    o.scale.setScalar(k);
    scene.add(o);
    R.setClearColor(0, 0);
    R.setRenderTarget(color);
    R.render(scene, c);
    scene.overrideMaterial = nm;
    R.setRenderTarget(normal);
    R.render(scene, c);
    scene.overrideMaterial = null;
    R.setRenderTarget(null);
    R.render(qs, qc);
    el.src = canvas.toDataURL();
    scene.remove(o);
  });
  hidden.forEach((o) => (o.visible = true));
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  resize();
}
snapshots();
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
function frame(ms) {
  const t = still ? 0 : ms / 1000;
  [left, right].forEach((h, k) => {
    const side = k ? 1 : -1;
    pose(
      h.userData.geo,
      F.map((_, n) =>
        still
          ? 0
          : Math.sin(t * 2.3 + n * 1.7 + k * 2.4) * 0.05 -
            Math.pow(Math.max(0, Math.sin(t * 5.2 + n * 2.1 + k * 1.3)), 6) * 0.3
      )
    );
    h.position.set(
      side * 1.85 + Math.sin(t * 0.9 + k * 2) * 0.1,
      -1.12 + Math.sin(t * 1.7 + k * 3) * 0.06,
      1.05 + Math.sin(t * 2.1 + k) * 0.05
    );
    h.rotation.set(Math.sin(t * 1.3 + k) * 0.03, 0, side * 0.17 + Math.sin(t * 0.8 + k * 2) * 0.03);
  });
  floaters.forEach((f, i) => {
    f.position.y = f.userData.y + Math.sin(t * 1.2 + i * 1.9) * 0.14;
    f.rotation.set(
      f.userData.rx + Math.sin(t * 0.7 + i) * 0.12,
      f.userData.ry + Math.sin(t * 0.5 + i * 2) * 0.4,
      f.userData.rz
    );
  });
  kb.position.set(0, 0.6, 0);
  scene.rotation.set(-0.5 + my * 0.12, mx * 0.2, 0);
  keys.forEach((k, i) => {
    const at = Math.max(k.at || 0, (k.ch && down[k.ch]) || 0);
    const auto = !still && k.ch && Math.floor(t * 3) % 9 === "progsu".indexOf(k.ch);
    k.k.position.z = 0.3 - ((ms - at < 180 && at) || auto ? 0.13 : 0);
  });
  R.setClearColor(0, 0);
  R.setRenderTarget(color);
  R.render(scene, cam);
  scene.overrideMaterial = nm;
  R.setRenderTarget(normal);
  R.render(scene, cam);
  scene.overrideMaterial = null;
  R.setRenderTarget(null);
  R.render(qs, qc);
  R.autoClear = false;
  R.clearDepth();
  cam.layers.set(1);
  R.render(scene, cam);
  cam.layers.set(0);
  R.autoClear = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
