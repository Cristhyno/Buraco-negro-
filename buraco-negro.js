const AUTOR = 'Ciber-E (Cristino)';

const VERTEX_SHADER = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }
`;

const FRAGMENT_SHADER = `
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform vec2  uCam;
uniform float uDist;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;

const float RS = 0.8;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for(int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

vec3 stars(vec3 d){
  vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
  vec2 cell = floor(sp), f = fract(sp) - 0.5;
  float r = hash(cell);
  float s = step(0.96, r) * smoothstep(0.35, 0.0, length(f));
  vec3 tint = mix(uC2, vec3(1.0), 0.4 + 0.6 * hash(cell + 7.0));
  vec3 nebula = uC1 * pow(fbm(sp * 0.05 + 3.0), 3.0) * 0.18;
  return tint * s * (0.5 + r) + nebula;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  vec3 cam = uDist * vec3(sin(uCam.x) * cos(uCam.y), sin(uCam.y), cos(uCam.x) * cos(uCam.y));
  vec3 fwd = -normalize(cam);
  vec3 rgt = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
  vec3 up  = cross(rgt, fwd);
  vec3 dir = normalize(fwd * 1.5 + rgt * uv.x + up * uv.y);
  vec3 pos = cam;

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  float minr = 100.0;
  bool hit = false;

  for(int i = 0; i < 180; i++){
    float r = length(pos);
    minr = min(minr, r);
    if(r < RS){ hit = true; break; }
    if(r > 70.0 && dot(pos, dir) > 0.0) break;

    float dt = 0.06 + 0.055 * r;
    float rs = RS;
    vec3 prev = pos;

    vec3 c = cross(pos, dir);
    float h2 = dot(c, c);
    dir = normalize(dir - 1.5 * rs * h2 * pos / pow(r, 5.0) * dt);
    pos += dir * dt;

    if(prev.y * pos.y < 0.0 && alpha < 0.98){
      float t = prev.y / (prev.y - pos.y);
      vec3 q = mix(prev, pos, t);
      float rr = length(q.xz);
      if(rr > 2.3 * RS && rr < 7.0 * RS){
        float ang = atan(q.z, q.x);
        float rn = rr / RS;
        float spin = ang + uTime * 2.2 / pow(rn, 1.5);
        float n = fbm(vec2(spin * 3.0, rn * 2.2));
        float streak = fbm(vec2(spin * 9.0, rn * 7.0 - uTime * 0.3));
        float edge = smoothstep(2.3, 3.0, rn) * (1.0 - smoothstep(4.2, 7.0, rn));
        float heat = pow(2.6 / rn, 1.4);

        vec3 orange = uC1;
        vec3 gold   = uC2;
        vec3 white  = uC3;
        vec3 dc = mix(orange, gold, clamp(heat * 1.6, 0.0, 1.0));
        dc = mix(dc, white, clamp(heat * 1.2 - 0.6, 0.0, 1.0));

        vec3 tang = normalize(vec3(-q.z, 0.0, q.x));
        float dop = clamp(1.0 + 0.7 * dot(tang, -dir), 0.25, 2.2);

        float intensity = (0.35 + 1.6 * heat) * (0.35 + 1.1 * n) * (0.6 + 0.8 * streak) * dop;
        float a = clamp(edge * (0.55 + 0.45 * n), 0.0, 1.0);
        col += dc * intensity * a * (1.0 - alpha);
        alpha += a * (1.0 - alpha);
      }
    }
  }

  if(!hit) col += stars(dir) * (1.0 - alpha);

  if(!hit) col += uC2 * exp(-(minr - RS) * 1.6 / RS * 2.0) * 0.30;

  col = 1.0 - exp(-col * 1.35);
  if(!hit) col *= 1.0 - 0.55 * dot(uv, uv);
  col = pow(col, vec3(0.95));
  gl_FragColor = vec4(col, 1.0);
}
`;

const PAGINA_URL = 'pagina.html';
const ABRIR_EM_NOVA_ABA = false;
const TEMPO_FIXA = 8;
const TEMPO_TRANSICAO = 3;
const RS_JS = 0.8, CAM_DIST = 26;
const ZOOM_MIN = 2.2, ZOOM_MAX = 60;
const SCALE = 0.7;

const PALETAS = [
  [[1.00,0.42,0.02],[1.00,0.82,0.18],[1.00,0.97,0.70]],
  [[0.05,0.25,1.00],[0.20,0.65,1.00],[0.80,0.95,1.00]],
  [[0.80,0.05,0.70],[1.00,0.30,0.90],[1.00,0.85,0.97]],
  [[0.00,0.55,0.15],[0.30,1.00,0.40],[0.85,1.00,0.85]],
  [[0.80,0.02,0.02],[1.00,0.25,0.10],[1.00,0.80,0.60]],
  [[0.40,0.10,0.90],[0.70,0.40,1.00],[0.95,0.90,1.00]]
];

const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl');
if (!gl) document.body.innerHTML = '<p style="color:#fc6;font:16px monospace;padding:20px">WebGL não suportado.</p>';

function compile(type, src){
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
  return s;
}
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER,   VERTEX_SHADER));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
gl.linkProgram(prog);
gl.useProgram(prog);

const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'p');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

const uRes  = gl.getUniformLocation(prog, 'uRes');
const uTime = gl.getUniformLocation(prog, 'uTime');
const uCam  = gl.getUniformLocation(prog, 'uCam');
const uDist = gl.getUniformLocation(prog, 'uDist');
const uC1   = gl.getUniformLocation(prog, 'uC1');
const uC2   = gl.getUniformLocation(prog, 'uC2');
const uC3   = gl.getUniformLocation(prog, 'uC3');

let distAlvo = CAM_DIST, distAtual = CAM_DIST;

const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function corAtual(t){
  const ciclo = TEMPO_FIXA + TEMPO_TRANSICAO;
  const idx = Math.floor(t / ciclo);
  const dentro = t - idx * ciclo;
  const A = PALETAS[idx % PALETAS.length], B = PALETAS[(idx + 1) % PALETAS.length];
  let k = dentro <= TEMPO_FIXA ? 0 : (dentro - TEMPO_FIXA) / TEMPO_TRANSICAO;
  k = k * k * (3 - 2 * k);
  return [0, 1, 2].map(i => lerp3(A[i], B[i], k));
}

function resize(){
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * SCALE;
  canvas.width  = Math.floor(innerWidth  * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
}
addEventListener('resize', resize); resize();

let yaw = 0.0, pitch = 0.16, dragging = false, lx = 0, ly = 0;
let downX = 0, downY = 0, houvePinca = false;
const ptrs = new Map();
let pinchDist = 0;
const limitaZoom = v => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v));

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const f = e.deltaMode === 1 ? 33 : 1;
  distAlvo = limitaZoom(distAlvo * Math.exp(e.deltaY * f * 0.0015));
}, { passive: false });

canvas.addEventListener('pointerdown', e => {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) houvePinca = false;
  if (ptrs.size === 2){
    const [a, b] = [...ptrs.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    houvePinca = true; dragging = false;
  }
  dragging = ptrs.size < 2; lx = e.clientX; ly = e.clientY;
  downX = e.clientX; downY = e.clientY;
});

addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2){
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0 && d > 0) distAlvo = limitaZoom(distAlvo * pinchDist / d);
    pinchDist = d;
  }
});

const soltou = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinchDist = 0; };
addEventListener('pointerup', soltou);
addEventListener('pointercancel', e => { soltou(e); dragging = false; });

function noCentro(x, y){
  const raio = Math.max(40, 1.5 * 2.6 * RS_JS / distAtual * innerHeight);
  return Math.hypot(x - innerWidth / 2, y - innerHeight / 2) < raio;
}

addEventListener('pointerup', e => {
  dragging = false;
  const moveu = Math.hypot(e.clientX - downX, e.clientY - downY) > 6;
  if (!moveu && !houvePinca && noCentro(e.clientX, e.clientY)){
    if (ABRIR_EM_NOVA_ABA) window.open(PAGINA_URL, '_blank'); else location.href = PAGINA_URL;
  }
  canvas.style.cursor = noCentro(e.clientX, e.clientY) ? 'pointer' : 'grab';
});

addEventListener('pointermove', e => {
  if (!dragging) { canvas.style.cursor = noCentro(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; }
  yaw   -= (e.clientX - lx) * 0.006;
  pitch += (e.clientY - ly) * 0.006;
  pitch = Math.max(-1.3, Math.min(1.3, pitch));
  lx = e.clientX; ly = e.clientY;
});

const start = performance.now();
function animate(){
  requestAnimationFrame(animate);
  const elapsedTime = (performance.now() - start) / 1000;
  if (!dragging) yaw += 0.0015;

  gl.uniform2f(uRes, canvas.width, canvas.height);
  gl.uniform1f(uTime, elapsedTime);
  distAtual += (distAlvo - distAtual) * 0.15;
  gl.uniform1f(uDist, distAtual);
  gl.uniform2f(uCam, yaw, pitch);
  const [c1, c2, c3] = corAtual(elapsedTime);
  gl.uniform3fv(uC1, c1); gl.uniform3fv(uC2, c2); gl.uniform3fv(uC3, c3);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
animate();
