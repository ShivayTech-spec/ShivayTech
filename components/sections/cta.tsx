'use client'

// ShivayTech: "land on ST planet" CTA
// scroll drives a three.js scene: approach, land, plant a flag, board, lift off

import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeVertices, mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import gsap from 'gsap'

const CSS = `
.st-cta{position:relative;background:#000}
.st-cta__stick{position:sticky;top:0;height:100vh;height:100svh;overflow:hidden;contain:layout paint;
   background:
    radial-gradient(60% 40% at 15% 8%,rgba(43,140,255,.09),transparent 70%),
    radial-gradient(50% 35% at 90% 38%,rgba(90,80,255,.06),transparent 70%),
    radial-gradient(60% 40% at 30% 92%,rgba(43,140,255,.07),transparent 70%),
    linear-gradient(180deg,#000,#050506 55%,#000)}
.st-cta__canvas{position:absolute;inset:0;opacity:0;transition:opacity .9s ease}
.st-cta__canvas.is-on{opacity:1}
.st-cta__canvas canvas{display:block;width:100%;height:100%;touch-action:pan-y}

.st-cta__hint{position:absolute;left:50%;bottom:calc(6vh + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
  display:flex;flex-direction:column;align-items:center;gap:10px;width:max-content;max-width:90vw;text-align:center;
  color:#bcd6ff;font-size:14px;letter-spacing:.04em;pointer-events:none}
.st-cta__hint i{width:22px;height:36px;border:1.5px solid #3aa0ff;border-radius:12px;position:relative;box-shadow:0 0 12px rgba(58,160,255,.5)}
.st-cta__hint i::after{content:"";position:absolute;left:50%;top:7px;width:3px;height:7px;margin-left:-1.5px;background:#3aa0ff;border-radius:2px;animation:st-wheel 1.6s ease-in-out infinite}
@keyframes st-wheel{0%{opacity:0;transform:translateY(0)}40%{opacity:1}100%{opacity:0;transform:translateY(12px)}}

.st-cta__panel{position:absolute;left:6vw;top:50%;transform:translateY(-50%);
  width:min(440px,88vw);max-height:92svh;overflow-x:hidden;overflow-y:auto;padding:28px;color:#e8f1ff;
  background:rgba(6,14,34,.9);-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
  border:1px solid rgba(58,160,255,.55);border-radius:22px;
  box-shadow:0 0 28px rgba(58,160,255,.22),inset 0 0 24px rgba(58,160,255,.08);
  animation:st-panel 1s cubic-bezier(.2,.9,.2,1) both}
.st-cta__panel::before{content:"";position:absolute;top:0;left:0;width:40%;height:100%;pointer-events:none;
  background:linear-gradient(100deg,transparent,rgba(120,190,255,.28),transparent);transform:translateX(-150%);
  animation:st-sweep 1.4s .3s ease-out both}
.st-cta__panel>*{animation:st-rise .7s cubic-bezier(.2,.9,.2,1) both}
.st-cta__panel>*:nth-child(1){animation-delay:.2s}
.st-cta__panel>*:nth-child(2){animation-delay:.35s}
.st-cta__panel>*:nth-child(3){animation-delay:.5s}
.st-cta__panel>*:nth-child(4){animation-delay:.65s}
.st-cta__panel>*:nth-child(5){animation-delay:.8s}
@keyframes st-panel{from{opacity:0;transform:translateY(-44%) scale(.92)}to{opacity:1;transform:translateY(-50%) scale(1)}}
@keyframes st-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@keyframes st-sweep{from{transform:translateX(-150%)}to{transform:translateX(325%)}}
.st-cta__panel h2{margin:0 0 10px;font-size:clamp(24px,3.2vw,36px);line-height:1.1;font-weight:700}
.st-cta__panel p{margin:0 0 20px;font-size:15px;line-height:1.55;color:#a9c0e6}
.st-cta__panel label{display:block;margin-bottom:14px;font-size:13px;color:#8fb2e8}
.st-cta__panel input,.st-cta__panel select{width:100%;min-height:46px;margin-top:6px;padding:12px 14px;font:inherit;font-size:16px;color:#fff;
  background:rgba(10,22,52,.9);border:1px solid rgba(120,170,255,.35);border-radius:12px;outline:none;box-sizing:border-box;-webkit-appearance:none;appearance:none}
.st-cta__panel input:focus,.st-cta__panel select:focus{border-color:#3aa0ff;box-shadow:0 0 0 3px rgba(58,160,255,.25)}
.st-cta__select{display:block;position:relative}
.st-cta__select img{position:absolute;left:12px;top:50%;margin-top:3px;transform:translateY(-50%);width:24px;border-radius:3px;z-index:1}
.st-cta__select img+select{padding-left:46px}
.st-cta__select option{background:#0a1634}

.st-cta__go{display:inline-block;width:100%;min-height:48px;margin-top:6px;padding:13px 28px;font:inherit;font-size:16px;font-weight:600;color:#fff;
  background:rgba(58,160,255,.12);border:1.5px solid #3aa0ff;border-radius:999px;cursor:pointer;box-sizing:border-box;
  box-shadow:0 0 18px rgba(58,160,255,.45),inset 0 0 12px rgba(58,160,255,.2);
  transition:background .2s,box-shadow .2s;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.st-cta__go:hover:not(:disabled){background:rgba(58,160,255,.3);box-shadow:0 0 28px rgba(58,160,255,.75)}
.st-cta__go:disabled{opacity:.4;cursor:not-allowed}
.st-cta__go:focus-visible,.st-cta__start:focus-visible{outline:3px solid #fff;outline-offset:3px}

.st-cta__start{position:absolute;left:0;top:0;display:inline-flex;align-items:center;justify-content:center;
  height:50px;min-width:50px;overflow:hidden;white-space:nowrap;font:inherit;font-size:17px;font-weight:700;color:#fff;
  text-decoration:none;background:rgba(10,28,64,.92);border:1.5px solid #6cc6ff;border-radius:999px;cursor:pointer;
  box-shadow:0 0 34px rgba(100,195,255,.85),inset 0 0 16px rgba(80,180,255,.4);
  will-change:transform;-webkit-tap-highlight-color:transparent;touch-action:manipulation;
  animation:st-morph 1s cubic-bezier(.2,.9,.2,1) both,st-pulse 2.4s 1.1s ease-in-out infinite;transition:opacity .3s}
.st-cta__start span{animation:st-text .5s .55s ease both}
.st-cta__start:hover{background:rgba(40,110,220,.7)}
@keyframes st-morph{0%{max-width:50px;padding:0;box-shadow:0 0 60px 14px rgba(160,220,255,.95)}100%{max-width:300px;padding:0 34px}}
@keyframes st-text{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes st-pulse{0%,100%{scale:1}50%{scale:1.05}}
@keyframes st-pop-in{from{opacity:0;scale:.6}to{opacity:1;scale:1}}

.st-cta__welcome{position:absolute;left:50%;top:9svh;transform:translateX(-50%);margin:0;text-align:center;width:max-content;max-width:92vw;
  font-size:clamp(18px,2.6vw,30px);color:#e8f1ff;text-shadow:0 0 18px rgba(58,160,255,.7);animation:st-fade 1s 1.4s ease both}
@keyframes st-fade{from{opacity:0}to{opacity:1}}

.st-cta__msg{position:absolute;left:50%;top:15svh;transform:translateX(-50%);margin:0;text-align:center;pointer-events:none;width:max-content;max-width:94vw;
  font-size:clamp(28px,6vw,72px);font-weight:800;letter-spacing:.06em;color:#fff;
  text-shadow:0 0 24px rgba(58,160,255,.9),0 0 60px rgba(58,160,255,.5);animation:st-pop .6s cubic-bezier(.2,.9,.2,1) both}
@keyframes st-pop{from{opacity:0;transform:translateX(-50%) scale(1.7)}to{opacity:1;transform:translateX(-50%) scale(1)}}

.st-cta__veil{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 1s ease-in;
  background:radial-gradient(circle at 50% 55%,#f2faff 0%,#8fd0ff 32%,#0b2a66 100%)}
.st-cta__veil.is-on{opacity:1}

@media (max-width:760px){
  .st-cta__panel{left:50%;top:auto;bottom:calc(2svh + env(safe-area-inset-bottom,0px));transform:translateX(-50%);
    width:calc(100vw - 24px);max-width:440px;padding:18px 16px;animation:st-panel-m .7s cubic-bezier(.2,.9,.2,1) both}
  .st-cta__panel p{display:none}
  .st-cta__panel h2{margin-bottom:12px}
  .st-cta__panel label{margin-bottom:10px}
  .st-cta__hint{font-size:13px}
}
@keyframes st-panel-m{from{opacity:0;transform:translateX(-50%) translateY(40px) scale(.96)}to{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}

@media (max-width:760px),(pointer:coarse){
  .st-cta__panel::before{display:none}
  .st-cta__panel>*{animation:none}
  .st-cta__start{max-width:300px;padding:0 30px;animation:st-pop-in .5s ease both,st-pulse 2.4s .6s ease-in-out infinite}
  .st-cta__start span{animation:none}
  .st-cta__go,.st-cta__start{box-shadow:0 0 14px rgba(58,160,255,.45)}
}

@media (max-height:520px) and (orientation:landscape){
  .st-cta__panel{left:3vw;top:50%;bottom:auto;transform:translateY(-50%);width:min(380px,52vw);max-height:94svh;padding:12px 14px;animation:st-panel .7s cubic-bezier(.2,.9,.2,1) both}
  .st-cta__panel p{display:none}
  .st-cta__panel h2{font-size:20px;margin-bottom:8px}
  .st-cta__panel label{margin-bottom:6px;font-size:12px}
  .st-cta__panel input,.st-cta__panel select{min-height:40px;padding:8px 12px}
  .st-cta__go{min-height:44px;padding:9px 20px}
  .st-cta__welcome{top:5svh}
  .st-cta__msg{top:8svh;font-size:clamp(24px,8vh,48px)}
  .st-cta__hint{bottom:3svh}
}
@media (max-width:360px){
  .st-cta__panel{padding:14px 12px}
  .st-cta__start{font-size:15px}
}
@media (prefers-reduced-motion:reduce){
  .st-cta__hint i::after,.st-cta__panel,.st-cta__panel::before,.st-cta__panel>*,.st-cta__start,.st-cta__start span,.st-cta__welcome,.st-cta__msg{animation:none}
}
.st-cta__shade{position:absolute;inset:0;pointer-events:none;
  background:
    radial-gradient(65% 60% at 0% 0%,rgba(0,0,0,.92),transparent 72%),
    radial-gradient(65% 60% at 100% 100%,rgba(0,0,0,.92),transparent 72%)}

.st-cta__tools{position:absolute;right:max(16px,env(safe-area-inset-right,0px));top:max(16px,env(safe-area-inset-top,0px));
  display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:60vw}
.st-cta__tools button,.st-cta__tools a{min-height:36px;padding:8px 14px;font:inherit;font-size:13px;color:#e8f1ff;text-decoration:none;cursor:pointer;
  background:rgba(6,14,34,.65);border:1px solid rgba(58,160,255,.45);border-radius:999px;-webkit-tap-highlight-color:transparent}
.st-cta__tools button:hover,.st-cta__tools a:hover{background:rgba(58,160,255,.25)}
.st-cta__tools button:focus-visible,.st-cta__tools a:focus-visible{outline:3px solid #fff;outline-offset:2px}

/* ---- phones: tool buttons fit on one row and never cover the welcome line (kept last so it wins) ---- */
@media (max-width:760px){
  .st-cta__tools{max-width:calc(100vw - 24px);gap:6px}
  .st-cta__tools button,.st-cta__tools a{padding:8px 11px;font-size:12px}
}
@media (max-width:760px) and (min-height:521px){
  .st-cta__welcome{top:calc(9svh + 34px)}
}
`

/* tweakables */
const SCROLL_VH = 720
const APPROACH_END = 0.62
const LAND_AT = 0.72 * APPROACH_END
const DEPART_AT = 0.78
const LEAVE_AT = DEPART_AT + 0.03
const R = 60
const FLAG_X = -0.3
const STAND_X = 3.4
const SHIP_POS = new THREE.Vector3(-4.6, 0, -2.2)
const ANCHOR = new THREE.Vector3(0, 0.3, 5.2)
const CAT_POS = new THREE.Vector3(4.7, 0, 1.3)
const BRAND_POS = new THREE.Vector3(FLAG_X - 0.6, 0, 0)
const IDLE_AMP = 0.2
const SUN = new THREE.Vector3(-0.45, 0.55, 0.75).normalize()

/* airlock + ramp, in rocket space */
const DOOR_Y = 1.7
const DOOR_H = 1.5
const SILL_Y = DOOR_Y - DOOR_H / 2
const RAMP_BOT = 2.62
const RAMP_RUN = RAMP_BOT - 0.62
const SHIP_GROUND = Math.sqrt(R * R - SHIP_POS.x * SHIP_POS.x - SHIP_POS.z * SHIP_POS.z) - R + 0.02

const CODES = 'IN US GB CA AU AE SA QA KW OM BH PK BD NP LK BT MV AF ID MY SG TH VN PH CN JP KR HK TW MN RU UA PL DE FR IT ES PT NL BE CH AT SE NO DK FI IE GR TR IL EG ZA NG KE GH ET MA DZ TN TZ UG BR AR MX CO CL PE VE CU NZ FJ IR IQ KZ UZ RO CZ HU BG RS HR'.split(' ')

/* quality tiers
   the tier only scales the big stuff (planet, moon, rocks, particles, shadows).
   resolution and everything the user looks at up close (characters, rocket, flags)
   stay sharp on every device: a phone blurred by upscaling looks worse than a plainer planet */
const HIGH = {
	low: false, pr: 1.75, minPR: 0.75, pixels: 4e6, shadows: true, shadowSize: 2048,
	planetSeg: [160, 120], stars: 1100, moonSeg: [220, 90], tex: 512, rocks: 300, crystals: 48,
	earthSeg: [96, 72], cloth: [48, 32, 36, 14], particles: 220, nebula: 512,
}
const LOW: typeof HIGH = {
	low: true, pr: 2, minPR: 1, pixels: 2.4e6, shadows: false, shadowSize: 0,
	planetSeg: [56, 42], stars: 350, moonSeg: [96, 40], tex: 256, rocks: 90, crystals: 16,
	earthSeg: [40, 30], cloth: [32, 22, 24, 10], particles: 90, nebula: 192,
}

let Q = HIGH
let ANISO = 4

function detect_low() {
	const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
	return (
		(n.hardwareConcurrency || 4) <= 4 ||
		(n.deviceMemory || 8) <= 4 ||
		!!matchMedia?.('(pointer: coarse)').matches ||
		Math.min(screen.width, screen.height) <= 820 ||
		!!n.connection?.saveData
	)
}

/* shaders */
const GLSL_NOISE = `
#ifdef LOW
#define O6 4
#define O5 3
#define O4 3
#else
#define O6 6
#define O5 5
#define O4 4
#endif
float hash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
}
float fbm(vec3 p, int n){ float a = .5, s = 0.; for(int i=0;i<6;i++){ if(i>=n) break; s += a*noise(p); p *= 2.03; a *= .5; } return s; }
`

const BODY_VS = `
varying vec3 vP, vWN, vW;
void main(){
  vP = position; vWN = normalize(mat3(modelMatrix) * position);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

const PLANET_FS = `
uniform vec3 uSun; uniform float uTime;
varying vec3 vP, vWN, vW;
${GLSL_NOISE}
void main(){
  vec3 N0 = normalize(vWN), V = normalize(cameraPosition - vW);
  float fd = length(cameraPosition - vW);
  float detail = 1.0 - smoothstep(30.0, 160.0, fd);
  float fine = 1.0 - smoothstep(10.0, 60.0, fd);
  float lat = abs(normalize(vP).y);

  vec3 q = vP*0.03;
  float warp = fbm(q*2.0 + 11.0, 3);
  float cont = fbm(q + warp*0.8 + 3.0, O6);
  float land = smoothstep(.465, .49, cont);
  float cap = smoothstep(.88, .94, lat + (cont-.5)*.1);

  float hh = 0.0;
  if (detail > 0.001) {
    hh = detail*fbm(vP*1.1, 3)*.35;
    #ifndef LOW
    if (fine > 0.001) hh += fine*fbm(vP*6.0, 2)*.12;
    #endif
  }
  #ifdef LOW
  vec3 N = N0;
  #else
  float hb = hh * max(land, cap);
  vec3 dpx = dFdx(vW), dpy = dFdy(vW); float dhx = dFdx(hb), dhy = dFdy(hb);
  vec3 r1 = cross(dpy, N0), r2 = cross(N0, dpx); float det = dot(dpx, r1);
  vec3 grad = sign(det) * (dhx*r1 + dhy*r2);
  vec3 N = normalize(abs(det)*N0 - 0.7*grad);
  #endif

  vec3 ocean = mix(vec3(.004,.02,.09), vec3(.02,.12,.34), smoothstep(.36,.47,cont));
  vec3 rock = vec3(0.0);
  if (land > 0.001) {
    float dry = smoothstep(.45, .68, fbm(vP*.05 + 7.0, O4) + (1.0 - smoothstep(.0, .55, lat))*.25);
    vec3 veg = mix(vec3(.03,.09,.04), vec3(.07,.15,.05), smoothstep(.4,.7,fbm(vP*.12 + 2.0, 3)));
    rock = mix(veg, vec3(.40,.32,.20), dry);
    rock = mix(rock, vec3(.30,.27,.25), smoothstep(.60,.78,cont));
    rock = mix(rock, vec3(.80,.85,.90), smoothstep(.76,.88,cont)*.9);
    float rn = 0.5; if (detail > 0.001) rn = mix(.5, fbm(vP*3.0, 3), detail);
    rock *= .82 + .36*rn;
  }

  vec3 capCol = vec3(.82,.87,.94);
  if (cap > 0.001 && detail > 0.001) {
    vec3 dust = mix(vec3(.17,.18,.20), vec3(.40,.37,.33), smoothstep(.25,.8, cont + hh));
    vec3 ground = mix(dust, vec3(.58,.63,.69), smoothstep(.55,.8,fbm(vP*.25,3))*.55);
    capCol = mix(capCol, ground, detail);
  }
  vec3 alb = mix(mix(ocean, rock, land), capCol, cap);

  float d = max(dot(N, uSun), 0.0);
  float d0 = max(dot(N0, uSun), 0.0);
  vec3 H = normalize(uSun + V);
  float wet = (1.0-land)*(1.0-cap);
  float spec = (pow(max(dot(N0,H),0.0), 400.0)*.6 + pow(max(dot(N0,H),0.0), 40.0)*.06) * wet;
  vec3 col = alb*(vec3(1.0,.96,.9)*d*1.3 + vec3(.02,.035,.07)) + spec*vec3(1.0,.95,.85);

  float night = smoothstep(.08, -.2, dot(N0, uSun));
  float lights = 0.0;
  if (night > 0.001 && land > 0.001 && detail < 0.999) lights = smoothstep(.8, .92, noise(vP*7.0)) * land * (1.0-cap) * night * (1.0 - detail);
  col += vec3(1.0,.78,.45) * lights * .8;

  float cl = 0.0;
  if (fd > 25.0) {
    float c1 = fbm(vP*0.05 + vec3(uTime*.003, 0.0, 0.0) + warp*.5, O6);
    cl = smoothstep(.65, .85, c1) * smoothstep(25.0, 110.0, fd);
  }
  col = mix(col, vec3(.97,.98,1.0)*(d0*1.2 + .03), cl*.35);

  float rim = pow(1.0 - max(dot(N0, V), 0.0), 3.0) * 0.35 * (0.3 + d0);
  col += rim*vec3(.3,.6,1.0);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const ATMO_FS = `
uniform vec3 uSun; uniform float uA;
varying vec3 vP, vWN, vW;
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW);
  float f = pow(clamp(-dot(N, V)*2.8, 0.0, 1.0), 2.5);
  float lit = 0.25 + 0.75*smoothstep(-.2, .6, dot(N, uSun));
  gl_FragColor = vec4(vec3(.2,.5,1.0)*f*lit*uA, 1.0);
}`

const RING_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const RING_FS = `
uniform float uA;
varying vec3 vP;
void main(){
  float t = (length(vP.xy) - ${(R * 1.35).toFixed(1)}) / ${(R * 0.75).toFixed(1)};
  float bands = 0.5 + 0.5 * sin(t * 70.0 + sin(t * 19.0) * 2.0);
  float a = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.85, t) * (0.12 + 0.5 * bands);
  gl_FragColor = vec4(mix(vec3(.78,.9,1.0), vec3(.3,.6,1.0), t), a * uA);
}`

/* realistic Earth: surface, clouds (with shadows), atmosphere, moon */
const CLOUD = `
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
// one cloud function shared by the cloud shell and the cloud shadows on the ground,
// so shadows always sit exactly under the clouds that cast them
float cloud_d(vec3 p, float t){
  p = rotY(p, t*0.004);
  float lat = abs(p.y);
  vec3 q = p*2.6;
  float w = fbm(q*1.3 + 3.0, 3);
  float d = fbm(q + w*1.1 + vec3(0.0, 0.0, t*0.003), O4);
  float band = 0.62 + 0.38*sin(lat*9.0 + w*3.2);
  d = d*band + fbm(p*9.0, 3)*0.16;
  return smoothstep(0.48, 0.72, d);
}
`

const EARTH_FS = `
uniform vec3 uSun, uSunL; uniform float uTime, uFade, uBump;
varying vec3 vP, vWN, vW;
${GLSL_NOISE}
${CLOUD}
void main(){
  vec3 N0 = normalize(vWN), V = normalize(cameraPosition - vW);
  vec3 p = normalize(vP);
  float lat = abs(p.y);

  // continents
  vec3 q = p*2.0;
  float warp = fbm(q*1.6 + 4.0, 3);
  float cont = fbm(q + warp*0.9 + 1.0, O6);
  const float SEA = 0.5;
  float land = smoothstep(SEA - 0.004, SEA + 0.012, cont);
  float depth = clamp((SEA - cont)/0.2, 0.0, 1.0);
  float hgt = clamp((cont - SEA)/0.25, 0.0, 1.5);
  float fine = fbm(p*14.0 + 3.0, 3);

  // climate: deserts in the subtropical belt, forests where it is wet, tundra and ice near the poles
  float belt = exp(-pow((lat - 0.30)*4.2, 2.0));
  float moist = fbm(p*3.4 + 9.0, 4);
  float dry = clamp(belt*1.25 + (0.5 - moist)*1.3, 0.0, 1.0);
  float cold = smoothstep(0.62, 0.86, lat + (cont - 0.5)*0.35);
  float rain = 1.0 - dry;

  vec3 forest = mix(vec3(.018,.065,.02), vec3(.045,.11,.03), fbm(p*20.0, 2));
  vec3 grass = mix(vec3(.10,.17,.05), vec3(.17,.20,.07), fine);
  vec3 desert = mix(vec3(.36,.26,.14), vec3(.52,.38,.20), fine);
  vec3 terr = mix(grass, forest, smoothstep(.35,.75, rain*(1.0 - belt*0.5))*(1.0 - cold));
  terr = mix(terr, desert, smoothstep(.40,.75, dry));
  terr = mix(terr, vec3(.21,.20,.17), cold*0.8);
  terr = mix(terr, vec3(.28,.25,.23), smoothstep(.35,.70, hgt)*0.8);
  terr = mix(terr, vec3(.90,.93,.97), smoothstep(.55,.95, hgt + (lat - 0.5)*0.5));
  terr *= 0.8 + 0.4*fine;
  float ice = smoothstep(.84, .92, lat + (cont - 0.5)*0.08 + (fine - 0.5)*0.06);

  // ocean: turquoise shelves fading to deep blue
  vec3 sea_c = mix(vec3(.03,.28,.38), vec3(.01,.09,.26), smoothstep(0.0, .35, depth));
  sea_c = mix(sea_c, vec3(.003,.02,.085), smoothstep(.3, 1.0, depth));

  vec3 alb = mix(sea_c, terr, land);
  alb = mix(alb, vec3(.86,.90,.96), ice);

  // relief: derivative bump (skipped on the low tier)
  #ifndef LOW
  float hb = (hgt*0.9 + fine*0.25)*land;
  vec3 dpx = dFdx(vW), dpy = dFdy(vW); float dhx = dFdx(hb), dhy = dFdy(hb);
  vec3 r1 = cross(dpy, N0), r2 = cross(N0, dpx); float det = dot(dpx, r1);
  vec3 grad = sign(det)*(dhx*r1 + dhy*r2);
  vec3 N = normalize(abs(det)*N0 - uBump*grad);
  #else
  vec3 N = N0;
  #endif

  float d0 = dot(N0, uSun);
  float d = max(dot(N, uSun), 0.0);
  float wet = (1.0 - land)*(1.0 - ice);
  vec3 H = normalize(uSun + V);
  float nh = max(dot(N0, H), 0.0);
  float fres = pow(1.0 - max(dot(N0, V), 0.0), 5.0);

  // clouds shade the ground
  vec3 cp = normalize(p - uSunL*0.018);
  float cs = cloud_d(cp, uTime);
  float shadow = 1.0 - cs*0.55;

  float spec = (pow(nh, 260.0)*1.4 + pow(nh, 36.0)*0.12)*wet;
  vec3 sunc = vec3(1.0, .96, .90);
  vec3 col = alb*(sunc*d*1.35*shadow + vec3(.010,.018,.040));
  col += spec*sunc*(1.0 - cs*0.9)*shadow;
  col += vec3(.05,.12,.25)*fres*wet*0.4*(0.25 + max(d0, 0.0));

  // warm light along the terminator
  float tw = exp(-pow(d0*6.0, 2.0));
  col += vec3(.30,.10,.03)*tw*0.10*(0.3 + land);

  // city lights on the dark side, hidden under cloud
  float night = smoothstep(.10, -.12, d0);
  if (night > 0.001 && land > 0.001) {
    float pop = smoothstep(.50, .70, fbm(p*7.0 + 2.0, O4))*smoothstep(.38, .55, fbm(p*4.0 + 8.0, 3));
    float dots = smoothstep(.68, .90, noise(p*90.0));
    float lights = land*(1.0 - ice)*night*pop*(0.35 + dots*1.8)*(1.0 - smoothstep(.55, .9, dry)*0.8)*(1.0 - cs*0.85);
    col += vec3(1.0, .70, .35)*lights*1.2;
  }

  // aerial haze toward the limb
  float haze = pow(1.0 - max(dot(N0, V), 0.0), 2.2);
  col = mix(col, vec3(.35,.55,.95)*(max(d0, 0.0)*0.9 + 0.15), haze*0.35*clamp(d0*3.0 + 0.5, 0.0, 1.0));

  gl_FragColor = vec4(col, uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const CLOUD_FS = `
uniform vec3 uSun, uSunL; uniform float uTime, uFade;
varying vec3 vP, vWN, vW;
${GLSL_NOISE}
${CLOUD}
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW);
  vec3 p = normalize(vP);
  float c = cloud_d(p, uTime);
  if (c < 0.01) discard;
  float cs = cloud_d(normalize(p + uSunL*0.025), uTime);
  float self = 1.0 - clamp(cs - c*0.5, 0.0, 1.0)*0.5;
  float d0 = dot(N, uSun);
  float d = smoothstep(-.12, .55, d0);
  vec3 col = vec3(.96,.97,1.0)*(d*1.25*self + 0.02);
  float tw = exp(-pow(d0*5.0, 2.0));
  col += vec3(.50,.18,.06)*tw*0.35*c;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += vec3(.30,.50,.90)*rim*0.25*d;
  gl_FragColor = vec4(col, c*0.95*uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// thin limb glow from outside (back faces) + a haze skin over the disc (front faces)
const EARTH_ATMO_FS = `
uniform vec3 uSun; uniform float uFade;
varying vec3 vP, vWN, vW;
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW);
  float f = pow(clamp(-dot(N, V)*2.8, 0.0, 1.0), 2.5);
  float d0 = dot(N, uSun);
  float lit = 0.15 + 0.85*smoothstep(-.35, .5, d0);
  float sunset = exp(-pow((d0 - 0.05)*4.5, 2.0));
  vec3 c = mix(vec3(.25,.55,1.0), vec3(1.0,.45,.15), sunset*0.75);
  gl_FragColor = vec4(c*f*lit*uFade*1.6, 1.0);
}`
const EARTH_HAZE_FS = `
uniform vec3 uSun; uniform float uFade;
varying vec3 vP, vWN, vW;
void main(){
  vec3 N = normalize(vWN), V = normalize(cameraPosition - vW);
  float f = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  float lit = smoothstep(-.2, .6, dot(N, uSun));
  gl_FragColor = vec4(vec3(.30,.58,1.0)*f*lit*uFade*0.9, 1.0);
}`

const MOON_VS = `
varying vec2 vUv; varying vec3 vN;
void main(){
  vUv = uv*vec2(3.0, 2.0);
  vN = normalize(mat3(modelMatrix)*normal);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0);
}`
const MOON_FS = `
uniform sampler2D uMap; uniform vec3 uSun; uniform float uFade;
varying vec2 vUv; varying vec3 vN;
void main(){
  vec3 t = texture2D(uMap, vUv).rgb;
  float d = max(dot(normalize(vN), uSun), 0.0);
  gl_FragColor = vec4(t*vec3(1.0,.97,.93)*(d*1.5 + 0.015), uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

const NEBULA_VS = `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const NEBULA_FS = `
varying vec3 vD;
${GLSL_NOISE}
void main(){
  vec3 d = normalize(vD);
  vec3 bn = normalize(vec3(.6, .7, -.05));
  float band = exp(-pow(dot(d, bn)*3.0, 2.0));
  float n = fbm(d*3.5 + 2.0, 5), m = fbm(d*9.0 + 5.0, 4);
  float dust = smoothstep(.45, .75, fbm(d*6.0 + 20.0, 4));
  vec3 col = vec3(.01,.04,.16)*band*(.5 + n*1.6) + vec3(.03,.12,.34)*band*pow(n,3.0)*1.8 + vec3(.0,.08,.2)*band*m*n*.5;
  col *= (1.0 - dust*.55*band);
  float ends = smoothstep(.25, .65, abs(dot(d, vec3(.759,-.651,0.0))));
  col *= 1.0 - ends*.95;
  gl_FragColor = vec4(col * 0.45, 1.0);
}`
const SKY_FS = `uniform samplerCube tCube; varying vec3 vD; void main(){ gl_FragColor = vec4(textureCube(tCube, normalize(vD)).rgb, 1.0); }`

const FLAME_VS = `
varying vec2 vUv; varying vec3 vN, vV;
void main(){
  vUv = uv; vN = normalMatrix * normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`
const FLAME_FS = `
uniform float uTime, uThrust, uCore;
varying vec2 vUv; varying vec3 vN, vV;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h2(i), h2(i+vec2(1.,0.)), f.x), mix(h2(i+vec2(0.,1.)), h2(i+vec2(1.,1.)), f.x), f.y); }
void main(){
  float t = vUv.y;
  float fl = n2(vec2(vUv.x*12.0, t*5.0 - uTime*14.0))*0.6 + n2(vec2(vUv.x*25.0 + 3.0, t*11.0 - uTime*22.0))*0.4;
  float edge = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 1.4);
  float fade = pow(1.0 - t, 1.3);
  float diamond = 0.78 + 0.22*sin(t*38.0 - uTime*6.0);
  float a = edge * fade * (0.55 + 0.9*fl) * diamond * uThrust;
  vec3 hot = mix(vec3(1.0,.95,.8), vec3(1.0,.55,.12), smoothstep(0.05,.55,t));
  hot = mix(hot, vec3(.8,.15,.05), smoothstep(.55,1.0,t));
  vec3 core = mix(vec3(1.0), vec3(.55,.75,1.0), smoothstep(.2,.9,t));
  vec3 col = mix(hot, core, uCore);
  gl_FragColor = vec4(col * (1.0 + 1.5*(1.0 - t)), a);
}`

const SMOKE_VS = `
attribute float aSize; attribute float aAlpha; attribute float aHeat;
uniform float uScale; varying float vA; varying float vH;
void main(){
  vA = aAlpha; vH = aHeat;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, 220.0);
  gl_Position = projectionMatrix * mv;
}`
const SMOKE_FS = `
uniform vec3 uTint; varying float vA; varying float vH;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  if (d > 1.0 || vA < 0.003) discard;
  float a = 1.0 - d; a = a*a*(3.0 - 2.0*a);
  vec3 col = mix(uTint, vec3(1.0,.62,.25), vH) * (1.0 + vH*1.2);
  gl_FragColor = vec4(col, a * vA);
}`

/* helpers */
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const at = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => (o.position.set(x, y, z), o)
const gy = (x: number, z: number) => Math.sqrt(R * R - x * x - z * z) - R
const { clamp, lerp, smoothstep: sstep } = THREE.MathUtils

const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })

// sheen / clearcoat are costly: the low tier gets a plain standard material with the same colours
const phys = (p: THREE.MeshPhysicalMaterialParameters): THREE.Material => {
	if (!Q.low) return new THREE.MeshPhysicalMaterial(p)
	/* eslint-disable @typescript-eslint/no-unused-vars */
	const { sheen, sheenRoughness, sheenColor, clearcoat, clearcoatRoughness, ...rest } = p
	/* eslint-enable @typescript-eslint/no-unused-vars */
	return new THREE.MeshStandardMaterial(rest as THREE.MeshStandardMaterialParameters)
}
const basic = (color: string, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color, ...o })
const glow_mat = (color: string, opacity: number) =>
	new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })

// characters, rocket and flags always use smooth geometry
const sph_g = (r: number) => new THREE.SphereGeometry(r, 20, 14)
const cap_g = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 8, 20)
const rb_g = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r)

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => at(new THREE.Mesh(geo, mat), x, y, z)
const ring_at = (r: number, t: number, mat: THREE.Material, y: number) => {
	const m = mesh(new THREE.TorusGeometry(r, t, 12, 36), mat, 0, y, 0)
	m.rotation.x = Math.PI / 2
	return m
}

// scale: canvases are drawn in "design" pixels but allocated bigger so they stay crisp
const canvas = (w: number, h = w, scale = 1) => {
	const c = document.createElement('canvas')
	c.width = w * scale
	c.height = h * scale
	const x = c.getContext('2d')!
	x.scale(scale, scale)
	return [c, x] as const
}
const srgb = (c: HTMLCanvasElement) => {
	const t = new THREE.CanvasTexture(c)
	t.colorSpace = THREE.SRGBColorSpace
	t.anisotropy = ANISO
	return t
}

let blob_tex: THREE.CanvasTexture | null = null
function blob(size: number) {
	if (!blob_tex) {
		const [c, x] = canvas(64)
		const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
		g.addColorStop(0, 'rgba(0,0,0,.7)')
		g.addColorStop(1, 'rgba(0,0,0,0)')
		x.fillStyle = g
		x.fillRect(0, 0, 64, 64)
		blob_tex = new THREE.CanvasTexture(c)
	}
	const m = new THREE.Mesh(
		new THREE.PlaneGeometry(size, size),
		new THREE.MeshBasicMaterial({ map: blob_tex, transparent: true, depthWrite: false })
	)
	m.rotation.x = -Math.PI / 2
	m.position.y = 0.04
	return m
}

function fabric_texture() {
	const [c, x] = canvas(128)
	x.fillStyle = '#808080'
	x.fillRect(0, 0, 128, 128)
	x.strokeStyle = '#5c5c5c'
	x.lineWidth = 1.5
	for (let i = 0; i < 128; i += 4) {
		x.beginPath()
		x.moveTo(0, i)
		x.lineTo(128, i)
		x.stroke()
		x.beginPath()
		x.moveTo(i, 0)
		x.lineTo(i, 128)
		x.stroke()
	}
	for (let i = 0; i < 900; i++) {
		x.fillStyle = Math.random() < 0.5 ? '#8c8c8c' : '#727272'
		x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2)
	}
	const t = new THREE.CanvasTexture(c)
	t.wrapS = t.wrapT = THREE.RepeatWrapping
	t.repeat.set(3, 3)
	t.anisotropy = ANISO
	return t
}

function st_patch_texture() {
	const [c, x] = canvas(128, 128, 2)
	x.fillStyle = '#0b1a33'
	x.beginPath()
	x.arc(64, 64, 62, 0, 7)
	x.fill()
	x.strokeStyle = '#6cc6ff'
	x.lineWidth = 6
	x.beginPath()
	x.arc(64, 64, 56, 0, 7)
	x.stroke()
	x.fillStyle = '#fff'
	x.font = 'bold 58px Arial, sans-serif'
	x.textAlign = 'center'
	x.textBaseline = 'middle'
	x.fillText('ST', 64, 68)
	return srgb(c)
}

/* astronaut */
function build_astronaut(fab: THREE.Texture, patch_tex: THREE.Texture) {
	const suit = phys({ color: '#c9ccd3', roughness: 0.78, bumpMap: fab, bumpScale: 1.5, sheen: 0.2, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff') })
	const dusty = phys({ color: '#c4c4c8', roughness: 0.9, bumpMap: fab, bumpScale: 1.5 })
	const metal = std('#bfc6d1', 0.28, 0.95)
	const dark = std('#1d2027', 0.65, 0.25)
	const rubber = std('#121418', 0.9, 0)
	const glove = std('#b4b9c3', 0.7, 0.05)
	const gold = phys({ color: '#e3b04b', metalness: 1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03 })
	const cap = cap_g
	const sph = sph_g
	const rb = rb_g

	const b = new THREE.Group()
	b.add(mesh(rb(0.42, 0.22, 0.28, 0.08), suit, 0, 1.08, 0), ring_at(0.2, 0.03, metal, 1.2))
	b.add(mesh(rb(0.56, 0.5, 0.36, 0.13), suit, 0, 1.45, 0), ring_at(0.17, 0.035, metal, 1.72))

	// chest control unit
	b.add(mesh(rb(0.32, 0.18, 0.06, 0.02), dark, 0, 1.38, 0.2))
	b.add(mesh(new THREE.PlaneGeometry(0.12, 0.06), basic('#4fc3ff'), -0.07, 1.41, 0.232))
	;['#e5483a', '#ffffff', '#3aa0ff', '#f0a030', '#ffffff', '#e5483a'].forEach((c, i) => {
		const bt = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10), basic(c), 0.02 + (i % 3) * 0.045, 1.405 - Math.floor(i / 3) * 0.04, 0.235)
		bt.rotation.x = Math.PI / 2
		b.add(bt)
	})

	// patches: country flag (left), ST (right)
	const flag_patch_mat = new THREE.MeshStandardMaterial({ color: '#445566', roughness: 0.85 })
	b.add(mesh(new THREE.PlaneGeometry(0.14, 0.095), flag_patch_mat, -0.14, 1.6, 0.186))
	b.add(mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: patch_tex, transparent: true, roughness: 0.8 }), 0.14, 1.6, 0.186))

	const hose = (s: number, col: string) => {
		const pts = [[s * 0.1, 1.36, 0.22], [s * 0.2, 1.12, 0.3], [s * 0.36, 1.0, 0.1], [s * 0.34, 1.2, -0.22]].map((p) => new THREE.Vector3(p[0], p[1], p[2]))
		return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.018, 8), std(col, 0.6, 0.2))
	}
	b.add(hose(1, '#d0d4da'), hose(-1, '#d9772b'))

	// backpack
	b.add(mesh(rb(0.52, 0.68, 0.3, 0.07), suit, 0, 1.45, -0.38), mesh(rb(0.4, 0.12, 0.26, 0.04), dark, 0, 1.82, -0.38))
	b.add(mesh(cap(0.07, 0.4), metal, 0.2, 1.42, -0.56), mesh(cap(0.07, 0.4), metal, -0.2, 1.42, -0.56))
	b.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.45, 8), metal, 0.18, 2.02, -0.4), mesh(sph(0.02), metal, 0.18, 2.25, -0.4))

	// helmet
	const head = at(new THREE.Group(), 0, 1.92, 0)
	head.add(mesh(new THREE.SphereGeometry(0.3, 48, 32), suit))
	head.add(mesh(new THREE.SphereGeometry(0.306, 48, 32, Math.PI / 2 - 1.05, 2.1, Math.PI * 0.3, Math.PI * 0.42), gold))
	const lamp_mat = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#fff6d8', emissiveIntensity: 2 })
	for (const s of [-1, 1]) {
		head.add(mesh(sph(0.04), dark, s * 0.3, 0, 0))
		const l = mesh(rb(0.05, 0.035, 0.06, 0.012), lamp_mat, s * 0.2, 0.2, 0.2)
		l.rotation.y = s * 0.5
		head.add(l)
	}
	b.add(head)

	const leg = (x: number) => {
		const hip = at(new THREE.Group(), x, 1.02, 0)
		hip.add(mesh(sph(0.15), suit), mesh(cap(0.14, 0.3), suit, 0, -0.23, 0))
		const knee = at(new THREE.Group(), 0, -0.46, 0)
		knee.add(mesh(sph(0.125), metal), mesh(cap(0.115, 0.26), dusty, 0, -0.2, 0))
		knee.add(mesh(rb(0.22, 0.17, 0.42, 0.06), dark, 0, -0.46, 0.07), mesh(rb(0.24, 0.04, 0.44, 0.015), rubber, 0, -0.55, 0.07), ring_at(0.1, 0.02, metal, -0.38))
		hip.add(knee)
		return { hip, knee }
	}
	const legs = [leg(-0.15), leg(0.15)]
	legs.forEach((l) => b.add(l.hip))

	const arm = (x: number) => {
		const sh = at(new THREE.Group(), x, 1.58, 0)
		sh.add(mesh(sph(0.13), suit), mesh(cap(0.095, 0.2), suit, 0, -0.2, 0))
		const el = at(new THREE.Group(), 0, -0.38, 0)
		el.add(mesh(sph(0.09), metal), mesh(cap(0.082, 0.2), suit, 0, -0.18, 0), ring_at(0.075, 0.022, metal, -0.34))
		el.add(mesh(rb(0.1, 0.11, 0.07, 0.03), glove, 0, -0.44, 0.01), mesh(rb(0.1, 0.07, 0.05, 0.02), glove, 0, -0.52, 0.02), mesh(cap(0.024, 0.05), glove, 0.06, -0.42, 0.03))
		sh.add(el)
		return { sh, el }
	}
	const arms = [arm(-0.37), arm(0.37)]
	arms.forEach((a) => b.add(a.sh))

	b.scale.setScalar(0.87)
	const g = new THREE.Group()
	g.add(b, blob(1.9))
	return { g, b, legs, arms, flag_patch_mat }
}

/* Billu: chibi astronaut kitten
   everything that animates is driven from `state` inside update(), so quick repeated
   clicks can never leave the mouth, eyes or arms stuck in a pose */
function name_tag(text: string) {
	const [c, x] = canvas(256, 96, 2)
	x.fillStyle = 'rgba(11,23,48,.85)'
	x.beginPath()
	x.roundRect(8, 12, 240, 72, 36)
	x.fill()
	x.strokeStyle = '#6cc6ff'
	x.lineWidth = 4
	x.stroke()
	x.fillStyle = '#fff'
	x.font = 'bold 46px Arial, sans-serif'
	x.textAlign = 'center'
	x.textBaseline = 'middle'
	x.fillText(text, 128, 50)
	const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: srgb(c), transparent: true, depthWrite: false }))
	sp.scale.set(0.62, 0.23, 1)
	return sp
}

function build_cat(fab: THREE.Texture, patch_tex: THREE.Texture) {
	const g = new THREE.Group()
	const b = new THREE.Group()
	const state = { hover: false, walking: false, ph: 0, mouth: 0, joy: 0, wave: 0, nod: 0, hop: 0, last_click: 0 }

	const suit = phys({ color: '#cdd0d7', roughness: 0.7, bumpMap: fab, bumpScale: 0.8, sheen: 0.2, sheenRoughness: 0.7, sheenColor: new THREE.Color('#fff') })
	const dusty = phys({ color: '#d6d8de', roughness: 0.85, bumpMap: fab, bumpScale: 0.8 })
	const metal = std('#c9d0db', 0.28, 0.9)
	const dark = std('#1d2027', 0.6, 0.25)
	const rubber = std('#121418', 0.9, 0)
	const rim_mat = std('#e8edf5', 0.25, 0.8)
	const visor_mat = phys({ color: '#04070f', metalness: 0.4, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.8 })
	const glow = basic('#8ff0ff')
	const blue_glow = basic('#3aa0ff')
	const white = basic('#fff')
	const pink = basic('#ff8fb1')
	const pad_mat = std('#ff9bb8', 0.7, 0)
	const cap = cap_g
	const sph = sph_g
	const rb = rb_g

	// torso
	const torso = at(new THREE.Group(), 0, 0.43, 0)
	b.add(torso)
	torso.add(mesh(rb(0.3, 0.28, 0.22, 0.09), suit))
	const waist = ring_at(0.125, 0.014, metal, -0.12)
	waist.scale.set(1.1, 0.85, 1)
	torso.add(waist)
	const waist_glow = ring_at(0.125, 0.006, blue_glow, -0.095)
	waist_glow.scale.set(1.1, 0.85, 1)
	torso.add(waist_glow)

	torso.add(mesh(rb(0.14, 0.09, 0.03, 0.012), dark, 0.03, 0.03, 0.108))
	torso.add(mesh(new THREE.PlaneGeometry(0.07, 0.035), basic('#6dffc4'), 0.012, 0.045, 0.1245))
	;['#ff5a5a', '#ffd24a', '#3aa0ff'].forEach((c, i) => {
		const bt = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10), basic(c), i * 0.03, 0.012, 0.1245)
		bt.rotation.x = Math.PI / 2
		torso.add(bt)
	})
	torso.add(mesh(new THREE.PlaneGeometry(0.055, 0.055), new THREE.MeshStandardMaterial({ map: patch_tex, transparent: true, roughness: 0.8 }), -0.09, 0.07, 0.113))

	torso.add(mesh(rb(0.22, 0.24, 0.1, 0.04), suit, 0, 0.03, -0.15), mesh(rb(0.16, 0.04, 0.08, 0.015), dark, 0, 0.16, -0.15))
	for (const s of [-1, 1]) torso.add(mesh(cap(0.025, 0.1), metal, s * 0.085, 0, -0.215))

	// legs
	const boot = () => {
		const g2 = new THREE.Group()
		g2.add(mesh(rb(0.11, 0.07, 0.17, 0.03), dark), mesh(rb(0.115, 0.016, 0.175, 0.008), rubber, 0, -0.035, 0), mesh(rb(0.08, 0.008, 0.02, 0.003), blue_glow, 0, 0, 0.087))
		return g2
	}
	const leg = (x: number) => {
		const hip = at(new THREE.Group(), x, 0.3, 0)
		hip.add(mesh(sph(0.055), suit), at(mesh(cap(0.048, 0.05), suit), 0, -0.065, 0))
		const knee = at(new THREE.Group(), 0, -0.13, 0)
		knee.add(mesh(sph(0.04), metal), at(mesh(cap(0.044, 0.03), dusty), 0, -0.07, 0), ring_at(0.046, 0.01, blue_glow, -0.1), at(boot(), 0, -0.135, 0.02))
		hip.add(knee)
		return { hip, knee }
	}
	const legs = [leg(-0.08), leg(0.08)]
	legs.forEach((l) => b.add(l.hip))

	// arms with paw gloves
	const arm = (x: number) => {
		const sh = at(new THREE.Group(), x, 0.52, 0)
		sh.add(mesh(sph(0.055), suit), at(mesh(cap(0.04, 0.06), suit), 0, -0.09, 0))
		const el = at(new THREE.Group(), 0, -0.16, 0)
		el.add(mesh(sph(0.04), metal), at(mesh(cap(0.037, 0.04), suit), 0, -0.06, 0), ring_at(0.04, 0.009, blue_glow, -0.105))
		const paw = at(new THREE.Group(), 0, -0.15, 0.01)
		paw.add(mesh(sph(0.055), suit), mesh(new THREE.SphereGeometry(0.024, 12, 8).scale(1, 0.85, 0.4), pad_mat, 0, -0.005, 0.048))
		for (const dx of [-0.026, 0, 0.026]) paw.add(mesh(new THREE.SphereGeometry(0.011, 8, 6).scale(1, 1, 0.5), pad_mat, dx, 0.028 - Math.abs(dx) * 0.5, 0.05))
		el.add(paw)
		sh.add(el)
		return { sh, el }
	}
	const arms = [arm(-0.18), arm(0.18)]
	arms.forEach((a) => b.add(a.sh))

	// tail: suit segments, metal rings, glowing tip
	const tail = at(new THREE.Group(), 0, 0.3, -0.12)
	const orient = new THREE.Group()
	orient.rotation.x = -1.15
	tail.add(orient)
	const tail_segs: THREE.Group[] = []
	const N = 7
	const SL = 0.055
	let parent: THREE.Group = orient
	for (let i = 0; i < N; i++) {
		const r0 = 0.024 - i * 0.0014
		const r1 = r0 - 0.0014
		const seg = at(new THREE.Group(), 0, i ? SL : 0, 0)
		seg.rotation.x = i ? 0.17 : 0
		seg.add(mesh(new THREE.SphereGeometry(r0 * 0.97, 14, 10), suit))
		seg.add(mesh(new THREE.CylinderGeometry(r1, r0, SL, 14, 1, true).translate(0, SL / 2, 0), suit))
		if (i % 2 === 1) seg.add(ring_at(r0 * 1.05, 0.005, i > 3 ? blue_glow : metal, SL * 0.5))
		if (i === N - 1) seg.add(at(mesh(sph(r1 * 1.3), glow), 0, SL, 0), at(mesh(sph(r1 * 2.6), glow_mat('#5db8ff', 0.3)), 0, SL, 0))
		parent.add(seg)
		tail_segs.push(seg)
		parent = seg
	}
	b.add(tail)

	// helmet
	const HR = 0.33
	const VR = HR + 0.012
	const head = at(new THREE.Group(), 0, 0.84, 0.01)
	head.add(mesh(new THREE.SphereGeometry(HR, 56, 40), suit))
	head.add(mesh(new THREE.SphereGeometry(HR + 0.004, 56, 40, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.2, Math.PI * 0.62), rim_mat))
	head.add(mesh(new THREE.SphereGeometry(HR + 0.009, 56, 40, Math.PI / 2 - 1.22, 2.44, Math.PI * 0.225, Math.PI * 0.56), visor_mat))
	head.add(mesh(new THREE.SphereGeometry(HR + 0.013, 24, 12, Math.PI / 2 + 0.3, 0.6, Math.PI * 0.3, Math.PI * 0.18), glow_mat('#fff', 0.18)))
	head.add(ring_at(0.19, 0.028, metal, -0.29), ring_at(0.195, 0.007, blue_glow, -0.262))
	for (const s of [-1, 1]) head.add(mesh(sph(0.05), dark, s * 0.325, -0.02, 0), at(mesh(sph(0.018), blue_glow), s * 0.368, -0.02, 0))

	// antenna with a pulsing ball
	head.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 8), metal, 0, 0.36, -0.06))
	const orb_mat = new THREE.MeshStandardMaterial({ color: '#1e5fb8', emissive: '#3aa0ff', emissiveIntensity: 1.5 })
	const orb_mesh = mesh(sph(0.03), orb_mat, 0, 0.43, -0.06)
	head.add(orb_mesh)

	// face elements sit on the visor surface
	const face = (x: number, y: number) => {
		const z = Math.sqrt(VR * VR - x * x - y * y)
		const f = at(new THREE.Group(), x, y, z)
		f.rotation.order = 'YXZ'
		f.rotation.set(-Math.atan2(y, z), Math.atan2(x, z), 0)
		head.add(f)
		return f
	}
	const blush_mat = new THREE.MeshBasicMaterial({ color: '#ff8fb1', transparent: true, opacity: 0.6 })
	const eyes: THREE.Group[] = []
	const happy: THREE.Mesh[] = []
	for (const s of [-1, 1]) {
		const f = face(s * 0.105, 0.04)
		const e = new THREE.Group()
		e.add(mesh(new THREE.SphereGeometry(0.062, 24, 18).scale(0.85, 1.15, 0.2), glow))
		e.add(at(mesh(new THREE.SphereGeometry(0.017, 10, 8), white), -0.014, 0.025, 0.012))
		e.add(at(mesh(new THREE.SphereGeometry(0.008, 8, 6), white), 0.018, -0.02, 0.012))
		f.add(e)
		eyes.push(e)
		const hp = at(mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 20, Math.PI), glow), 0, -0.015, 0.004)
		hp.visible = false
		f.add(hp)
		happy.push(hp)
		face(s * 0.18, -0.065).add(mesh(new THREE.CircleGeometry(0.032, 20).scale(1.4, 0.8, 1), blush_mat))
	}
	face(0, -0.045).add(mesh(sph(0.011), pink))

	// closed smile
	const smile = new THREE.Group()
	for (const k of [-1, 1]) {
		const w = mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 16, Math.PI), glow, k * 0.02, 0, 0)
		w.rotation.z = Math.PI
		smile.add(w)
	}
	face(0, -0.068).add(smile)

	// open mouth, only while meowing
	const mouth_g = face(0, -0.088)
	mouth_g.add(mesh(new THREE.SphereGeometry(0.03, 16, 12).scale(1, 1, 0.2), basic('#7a1233')))
	mouth_g.add(at(mesh(new THREE.SphereGeometry(0.016, 12, 8).scale(1.2, 0.7, 0.2), pink), 0, -0.012, 0.004))
	mouth_g.visible = false

	// ears
	const ear_in = new THREE.MeshStandardMaterial({ color: '#f6b4bb', roughness: 0.6, emissive: '#ff8fb1', emissiveIntensity: 0.25 })
	const ear_geo = new THREE.ConeGeometry(0.1, 0.19, 4).translate(0, 0.095, 0).scale(1, 1, 0.45)
	const ear_in_geo = new THREE.ConeGeometry(0.06, 0.13, 4).translate(0, 0.065, 0).scale(1, 1, 0.3)
	const ears: THREE.Group[] = []
	for (const s of [-1, 1]) {
		const ep = at(new THREE.Group(), s * 0.19, 0.22, -0.03)
		ep.rotation.set(0.1, 0, -s * 0.42)
		ep.userData.z = -s * 0.42
		ep.add(new THREE.Mesh(ear_geo, suit), at(new THREE.Mesh(ear_in_geo, ear_in), 0, 0.005, 0.02), ring_at(0.07, 0.008, metal, 0.01))
		head.add(ep)
		ears.push(ep)
	}
	b.add(head)

	// floating heart on click
	const heart_tex = (() => {
		const [c, x] = canvas(64, 64, 2)
		x.fillStyle = '#ff6f9d'
		x.shadowColor = '#ff9fbd'
		x.shadowBlur = 6
		x.beginPath()
		x.moveTo(32, 56)
		x.bezierCurveTo(4, 36, 6, 10, 24, 10)
		x.bezierCurveTo(30, 10, 32, 16, 32, 20)
		x.bezierCurveTo(32, 16, 34, 10, 40, 10)
		x.bezierCurveTo(58, 10, 60, 36, 32, 56)
		x.fill()
		return srgb(c)
	})()
	const heart = () => {
		const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: heart_tex, transparent: true, depthWrite: false }))
		sp.position.set((Math.random() < 0.5 ? -1 : 1) * 0.42 + rnd(-0.05, 0.05), 1.2, 0.3)
		sp.scale.setScalar(0.01)
		g.add(sp)
		gsap.timeline({ onComplete() { g.remove(sp); sp.material.dispose() } })
			.to(sp.scale, { x: 0.18, y: 0.18, duration: 0.3, ease: 'back.out(2)' })
			.to(sp.position, { y: 1.75, x: sp.position.x + rnd(-0.15, 0.15), duration: 1.4, ease: 'power1.out' }, 0)
			.to(sp.material, { opacity: 0, duration: 0.6 }, 0.8)
	}

	// hit area (the only thing the pointer ray tests), shadow, tag
	const hit = at(new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ visible: false })), 0, 0.72, 0.05)
	const tag = at(name_tag('Billu (Sakshi)'), 0, 1.62, 0)
	g.add(hit, b, blob(0.8), tag)

	let next_blink = 2
	let blink_t = -1
	let next_twitch = 4
	let twitch_t = -1
	let twitch_ear = 0
	let tph = 0
	let ear_x = 0.1
	let walk_amt = 0
	let h_amt = 0

	const update = (t: number, dt: number) => {
		const hv = state.hover

		// no click for a while: everything relaxes to rest, so the mouth can never stay open
		if (performance.now() / 1000 - state.last_click > 1.8) {
			const k = Math.min(1, dt * 10)
			state.mouth -= state.mouth * k
			state.joy -= state.joy * k
			state.wave -= state.wave * k
			state.nod -= state.nod * k
			state.hop -= state.hop * k
		}
		walk_amt += ((state.walking ? 1 : 0) - walk_amt) * Math.min(1, dt * 8)
		h_amt += ((hv ? 1 : 0) - h_amt) * Math.min(1, dt * 8)
		if (state.walking) state.ph += dt * 9
		const s = Math.sin(state.ph)
		const c = Math.cos(state.ph)

		torso.scale.set(1 + 0.008 * Math.sin(t * 1.9), 1 + 0.014 * Math.sin(t * 1.9), 1)
		b.position.y = state.hop + Math.abs(s) * 0.03 * walk_amt
		b.rotation.z = s * 0.03 * walk_amt

		legs[0].hip.rotation.x = -s * 0.5 * walk_amt
		legs[1].hip.rotation.x = s * 0.5 * walk_amt
		legs[0].knee.rotation.x = Math.max(0, c) * 0.8 * walk_amt
		legs[1].knee.rotation.x = Math.max(0, -c) * 0.8 * walk_amt

		arms.forEach((a, i) => {
			const side = i ? 1 : -1
			a.sh.rotation.x = (i ? s : -s) * 0.45 * walk_amt
			a.sh.rotation.z = side * (0.28 + (i ? 0.5 : 0.4) * h_amt + state.wave * (i ? 2.2 : 1.6))
			a.el.rotation.z = side * state.wave * Math.sin(t * 22) * 0.25
		})

		head.rotation.y = (Math.sin(t * 0.45) * 0.14 + Math.sin(t * 0.17 + 1) * 0.1) * (hv ? 0.25 : 1)
		head.rotation.x = state.nod
		head.rotation.z = h_amt * 0.2

		tph += dt * (hv ? 3.6 : 2.2)
		tail_segs.forEach((sg, i) => { sg.rotation.y = Math.sin(tph - i * 0.5) * (hv ? 0.14 : 0.09) })
		orb_mat.emissiveIntensity = 0.8 + 1.6 * Math.max(0, Math.sin(t * 3.2))
		orb_mesh.scale.setScalar(1 + 0.18 * Math.sin(t * (hv ? 6 : 2.5)))

		if (blink_t < 0 && t > next_blink) blink_t = 0
		let lid = 0.08
		if (blink_t >= 0) {
			blink_t += dt
			const p = blink_t / 0.18
			lid += (1 - lid) * Math.sin(Math.min(p, 1) * Math.PI)
			if (p >= 1) {
				blink_t = -1
				next_blink = t + rnd(2.5, 6)
			}
		}
		const happy_now = hv || state.joy > 0.5
		eyes.forEach((e) => {
			e.visible = !happy_now
			e.scale.y = Math.max(0.08, 1 - lid)
		})
		happy.forEach((h) => { h.visible = happy_now })

		const mo = clamp(state.mouth, 0, 1)
		const open = mo > 0.06
		mouth_g.visible = open
		smile.visible = !open
		mouth_g.scale.set(1, Math.max(0.05, mo), 1)

		if (twitch_t < 0 && t > next_twitch) {
			twitch_t = 0
			twitch_ear = Math.random() < 0.5 ? 0 : 1
		}
		ear_x += ((happy_now ? -0.12 : 0.1) - ear_x) * Math.min(1, dt * 8)
		ears.forEach((e, i) => {
			let z = e.userData.z as number
			if (twitch_t >= 0 && i === twitch_ear) z += Math.sin(Math.min(twitch_t / 0.35, 1) * Math.PI * 3) * 0.16
			e.rotation.z = z
			e.rotation.x = ear_x
		})
		if (twitch_t >= 0) {
			twitch_t += dt
			if (twitch_t > 0.35) {
				twitch_t = -1
				next_twitch = t + rnd(4, 9)
			}
		}
	}

	g.scale.setScalar(0.95)
	return { g, state, heart, update, hit }
}

/* flags */
const FW = 1.5
const FH = 1
const NW = 1.1
const NH = 0.38
const POLE = 4.4

// telescoping aluminium pole: 3 tapered sections, dark collars, gold finial, braced base plate
function build_pole(h: number) {
	const g = new THREE.Group()
	const base = new THREE.Group()
	const alu = new THREE.MeshStandardMaterial({ color: '#d4d9e1', roughness: 0.22, metalness: 1 })
	const dark = std('#14171d', 0.6, 0.5)
	const gold = std('#e3b04b', 0.2, 1)
	for (const [a, b, r] of [[0, 0.38, 0.04], [0.38, 0.7, 0.032], [0.7, 1, 0.024]]) {
		const len = (b - a) * h
		g.add(mesh(new THREE.CylinderGeometry(r * 0.92, r, len, 20), alu, 0, a * h + len / 2, 0))
		if (a > 0) g.add(mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.07, 20), dark, 0, a * h, 0))
	}
	g.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 16), gold, 0, h, 0))
	g.add(mesh(new THREE.SphereGeometry(0.055, 18, 14), gold, 0, h + 0.07, 0))
	g.add(mesh(new THREE.ConeGeometry(0.014, 0.14, 12), gold, 0, h + 0.17, 0))

	// the pole group is planted 0.2 below ground, so the base sits 0.2 above it
	base.position.y = 0.2
	base.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.04, 28), dark, 0, 0.02, 0))
	base.add(mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.22, 20), alu, 0, 0.13, 0), ring_at(0.07, 0.012, dark, 0.22))
	for (let i = 0; i < 3; i++) {
		const hold = new THREE.Group()
		hold.rotation.y = (i * Math.PI * 2) / 3
		const brace = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8), alu, 0.12, 0.14, 0)
		brace.rotation.z = -0.55
		hold.add(brace)
		base.add(hold)
	}
	return { g, base }
}

// cloth is anchored at the pole (x = 0) and streams right (dir = 1) or left (dir = -1)
function make_cloth(w: number, h: number, sx: number, sy: number, fab: THREE.Texture, y: number, rod_mat: THREE.Material, dir = 1) {
	const geo = new THREE.PlaneGeometry(w, h, sx, sy)
	geo.translate((dir * w) / 2, -h / 2, 0)
	const pos = geo.attributes.position
	const n = pos.count
	const s = w / 2.4
	const xs = new Float32Array(n)
	const ys = new Float32Array(n)
	const ax_a = new Float32Array(n)
	const u_a = new Float32Array(n)
	const v_a = new Float32Array(n)
	const fold_a = new Float32Array(n)

	// per-vertex constants, computed once
	for (let i = 0; i < n; i++) {
		const x = (xs[i] = pos.getX(i))
		const yy = (ys[i] = pos.getY(i))
		const ax = Math.abs(x)
		ax_a[i] = ax
		u_a[i] = ax / w
		v_a[i] = -yy / h
		fold_a[i] = Math.sin(ax * 7 + Math.sin(yy * 1.7) * 1.5) * 0.07 + Math.sin(ax * 15 + yy * 2) * 0.02 + Math.sin(ax * 3.1 + 1) * 0.05
	}

	const update = (t: number, amp: number) => {
		for (let i = 0; i < n; i++) {
			const ax = ax_a[i]
			const u = u_a[i]
			const v = v_a[i]
			const wave = amp * (Math.sin(ax * 3.2 - t * 7 + v * 1.5) + 0.35 * Math.sin(ax * 5.6 - t * 10.5 + ys[i] * 2.3))
			pos.setZ(i, (fold_a[i] + wave) * s * u * (0.1 + 0.9 * v))
			pos.setX(i, xs[i] - dir * w * u * u * amp * 0.1 * (1 + Math.sin(t * 4 + v * 2)))
		}
		pos.needsUpdate = true
		geo.computeVertexNormals()
	}
	update(0, 0)

	const bump = fab.clone()
	bump.repeat.set(10, 8)
	bump.needsUpdate = true
	const mat = new THREE.MeshStandardMaterial({ color: '#c4c8ce', roughness: 0.92, side: THREE.DoubleSide, bumpMap: bump, bumpScale: 1 })
	const group = at(new THREE.Group(), dir * 0.04, y, 0)
	const rod = mesh(new THREE.CylinderGeometry(0.016, 0.016, w + 0.06, 10), rod_mat, (dir * w) / 2, 0.01, 0)
	rod.rotation.z = Math.PI / 2
	group.add(new THREE.Mesh(geo, mat), rod)
	group.scale.x = 0.04
	return { group, mat, update }
}

function build_flag(fab: THREE.Texture, o: { dir?: 1 | -1; w?: number; h?: number; name?: boolean; pole_h?: number } = {}) {
	const { dir = 1, w = FW, h = FH, name = true, pole_h = POLE } = o
	const metal = std('#c9ced6', 0.3, 1)
	const g = new THREE.Group()
	const pole = build_pole(pole_h)
	g.add(pole.g, pole.base)

	const top = make_cloth(w, h, Q.cloth[0], Q.cloth[1], fab, pole_h - 0.3, metal, dir)
	g.add(top.group, ring_at(0.03, 0.007, metal, pole_h - 0.3), ring_at(0.03, 0.007, metal, pole_h - 0.3 - h))
	const cloths = [top.group]

	let low: ReturnType<typeof make_cloth> | null = null
	if (name) {
		low = make_cloth(NW, NH, Q.cloth[2], Q.cloth[3], fab, pole_h - 0.3 - h - 0.15, metal, dir)
		g.add(low.group, ring_at(0.03, 0.007, metal, pole_h - 0.3 - h - 0.15))
		cloths.push(low.group)
	}

	return {
		g,
		base: pole.base,
		cloths,
		mats: { flag: top.mat, name: (low ?? top).mat },
		update(t: number, a: number) {
			top.update(t, a)
			low?.update(t + 0.3, a)
		},
	}
}

// ShivayTech flag: navy field + your logo (drawn text until / unless the image loads)
function brand_flag_texture(logo_src?: string) {
	const [c, ctx] = canvas(960, 640)
	const x = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
	const t = srgb(c)
	const stars = Array.from({ length: 70 }, () => [Math.random() * 960, Math.random() * 640, 0.2 + Math.random() * 0.6])

	const draw = (img?: HTMLImageElement) => {
		x.shadowBlur = 0
		x.letterSpacing = '0px'
		const bg = x.createLinearGradient(0, 0, 960, 640)
		bg.addColorStop(0, '#030816')
		bg.addColorStop(0.6, '#0a1d46')
		bg.addColorStop(1, '#0b2a66')
		x.fillStyle = bg
		x.fillRect(0, 0, 960, 640)

		const gl = x.createRadialGradient(480, 300, 10, 480, 300, 420)
		gl.addColorStop(0, 'rgba(58,160,255,.4)')
		gl.addColorStop(1, 'rgba(58,160,255,0)')
		x.fillStyle = gl
		x.fillRect(0, 0, 960, 640)

		stars.forEach(([sx, sy, a]) => {
			x.fillStyle = `rgba(190,220,255,${a})`
			x.fillRect(sx, sy, 2, 2)
		})
		x.strokeStyle = '#6cc6ff'
		x.lineWidth = 14
		x.strokeRect(24, 24, 912, 592)
		x.lineWidth = 3
		x.strokeRect(46, 46, 868, 548)
		x.textAlign = 'center'
		x.textBaseline = 'middle'

		if (img?.naturalWidth) {
			// fit the logo into 760 x 440 and keep its aspect
			const k = Math.min(760 / img.naturalWidth, 440 / img.naturalHeight)
			const w = img.naturalWidth * k
			const h = img.naturalHeight * k
			x.shadowColor = '#3aa0ff'
			x.shadowBlur = 28
			x.drawImage(img, 480 - w / 2, 320 - h / 2, w, h)
			x.shadowBlur = 0
		} else {
			x.shadowColor = '#3aa0ff'
			x.shadowBlur = 40
			x.fillStyle = '#fff'
			x.font = 'bold 250px Arial, sans-serif'
			x.fillText('ST', 480, 255)
			x.shadowBlur = 0
			x.font = 'bold 92px Arial, sans-serif'
			x.letterSpacing = '10px'
			x.fillText('SHIVAYTECH', 480, 440)
			x.font = 'bold 34px Arial, sans-serif'
			x.letterSpacing = '14px'
			x.fillStyle = '#6cc6ff'
			x.fillText('TECHNOLOGY SOLUTIONS', 480, 520)
		}
		t.needsUpdate = true
	}

	draw()
	if (logo_src) {
		const img = new Image()
		img.crossOrigin = 'anonymous'
		img.decoding = 'async'
		img.onload = () => draw(img)
		img.src = logo_src
	}
	return t
}

/* rocket */
// painted hull: white body, navy nose, blue band, sooty skirt, panel seams + rivets
function ship_texture(seams: number[]) {
	const Wd = 512
	const Hd = 1024
	const [c, x] = canvas(Wd, Hd)
	const Y = (v: number) => (1 - v) * Hd
	const SK = 0.053
	const NOSE = 0.579

	const body = x.createLinearGradient(0, 0, 0, Hd)
	body.addColorStop(0, '#e8ecf3')
	body.addColorStop(1, '#d2d8e2')
	x.fillStyle = body
	x.fillRect(0, 0, Wd, Hd)

	const ng = x.createLinearGradient(0, 0, 0, Y(NOSE))
	ng.addColorStop(0, '#0b1222')
	ng.addColorStop(1, '#1d2d54')
	x.fillStyle = ng
	x.fillRect(0, 0, Wd, Y(NOSE))

	x.fillStyle = '#2f8cff'
	x.fillRect(0, Y(NOSE), Wd, 9)
	x.fillStyle = '#6cc6ff'
	x.fillRect(0, Y(NOSE) + 9, Wd, 3)
	x.fillStyle = '#23272f'
	x.fillRect(0, Y(SK), Wd, Hd - Y(SK))

	const soot = x.createLinearGradient(0, Y(SK), 0, Y(0.24))
	soot.addColorStop(0, 'rgba(22,18,15,.72)')
	soot.addColorStop(1, 'rgba(22,18,15,0)')
	x.fillStyle = soot
	x.fillRect(0, Y(0.24), Wd, Y(SK) - Y(0.24))

	for (let i = 0; i < 70; i++) {
		const px = Math.random() * Wd
		const len = 40 + Math.random() * 220
		const g2 = x.createLinearGradient(0, Y(SK), 0, Y(SK) - len)
		g2.addColorStop(0, 'rgba(30,26,22,.22)')
		g2.addColorStop(1, 'rgba(30,26,22,0)')
		x.fillStyle = g2
		x.fillRect(px, Y(SK) - len, 1 + Math.random() * 3, len)
	}
	for (let i = 0; i < 6000; i++) {
		x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'
		x.fillRect(Math.random() * Wd, Math.random() * Hd, 2, 2)
	}

	x.strokeStyle = 'rgba(40,46,58,.35)'
	x.lineWidth = 1.5
	for (let i = 0; i <= 8; i++) {
		x.beginPath()
		x.moveTo(i * 64, 0)
		x.lineTo(i * 64, Hd)
		x.stroke()
	}
	seams.forEach((v) => {
		const y = Y(v)
		x.strokeStyle = 'rgba(25,28,36,.85)'
		x.lineWidth = 3
		x.beginPath()
		x.moveTo(0, y)
		x.lineTo(Wd, y)
		x.stroke()
		x.strokeStyle = 'rgba(255,255,255,.35)'
		x.lineWidth = 1.2
		x.beginPath()
		x.moveTo(0, y + 3)
		x.lineTo(Wd, y + 3)
		x.stroke()
		x.fillStyle = 'rgba(70,76,90,.85)'
		for (let px = 8; px < Wd; px += 18) {
			x.beginPath()
			x.arc(px, y + 8, 1.5, 0, 7)
			x.fill()
		}
	})
	return srgb(c)
}

function build_ship() {
	const g = new THREE.Group()
	const prof: [number, number][] = [[0, 0.35], [0.42, 0.35], [0.6, 0.5]]
	const cyl_n = 30
	for (let i = 0; i <= cyl_n; i++) prof.push([0.6, 0.5 + (2.9 * i) / cyl_n])
	for (let i = 1; i <= 24; i++) {
		const t = i / 24
		prof.push([0.6 * Math.pow(1 - t * t, 0.55), 3.4 + 1.9 * t])
	}
	const seams: number[] = []
	for (let i = 8; i <= 33; i += 5) seams.push(i / (prof.length - 1))

	const tex = ship_texture(seams)
	const hull = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.8, metalness: 0.3, roughness: 0.4, envMapIntensity: 1.5 })
	g.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 72), hull))

	const navy = std('#1a2236', 0.45, 0.8)
	const chrome = std('#d5dbe6', 0.25, 0.95)
	const dark_m = std('#14171d', 0.5, 0.6)
	const emissive = (c: string, i: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: i, side: THREE.DoubleSide })
	const arc = (r: number, h: number, len: number, mat: THREE.Material, y: number) =>
		mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true, -len / 2, len), mat, 0, y, 0)

	// logo + portholes
	const [lc, lx] = canvas(256, 256, 2)
	lx.fillStyle = '#0b1a33'
	lx.font = 'bold 150px Arial, sans-serif'
	lx.textAlign = 'center'
	lx.fillText('ST', 128, 150)
	lx.font = 'bold 28px Arial, sans-serif'
	lx.fillText('SHIVAYTECH', 128, 200)
	g.add(arc(0.605, 0.55, 0.86, new THREE.MeshBasicMaterial({ map: srgb(lc), transparent: true, side: THREE.DoubleSide }), 3.1))
	for (const th of [-0.42, 0, 0.42]) {
		const x = 0.604 * Math.sin(th)
		const z = 0.604 * Math.cos(th)
		const p = mesh(new THREE.CircleGeometry(0.07, 28), emissive('#9fd8ff', 1.6), x, 3.75, z)
		p.rotation.y = th
		const fr = mesh(new THREE.TorusGeometry(0.08, 0.013, 8, 28), chrome, x * 1.002, 3.75, z * 1.002)
		fr.rotation.y = th
		g.add(p, fr)
	}

	// airlock door (follows the hull) + glowing airlock behind it
	const DA = 1.1
	const DR = 0.615
	g.add(arc(0.602, DOOR_H + 0.1, 1.2, std('#0a0d14', 0.8, 0.2), DOOR_Y))
	const inner = arc(0.604, DOOR_H - 0.06, 1.04, emissive('#cfe8ff', 2.2), DOOR_Y)
	g.add(inner)
	const hx = -DR * Math.sin(DA / 2)
	const hz = DR * Math.cos(DA / 2)
	const door_geo = new THREE.CylinderGeometry(DR, DR, DOOR_H, 48, 1, true, -DA / 2, DA)
	door_geo.translate(-hx, 0, -hz)
	const door = at(new THREE.Group(), hx, DOOR_Y, hz)
	door.add(new THREE.Mesh(door_geo, new THREE.MeshStandardMaterial({ color: '#c3c9d2', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide })))
	g.add(door)

	// boarding ramp: hinged at the sill, grows out of the door
	const ramp = at(new THREE.Group(), 0, SILL_Y, 0.62)
	{
		const L = Math.hypot(SILL_Y, RAMP_RUN)
		const slope = Math.atan2(SILL_Y, RAMP_RUN)
		const deck = at(new THREE.Group(), 0, -SILL_Y / 2, RAMP_RUN / 2)
		deck.rotation.x = slope
		deck.add(mesh(new THREE.BoxGeometry(0.9, 0.05, L), std('#2a2f3a', 0.6, 0.6)))
		for (const s of [-1, 1]) {
			deck.add(mesh(new THREE.BoxGeometry(0.035, 0.03, L), basic('#3aa0ff'), s * 0.43, 0.03, 0))
			deck.add(mesh(new THREE.BoxGeometry(0.03, 0.2, L), chrome, s * 0.46, 0.1, 0))
		}
		for (let i = 0; i < 9; i++) deck.add(mesh(new THREE.BoxGeometry(0.8, 0.012, 0.04), dark_m, 0, 0.03, -L / 2 + (i + 0.5) * (L / 9)))
		ramp.add(deck)
	}
	ramp.scale.setScalar(0.001)
	ramp.visible = false
	g.add(ramp)

	// fins on the left / right (never block the doorway) + red / green nav lights
	const sh = new THREE.Shape()
	sh.moveTo(0, 0)
	sh.lineTo(0.85, -0.15)
	sh.lineTo(0.85, 0.35)
	sh.lineTo(0, 1.2)
	sh.closePath()
	const fin_geo = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false })
	fin_geo.translate(0, 0, -0.03)
	const small_fin = fin_geo.clone()
	small_fin.scale(0.55, 0.55, 1)
	const nav_mats: THREE.MeshStandardMaterial[] = []
	for (const s of [-1, 1]) {
		const h1 = new THREE.Group()
		h1.rotation.y = s > 0 ? 0 : Math.PI
		h1.add(mesh(fin_geo, navy, 0.56, 0.45, 0))
		const nm = new THREE.MeshStandardMaterial({ color: '#111', emissive: s > 0 ? '#2dff6a' : '#ff3030', emissiveIntensity: 1 })
		nav_mats.push(nm)
		h1.add(mesh(new THREE.SphereGeometry(0.032, 10, 8), nm, 1.41, 0.54, 0))
		const h2 = new THREE.Group()
		h2.rotation.y = h1.rotation.y
		const f2 = mesh(small_fin, navy, 0.56, 3.35, 0)
		f2.scale.y = -1
		h2.add(f2)
		g.add(h1, h2)
	}

	// RCS nubs + red beacon
	for (const a of [0.8, 2.4, 3.9, 5.5]) {
		const hd = new THREE.Group()
		hd.rotation.y = a
		const n = mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.09, 10), dark_m, 0, 3.28, 0.625)
		n.rotation.x = Math.PI / 2
		hd.add(n)
		g.add(hd)
	}
	const beacon_mat = new THREE.MeshStandardMaterial({ color: '#220000', emissive: '#ff2a2a', emissiveIntensity: 1 })
	g.add(mesh(new THREE.SphereGeometry(0.032, 10, 8), beacon_mat, 0, 5.33, 0))

	// legs deploy during descent: pistons + wide foot pads
	const legs: THREE.Group[] = []
	const metal_mat = std('#9aa1ad', 0.35, 0.9)
	;[1, 3, 5, 7].forEach((k) => {
		const holder = new THREE.Group()
		holder.rotation.y = (k * Math.PI) / 4
		const pivot = at(new THREE.Group(), 0.55, 1.0, 0)
		pivot.rotation.z = 0.08
		pivot.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 12), metal_mat, 0, -0.65, 0))
		pivot.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 24), navy, 0, -1.3, 0))
		pivot.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), chrome, 0, -0.3, 0))
		pivot.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.8, 8), chrome, 0.09, -0.62, 0.06))
		holder.add(pivot)
		g.add(holder)
		legs.push(pivot)
	})

	// engines + flames
	const flames = new THREE.Group()
	const f_u = { uTime: { value: 0 }, uThrust: { value: 0 } }
	const flame_mat = (core: number) =>
		new THREE.ShaderMaterial({
			uniforms: { uTime: f_u.uTime, uThrust: f_u.uThrust, uCore: { value: core } },
			vertexShader: FLAME_VS,
			fragmentShader: FLAME_FS,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide,
		})
	const cone = (r: number, h: number, core: number) => {
		const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18, 6, true), flame_mat(core))
		m.rotation.x = Math.PI
		m.position.y = -h / 2
		return m
	}
	const bell_mat = new THREE.MeshStandardMaterial({ color: '#23262e', roughness: 0.45, metalness: 0.85, emissive: '#ff7a22', emissiveIntensity: 0, side: THREE.DoubleSide })
	;[0, 1, 2].forEach((i) => {
		const a = (i * Math.PI * 2) / 3 + Math.PI / 2
		const ex = 0.24 * Math.cos(a)
		const ez = 0.24 * Math.sin(a)
		g.add(mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.32, 18, 1, true), bell_mat, ex, 0.28, ez))
		const f = at(new THREE.Group(), ex, 0.12, ez)
		f.add(cone(0.17, 2.4, 0), cone(0.09, 1.5, 1))
		flames.add(f)
	})
	g.add(ring_at(0.5, 0.02, dark_m, 0.4), flames, blob(6))
	return { g, door, inner, flames, legs, ramp, f_u, bell_mat, beacon_mat, nav_mats }
}

// landing pad: lights up when the rocket touches down
function build_pad() {
	const g = new THREE.Group()
	g.add(mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.05, 48), std('#15171f', 0.8, 0.3), 0, 0.025, 0))
	g.add(ring_at(2.0, 0.025, basic('#3aa0ff'), 0.06))
	const lamps: THREE.Mesh[] = []
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2
		const l = mesh(new THREE.SphereGeometry(0.07, 10, 8), basic('#333'), Math.cos(a) * 2.2, 0.08, Math.sin(a) * 2.2)
		g.add(l)
		lamps.push(l)
	}
	g.visible = false
	return { g, lamps }
}

function build_orb() {
	const g = new THREE.Group()
	g.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), basic('#d6f1ff')))
	g.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), glow_mat('#5db8ff', 0.35)))
	const rm = basic('#6cc6ff')
	const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 8, 48), rm)
	const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 8, 48), rm)
	r2.rotation.y = Math.PI / 2
	g.add(r1, r2)
	g.visible = false
	g.scale.setScalar(0)
	return { g, r1, r2 }
}

// smoke / dust / exhaust: one draw call, CPU-integrated pool
function build_smoke(N: number) {
	const pos = new Float32Array(N * 3)
	const vel = new Float32Array(N * 3)
	const size = new Float32Array(N)
	const alpha = new Float32Array(N)
	const heat = new Float32Array(N)
	const life = new Float32Array(N)
	const max = new Float32Array(N)
	const s0 = new Float32Array(N)
	const s1 = new Float32Array(N)
	const h0 = new Float32Array(N)
	const a0 = new Float32Array(N)

	const geo = new THREE.BufferGeometry()
	const a_p = new THREE.BufferAttribute(pos, 3)
	const a_s = new THREE.BufferAttribute(size, 1)
	const a_a = new THREE.BufferAttribute(alpha, 1)
	const a_h = new THREE.BufferAttribute(heat, 1)
	;[a_p, a_s, a_a, a_h].forEach((a) => a.setUsage(THREE.DynamicDrawUsage))
	geo.setAttribute('position', a_p)
	geo.setAttribute('aSize', a_s)
	geo.setAttribute('aAlpha', a_a)
	geo.setAttribute('aHeat', a_h)

	const uniforms = { uScale: { value: 800 }, uTint: { value: new THREE.Color('#b6bcc8') } }
	const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, transparent: true, depthWrite: false })
	const points = new THREE.Points(geo, mat)
	points.frustumCulled = false

	let head = 0
	let was_any = false

	const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, l: number, sz0: number, sz1: number, h = 0, a = 0.5) => {
		const i = head
		head = (head + 1) % N
		pos[i * 3] = x
		pos[i * 3 + 1] = y
		pos[i * 3 + 2] = z
		vel[i * 3] = vx
		vel[i * 3 + 1] = vy
		vel[i * 3 + 2] = vz
		life[i] = max[i] = l
		s0[i] = size[i] = sz0
		s1[i] = sz1
		h0[i] = heat[i] = h
		a0[i] = a
		alpha[i] = 0
	}

	const update = (dt: number) => {
		let any = false
		const k = Math.max(0, 1 - dt * 1.4)
		for (let i = 0; i < N; i++) {
			if (life[i] <= 0) continue
			any = true
			if ((life[i] -= dt) <= 0) {
				alpha[i] = 0
				size[i] = 0
				continue
			}
			const p = 1 - life[i] / max[i]
			const j = i * 3
			vel[j] *= k
			vel[j + 1] *= k
			vel[j + 2] *= k
			pos[j] += vel[j] * dt
			pos[j + 1] += vel[j + 1] * dt
			pos[j + 2] += vel[j + 2] * dt
			size[i] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(p)
			alpha[i] = a0[i] * Math.pow(1 - p, 1.4) * Math.min(1, p * 10)
			heat[i] = h0[i] * (1 - p) * (1 - p)
		}
		if (any || was_any) a_p.needsUpdate = a_s.needsUpdate = a_a.needsUpdate = a_h.needsUpdate = true
		was_any = any
	}

	return { points, emit, update, uniforms, dispose: () => { geo.dispose(); mat.dispose() } }
}

/* realistic Earth: surface, clouds with shadows, atmosphere, moon, satellites */
function glow_texture() {
	const c = document.createElement('canvas')
	c.width = c.height = 32
	const x = c.getContext('2d')!
	const g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
	g.addColorStop(0, 'rgba(255,255,255,1)')
	g.addColorStop(0.3, 'rgba(255,255,255,.5)')
	g.addColorStop(1, 'rgba(255,255,255,0)')
	x.fillStyle = g
	x.fillRect(0, 0, 32, 32)
	const t = new THREE.CanvasTexture(c)
	t.colorSpace = THREE.SRGBColorSpace
	return t
}

function build_sat(scale: number, glow: THREE.Texture, light: string) {
	const g = new THREE.Group()
	const body = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.3 })
	const panel = new THREE.MeshStandardMaterial({ color: '#12306a', emissive: '#0a2a66', emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 })
	g.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.9), body))
	for (const s of [-1, 1]) {
		const p = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.9), panel)
		p.position.x = s * 1.9
		g.add(p)
	}
	const dish = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), body)
	dish.position.set(0, 0.6, 0)
	g.add(dish)
	const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: light, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
	lamp.scale.setScalar(3.2)
	lamp.position.set(0, 0.7, 0)
	g.add(lamp)
	g.scale.setScalar(scale)
	return { g, lamp }
}

function build_earth(o: { radius: number; sun: THREE.Vector3; low: boolean; segs: number[]; moon_map?: THREE.Texture }) {
	const { radius: RE, sun, low, segs } = o
	const defines = low ? { LOW: '' } : {}
	const root = new THREE.Group()
	const tilt = new THREE.Group()
	tilt.rotation.z = 0.41 // 23.4 degree axial tilt
	const spin = new THREE.Group()
	tilt.add(spin)

	const sun_l = sun.clone() // sun direction in the Earth's own frame (for cloud shadows)
	const U = {
		uSun: { value: sun },
		uSunL: { value: sun_l },
		uTime: { value: 0 },
		uFade: { value: 0 },
		uBump: { value: 14 },
	}

	const earth_mat = new THREE.ShaderMaterial({
		uniforms: { uSun: U.uSun, uSunL: U.uSunL, uTime: U.uTime, uFade: U.uFade, uBump: U.uBump },
		vertexShader: BODY_VS, fragmentShader: EARTH_FS, transparent: true, defines,
	})
	const earth = new THREE.Mesh(new THREE.SphereGeometry(RE, segs[0], segs[1]), earth_mat)

	const cloud_mat = new THREE.ShaderMaterial({
		uniforms: { uSun: U.uSun, uSunL: U.uSunL, uTime: U.uTime, uFade: U.uFade },
		vertexShader: BODY_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false, defines,
	})
	const clouds = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.011, segs[0], segs[1]), cloud_mat)
	spin.add(earth, clouds)

	const haze_mat = new THREE.ShaderMaterial({
		uniforms: { uSun: U.uSun, uFade: U.uFade }, vertexShader: BODY_VS, fragmentShader: EARTH_HAZE_FS,
		transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
	})
	const haze = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.03, low ? 32 : 64, low ? 24 : 48), haze_mat)
	const atmo_mat = new THREE.ShaderMaterial({
		uniforms: { uSun: U.uSun, uFade: U.uFade }, vertexShader: BODY_VS, fragmentShader: EARTH_ATMO_FS,
		side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
	})
	const atmo = new THREE.Mesh(new THREE.SphereGeometry(RE * 1.07, low ? 32 : 64, low ? 24 : 48), atmo_mat)

	/* moon, tidally locked, slowly orbiting */
	let fallback: THREE.DataTexture | null = null
	if (!o.moon_map) {
		fallback = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1)
		fallback.colorSpace = THREE.SRGBColorSpace
		fallback.needsUpdate = true
	}
	const moon_mat = new THREE.ShaderMaterial({
		uniforms: { uMap: { value: o.moon_map ?? fallback }, uSun: U.uSun, uFade: U.uFade },
		vertexShader: MOON_VS, fragmentShader: MOON_FS, transparent: true,
	})
	const moon = new THREE.Mesh(new THREE.SphereGeometry(RE * 0.27, low ? 32 : 64, low ? 24 : 48), moon_mat)
	const MOON_D = RE * 2.7
	let moon_a = 3.6 // starts left of Earth, inside the final camera view

	/* satellites on two inclined orbits */
	const glow = glow_texture()
	const sats: { g: THREE.Group; lamp: THREE.Sprite; a: number; sp: number; r: number }[] = []
	const mk_orbit = (rx: number, rz: number, items: [number, number, number, number, string][]) => {
		const orbit = new THREE.Group()
		orbit.rotation.set(rx, 0, rz)
		items.forEach(([scale, a, sp, r, light]) => {
			const s = build_sat(scale, glow, light)
			orbit.add(s.g)
			sats.push({ g: s.g, lamp: s.lamp, a, sp, r })
		})
		return orbit
	}
	const orbit_a = mk_orbit(0.5, 0.9, [[1, 0, 0.05, RE * 1.22, '#ff4a4a'], [1, 1.6, 0.05, RE * 1.22, '#4aff7a'], [1, 3.2, 0.05, RE * 1.22, '#ffffff'], [1, 4.7, 0.05, RE * 1.22, '#ff4a4a']])
	const orbit_b = mk_orbit(-0.6, -0.3, [[2.2, 0.5, 0.032, RE * 1.38, '#7ad0ff'], [1.2, 3.4, 0.032, RE * 1.38, '#ffffff']])

	root.add(tilt, haze, atmo, moon, orbit_a, orbit_b)

	const q = new THREE.Quaternion()
	const update = (t: number, dt: number, fade: number) => {
		U.uTime.value = t
		U.uFade.value = fade
		spin.rotation.y += dt * 0.012
		earth.getWorldQuaternion(q).invert()
		sun_l.copy(sun).applyQuaternion(q)

		moon_a += dt * 0.006
		moon.position.set(Math.cos(moon_a) * MOON_D, 25 + 30 * Math.sin(moon_a - 0.4), Math.sin(moon_a) * MOON_D)
		moon.rotation.y = -moon_a

		sats.forEach((s, i) => {
			s.a += dt * s.sp
			s.g.position.set(Math.cos(s.a) * s.r, 0, Math.sin(s.a) * s.r)
			s.g.rotation.y = -s.a
			const mat = s.lamp.material as THREE.SpriteMaterial
			mat.opacity = (Math.sin(t * 3 + i * 1.7) > 0.7 ? 1 : 0.12) * fade
		})
	}

	const dispose = () => {
		root.traverse((n) => {
			const m = n as THREE.Mesh
			if (m.isMesh) {
				m.geometry.dispose()
				;(Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose())
			} else if ((n as THREE.Sprite).isSprite) (n as THREE.Sprite).material.dispose()
		})
		glow.dispose()
		fallback?.dispose()
	}

	return { group: root, update, dispose }
}

/* comet: icy head + dust tail that sweeps the sky every minute or so */
function build_comet(sky: THREE.Group, pr: number) {
	const N = 110
	const TAIL = 260
	const pos = new Float32Array(N * 3)
	const tt = new Float32Array(N)
	const jit = new Float32Array(N * 3)
	for (let i = 0; i < N; i++) {
		tt[i] = i / (N - 1)
		for (let k = 0; k < 3; k++) jit[i * 3 + k] = rnd(-1, 1) * tt[i] * 7
	}
	const geo = new THREE.BufferGeometry()
	const a_p = new THREE.BufferAttribute(pos, 3)
	a_p.setUsage(THREE.DynamicDrawUsage)
	geo.setAttribute('position', a_p)
	geo.setAttribute('aT', new THREE.BufferAttribute(tt, 1))
	const uniforms = { uPR: { value: pr }, uOn: { value: 0 } }
	const mat = new THREE.ShaderMaterial({
		uniforms,
		vertexShader: `
      attribute float aT; uniform float uPR; varying float vT;
      void main(){
        vT = aT;
        gl_PointSize = mix(18.0, 2.0, pow(aT, 0.5)) * uPR;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
		fragmentShader: `
      uniform float uOn; varying float vT;
      void main(){
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p)*2.0;
        if (d > 1.0) discard;
        float a = pow(1.0 - d, 2.0) * pow(1.0 - vT, 1.5) * uOn;
        vec3 c = mix(vec3(1.0,.97,.90), vec3(.35,.70,1.0), smoothstep(0.0, 0.5, vT));
        gl_FragColor = vec4(c*a*1.4, 1.0);
      }`,
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
	})
	const pts = new THREE.Points(geo, mat)
	pts.frustumCulled = false
	pts.visible = false
	sky.add(pts)

	const s = { life: -1, next: rnd(6, 14), dur: 11, head: new THREE.Vector3(), vel: new THREE.Vector3(), back: new THREE.Vector3() }
	const update = (dt: number) => {
		s.next -= dt
		if (s.life < 0 && s.next < 0) {
			s.head.set(rnd(-1, 1), rnd(0.1, 0.8), -rnd(0.4, 1)).normalize().multiplyScalar(950)
			s.vel.set(rnd(-1, 1), rnd(-0.5, 0.5), rnd(-0.3, 0.3)).cross(s.head).normalize().multiplyScalar(70)
			s.back.copy(s.vel).normalize().multiplyScalar(-1)
			s.life = 0
			s.next = rnd(35, 70)
			pts.visible = true
		}
		if (s.life < 0) return
		s.life += dt
		s.head.addScaledVector(s.vel, dt)
		for (let i = 0; i < N; i++) {
			const k = tt[i] * TAIL
			pos[i * 3] = s.head.x + s.back.x * k + jit[i * 3]
			pos[i * 3 + 1] = s.head.y + s.back.y * k + jit[i * 3 + 1]
			pos[i * 3 + 2] = s.head.z + s.back.z * k + jit[i * 3 + 2]
		}
		a_p.needsUpdate = true
		uniforms.uOn.value = Math.pow(Math.sin(clamp(s.life / s.dur, 0, 1) * Math.PI), 0.8)
		if (s.life > s.dur) {
			s.life = -1
			pts.visible = false
			uniforms.uOn.value = 0
		}
	}

	return {
		update,
		set_pr: (v: number) => { uniforms.uPR.value = v },
		dispose: () => { geo.dispose(); mat.dispose(); pts.removeFromParent() },
	}
}

/* footprints: boot prints for the astronaut, small ones for Billu, laid on the curved ground */
function print_texture() {
	const c = document.createElement('canvas')
	c.width = 64
	c.height = 128
	const x = c.getContext('2d')!
	x.fillStyle = '#fff'
	x.beginPath()
	x.ellipse(32, 44, 20, 38, 0, 0, 7)
	x.fill()
	x.beginPath()
	x.ellipse(32, 100, 14, 22, 0, 0, 7)
	x.fill()
	x.globalCompositeOperation = 'destination-out'
	x.fillStyle = '#000'
	for (let y = 16; y < 120; y += 10) x.fillRect(10, y, 44, 3)
	return new THREE.CanvasTexture(c)
}

function build_footprints(site: THREE.Group, ground: (x: number, z: number) => number, max = 140) {
	const tex = print_texture()
	const geo = new THREE.PlaneGeometry(0.17, 0.34)
	geo.rotateX(-Math.PI / 2)
	const mat = new THREE.MeshBasicMaterial({
		map: tex, color: '#1b1b1e', transparent: true, opacity: 0.55, depthWrite: false,
		polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
	})
	const inst = new THREE.InstancedMesh(geo, mat, max)
	inst.count = 0
	inst.frustumCulled = false
	site.add(inst)

	const dummy = new THREE.Object3D()
	const n = new THREE.Vector3()
	const up = new THREE.Vector3(0, 1, 0)
	let head = 0
	let count = 0
	const last = new Map<string, number>()

	const step = (x: number, z: number, rot: number, side: number, scale: number) => {
		const px = x + Math.cos(rot) * side * 0.13 * scale
		const pz = z - Math.sin(rot) * side * 0.13 * scale
		const py = ground(px, pz) + 0.035
		n.set(px, py + R, pz).normalize()
		dummy.position.set(px, py, pz)
		dummy.quaternion.setFromUnitVectors(up, n)
		dummy.rotateY(rot)
		dummy.scale.set(side * scale, 1, scale)
		dummy.updateMatrix()
		inst.setMatrixAt(head, dummy.matrix)
		head = (head + 1) % max
		count = Math.min(count + 1, max)
		inst.count = count
		inst.instanceMatrix.needsUpdate = true
	}

	// call every frame while something walks: a print lands each time the stride swings to the other side
	const track = (id: string, stride_sin: number, x: number, z: number, rot: number, scale: number) => {
		const side = stride_sin > 0 ? 1 : -1
		if (last.get(id) === side) return
		last.set(id, side)
		step(x, z, rot, side, scale)
	}

	return { track, dispose: () => { inst.dispose(); geo.dispose(); mat.dispose(); tex.dispose(); inst.removeFromParent() } }
}

/* bloom (high tier only): glowing flame, flares, crystals, lights */
type Bloom = { render: (dt: number) => void; resize: (w: number, h: number, pr: number) => void; dispose: () => void }

function create_bloom(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, w: number, h: number, pr: number): Bloom {
	// multisampled half-float target keeps edges smooth and lets values above 1 reach the bloom pass
	const rt = new THREE.WebGLRenderTarget(Math.max(1, w * pr), Math.max(1, h * pr), { type: THREE.HalfFloatType, samples: 4 })
	const composer = new EffectComposer(renderer, rt)
	composer.addPass(new RenderPass(scene, cam))
	const pass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.5, 1.6)// strength, radius, threshold
	composer.addPass(pass)
	composer.addPass(new OutputPass()) // tone mapping + colour space happen here
	composer.setPixelRatio(pr)
	composer.setSize(w, h)
	return {
		render: (dt) => composer.render(dt),
		resize: (nw, nh, npr) => {
			composer.setPixelRatio(npr)
			composer.setSize(nw, nh)
		},
		dispose: () => {
			pass.dispose()
			composer.dispose()
			rt.dispose()
		},
	}
}

/* photo mode: call right after a render, in the same task */
function take_photo(src: HTMLCanvasElement, caption: string) {
	const c = document.createElement('canvas')
	c.width = src.width
	c.height = src.height
	const x = c.getContext('2d')
	if (!x) return
	x.drawImage(src, 0, 0)
	const s = c.width / 1200
	const bar = 70 * s
	const g = x.createLinearGradient(0, c.height - bar * 1.6, 0, c.height)
	g.addColorStop(0, 'rgba(0,0,0,0)')
	g.addColorStop(1, 'rgba(0,0,0,.7)')
	x.fillStyle = g
	x.fillRect(0, c.height - bar * 1.6, c.width, bar * 1.6)
	x.fillStyle = '#fff'
	x.textBaseline = 'middle'
	x.font = `bold ${26 * s}px Arial, sans-serif`
	x.textAlign = 'left'
	x.fillText(caption, 28 * s, c.height - bar * 0.5)
	x.fillStyle = '#6cc6ff'
	x.textAlign = 'right'
	x.fillText('ShivayTech · ST planet', c.width - 28 * s, c.height - bar * 0.5)
	c.toBlob((b) => {
		if (!b) return
		const a = document.createElement('a')
		a.href = URL.createObjectURL(b)
		a.download = 'st-planet.png'
		a.click()
		setTimeout(() => URL.revokeObjectURL(a.href), 4000)
	}, 'image/png')
}

/* lunar environment: moon terrain, meteoroid rocks, crystals, Earth, asteroids */
const fract = (x: number) => x - Math.floor(x)
const hash3 = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453)
const ease = (t: number) => t * t * (3 - 2 * t)

function vnoise(x: number, y: number, z: number) {
	const xi = Math.floor(x)
	const yi = Math.floor(y)
	const zi = Math.floor(z)
	const u = ease(x - xi)
	const v = ease(y - yi)
	const w = ease(z - zi)
	return lerp(
		lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
		lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
		w
	)
}

function fbm(x: number, y: number, z: number, oct = 4) {
	let a = 0.5
	let s = 0
	let f = 1
	for (let i = 0; i < oct; i++) {
		s += a * vnoise(x * f, y * f, z * f)
		f *= 2.03
		a *= 0.5
	}
	return s
}

function rng(seed: number) {
	return () => {
		seed |= 0
		seed = (seed + 0x6d2b79f5) | 0
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

// grey regolith: speckle + small craters with bright rims. tiles without seams
function regolith_texture(S = 512, seed = 7) {
	const f = S / 512
	const small = S < 512
	const r = rng(seed)
	const [c, x] = canvas(S)
	x.fillStyle = '#777'
	x.fillRect(0, 0, S, S)

	// draws a shape at (cx, cy) and its wrapped copies
	const wrap = (cx: number, cy: number, rad: number, draw: (px: number, py: number) => void) => {
		for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
			const px = cx + ox
			const py = cy + oy
			if (px < -rad * 1.3 || px > S + rad * 1.3 || py < -rad * 1.3 || py > S + rad * 1.3) continue
			draw(px, py)
		}
	}

	for (let i = 0; i < (small ? 110 : 220); i++) {
		const rad = (25 + r() * 70) * f
		const v = r() < 0.5 ? 35 : 200
		const a = 0.05 + r() * 0.07
		wrap(r() * S, r() * S, rad, (px, py) => {
			const g = x.createRadialGradient(px, py, 0, px, py, rad)
			g.addColorStop(0, `rgba(${v},${v},${v},${a})`)
			g.addColorStop(1, `rgba(${v},${v},${v},0)`)
			x.fillStyle = g
			x.fillRect(px - rad, py - rad, rad * 2, rad * 2)
		})
	}
	for (let i = 0; i < 9000 * f * f; i++) {
		const v = (90 + r() * 110) | 0
		const sz = (0.6 + r() * 1.6) * Math.max(f, 0.7)
		x.fillStyle = `rgba(${v},${v},${v},.22)`
		x.fillRect(r() * S, r() * S, sz, sz)
	}
	for (let i = 0; i < (small ? 230 : 420); i++) {
		const rad = (2.5 + Math.pow(r(), 3.2) * 46) * f
		const depth = 0.16 + r() * 0.2
		wrap(r() * S, r() * S, rad, (px, py) => {
			const bowl = x.createRadialGradient(px - rad * 0.18, py - rad * 0.18, rad * 0.05, px, py, rad * 0.95)
			bowl.addColorStop(0, `rgba(25,25,25,${depth})`)
			bowl.addColorStop(0.65, `rgba(40,40,40,${depth * 0.6})`)
			bowl.addColorStop(1, 'rgba(60,60,60,0)')
			x.fillStyle = bowl
			x.beginPath()
			x.arc(px, py, rad, 0, 7)
			x.fill()

			const rim = x.createRadialGradient(px + rad * 0.12, py + rad * 0.12, rad * 0.8, px, py, rad * 1.18)
			rim.addColorStop(0, 'rgba(215,215,215,0)')
			rim.addColorStop(0.55, `rgba(215,215,215,${depth * 0.9})`)
			rim.addColorStop(1, 'rgba(215,215,215,0)')
			x.fillStyle = rim
			x.beginPath()
			x.arc(px, py, rad * 1.18, 0, 7)
			x.fill()
		})
	}

	const img = x.getImageData(0, 0, S, S)
	const d = img.data
	for (let i = 0; i < d.length; i += 4) {
		const n = (r() - 0.5) * 26
		d[i] += n
		d[i + 1] += n
		d[i + 2] += n
	}
	x.putImageData(img, 0, 0)

	const t = srgb(c)
	t.wrapS = t.wrapT = THREE.RepeatWrapping
	return t
}

function flare_texture() {
	const [c, x] = canvas(256)
	const g = x.createRadialGradient(128, 128, 0, 128, 128, 128)
	g.addColorStop(0, 'rgba(255,255,240,1)')
	g.addColorStop(0.08, 'rgba(255,220,150,.95)')
	g.addColorStop(0.3, 'rgba(255,150,60,.35)')
	g.addColorStop(1, 'rgba(255,120,40,0)')
	x.fillStyle = g
	x.fillRect(0, 0, 256, 256)

	const streak = (horiz: boolean) => {
		const s = horiz ? x.createLinearGradient(0, 0, 256, 0) : x.createLinearGradient(0, 0, 0, 256)
		s.addColorStop(0, 'rgba(255,200,120,0)')
		s.addColorStop(0.5, 'rgba(255,230,180,.9)')
		s.addColorStop(1, 'rgba(255,200,120,0)')
		x.fillStyle = s
		if (horiz) x.fillRect(0, 126, 256, 4)
		else x.fillRect(126, 0, 4, 256)
	}
	streak(true)
	streak(false)
	return srgb(c)
}

function bake_nebula(renderer: THREE.WebGLRenderer, size: number) {
	const rt = new THREE.WebGLCubeRenderTarget(size, { generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
	const bs = new THREE.Scene()
	const bake_geo = new THREE.SphereGeometry(10, 32, 24)
	const bake_mat = new THREE.ShaderMaterial({
		vertexShader: NEBULA_VS,
		fragmentShader: NEBULA_FS,
		side: THREE.BackSide,
		depthWrite: false,
		depthTest: false,
		defines: Q.low ? { LOW: '' } : {},
	})
	bs.add(new THREE.Mesh(bake_geo, bake_mat))
	new THREE.CubeCamera(0.1, 100, rt).update(renderer, bs)
	bake_geo.dispose()
	bake_mat.dispose()

	const sky_geo = new THREE.SphereGeometry(1700, 24, 16)
	const sky_mat = new THREE.ShaderMaterial({
		uniforms: { tCube: { value: rt.texture } },
		vertexShader: NEBULA_VS,
		fragmentShader: SKY_FS,
		side: THREE.BackSide,
		depthWrite: false,
		depthTest: false,
	})
	const m = new THREE.Mesh(sky_geo, sky_mat)
	m.renderOrder = -10
	m.frustumCulled = false
	return { mesh: m, dispose: () => { rt.dispose(); sky_geo.dispose(); sky_mat.dispose() } }
}

// tileable-looking grey rock surface: mottling, grain, pits with lit rims, hairline cracks.
// used as both colour and bump map, so rocks read as rough stone instead of smooth plastic
function rock_texture(S = 256) {
	const f = S / 256
	const r = rng(31)
	const [c, x] = canvas(S)
	x.fillStyle = '#cfcdc8'
	x.fillRect(0, 0, S, S)

	for (let i = 0; i < 90; i++) {
		const rad = (10 + r() * 50) * f
		const v = r() < 0.5 ? 60 : 245
		const a = 0.06 + r() * 0.08
		const px = r() * S
		const py = r() * S
		const g = x.createRadialGradient(px, py, 0, px, py, rad)
		g.addColorStop(0, `rgba(${v},${v},${v},${a})`)
		g.addColorStop(1, `rgba(${v},${v},${v},0)`)
		x.fillStyle = g
		x.fillRect(px - rad, py - rad, rad * 2, rad * 2)
	}
	for (let i = 0; i < (S * S) / 5; i++) {
		const v = (110 + r() * 140) | 0
		x.fillStyle = `rgba(${v},${v},${v},.28)`
		x.fillRect(r() * S, r() * S, (0.6 + r() * 1.4) * f, (0.6 + r() * 1.4) * f)
	}
	for (let i = 0; i < 130; i++) {
		const rad = (1.5 + Math.pow(r(), 2.4) * 11) * f
		const px = r() * S
		const py = r() * S
		const bowl = x.createRadialGradient(px - rad * 0.2, py - rad * 0.2, rad * 0.1, px, py, rad)
		bowl.addColorStop(0, 'rgba(30,30,30,.55)')
		bowl.addColorStop(1, 'rgba(60,60,60,0)')
		x.fillStyle = bowl
		x.beginPath()
		x.arc(px, py, rad, 0, 7)
		x.fill()
		x.strokeStyle = 'rgba(245,245,245,.28)'
		x.lineWidth = Math.max(0.6, rad * 0.18)
		x.beginPath()
		x.arc(px, py, rad * 1.05, Math.PI * 0.15, Math.PI * 0.85)
		x.stroke()
	}
	x.strokeStyle = 'rgba(15,15,15,.6)'
	x.lineWidth = 0.9 * f
	x.lineCap = 'round'
	for (let i = 0; i < 28; i++) {
		let px = r() * S
		let py = r() * S
		let a = r() * 6.283
		x.beginPath()
		x.moveTo(px, py)
		const n = 5 + ((r() * 6) | 0)
		for (let k = 0; k < n; k++) {
			a += (r() - 0.5) * 1.1
			px += Math.cos(a) * (6 + r() * 14) * f
			py += Math.sin(a) * (6 + r() * 14) * f
			x.lineTo(px, py)
		}
		x.stroke()
	}

	const t = srgb(c)
	t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping
	return t
}

// natural boulder: lumpy outline, flat cleavage facets with rounded edges, ridged chips, dark crevices,
// darker underside (contact shadow). uv = planar projection along the dominant axis, for the rock texture
function rock_geometry(detail: number, sq: [number, number, number], seed: number, facets = 5) {
	const g0 = new THREE.IcosahedronGeometry(1, detail)
	g0.deleteAttribute('normal')
	g0.deleteAttribute('uv')
	const g = mergeVertices(g0, 1e-4)
	g0.dispose()

	const r = rng(seed * 977 + 13)
	const planes: { n: THREE.Vector3; d: number }[] = []
	for (let i = 0; i < facets; i++) {
		planes.push({ n: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), d: 0.58 + r() * 0.3 })
	}

	const p = g.attributes.position
	const col = new Float32Array(p.count * 3)
	const uv = new Float32Array(p.count * 2)
	const v = new THREE.Vector3()
	for (let i = 0; i < p.count; i++) {
		v.set(p.getX(i), p.getY(i), p.getZ(i))
		const big = fbm(v.x * 1.1 + seed, v.y * 1.1, v.z * 1.1, 3)
		v.multiplyScalar(0.7 + 0.55 * big)

		// cleavage planes shave flat faces
		let cut = 0
		for (const pl of planes) {
			const dist = v.dot(pl.n) - pl.d
			if (dist > 0) {
				v.addScaledVector(pl.n, -dist * 0.92)
				cut += dist
			}
		}

		const ridge = 1 - Math.abs(fbm(v.x * 3 + seed * 2, v.y * 3, v.z * 3, 3) * 2 - 1)
		const grain = fbm(v.x * 11 + seed, v.y * 11, v.z * 11, 3)
		const k = 1 + 0.07 * ridge * ridge + 0.03 * (grain - 0.5) + 0.05 * Math.min(cut * 4, 1) * (ridge - 0.5)
		v.multiplyScalar(k)
		const x = v.x * sq[0]
		const y = v.y * sq[1]
		const z = v.z * sq[2]
		p.setXYZ(i, x, y, z)

		// grey stone, slightly warm; crevices darker, edges lighter, underside in contact shadow
		const dust = fbm(x * 4 + seed * 3, y * 4, z * 4, 3)
		const m = 0.78 + 0.35 * dust + 0.18 * ridge * ridge - 0.12 * (1 - ridge)
		const s = m * (1 - 0.38 * clamp(-y * 1.2 + 0.1, 0, 1))
		col[i * 3] = s
		col[i * 3 + 1] = s * 0.96
		col[i * 3 + 2] = s * 0.9

		const ax = Math.abs(x)
		const ay = Math.abs(y)
		const az = Math.abs(z)
		let u: number
		let w: number
		if (ax > ay && ax > az) { u = z; w = y }
		else if (ay > az) { u = x; w = z }
		else { u = x; w = y }
		uv[i * 2] = u * 0.5 + 0.5
		uv[i * 2 + 1] = w * 0.5 + 0.5
	}
	g.setAttribute('color', new THREE.BufferAttribute(col, 3))
	g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
	g.computeVertexNormals()
	return g
}

interface LunarEnv {
	height_at: (x: number, z: number) => number
	// sp = proximity to the planet, 0..1
	update: (t: number, dt: number, sp: number) => void
	dispose: () => void
}

// `defer` queues the next build step. the returned object starts as a no-op and fills itself in once built
function create_lunar_environment(
	{ scene, site, up }: { scene: THREE.Scene; site: THREE.Group; up?: (t: THREE.Texture) => void },
	defer: (fn: () => void) => void
): LunarEnv {
	const disposables: { dispose(): void }[] = []
	const objs: THREE.Object3D[] = []
	const own = <T extends { dispose(): void }>(o: T) => (disposables.push(o), o)
	const gyl = (x: number, z: number) => Math.sqrt(Math.max(R * R - x * x - z * z, 0)) - R

	const api: LunarEnv = {
		height_at: () => 0,
		update: () => {},
		dispose() {
			objs.forEach((o) => o.removeFromParent())
			disposables.forEach((d) => d.dispose())
		},
	}

	defer(() => {
		const regolith = own(regolith_texture(Q.tex))
		up?.(regolith)

		defer(() => {
			// moon terrain: a displaced spherical cap on top of the planet
			const CAP = 0.62
			const cap_r = R * Math.sin(CAP)
			type Crater = { x: number; z: number; r: number }
			const CELL = 12
			const grid = new Map<number, Crater[]>()
			const ck = (i: number, j: number) => (i + 64) * 256 + (j + 64)
			{
				const r = rng(11)
				for (let i = 0; i < 170; i++) {
					const a = r() * Math.PI * 2
					const d = Math.sqrt(r()) * cap_r * 0.95
					const c: Crater = { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.9 + Math.pow(r(), 3) * 6 }
					const key = ck(Math.floor(c.x / CELL), Math.floor(c.z / CELL))
					const arr = grid.get(key)
					if (arr) arr.push(c)
					else grid.set(key, [c])
				}
			}

			// never under the planet, forced to 0 in a flat ellipse around the landing site
			const height_at = (x: number, z: number) => {
				const clear = sstep(Math.hypot(x / 15, (z - 1) / 5.5), 0.95, 1.7)
				if (clear <= 0) return 0
				let h = 0.28 + 0.24 * (fbm(x * 0.25, 3.1, z * 0.25, 4) - 0.5) + 0.03 * fbm(x * 1.7, 0, z * 1.7, 2)
				const ci = Math.floor(x / CELL)
				const cj = Math.floor(z / CELL)
				for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
					const arr = grid.get(ck(ci + di, cj + dj))
					if (!arr) continue
					for (const c of arr) {
						const dx = x - c.x
						const dz = z - c.z
						const d2 = (dx * dx + dz * dz) / (c.r * c.r)
						if (d2 > 2.6) continue
						const d = Math.sqrt(d2)
						if (d < 1) h += (d2 - 1) * 0.12 * Math.pow(c.r, 0.8)
						h += Math.exp(-Math.pow((d - 1.05) * 3.2, 2)) * 0.1 * Math.pow(c.r, 0.7)
					}
				}
				return Math.max(h, 0) * clear * (1 - sstep(Math.hypot(x, z) / cap_r, 0.75, 1))
			}
			api.height_at = height_at

			const raw = new THREE.SphereGeometry(R, Q.moonSeg[0], Q.moonSeg[1], 0, Math.PI * 2, 0, CAP)
			raw.deleteAttribute('normal')
			raw.deleteAttribute('uv')
			const geo = own(mergeVertices(raw, 1e-4)) // welds the phi seam so normals are continuous
			raw.dispose()
			{
				const p = geo.attributes.position
				const n = p.count
				const col = new Float32Array(n * 3)
				const uv = new Float32Array(n * 2)
				for (let i = 0; i < n; i++) {
					const x = p.getX(i)
					const y = p.getY(i)
					const z = p.getZ(i)
					const h = height_at(x, z)
					const k = (R + h) / R
					p.setXYZ(i, x * k, y * k, z * k)
					uv[i * 2] = x / 9
					uv[i * 2 + 1] = z / 9
					const t = fbm(x * 0.18, 5, z * 0.18, 3) * 0.7 + fbm(x * 1.1, 9, z * 1.1, 3) * 0.3
					const s = (0.3 + 0.3 * t) * (0.82 + 0.6 * Math.min(h / 0.5, 1) * 0.5 + 0.18)
					col[i * 3] = s * 0.92
					col[i * 3 + 1] = s * 0.96
					col[i * 3 + 2] = s * 1.06
				}
				geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
				geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
				geo.computeVertexNormals()
			}
			const moon_mat = own(new THREE.MeshStandardMaterial({
				vertexColors: true, map: regolith, bumpMap: regolith, bumpScale: 3, roughness: 0.96, metalness: 0,
				transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
			}))
			const moon = new THREE.Mesh(geo, moon_mat)
			moon.receiveShadow = true
			moon.visible = false
			scene.add(moon)
			objs.push(moon)

			defer(() => {
				// real-looking stone: three fractured boulder shapes + loose pebbles, textured, matte, no plastic sheen
				const rock_tex = own(rock_texture(Q.low ? 192 : 384))
				const rock_mat = own(new THREE.MeshStandardMaterial({
					color: '#fff', vertexColors: true, map: rock_tex, bumpMap: rock_tex, bumpScale: 2.4,
					roughness: 1, metalness: 0, envMapIntensity: 0.25,
				}))
				const shapes: [number, [number, number, number], number, number][] = [
					[Q.low ? 2 : 4, [1, 0.8, 1], 9, 6],
					[Q.low ? 2 : 4, [1.3, 0.55, 1], 21, 5],
					[Q.low ? 2 : 4, [0.95, 0.9, 0.95], 37, 8],
				]
				const rock_geos = shapes.map(([d, sq, seed, f]) => own(rock_geometry(d, sq, seed, f)))
				const ROCKS = Q.rocks
				const per = Math.ceil(ROCKS / 3)
				const rocks = rock_geos.map((g) => new THREE.InstancedMesh(g, rock_mat, per))
				const placed: [number, number, number][] = []
				{
					const rr = rng(23)
					const dummy = new THREE.Object3D()
					const tint = new THREE.Color()
					const cnt = [0, 0, 0]
					let n = 0
					let guard = 0
					while (n < ROCKS && guard++ < ROCKS * 40) {
						const fg = rr() < 0.38
						const x = fg ? (rr() - 0.5) * 34 : (rr() - 0.5) * 76
						const z = fg ? 6.6 + rr() * 3.6 : -34 + rr() * 40
						if (Math.hypot(x / 15, (z - 1) / 5.5) < 1.02 || Math.hypot(x, z) > cap_r * 0.86) continue
						let s = 0.05 + Math.pow(rr(), 3.6) * 0.9
						if (fg) s *= 1.15
						const k = n % 3
						const y = gyl(x, z) + height_at(x, z) - s * 0.28
						dummy.position.set(x, y, z)
						dummy.rotation.set((rr() - 0.5) * 0.45, rr() * 6.283, (rr() - 0.5) * 0.45)
						dummy.scale.set(s * (0.85 + rr() * 0.3), s * (0.8 + rr() * 0.3), s * (0.85 + rr() * 0.3))
						dummy.updateMatrix()
						rocks[k].setMatrixAt(cnt[k], dummy.matrix)
						rocks[k].setColorAt(cnt[k], tint.setHSL(0.07 + rr() * 0.03, 0.05 + rr() * 0.07, 0.38 + rr() * 0.22))
						cnt[k]++
						if (s > 0.25) placed.push([x, z, s])
						n++
					}
					rocks.forEach((m, k) => {
						m.count = cnt[k]
						m.instanceMatrix.needsUpdate = true
						if (m.instanceColor) m.instanceColor.needsUpdate = true
					})
				}

				// loose pebbles and gravel, gathered around the big rocks and scattered over the field
				const peb_geo = own(rock_geometry(1, [1, 0.7, 1], 5, 4))
				const PEB = Q.low ? 260 : 900
				const pebbles = new THREE.InstancedMesh(peb_geo, rock_mat, PEB)
				{
					const rr = rng(57)
					const dummy = new THREE.Object3D()
					const tint = new THREE.Color()
					let n = 0
					let guard = 0
					while (n < PEB && guard++ < PEB * 30) {
						let x: number
						let z: number
						if (placed.length && rr() < 0.6) {
							const [bx, bz, bs] = placed[(rr() * placed.length) | 0]
							const a = rr() * 6.283
							const d = bs * (1.1 + rr() * 2.4)
							x = bx + Math.cos(a) * d
							z = bz + Math.sin(a) * d
						} else {
							x = (rr() - 0.5) * 60
							z = -30 + rr() * 42
						}
						if (Math.hypot(x / 15, (z - 1) / 5.5) < 1.02 || Math.hypot(x, z) > cap_r * 0.86) continue
						const s = 0.012 + Math.pow(rr(), 2.2) * 0.07
						dummy.position.set(x, gyl(x, z) + height_at(x, z) - s * 0.25, z)
						dummy.rotation.set(rr() * 6.283, rr() * 6.283, rr() * 6.283)
						dummy.scale.set(s * (0.8 + rr() * 0.6), s * (0.6 + rr() * 0.5), s * (0.8 + rr() * 0.6))
						dummy.updateMatrix()
						pebbles.setMatrixAt(n, dummy.matrix)
						pebbles.setColorAt(n, tint.setHSL(0.07 + rr() * 0.03, 0.04 + rr() * 0.06, 0.34 + rr() * 0.26))
						n++
					}
					pebbles.count = n
					pebbles.instanceMatrix.needsUpdate = true
					if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true
				}

				const rock_group = new THREE.Group()
				;[...rocks, pebbles].forEach((m) => {
					m.castShadow = m !== pebbles && Q.shadows
					m.receiveShadow = Q.shadows
					m.frustumCulled = false
					rock_group.add(m)
				})
				rock_group.visible = false
				site.add(rock_group)
				objs.push(rock_group)
				disposables.push({ dispose: () => { rocks.forEach((m) => m.dispose()); pebbles.dispose() } })

				// crystal geodes: chunky hexagonal gems with pyramid tips growing out of a rock mound,
				// glassy and glowing from within, each with a soft halo (replaces the thin spikes)
				const mk_cluster = () => {
					const rr = rng(77)
					const parts: THREE.BufferGeometry[] = []
					const part = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c0: string, c1: string) => {
						const g = geo.index ? geo.toNonIndexed() : geo
						g.applyMatrix4(m)
						g.computeBoundingBox()
						const y0 = g.boundingBox!.min.y
						const y1 = g.boundingBox!.max.y
						const p = g.attributes.position
						const col = new Float32Array(p.count * 3)
						const a = new THREE.Color(c0)
						const b = new THREE.Color(c1)
						const t = new THREE.Color()
						for (let i = 0; i < p.count; i++) {
							t.copy(a).lerp(b, clamp((p.getY(i) - y0) / Math.max(y1 - y0, 1e-3), 0, 1))
							col[i * 3] = t.r
							col[i * 3 + 1] = t.g
							col[i * 3 + 2] = t.b
						}
						g.setAttribute('color', new THREE.BufferAttribute(col, 3))
						g.deleteAttribute('uv')
						parts.push(g)
					}
					const q = new THREE.Quaternion()
					const e = new THREE.Euler()
					const mat4 = new THREE.Matrix4()
					const one = new THREE.Vector3(1, 1, 1)
					const gem = (r: number, h: number, ox: number, oz: number, tilt: number, ang: number) => {
						const body = new THREE.CylinderGeometry(r, r * 1.08, h, 6, 1).translate(0, h / 2, 0)
						const tip = new THREE.ConeGeometry(r, h * 0.38, 6, 1).translate(0, h + h * 0.19, 0)
						e.set(Math.sin(ang) * tilt, rr() * 6.283, -Math.cos(ang) * tilt)
						q.setFromEuler(e)
						mat4.compose(new THREE.Vector3(ox, 0.04, oz), q, one)
						part(body, mat4, '#173a78', '#6fc0ff')
						part(tip, mat4, '#6fc0ff', '#d8f4ff')
					}
					gem(0.17, 0.85, 0, 0, 0.08, 0)
					for (let i = 0; i < 3; i++) {
						const a = (i / 3) * 6.283 + rr() * 0.6
						gem(0.11 + rr() * 0.03, 0.5 + rr() * 0.2, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.32 + rr() * 0.2, a)
					}
					for (let i = 0; i < 4; i++) {
						const a = (i / 4) * 6.283 + rr()
						gem(0.065 + rr() * 0.02, 0.22 + rr() * 0.14, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.55 + rr() * 0.2, a)
					}
					const mound = new THREE.IcosahedronGeometry(1, 1).scale(0.5, 0.17, 0.5)
					mat4.compose(new THREE.Vector3(0, 0, 0), q.identity(), one)
					part(mound, mat4, '#2b2a28', '#4d4a46')
					const merged = mergeGeometries(parts)
					parts.forEach((g) => g.dispose())
					return merged
				}
				const crys_geo = own(mk_cluster())
				const crys_mat = own(new THREE.MeshStandardMaterial({
					color: '#fff', vertexColors: true, emissive: '#2a6cff', emissiveIntensity: 0.55,
					roughness: 0.08, metalness: 0.15, flatShading: true, envMapIntensity: 1.6,
				}))
				const CN = Math.max(6, Math.round(Q.crystals / 4))
				const crys_im = new THREE.InstancedMesh(crys_geo, crys_mat, CN)
				const crys_glow_tex = own(glow_texture())
				const crys_glow_mat = own(new THREE.SpriteMaterial({
					map: crys_glow_tex, color: '#4aa8ff', transparent: true, opacity: 0.5,
					blending: THREE.AdditiveBlending, depthWrite: false,
				}))
				const crystals = new THREE.Group()
				{
					const cr = rng(41)
					const d = new THREE.Object3D()
					const c = new THREE.Color()
					const tints = ['#ffffff', '#bfe6ff', '#d7c8ff']
					let n = 0
					let guard = 0
					while (n < CN && guard++ < CN * 60) {
						const x = -16 + cr() * 32
						const z = -18 + cr() * 12
						if (Math.hypot(x / 15, (z - 1) / 5.5) < 1.1) continue
						const sc = 0.7 + cr() * 0.8
						const y = gyl(x, z) + height_at(x, z) - 0.03
						d.position.set(x, y, z)
						d.rotation.set(0, cr() * 6.283, 0)
						d.scale.setScalar(sc)
						d.updateMatrix()
						crys_im.setMatrixAt(n, d.matrix)
						crys_im.setColorAt(n, c.set(tints[(cr() * tints.length) | 0]))
						const halo = new THREE.Sprite(crys_glow_mat)
						halo.position.set(x, y + 0.45 * sc, z)
						halo.scale.setScalar(2.6 * sc)
						crystals.add(halo)
						n++
					}
					crys_im.count = n
					crys_im.instanceMatrix.needsUpdate = true
					if (crys_im.instanceColor) crys_im.instanceColor.needsUpdate = true
				}
				crys_im.frustumCulled = false
				crystals.add(crys_im)
				crystals.visible = false
				site.add(crystals)
				objs.push(crystals)
				disposables.push({ dispose: () => crys_im.dispose() })

				defer(() => {
					// realistic Earth (surface, clouds, atmosphere, moon, satellites) + sun flare
					const EARTH_RAD = 75
					const EARTH_POS = new THREE.Vector3(85, R + 40, -170)
					const EARTH_SUN = new THREE.Vector3(0.9, 0.45, -0.35).normalize()
					const ea = own(build_earth({ radius: EARTH_RAD, sun: EARTH_SUN, low: Q.low, segs: Q.earthSeg, moon_map: regolith }))
					const earth_group = ea.group
					earth_group.position.copy(EARTH_POS)
					earth_group.visible = false
					scene.add(earth_group)
					objs.push(earth_group)

					const flare_mat = own(new THREE.SpriteMaterial({
						map: own(flare_texture()), transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
						depthWrite: false, depthTest: false, toneMapped: false,
					}))
					const flare = new THREE.Sprite(flare_mat)
					{
						const to_cam = new THREE.Vector3(0, R + 1.7, 11).sub(EARTH_POS).normalize()
						const perp = EARTH_SUN.clone().addScaledVector(to_cam, -EARTH_SUN.dot(to_cam)).normalize()
						flare.position.copy(EARTH_POS).addScaledVector(perp, EARTH_RAD)
						flare.scale.setScalar(46)
					}
					flare.visible = false
					flare.renderOrder = 10
					scene.add(flare)
					objs.push(flare)

					defer(() => {
						// instanced asteroids: [x, y above R, z, scale], framed for the final camera at (0, R+1.7, 11)
						const AST: [number, number, number, number][] = [
							[-7.2, 5.3, 1.0, 1.6], [-9.5, 3.0, -3.0, 0.55], [-3.5, 7.5, -22, 0.8],
							[13, 3.6, -6, 0.45], [7.5, 8.5, -26, 0.9], [-14, 9, -30, 1.2],
							[3, 2.4, -34, 0.35], [16, 6.5, -14, 0.7], [-12, 1.2, -16, 0.5],
						]
						const ast_geo = own(rock_geometry(Q.low ? 3 : 5, [1.1, 0.82, 1], 4))
						const ast_mat = own(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, metalness: 0, vertexColors: true, map: rock_tex, bumpMap: rock_tex, bumpScale: 2, emissive: '#1a0e08', emissiveIntensity: 0.15 }))
						const asts = new THREE.InstancedMesh(ast_geo, ast_mat, AST.length)
						asts.frustumCulled = false
						asts.visible = false
						{
							const rr = rng(5)
							const tint = new THREE.Color()
							AST.forEach((_, i) => asts.setColorAt(i, tint.setHSL(0.07 + rr() * 0.03, 0.07, 0.42 + rr() * 0.16)))
						}
						const spin = AST.map((_, i) => {
							const rr = rng(100 + i)
							return { ax: rr() * 6, ay: rr() * 6, sx: (rr() - 0.5) * 0.12, sy: (rr() - 0.5) * 0.1 }
						})
						scene.add(asts)
						objs.push(asts)
						disposables.push({ dispose: () => asts.dispose() })

						const dummy = new THREE.Object3D()
						let last_moon = -1
						let last_sky = -1 // unchanged uniforms / flags are not rewritten

						api.update = (t, dt, sp) => {
							const f_moon = sstep(sp, 0.5, 0.85)
							const f_sky = sstep(sp, 0.55, 0.9)
							const f_ast = sstep(sp, 0.6, 0.9)

							if (f_moon !== last_moon) {
								last_moon = f_moon
								moon_mat.opacity = f_moon
								moon.visible = f_moon > 0.005
								rock_group.visible = crystals.visible = f_moon > 0.5
							}
							if (crystals.visible) {
								const pulse = Math.sin(t * 1.5)
								crys_mat.emissiveIntensity = 0.55 + 0.2 * pulse
								crys_glow_mat.opacity = 0.42 + 0.1 * pulse
							}

							const sky_on = f_sky > 0.005
							earth_group.visible = flare.visible = sky_on
							if (sky_on) {
								if (f_sky !== last_sky) {
									last_sky = f_sky
									flare_mat.opacity = f_sky * 0.9
								}
								ea.update(t, dt, f_sky)
							}

							asts.visible = f_ast > 0.005
							if (asts.visible) {
								AST.forEach(([x, y, z, s], i) => {
									const sp2 = spin[i]
									dummy.position.set(x, R + y + Math.sin(t * 0.3 + i) * 0.08, z)
									dummy.rotation.set(sp2.ax + t * sp2.sx, sp2.ay + t * sp2.sy, 0)
									dummy.scale.setScalar(s * f_ast)
									dummy.updateMatrix()
									asts.setMatrixAt(i, dummy.matrix)
								})
								asts.instanceMatrix.needsUpdate = true
							}
						}
					})
				})
			})
		})
	})
	return api
}

/* component */
type Api = {
	plant: (name: string, code: string) => void
	launch: (href: string) => void
	mute: (v: boolean) => void
	snap: (caption: string) => void
}

interface World {
	astro: ReturnType<typeof build_astronaut>
	cat: ReturnType<typeof build_cat>
	flag: ReturnType<typeof build_flag>
	brand: ReturnType<typeof build_flag>
	ship: ReturnType<typeof build_ship>
	orb: ReturnType<typeof build_orb>
	pad: ReturnType<typeof build_pad>
}

// logo_src: your real logo (a PNG with a transparent background works best)
export default function CTASection({ startHref = '/Contact', logoSrc = '/images/nav.png' }: { startHref?: string; logoSrc?: string }) {
	const outer = useRef<HTMLElement>(null)
	const mount = useRef<HTMLDivElement>(null)
	const hint = useRef<HTMLDivElement>(null)
	const btn = useRef<HTMLAnchorElement>(null)
	const veil = useRef<HTMLDivElement>(null)
	const api = useRef<Api | null>(null)

	const [landed, set_landed] = useState(false)
	const [phase, set_phase] = useState<'ready' | 'planting' | 'done'>('ready')
	const [btn_on, set_btn_on] = useState(false)
	const [ready, set_ready] = useState(false)
	const [msg, set_msg] = useState('')
	const [no_gl, set_no_gl] = useState(false)
	const [name, set_name] = useState('')
	const [code, set_code] = useState('')
	const [muted_ui, set_muted_ui] = useState(false)

	const countries = useMemo(() => {
		const dn = new Intl.DisplayNames(['en'], { type: 'region' })
		return CODES.map((c) => ({ c, n: dn.of(c) ?? c })).sort((a, b) => a.n.localeCompare(b.n))
	}, [])

	useEffect(() => {
		const host = mount.current!
		const section = outer.current!
		let cleanup: (() => void) | null = null

		// the scene is created only when the section is about to scroll into view,
		// and built in small idle slices so the page never freezes
		const init = (): (() => void) => {
			Q = detect_low() ? LOW : HIGH
			let dead = false
			let renderer: THREE.WebGLRenderer

			try {
				// msaa stays on everywhere except 2x+ touch screens, where jagged edges are invisible and it costs fill-rate
				const hidpi_touch = matchMedia('(pointer: coarse)').matches && (devicePixelRatio || 1) >= 2
				renderer = new THREE.WebGLRenderer({ antialias: !hidpi_touch, powerPreference: 'high-performance', stencil: false, alpha: false })
			} catch {
				set_no_gl(true)
				return () => {}
			}

			ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy())

			let pr = Math.min(devicePixelRatio || 1, Q.pr)
			renderer.setPixelRatio(pr)
			renderer.toneMapping = THREE.ACESFilmicToneMapping
			if (Q.shadows) {
				renderer.shadowMap.enabled = true
				renderer.shadowMap.type = THREE.PCFSoftShadowMap
			}
			host.appendChild(renderer.domElement)
			gsap.ticker.lagSmoothing(0) // real clock: visuals and sound never drift apart

			const ctx = gsap.context(() => {})
			const G = (fn: () => void) => () => { if (!dead) fn() } // guarded timeline callback
			const disposers: (() => void)[] = []

			const scene = new THREE.Scene()
			scene.background = new THREE.Color('#000000')
			scene.environmentIntensity = 0.35
			const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 4000)

			// the sun aims at the landing site and carries a tight shadow frustum
			const sun_l = new THREE.DirectionalLight('#fff1e0', 2.2)
			sun_l.position.copy(SUN).multiplyScalar(60).add(new THREE.Vector3(0, R, 0))
			sun_l.target.position.set(0, R, 0)
			if (Q.shadows) {
				sun_l.castShadow = true
				Object.assign(sun_l.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 5, far: 140 })
				sun_l.shadow.camera.updateProjectionMatrix()
				sun_l.shadow.mapSize.set(Q.shadowSize, Q.shadowSize)
				sun_l.shadow.bias = -0.0004
				sun_l.shadow.normalBias = 0.03
			}
			scene.add(sun_l, sun_l.target, new THREE.HemisphereLight('#3a6bff', '#10131f', 0.35))

			const sky = new THREE.Group() // infinitely far things follow the camera
			scene.add(sky)

			/* stars */
			const SN = Q.stars
			const s_pos = new Float32Array(SN * 3)
			const s_col = new Float32Array(SN * 3)
			const s_ph = new Float32Array(SN)
			const s_sz = new Float32Array(SN)
			const tints = ['#ffffff', '#dce8ff', '#5aafff'].map((c) => new THREE.Color(c))
			const sv = new THREE.Vector3()
			for (let i = 0; i < SN; i++) {
				sv.randomDirection().multiplyScalar(1000 + Math.random() * 400).toArray(s_pos, i * 3)
				tints[Math.random() < 0.22 ? 2 : Math.random() < 0.5 ? 0 : 1].toArray(s_col, i * 3)
				s_ph[i] = Math.random() * 6.283
				s_sz[i] = Math.random() < 0.1 ? 5 + Math.random() * 3 : 1.4 + Math.random() * 1.4
			}
			const sg = new THREE.BufferGeometry()
			sg.setAttribute('position', new THREE.BufferAttribute(s_pos, 3))
			sg.setAttribute('aColor', new THREE.BufferAttribute(s_col, 3))
			sg.setAttribute('aPhase', new THREE.BufferAttribute(s_ph, 1))
			sg.setAttribute('aSize', new THREE.BufferAttribute(s_sz, 1))
			const star_mat = new THREE.ShaderMaterial({
				uniforms: { uTime: { value: 0 }, uPR: { value: pr } },
				vertexShader: `
        attribute float aPhase; attribute float aSize; attribute vec3 aColor;
        uniform float uTime, uPR; varying float vA, vBig; varying vec3 vC;
        void main(){
          vA = 0.55 + 0.45*sin(uTime*(0.7 + fract(aPhase*13.0)*1.8) + aPhase);
          vBig = step(4.0, aSize); vC = aColor;
          gl_PointSize = aSize * uPR * (0.85 + 0.3*vA);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
				fragmentShader: `
        varying float vA, vBig; varying vec3 vC;
        void main(){
          vec2 p = gl_PointCoord - 0.5;
          float dotv = smoothstep(0.5, 0.05, length(p));
          float cr = (max(0.0,1.0-abs(p.x)*16.0)*max(0.0,1.0-abs(p.y)*2.0) + max(0.0,1.0-abs(p.y)*16.0)*max(0.0,1.0-abs(p.x)*2.0)) * vBig;
          float a = (dotv*0.9 + cr) * vA;
          gl_FragColor = vec4(vC*a, 1.0);
        }`,
				transparent: true,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
			})
			const star_pts = new THREE.Points(sg, star_mat)
			star_pts.frustumCulled = false
			sky.add(star_pts)

			/* shooting stars: one streak at a time, every few seconds */
			const shoot_arr = new Float32Array(6)
			const shoot_geo = new THREE.BufferGeometry()
			shoot_geo.setAttribute('position', new THREE.BufferAttribute(shoot_arr, 3))
			const shoot_mat = new THREE.LineBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
			const shoot_line = new THREE.Line(shoot_geo, shoot_mat)
			shoot_line.frustumCulled = false
			sky.add(shoot_line)
			const shoot = { life: -1, next: 3, pos: new THREE.Vector3(), dir: new THREE.Vector3(), head: new THREE.Vector3(), tail: new THREE.Vector3() }

			/* planet + atmosphere + ring */
			const defs = Q.low ? { LOW: '' } : {}
			const planet_mat = new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN }, uTime: { value: 0 } }, vertexShader: BODY_VS, fragmentShader: PLANET_FS, defines: defs })
			const planet = new THREE.Mesh(new THREE.SphereGeometry(R, Q.planetSeg[0], Q.planetSeg[1]), planet_mat)
			const atmo_mat = new THREE.ShaderMaterial({
				uniforms: { uSun: { value: SUN }, uA: { value: 1 } },
				vertexShader: BODY_VS, fragmentShader: ATMO_FS,
				side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
			})
			scene.add(planet, new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, Q.low ? 40 : 96, Q.low ? 30 : 64), atmo_mat))

			const ring_mat = new THREE.ShaderMaterial({ uniforms: { uA: { value: 1 } }, vertexShader: RING_VS, fragmentShader: RING_FS, transparent: true, side: THREE.DoubleSide, depthWrite: false })
			const ring = new THREE.Mesh(new THREE.RingGeometry(R * 1.35, R * 2.1, Q.low ? 64 : 160, 1), ring_mat)
			ring.rotation.set(1.25, 0, 0.2)
			scene.add(ring)

			/* landing site */
			const site = at(new THREE.Group(), 0, R, 0)
			scene.add(site)

			// dynamic lights live in the scene permanently (intensity 0 = off), so the shader set never changes mid-animation
			const ship_light = new THREE.PointLight('#ffa95c', 0, 34, 2)
			const door_light = new THREE.PointLight('#bfe0ff', 0, 12, 2)
			const orb_light = new THREE.PointLight('#6cc6ff', 0, 8, 2)
			site.add(ship_light, door_light, orb_light)

			const smoke = build_smoke(Q.particles)
			site.add(smoke.points)
			disposers.push(smoke.dispose)
			const smoke_scale = () => {
				smoke.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2))
			}

			/* extras: comet, footprints, bloom, mute */
			const comet = build_comet(sky, pr)
			disposers.push(comet.dispose)
			const fp = build_footprints(site, gy)
			disposers.push(fp.dispose)
			let muted = false
			let bloom: Bloom | null = null

			/* audio: one shared noise buffer, resumed on the click, driven by the same state as the visuals */
			let ac: AudioContext | null = null
			let white_buf: AudioBuffer | null = null
			let brown_buf: AudioBuffer | null = null

			const audio = () => {
				if (dead) return null
				if (!ac) {
					try {
						const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
						ac = new AC({ latencyHint: 'interactive' })
					} catch {
						return null
					}
					const A = ac
					const sr = A.sampleRate
					white_buf = A.createBuffer(1, sr * 3, sr)
					const w = white_buf.getChannelData(0)
					for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1
					brown_buf = A.createBuffer(1, sr * 2, sr)
					const b = brown_buf.getChannelData(0)
					let last = 0
					for (let i = 0; i < b.length; i++) {
						last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04
						b[i] = last * 5
					}
				}
				if (ac.state === 'suspended' && !muted) ac.resume().catch(() => {})
				return ac
			}

			const tone = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) => {
				if (!ac) return
				const t = ac.currentTime + delay
				const o = ac.createOscillator()
				const g = ac.createGain()
				o.type = type
				o.frequency.setValueAtTime(f0, t)
				o.frequency.exponentialRampToValueAtTime(f1, t + dur)
				g.gain.setValueAtTime(vol, t)
				g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
				o.connect(g).connect(ac.destination)
				o.start(t)
				o.stop(t + dur)
			}

			const noise = (dur: number, filt: BiquadFilterType, f0: number, f1: number, vol: number, delay = 0) => {
				if (!ac || !white_buf) return
				const d = Math.min(dur, 2.9)
				const t = ac.currentTime + delay
				const s = ac.createBufferSource()
				const f = ac.createBiquadFilter()
				const g = ac.createGain()
				s.buffer = white_buf
				f.type = filt
				f.frequency.setValueAtTime(f0, t)
				f.frequency.exponentialRampToValueAtTime(f1, t + d)
				g.gain.setValueAtTime(vol, t)
				g.gain.linearRampToValueAtTime(0.0001, t + d)
				s.connect(f).connect(g).connect(ac.destination)
				s.start(t, Math.random() * Math.max(0, 3 - d), d)
			}

			// cat voice: a sawtooth "vocal cord" through moving vowel filters (formants)
			type Pts = [number, number][] // [time as 0..1 fraction, value]
			const ramp = (p: AudioParam, pts: Pts, t: number, dur: number) => {
				p.setValueAtTime(pts[0][1], t + pts[0][0] * dur)
				for (let i = 1; i < pts.length; i++) p.linearRampToValueAtTime(pts[i][1], t + pts[i][0] * dur)
			}
			const cat_voice = (o: { delay?: number; dur: number; vol: number; f0: Pts; f1: Pts; f2: Pts; vib?: number; breath?: number }) => {
				if (!ac) return
				const A = ac
				const t = A.currentTime + (o.delay ?? 0)
				const dur = o.dur
				const osc = A.createOscillator()
				osc.type = 'sawtooth'
				ramp(osc.frequency, o.f0, t, dur)
				if (o.vib) {
					const l = A.createOscillator()
					const lg = A.createGain()
					l.frequency.value = 6
					lg.gain.setValueAtTime(0, t)
					lg.gain.linearRampToValueAtTime(o.vib, t + dur * 0.7)
					l.connect(lg).connect(osc.frequency)
					l.start(t)
					l.stop(t + dur + 0.05)
				}
				const mix = A.createGain()
				mix.gain.value = 3.5
				const formant = (pts: Pts, q: number, gain: number) => {
					const f = A.createBiquadFilter()
					f.type = 'bandpass'
					f.Q.value = q
					ramp(f.frequency, pts, t, dur)
					const gn = A.createGain()
					gn.gain.value = gain
					osc.connect(f).connect(gn).connect(mix)
				}
				formant(o.f1, 6, 1)
				formant(o.f2, 8, 0.8)
				formant([[0, 3300], [1, 3300]], 6, 0.25)
				const env = A.createGain()
				env.gain.setValueAtTime(0.0001, t)
				env.gain.exponentialRampToValueAtTime(o.vol, t + dur * 0.12)
				env.gain.setValueAtTime(o.vol, t + dur * 0.4)
				env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
				mix.connect(env)
				env.connect(A.destination)
				osc.start(t)
				osc.stop(t + dur + 0.05)
				if (o.breath) noise(dur * 0.8, 'bandpass', 2600, 3400, o.breath, o.delay ?? 0)
			}

			// purr: looping brown noise, chopped ~25x per second
			let purr: { stop: () => void } | null = null
			const purr_start = () => {
				if (!ac || !brown_buf || purr) return
				const A = ac
				const src = A.createBufferSource()
				src.buffer = brown_buf
				src.loop = true
				const lp = A.createBiquadFilter()
				lp.type = 'lowpass'
				lp.frequency.value = 420
				const am = A.createGain()
				am.gain.value = 0.5
				const lfo = A.createOscillator()
				const lg = A.createGain()
				lfo.frequency.value = 25
				lg.gain.value = 0.5
				lfo.connect(lg).connect(am.gain)
				const g = A.createGain()
				g.gain.setValueAtTime(0.0001, A.currentTime)
				g.gain.exponentialRampToValueAtTime(0.45, A.currentTime + 0.7)
				src.connect(lp).connect(am).connect(g).connect(A.destination)
				src.start()
				lfo.start()
				purr = {
					stop() {
						const t = A.currentTime
						g.gain.cancelScheduledValues(t)
						g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t)
						g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
						src.stop(t + 0.4)
						lfo.stop(t + 0.4)
					},
				}
			}
			const purr_stop = () => {
				try { purr?.stop() } catch { /* context already closed */ }
				purr = null
			}

			// rocket engine: loudness follows st.thrust every frame, so sound and flame can never drift apart
			type Engine = { src: AudioBufferSourceNode; lp: BiquadFilterNode; g: GainNode; sub: OscillatorNode; sg: GainNode }
			let eng: Engine | null = null
			let eng_lv = 0
			const eng_on = () => {
				if (!ac || !brown_buf || eng) return
				const A = ac
				const src = A.createBufferSource()
				src.buffer = brown_buf
				src.loop = true
				const lp = A.createBiquadFilter()
				lp.type = 'lowpass'
				lp.frequency.value = 200
				const g = A.createGain()
				g.gain.value = 0.0001
				const sub = A.createOscillator()
				sub.type = 'sawtooth'
				sub.frequency.value = 42
				const sl = A.createBiquadFilter()
				sl.type = 'lowpass'
				sl.frequency.value = 120
				const sg = A.createGain()
				sg.gain.value = 0.0001
				src.connect(lp).connect(g).connect(A.destination)
				sub.connect(sl).connect(sg).connect(A.destination)
				src.start()
				sub.start()
				eng = { src, lp, g, sub, sg }
			}
			const eng_set = (lv: number) => {
				if (!eng || !ac) return
				const t = ac.currentTime
				eng.g.gain.setTargetAtTime(Math.min(lv, 1) * 0.7, t, 0.05)
				eng.lp.frequency.setTargetAtTime(160 + lv * 1400, t, 0.08)
				eng.sg.gain.setTargetAtTime(lv * 0.35, t, 0.08)
				eng.sub.frequency.setTargetAtTime(38 + lv * 22, t, 0.1)
			}
			const eng_off = () => {
				if (!eng || !ac) {
					eng = null
					return
				}
				const e = eng
				eng = null
				const t = ac.currentTime
				e.g.gain.setTargetAtTime(0.0001, t, 0.08)
				e.sg.gain.setTargetAtTime(0.0001, t, 0.08)
				try {
					e.src.stop(t + 0.5)
					e.sub.stop(t + 0.5)
				} catch { /* already stopped */ }
			}

			const sfx = {
				thud: () => { tone('sine', 95, 32, 0.45, 0.9); noise(0.3, 'lowpass', 600, 120, 0.7) },
				flap: () => noise(0.9, 'bandpass', 500, 1600, 0.25),
				chime: () => [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 1.4, 0.18, i * 0.12)),
				land: () => { tone('sine', 70, 28, 0.6, 0.8); noise(0.8, 'lowpass', 900, 100, 0.5) },
				door: () => { noise(0.8, 'highpass', 2000, 7000, 0.22); tone('square', 140, 60, 0.18, 0.25, 0.7) },
				orb: () => { tone('sine', 500, 1400, 0.5, 0.2); tone('triangle', 1400, 1400, 0.8, 0.12, 0.45) },
				rise: () => { noise(1.2, 'bandpass', 300, 1400, 0.14); tone('triangle', 220, 660, 1.0, 0.1) },
				beep: (f: number) => tone('sine', f, f, 0.22, 0.2),
				clunk: () => { tone('square', 180, 60, 0.12, 0.22); noise(0.15, 'lowpass', 900, 200, 0.3) },
				hiss: () => noise(1.8, 'highpass', 3000, 6000, 0.12),
				ignite: () => { noise(2.4, 'lowpass', 2400, 160, 0.55); tone('sine', 70, 28, 1.4, 0.7) },

				// click: tiny kitten "mi-aow" (sometimes a second "mew", sometimes a squeak)
				meow: () => {
					const p = 0.95 + Math.random() * 0.3
					cat_voice({
						dur: 0.46, vol: 0.5, vib: 16 * p, breath: 0.035,
						f0: [[0, 800 * p], [0.18, 1280 * p], [0.4, 1420 * p], [1, 860 * p]],
						f1: [[0, 400], [0.2, 540], [0.5, 900], [1, 660]],
						f2: [[0, 2700], [0.25, 3100], [0.6, 2000], [1, 1500]],
					})
					if (Math.random() < 0.45) {
						cat_voice({
							delay: 0.44, dur: 0.32, vol: 0.42, vib: 14 * p, breath: 0.03,
							f0: [[0, 900 * p], [0.25, 1450 * p], [1, 980 * p]],
							f1: [[0, 420], [0.3, 600], [1, 720]],
							f2: [[0, 2800], [0.3, 3200], [1, 1700]],
						})
					}
					if (Math.random() < 0.2) cat_voice({ delay: 0.78, dur: 0.12, vol: 0.28, f0: [[0, 1500 * p], [1, 2100 * p]], f1: [[0, 800], [1, 900]], f2: [[0, 3000], [1, 3400]] })
				},

				// hover: soft kitten "mi-mii?"
				trill: () => {
					const p = 0.97 + Math.random() * 0.08
					cat_voice({ dur: 0.13, vol: 0.3, breath: 0.01, f0: [[0, 950 * p], [1, 1300 * p]], f1: [[0, 340], [1, 480]], f2: [[0, 2700], [1, 3200]] })
					cat_voice({
						delay: 0.14, dur: 0.28, vol: 0.32, vib: 12 * p, breath: 0.015,
						f0: [[0, 1150 * p], [0.55, 1750 * p], [1, 1650 * p]],
						f1: [[0, 360], [1, 520]],
						f2: [[0, 2800], [1, 3300]],
					})
				},
			}

			/* dust puff: positions are written straight into the typed array */
			const puff = (x: number, z: number) => {
				const n = Q.low ? 24 : 50
				const v = new Float32Array(n * 3)
				const pos = new Float32Array(n * 3)
				for (let i = 0; i < n; i++) {
					const a = Math.random() * Math.PI * 2
					const s = 0.6 + Math.random() * 1.6
					v[i * 3] = Math.cos(a) * s
					v[i * 3 + 1] = 0.3 + Math.random() * 0.7
					v[i * 3 + 2] = Math.sin(a) * s
				}
				const geo = new THREE.BufferGeometry()
				geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
				const mat = new THREE.PointsMaterial({ color: '#9aa5b8', size: 0.14, transparent: true, opacity: 0.8, depthWrite: false })
				const pts = new THREE.Points(geo, mat)
				pts.frustumCulled = false
				site.add(pts)
				const o = { t: 0 }
				const y0 = gy(x, z) + 0.05
				gsap.to(o, {
					t: 1, duration: 1.4, ease: 'power2.out',
					onUpdate() {
						const ty = o.t * (1 - o.t * 0.6)
						for (let i = 0; i < n; i++) {
							const j = i * 3
							pos[j] = x + v[j] * o.t
							pos[j + 1] = y0 + v[j + 1] * ty
							pos[j + 2] = z + v[j + 2] * o.t
						}
						mat.opacity = 0.8 * (1 - o.t)
						geo.attributes.position.needsUpdate = true
					},
					onComplete() { site.remove(pts); geo.dispose(); mat.dispose() },
				})
			}

			/* glowing shockwave ring on the ground */
			const shockwave = (x: number, z: number, size = 5) => {
				const wave_mat = new THREE.MeshBasicMaterial({ color: '#6cc6ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
				const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), wave_mat)
				wave.rotation.x = -Math.PI / 2
				wave.position.set(x, gy(x, z) + 0.08, z)
				wave.scale.setScalar(0.1)
				site.add(wave)
				gsap.to(wave.scale, { x: size, y: size, z: size, duration: 1.6, ease: 'power2.out' })
				gsap.to(wave_mat, { opacity: 0, duration: 1.6, onComplete() { site.remove(wave); wave.geometry.dispose(); wave_mat.dispose() } })
			}

			/* radial burst of dust + hot gas along the ground */
			const ground_blast = (n: number) => {
				for (let i = 0; i < n; i++) {
					const a = Math.random() * Math.PI * 2
					const v = 3 + Math.random() * 8
					smoke.emit(
						SHIP_POS.x + Math.cos(a) * 0.6, SHIP_GROUND + 0.25, SHIP_POS.z + Math.sin(a) * 0.6,
						Math.cos(a) * v, 0.3 + Math.random() * 0.9, Math.sin(a) * v,
						2.2 + Math.random() * 1.8, 0.9, 5 + Math.random() * 4, Math.random() < 0.25 ? 0.8 : 0, 0.55
					)
				}
			}

			/* runtime state */
			const st = {
				walk: false, run: false, ph: 0, shake: 0, descending: false, btn_on: false, landed: false, flag_amp: 0, brand_amp: 0,
				thrust: 0, follow: 0, fov_add: 0, boarding: false, launching: false, ramp_on: false, ship_landed: false,
				vent: 0, emit_acc: 0, vent_acc: 0, typing: false,
			}
			let W: World | null = null
			let env: LunarEnv | null = null
			let sp_lock = 0

			/* cat: click / touch = meow + heart, hover = trill + purr */
			const ray = new THREE.Raycaster()
			const ndc = new THREE.Vector2()
			const hit_cat = (e: PointerEvent) => {
				if (!W || !W.cat.g.visible || st.boarding) return false
				const r = renderer.domElement.getBoundingClientRect()
				ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
				ray.setFromCamera(ndc, cam)
				return ray.intersectObject(W.cat.hit, false).length > 0 // only the invisible hit sphere is tested
			}

			// every click kills the previous click animation and starts a fresh one that ALWAYS ends with mouth = 0
			let click_tl: gsap.core.Timeline | null = null
			const meow_anim = () => {
				if (!W) return
				audio()
				sfx.meow()
				W.cat.heart()
				const s = W.cat.state
				s.last_click = performance.now() / 1000
				click_tl?.kill()
				click_tl = gsap.timeline({ onComplete() { s.mouth = s.joy = s.wave = s.nod = s.hop = 0 } })
					.to(s, { hop: 0.14, nod: -0.25, mouth: 1, joy: 1, wave: 1, duration: 0.14, ease: 'power2.out' })
					.to(s, { hop: 0, duration: 0.35, ease: 'bounce.out' }, 0.14)
					.to(s, { nod: 0, duration: 0.3, ease: 'sine.inOut' }, 0.14)
					.to(s, { mouth: 0, duration: 0.22, ease: 'sine.in' }, 0.36)
					.to(s, { wave: 0, joy: 0, duration: 0.3, ease: 'sine.inOut' }, 0.8)
			}

			let hov = false
			const set_hover = (v: boolean) => {
				if (v === hov) return
				hov = v
				if (W) W.cat.state.hover = v
				if (v) {
					audio()
					sfx.trill()
					purr_start()
				} else purr_stop()
			}

			// pointermove only stores the latest event: the (layout-reading) raycast runs at most once per frame
			let pend_move: PointerEvent | null = null
			const on_down = (e: PointerEvent) => { if (hit_cat(e)) meow_anim() }
			const on_move = (e: PointerEvent) => { pend_move = e }
			const flush_move = () => {
				const e = pend_move
				if (!e) return
				pend_move = null
				const h = e.pointerType !== 'touch' && hit_cat(e)
				const c = h ? 'pointer' : ''
				if (host.style.cursor !== c) host.style.cursor = c
				set_hover(h)
			}
			const on_leave = () => {
				pend_move = null
				host.style.cursor = ''
				set_hover(false)
			}
			const cv = renderer.domElement
			cv.addEventListener('pointerdown', on_down)
			cv.addEventListener('pointermove', on_move, { passive: true })
			cv.addEventListener('pointerleave', on_leave)

			// phones: focusing an input / the country picker makes the browser scroll the page.
			// freeze the scene meanwhile so the form never unmounts
			let typing_t = 0
			const on_focus_in = (e: FocusEvent) => {
				const tag = (e.target as HTMLElement | null)?.tagName
				if (tag !== 'INPUT' && tag !== 'SELECT') return
				clearTimeout(typing_t)
				if (!st.typing) {
					st.typing = true
					sp_lock = sp
				}
			}
			const on_focus_out = () => {
				clearTimeout(typing_t)
				typing_t = window.setTimeout(() => { st.typing = false }, 300)
			}
			section.addEventListener('focusin', on_focus_in)
			section.addEventListener('focusout', on_focus_out)

			/* scroll lock while boarding / launching */
			const stop_ev = (e: Event) => e.preventDefault()
			const stop_key = (e: KeyboardEvent) => {
				if ([' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault()
			}
			const lock = () => {
				addEventListener('wheel', stop_ev, { passive: false })
				addEventListener('touchmove', stop_ev, { passive: false })
				addEventListener('keydown', stop_key)
			}
			const unlock = () => {
				removeEventListener('wheel', stop_ev)
				removeEventListener('touchmove', stop_ev)
				removeEventListener('keydown', stop_key)
			}
			let prefetch_link: HTMLLinkElement | null = null

			// walks an object along waypoints [x, z] at constant speed, turning to face the way it walks
			const walk_to = (obj: THREE.Object3D, pts: [number, number][], speed: number) => {
				const tl = gsap.timeline()
				let cx = obj.position.x
				let cz = obj.position.z
				let cur_rot = obj.rotation.y
				pts.forEach(([x, z]) => {
					const dx = x - cx
					const dz = z - cz
					const dist = Math.hypot(dx, dz)
					if (dist < 1e-3) return
					const d = Math.atan2(Math.sin(Math.atan2(dx, dz) - cur_rot), Math.cos(Math.atan2(dx, dz) - cur_rot))
					const target = (cur_rot += d)
					tl.to(obj.rotation, { y: target, duration: 0.25, ease: 'power2.out' })
						.to(obj.position, { x, z, duration: dist / speed, ease: 'none' })
					cx = x
					cz = z
				})
				return tl
			}

			const orb_to_button = () => {
				if (!W) return
				const { orb, ship } = W
				const start = new THREE.Vector3(SHIP_POS.x, 1.9, SHIP_POS.z + 0.5)
				orb.g.position.copy(start)
				orb.g.visible = true
				gsap.timeline()
					.to(orb.g.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: 'back.out(2)' })
					.to(orb.g.position, { x: start.x + 0.5, y: 2.5, z: start.z + 1.7, duration: 0.9, ease: 'power2.out' })
					.to(orb.g.position, { x: ANCHOR.x, y: ANCHOR.y, z: ANCHOR.z, duration: 1.1, ease: 'power2.inOut' })
					.add(G(() => {
						sfx.orb()
						st.btn_on = true
						set_btn_on(true)
						gsap.to(ship.door.rotation, { y: 0, duration: 1.1, ease: 'power2.inOut' })
						gsap.to(door_light, { intensity: 0, duration: 1.1 })
					}))
					.to(orb.g.scale, { x: 0, y: 0, z: 0, duration: 0.35, ease: 'power2.in' }, '<')
					.add(G(() => { orb.g.visible = false }))
			}

			api.current = {
				plant(nm, cc) {
					const w = W
					if (!w) return
					audio()
					ctx.add(() => {
						const { astro, flag, ship, cat, pad, brand } = w
						const [leg_l, leg_r] = astro.legs
						const [arm_a, arm_b] = astro.arms

						// textures are drawn bigger than they look, so the flag stays sharp on dense screens
						const mk = (wd: number, h: number) => {
							const [c, x] = canvas(wd, h)
							return { x, tx: srgb(c) }
						}
						const F = mk(960, 640)
						const Nm = mk(880, 304)
						const P = mk(300, 200)

						const draw = (img?: HTMLImageElement) => {
							F.x.fillStyle = '#334155'
							F.x.fillRect(0, 0, 960, 640)
							if (img) F.x.drawImage(img, 0, 0, 960, 640)
							F.tx.needsUpdate = true

							const x = Nm.x
							x.fillStyle = '#0b1730'
							x.fillRect(0, 0, 880, 304)
							x.fillStyle = '#6cc6ff'
							x.fillRect(0, 0, 880, 8)
							x.fillRect(0, 296, 880, 8)
							let fs = 130
							x.font = `bold ${fs}px Arial, sans-serif`
							while (x.measureText(nm).width > 800 && fs > 24) {
								fs -= 2
								x.font = `bold ${fs}px Arial, sans-serif`
							}
							x.fillStyle = '#fff'
							x.textAlign = 'center'
							x.textBaseline = 'middle'
							x.fillText(nm, 440, 160)
							Nm.tx.needsUpdate = true

							P.x.fillStyle = '#334155'
							P.x.fillRect(0, 0, 300, 200)
							if (img) P.x.drawImage(img, 0, 0, 300, 200)
							P.tx.needsUpdate = true
						}
						draw()
						const img = new Image()
						img.crossOrigin = 'anonymous'
						img.decoding = 'async'
						img.onload = () => { if (!dead) draw(img) }
						img.src = `https://flagcdn.com/w1280/${cc.toLowerCase()}.png`

						flag.mats.flag.map = F.tx
						flag.mats.flag.needsUpdate = true
						flag.mats.name.map = Nm.tx
						flag.mats.name.needsUpdate = true
						astro.flag_patch_mat.map = P.tx
						astro.flag_patch_mat.color.set('#fff')
						astro.flag_patch_mat.needsUpdate = true

						astro.g.visible = true
						flag.g.visible = true
						astro.g.position.set(11, 0, 1.2)
						astro.g.rotation.y = -Math.PI / 2
						arm_a.sh.rotation.x = -0.6
						arm_a.el.rotation.x = -0.9
						st.walk = true

						// Billu follows the astronaut and settles beside him
						cat.g.visible = true
						cat.g.position.set(12.6, 0, CAT_POS.z)
						cat.g.rotation.y = -Math.PI / 2
						cat.state.walking = true
						gsap.to(cat.g.position, {
							x: CAT_POS.x, duration: 3.9, ease: 'power1.inOut',
							onComplete: G(() => {
								cat.state.walking = false
								gsap.to(cat.g.rotation, { y: -0.35, duration: 0.7, ease: 'power2.inOut' })
							}),
						})

						const impact = () => {
							sfx.thud()
							puff(FLAG_X, 0)
							shockwave(FLAG_X, 0)
							st.shake = 1
							flag.base.visible = true
							st.flag_amp = 0.45
							gsap.to(flag.cloths.map((c) => c.scale), { x: 1, duration: 1.2, ease: 'power2.out', delay: 0.25 })
							gsap.to(st, { flag_amp: IDLE_AMP, duration: 4, ease: 'power2.out', delay: 0.4 })
							gsap.delayedCall(0.25, G(() => { sfx.flap(); sfx.chime() }))
							gsap.timeline({ delay: 0.5 })
								.to(astro.g.rotation, { y: 0.15, duration: 0.6 })
								.to(arm_b.sh.rotation, { z: 2.6, duration: 0.5 })
								.to(arm_b.el.rotation, { z: 0.7, duration: 0.3, yoyo: true, repeat: 5, ease: 'sine.inOut' })
								.to([arm_b.sh.rotation, arm_b.el.rotation], { z: 0, duration: 0.5 })
								.to(arm_a.sh.rotation, { x: 0, duration: 0.5 }, '<')
								.to(arm_a.el.rotation, { x: 0, duration: 0.5 }, '<')
							set_phase('done')
							// everything below runs on the same gsap clock as the visuals, so sound lines up exactly
							gsap.delayedCall(1.8, G(() => ctx.add(descend)))
						}

						const touch = () => {
							st.descending = false
							st.ship_landed = true
							gsap.to(st, { thrust: 0, duration: 0.45, ease: 'power2.out' })
							sfx.land()
							puff(SHIP_POS.x, SHIP_POS.z)
							ground_blast(Q.low ? 24 : 40)
							shockwave(SHIP_POS.x, SHIP_POS.z, 6)
							st.shake = 0.8
							gsap.to(ship.g.position, { y: SHIP_GROUND - 0.04, duration: 0.1, yoyo: true, repeat: 1, ease: 'sine.out' }) // suspension
							gsap.to(ship.g.rotation, { x: 0, z: 0, duration: 0.4 })

							// pad pops up, lamps switch on one by one
							pad.g.visible = true
							pad.g.scale.setScalar(0.01)
							gsap.to(pad.g.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'back.out(1.6)' })
							pad.lamps.forEach((l, i) => gsap.delayedCall(0.4 + i * 0.1, G(() => (l.material as THREE.MeshBasicMaterial).color.set('#6cc6ff'))))

							// ShivayTech flag: the pole telescopes up out of the ground, then the cloth unfurls to the left
							gsap.delayedCall(1.4, G(() => {
								sfx.rise()
								puff(BRAND_POS.x, BRAND_POS.z)
								brand.g.visible = true
								gsap.to(brand.g.position, { y: gy(BRAND_POS.x, BRAND_POS.z) - 0.2, duration: 1.8, ease: 'power2.out' })
								gsap.delayedCall(1.5, G(() => {
									sfx.flap()
									sfx.chime()
									st.brand_amp = 0.45
									gsap.to(brand.cloths.map((c) => c.scale), { x: 1, duration: 1.4, ease: 'power2.out' })
									gsap.to(st, { brand_amp: IDLE_AMP, duration: 4, ease: 'power2.out', delay: 0.3 })
								}))
							}))

							gsap.timeline({ delay: 0.8 })
								.add(G(() => sfx.door()))
								.to(ship.door.rotation, { y: -1.9, duration: 1.1, ease: 'power2.inOut' })
								.to(door_light, { intensity: 10, duration: 0.6 }, '<')
								.add(G(orb_to_button), '-=0.2')
						}

						// retro-burn descent: flame, light, dust and engine sound are all driven by st.thrust
						const descend = () => {
							ship.g.visible = true
							st.descending = true
							st.thrust = 1
							gsap.timeline()
								.to(ship.g.position, { y: SHIP_GROUND, duration: 3, ease: 'power3.out' }, 0)
								.to(st, { thrust: 0.55, duration: 2.8, ease: 'power1.inOut' }, 0)
								.add(G(touch), 3)
							ship.legs.forEach((l) => gsap.to(l.rotation, { z: 0.78, duration: 1.4, delay: 0.6, ease: 'power2.out' }))
						}

						gsap.timeline()
							.to(astro.g.position, { x: STAND_X, duration: 3.6, ease: 'power1.inOut' })
							.add(G(() => { st.walk = false }))
							.to([leg_l.hip.rotation, leg_r.hip.rotation, leg_l.knee.rotation, leg_r.knee.rotation, arm_b.sh.rotation], { x: 0, duration: 0.3 })
							.to(astro.g.rotation, { y: -0.5, duration: 0.7, ease: 'power2.inOut' }, '<')
							.to(arm_a.sh.rotation, { x: -2.4, duration: 0.5, ease: 'power2.out' })
							.to(arm_a.el.rotation, { x: -0.2, duration: 0.5 }, '<')
							.add(G(() => {
								site.attach(flag.g)
								gsap.to(flag.g.rotation, { x: 0, y: 0, z: 0, duration: 0.35 })
								gsap.to(arm_a.sh.rotation, { x: -0.9, duration: 0.35, ease: 'power3.in' })
								gsap.to(flag.g.position, { x: FLAG_X, y: gy(FLAG_X, 0) - 0.2, z: 0, duration: 0.35, ease: 'power3.in', onComplete: G(impact) })
							}))
					})
				},

				// Let's Start: astronaut + Billu walk up the ramp, hatch closes, countdown, liftoff, then the next page
				launch(href) {
					const w = W
					if (!w || st.boarding || !st.btn_on) return
					audio()
					st.boarding = true
					sp_lock = sp
					lock()
					set_msg('Boarding…')
					try {
						prefetch_link = document.createElement('link')
						prefetch_link.rel = 'prefetch'
						prefetch_link.href = href
						document.head.appendChild(prefetch_link)
					} catch { /* prefetch is only a bonus */ }

					ctx.add(() => {
						const { astro, cat, ship, pad } = w
						const tl = gsap.timeline()

						// 1) hatch opens, ramp slides out
						tl.add(G(() => {
							sfx.door()
							gsap.to(ship.door.rotation, { y: -1.9, duration: 1.1, ease: 'power2.inOut' })
							gsap.to(door_light, { intensity: 10, duration: 0.6 })
							ship.ramp.visible = true
							st.ramp_on = true
							gsap.to(ship.ramp.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.3)' })
						}), 0)

						// 2) astronaut walks around the flags and up the ramp, Billu follows
						const door_z = SHIP_POS.z + 0.5
						const a_walk = walk_to(astro.g, [[2.0, 1.7], [SHIP_POS.x, 1.7], [SHIP_POS.x, 0.6], [SHIP_POS.x, door_z]], 3.4)
						a_walk.eventCallback('onComplete', G(() => { st.walk = false; astro.g.visible = false }))
						tl.add(G(() => { st.walk = true; st.run = true }), 0.25).add(a_walk, 0.25)

						const c_walk = walk_to(cat.g, [[3.6, 2.5], [SHIP_POS.x, 2.5], [SHIP_POS.x, 0.6], [SHIP_POS.x, door_z]], 3.4)
						c_walk.eventCallback('onComplete', G(() => { cat.state.walking = false; cat.g.visible = false }))
						tl.add(G(() => { cat.state.walking = true }), 0.9).add(c_walk, 0.9)

						// 3) ramp retracts, hatch seals, valves vent
						tl.add(G(() => {
							set_msg('All aboard!')
							sfx.clunk()
							sfx.door()
							sfx.hiss()
							st.vent = 1
							gsap.to(ship.ramp.scale, {
								x: 0.001, y: 0.001, z: 0.001, duration: 0.6, ease: 'power2.in',
								onComplete: G(() => { ship.ramp.visible = false; st.ramp_on = false }),
							})
							gsap.to(ship.door.rotation, { y: 0, duration: 1, ease: 'power2.inOut', delay: 0.3 })
							gsap.to(door_light, { intensity: 0, duration: 0.9, delay: 0.3 })
						}), '+=0.25')

						// 4) countdown 3 - 2 - 1, pad lamps turn amber
						;['3', '2', '1'].forEach((n, i) => {
							tl.add(G(() => {
								set_msg(n)
								sfx.beep(i === 2 ? 880 : 660)
								pad.lamps.forEach((l, k) => (l.material as THREE.MeshBasicMaterial).color.set(k <= i * 3 + 2 ? '#ffb347' : '#6cc6ff'))
							}), i === 0 ? '+=1.0' : '+=0.75')
						})

						// 5) ignition + liftoff
						tl.add(G(() => {
							set_msg('Liftoff!')
							st.vent = 0
							st.launching = true
							st.ship_landed = false
							st.shake = 1
							pad.lamps.forEach((l) => (l.material as THREE.MeshBasicMaterial).color.set('#7dff9a'))
							sfx.ignite()
							ground_blast(Q.low ? 60 : 110)
							shockwave(SHIP_POS.x, SHIP_POS.z, 8)
							puff(SHIP_POS.x, SHIP_POS.z)
							gsap.to(st, { thrust: 0.55, duration: 0.9, ease: 'power2.in' })
							gsap.to(st, { thrust: 1, duration: 1.2, ease: 'power1.inOut', delay: 0.9 })
							gsap.to(st, { follow: 1, duration: 1.2, ease: 'power2.inOut' })

							// hold-down while thrust builds, then lift
							gsap.timeline({ delay: 1.1 })
								.to(ship.g.position, { y: SHIP_GROUND + 340, duration: 4.6, ease: 'power2.in' }, 0)
								.to(ship.g.rotation, { y: 1.4, duration: 4.6, ease: 'power1.in' }, 0)
								.add(G(() => {
									sfx.clunk()
									ship.legs.forEach((l) => gsap.to(l.rotation, { z: 0.08, duration: 0.9, ease: 'power2.inOut' }))
									set_msg('')
								}), 0.15)
								.to(st, { fov_add: 26, duration: 2.2, ease: 'power2.in' }, 2.2)
								.add(G(() => { veil.current?.classList.add('is-on') }), 3.3)
								.add(G(() => { location.assign(href) }), 4.4)
						}), '+=0.75')
					})
				},

				// sound on / off from the UI button
				mute(v) {
					muted = v
					if (!ac) return
					;(v ? ac.suspend() : ac.resume()).catch(() => {})
				},

				// photo mode: render, then read the canvas in the same task
				snap(caption) {
					if (!W) return
					if (bloom) bloom.render(0)
					else renderer.render(scene, cam)
					take_photo(renderer.domElement, caption)
				},
			}

			/* renderer loop */
			const size_it = () => {
				const wd = host.clientWidth
				const h = host.clientHeight
				if (!wd || !h) return
				// a pixel budget keeps 3x phones from rendering 9x the pixels
				const r = Math.min(pr, Math.sqrt(Q.pixels / (wd * h)))
				renderer.setPixelRatio(r)
				star_mat.uniforms.uPR.value = r
				renderer.setSize(wd, h)
				bloom?.resize(wd, h, r)
				comet.set_pr(r)
				cam.aspect = wd / h
				cam.updateProjectionMatrix()
				smoke_scale()
			}
			size_it()
			if (!Q.low) {
				bloom = create_bloom(renderer, scene, cam, host.clientWidth, host.clientHeight, pr)
				size_it()
			}

			const P0 = new THREE.Vector3(0, 35, 430)
			const P1 = new THREE.Vector3(0, R * 3, 170)
			const P2 = new THREE.Vector3(0, R + 1.7, 11)
			const P1b = new THREE.Vector3(0, R * 2.4, 150)
			const P3 = new THREE.Vector3(0, 160, 1200) // far end of the fly-away path
			const look = new THREE.Vector3()
			const tmp = new THREE.Vector3()
			const clock = new THREE.Clock()
			let sp = 0
			let raf = 0
			let running = false
			let shown = false
			let fps_t = 0
			let fps_n = 0
			let skip30 = false // steady 30 fps when even the lowest resolution is too slow
			let skip_par = false

			// section geometry is measured now and then (and on resize): no getBoundingClientRect() per frame.
			// the stage height is read from the sticky element itself (100svh), so the mobile address bar
			// collapsing never changes the scroll length mid-swipe
			const stick_el = section.querySelector<HTMLElement>('.st-cta__stick')
			let sec_top = 0
			let sec_h = 1
			let vh_c = 1
			let frame_n = 0
			let last_hint = ''
			let btn_landed: boolean | null = null
			const measure = () => {
				const r = section.getBoundingClientRect()
				sec_top = r.top + scrollY
				sec_h = r.height
				vh_c = stick_el?.clientHeight || innerHeight
			}
			measure()

			let rz_raf = 0
			let last_w = host.clientWidth
			let last_h = host.clientHeight
			const is_touch = !!matchMedia?.('(pointer: coarse)').matches
			const on_resize = () => {
				cancelAnimationFrame(rz_raf)
				rz_raf = requestAnimationFrame(() => {
					const wd = host.clientWidth
					const h = host.clientHeight
					// the mobile URL bar only changes the height a little: do NOT resize the WebGL buffer for that
					if (is_touch && wd === last_w && Math.abs(h - last_h) < 140) {
						measure()
						return
					}
					last_w = wd
					last_h = h
					size_it()
					measure()
				})
			}
			addEventListener('resize', on_resize)

			const ramp_lift = (x: number, z: number) =>
				!st.ramp_on || Math.abs(x - SHIP_POS.x) > 0.8 ? 0 : clamp((RAMP_BOT - (z - SHIP_POS.z)) / RAMP_RUN, 0, 1) * SILL_Y

			// walkers shrink into the airlock as they step through the hatch
			const squeeze = (o: THREE.Object3D, base: number) => {
				if (!o.visible) return
				const zl = o.position.z - SHIP_POS.z
				if (Math.abs(o.position.x - SHIP_POS.x) < 0.8 && zl < 1.6) o.scale.setScalar(base * (0.2 + 0.8 * clamp((zl - 0.62) / 0.98, 0, 1)))
			}

			const tick = () => {
				if (!running) return
				raf = requestAnimationFrame(tick)
				if (skip30) {
					skip_par = !skip_par
					if (skip_par) return // 30 fps fallback: every 2nd frame only
				}
				if ((frame_n++ & 31) === 0) measure()

				const raw_dt = clock.getDelta()
				const dt = Math.min(raw_dt, 0.05)
				const time = clock.elapsedTime
				let tgt = clamp((scrollY - sec_top) / Math.max(1, sec_h - vh_c), 0, 1)
				if (st.boarding || st.typing) tgt = sp_lock
				// touch scrolling already has its own momentum: follow it more tightly so the scene never trails the finger
				sp += (tgt - sp) * Math.min(1, dt * (is_touch ? 14 : 5))

				flush_move()

				// dynamic resolution: if the device struggles, quietly render fewer pixels (never below the tier floor),
				// and only then fall back to a steady 30 fps
				if (W && raw_dt < 0.25) {
					fps_t += raw_dt
					fps_n++
					if (fps_n >= 30) {
						const avg = fps_t / fps_n
						fps_t = 0
						fps_n = 0
						if (avg > (Q.low ? (is_touch ? 0.02 : 0.024) : 0.032) && pr > Q.minPR) {
							pr = Math.max(Q.minPR, pr * 0.85)
							size_it()
						} else if (!skip30 && pr <= Q.minPR + 0.01 && avg > 0.034) skip30 = true
					}
				}

				// approach (0..APPROACH_END), hold on the ground, then fly away (DEPART_AT..1)
				const ap = clamp(sp / APPROACH_END, 0, 1)
				const d = clamp((sp - DEPART_AT) / (1 - DEPART_AT), 0, 1)
				const prox = ap * (1 - clamp(d * 1.7, 0, 1))
				let cy: number
				let cz: number
				let k: number
				if (d <= 0) {
					const t = 1 - Math.pow(1 - ap, 1.8)
					const a = 1 - t
					cy = a * a * P0.y + 2 * a * t * P1.y + t * t * P2.y
					cz = a * a * P0.z + 2 * a * t * P1.z + t * t * P2.z
					k = t * t * (3 - 2 * t)
				} else {
					const u = Math.pow(d, 1.35)
					const a = 1 - u
					cy = a * a * P2.y + 2 * a * u * P1b.y + u * u * P3.y
					cz = a * a * P2.z + 2 * a * u * P1b.z + u * u * P3.z
					k = 1 - sstep(d, 0, 0.55)
				}
				cam.position.set(0, cy, cz)
				let lx = 0
				let ly = k * (R + 1.3)
				let lz = 0

				// launch: the camera tracks the rocket as it climbs
				if (W && st.follow > 0) {
					const f = st.follow
					const up = Math.max(0, W.ship.g.position.y - SHIP_GROUND)
					cam.position.x += SHIP_POS.x * 0.35 * f * clamp(up / 20, 0, 1)
					cam.position.y += up * 0.5 * f
					cam.position.z += up * 0.28 * f
					lx = SHIP_POS.x * f
					lz = SHIP_POS.z * f
					ly = lerp(ly, R + W.ship.g.position.y + 2.2, f)
				}
				cam.lookAt(look.set(lx, ly, lz))

				const fov = 50 + st.fov_add
				if (Math.abs(cam.fov - fov) > 0.01) {
					cam.fov = fov
					cam.updateProjectionMatrix()
					smoke_scale()
				}
				if (st.shake > 0.01) {
					cam.position.y += Math.sin(time * 60) * 0.03 * st.shake
					cam.position.x += Math.cos(time * 53) * 0.02 * st.shake
					st.shake *= Math.pow(0.9, dt * 60)
				}
				sky.position.copy(cam.position)

				comet.update(dt)

				planet.rotation.y += dt * 0.06 * (1 - sstep(prox, 0.35, 0.8))
				planet_mat.uniforms.uTime.value = star_mat.uniforms.uTime.value = time
				const atmo_fade = 1 - sstep(prox, 0.55, 0.85)
				atmo_mat.uniforms.uA.value = ring_mat.uniforms.uA.value = atmo_fade
				ring.visible = atmo_fade > 0.005
				if (ring.visible) ring.rotation.z += dt * 0.01
				if (hint.current) {
					const hv = (1 - clamp(ap * 8, 0, 1)).toFixed(3)
					if (hv !== last_hint) {
						last_hint = hv
						hint.current.style.opacity = hv
					}
				}

				// shooting star
				shoot.next -= dt
				if (shoot.life < 0 && shoot.next < 0) {
					shoot.pos.randomDirection().multiplyScalar(900)
					shoot.pos.z = -Math.abs(shoot.pos.z)
					shoot.pos.y = Math.abs(shoot.pos.y)
					shoot.dir.randomDirection().cross(shoot.pos).normalize()
					shoot.life = 0
					shoot.next = rnd(4, 9)
				}
				if (shoot.life >= 0) {
					shoot.life += dt
					shoot.head.copy(shoot.pos).addScaledVector(shoot.dir, shoot.life * 900)
					shoot.tail.copy(shoot.head).addScaledVector(shoot.dir, -200)
					shoot.tail.toArray(shoot_arr, 0)
					shoot.head.toArray(shoot_arr, 3)
					shoot_geo.attributes.position.needsUpdate = true
					shoot_mat.opacity = Math.sin(Math.min(shoot.life / 0.8, 1) * Math.PI)
					if (shoot.life > 0.8) {
						shoot.life = -1
						shoot_mat.opacity = 0
					}
				}

				env?.update(time, dt, prox) // moon / crystals / Earth / asteroids fade in, and out again on fly-away

				const is_landed = sp > LAND_AT && sp < LEAVE_AT && !st.boarding
				if (is_landed !== st.landed) {
					st.landed = is_landed
					set_landed(is_landed)
				}

				if (W) {
					const { astro, cat, ship, flag, brand, orb } = W
					const [leg_l, leg_r] = astro.legs
					const [, arm_b] = astro.arms

					if (st.walk) {
						st.ph += dt * (st.run ? 7.5 : 5.5)
						const s = Math.sin(st.ph)
						const c = Math.cos(st.ph)
						leg_l.hip.rotation.x = -s * 0.5
						leg_r.hip.rotation.x = s * 0.5
						leg_l.knee.rotation.x = Math.max(0, c) * 0.8
						leg_r.knee.rotation.x = Math.max(0, -c) * 0.8
						arm_b.sh.rotation.x = s * 0.45
						astro.b.position.y = Math.abs(s) * 0.045
						astro.b.rotation.z = s * 0.03
					} else {
						astro.b.position.y *= 0.8
						astro.b.rotation.z *= 0.8
					}
					if (astro.g.visible) astro.g.position.y = gy(astro.g.position.x, astro.g.position.z) - 0.02 + ramp_lift(astro.g.position.x, astro.g.position.z)
					if (cat.g.visible) {
						cat.update(time, dt)
						cat.g.position.y = gy(cat.g.position.x, cat.g.position.z) - 0.02 + ramp_lift(cat.g.position.x, cat.g.position.z)
					}

					// footprints in the regolith (not on the ramp)
					if (astro.g.visible && st.walk && ramp_lift(astro.g.position.x, astro.g.position.z) === 0) {
						fp.track('a', Math.sin(st.ph), astro.g.position.x, astro.g.position.z, astro.g.rotation.y, 1)
					}
					if (cat.g.visible && cat.state.walking && ramp_lift(cat.g.position.x, cat.g.position.z) === 0) {
						fp.track('c', Math.sin(cat.state.ph), cat.g.position.x, cat.g.position.z, cat.g.rotation.y, 0.45)
					}

					if (st.boarding) {
						squeeze(astro.g, 1)
						squeeze(cat.g, 0.95)
					}

					// flags keep waving: steady breeze + slow gusts. the low tier simulates the cloth every 2nd frame
					// (cpu vertex work + normals is the costly part)
					if (!Q.low || (frame_n & 1) === 0) {
						const gust = 1 + 0.25 * Math.sin(time * 0.9) + 0.15 * Math.sin(time * 2.3 + 1)
						if (flag.g.visible) flag.update(time, st.flag_amp * gust)
						if (brand.g.visible) brand.update(time + 1.7, st.brand_amp * gust)
					}

					/* rocket: everything below is driven by st.thrust */
					const th = st.thrust
					const ship_y = ship.g.position.y
					const hgt = ship_y - SHIP_GROUND
					if (ship.g.visible) {
						ship.flames.visible = th > 0.01
						if (th > 0.01) {
							const f = (0.85 + Math.random() * 0.3) * (0.7 + 0.3 * th)
							const L = th * (0.9 + Math.random() * 0.25)
							ship.flames.scale.set(f, L, f)
						}
						ship.f_u.uTime.value = time
						ship.f_u.uThrust.value = Math.min(1, th * 1.2)
						ship.bell_mat.emissiveIntensity = th * 2
						if (st.descending) {
							ship.g.rotation.z = Math.sin(time * 2.1) * 0.012 * th
							ship.g.rotation.x = Math.sin(time * 1.7 + 1) * 0.01 * th
						}
						const blink = Math.sin(time * 5) > 0.6 ? 1 : 0.1
						ship.nav_mats.forEach((m) => { m.emissiveIntensity = 0.3 + 2 * blink })
						ship.beacon_mat.emissiveIntensity = Math.sin(time * 3) > 0.2 ? 2.2 : 0.15
					}
					ship_light.position.set(SHIP_POS.x, ship_y - 1.0, SHIP_POS.z)
					ship_light.intensity = 70 * th * (0.8 + 0.2 * Math.random())
					door_light.position.set(SHIP_POS.x, ship_y + DOOR_Y, SHIP_POS.z + 1.3)
					orb_light.position.copy(orb.g.position)
					orb_light.intensity = orb.g.visible ? 6 * orb.g.scale.x : 0

					// engine sound follows the flame and fades with distance as the rocket flies away
					const lv = th * (0.25 + 0.75 * clamp(1 - Math.max(hgt, 0) / 140, 0, 1))
					if (th > 0.01) {
						if (!eng) eng_on()
						if (Math.abs(lv - eng_lv) > 0.01) {
							eng_lv = lv
							eng_set(lv)
						}
					} else if (eng) {
						eng_off()
						eng_lv = 0
					}
					if (st.launching) st.shake = Math.max(st.shake, th * clamp(1 - hgt / 70, 0, 1) * 0.8)

					// exhaust trail + dust blown across the ground
					if (th > 0.04 && ship.g.visible) {
						st.emit_acc += dt * th * (Q.low ? 30 : 60)
						while (st.emit_acc >= 1) {
							st.emit_acc -= 1
							if (hgt > 0.8) smoke.emit(SHIP_POS.x + rnd(-0.25, 0.25), ship_y + 0.1, SHIP_POS.z + rnd(-0.25, 0.25), rnd(-0.6, 0.6), -rnd(3, 6), rnd(-0.6, 0.6), 2 + Math.random(), 0.7, 3.2, 0.7, 0.45)
							if (hgt < 14) {
								const a = Math.random() * 6.283
								const v = 2.5 + Math.random() * 6 * (1 - hgt / 14)
								smoke.emit(SHIP_POS.x + Math.cos(a) * 0.5, SHIP_GROUND + 0.2, SHIP_POS.z + Math.sin(a) * 0.5, Math.cos(a) * v, 0.2 + Math.random() * 0.5, Math.sin(a) * v, 1.8 + Math.random() * 1.4, 0.8, 4 + Math.random() * 3, 0, 0.5 * (1 - hgt / 18))
							}
						}
					}

					// cryo vents hiss white vapour on the pad (more during the countdown)
					if (st.ship_landed && ship.g.visible && th < 0.05) {
						st.vent_acc += dt * (2.5 + st.vent * (Q.low ? 14 : 22))
						while (st.vent_acc >= 1) {
							st.vent_acc -= 1
							smoke.emit(SHIP_POS.x + 0.45, ship_y + 2.7, SHIP_POS.z - 0.35, rnd(0.4, 1.2), rnd(0.3, 0.9), rnd(-0.4, 0.2), 1.6 + Math.random() * 0.6, 0.15, 0.9, 0, 0.3 + st.vent * 0.15)
						}
					}
					smoke.update(dt)

					if (orb.g.visible) {
						orb.r1.rotation.x += dt * 3
						orb.r2.rotation.z += dt * 4
					}
				}

				if (st.btn_on && btn.current) {
					const wd = host.clientWidth
					const h = host.clientHeight
					const v = site.localToWorld(tmp.set(ANCHOR.x, ANCHOR.y + Math.sin(time * 2) * 0.06, ANCHOR.z)).project(cam)
					// keep the floating button fully on screen on narrow phones
					const pad_x = Math.min(90, wd * 0.3)
					const px = clamp((v.x * 0.5 + 0.5) * wd, pad_x, wd - pad_x)
					const py = clamp((-v.y * 0.5 + 0.5) * h, 70, h - 70)
					btn.current.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`
					if (btn_landed !== st.landed) {
						btn_landed = st.landed
						btn.current.style.opacity = st.landed ? '1' : '0'
						btn.current.style.pointerEvents = st.landed ? 'auto' : 'none'
					}
				}

				if (bloom) bloom.render(dt)
				else renderer.render(scene, cam)
				if (!shown) {
					shown = true
					host.classList.add('is-on')
				}
			}

			let on_screen = true
			const run = () => {
				if (running || dead) return
				running = true
				measure()
				clock.getDelta()
				raf = requestAnimationFrame(tick)
			}
			const halt = () => {
				running = false
				cancelAnimationFrame(raf)
			}

			// render only while the section is on screen (never stop in the middle of a launch)
			let vis: IntersectionObserver | null = null
			if ('IntersectionObserver' in window) {
				vis = new IntersectionObserver(([e]) => {
					on_screen = e.isIntersecting
					if ((e.isIntersecting || st.boarding) && !document.hidden) run()
					else halt()
				}, { rootMargin: '100px 0px' })
				vis.observe(section)
			} else run()

			const on_visibility = () => {
				if (document.hidden) halt()
				else if (on_screen || st.boarding) run()
			}
			document.addEventListener('visibilitychange', on_visibility)

			/* deferred world building: the first frame shows only planet + stars, the rest streams in */
			const queue: (() => void)[] = []
			const defer = (fn: () => void) => { queue.push(fn) }
			const idle = (fn: () => void) => {
				const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
				if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 120 })
				else setTimeout(fn, 16)
			}
			const finish = () => {
				const rr = renderer as unknown as { compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<unknown> }
				const done = () => { if (!dead) set_ready(true) }
				try {
					if (rr.compileAsync) rr.compileAsync(scene, cam).then(done, done)
					else {
						renderer.compile(scene, cam)
						done()
					}
				} catch {
					done()
				}
			}
			const pump = () => {
				if (dead) return
				const t0 = performance.now()
				const slice = Q.low ? 5 : 8 // smaller slices on slow cpus
				while (queue.length && performance.now() - t0 < slice) queue.shift()!()
				if (queue.length) idle(pump)
				else finish()
			}

			// image-based lighting
			defer(() => {
				const pm = new THREE.PMREMGenerator(renderer)
				const re = new RoomEnvironment()
				scene.environment = pm.fromScene(re, 0.04).texture
				pm.dispose()
				;(re as unknown as { dispose?: () => void }).dispose?.()
			})

			// nebula baked once into a cube map (runtime cost = one texture lookup)
			defer(() => {
				const nb = bake_nebula(renderer, Q.nebula)
				sky.add(nb.mesh)
				disposers.push(nb.dispose)
			})

			// moon, rocks, crystals, Earth, asteroids (each in its own slice)
			defer(() => { env = create_lunar_environment({ scene, site, up: (t) => renderer.initTexture(t) }, defer) })

			// characters, rocket, flags
			defer(() => {
				const fab = fabric_texture()
				const patch_tex = st_patch_texture()
				defer(() => {
					const astro = build_astronaut(fab, patch_tex)
					defer(() => {
						const cat = build_cat(fab, patch_tex)
						defer(() => {
							const flag = build_flag(fab)

							// ShivayTech flag: the pole rises after the rocket lands, the cloth streams to the LEFT
							const brand = build_flag(fab, { dir: -1, name: false, pole_h: 4.0 })
							{
								const bt = brand_flag_texture(logoSrc)
								brand.mats.flag.map = brand.mats.flag.emissiveMap = bt
								brand.mats.flag.emissive.set('#fff')
								brand.mats.flag.emissiveIntensity = 0.35
								brand.mats.flag.needsUpdate = true
								brand.g.visible = false
								brand.g.position.set(BRAND_POS.x, gy(BRAND_POS.x, BRAND_POS.z) - 4.6, BRAND_POS.z)
							}

							defer(() => {
								const ship = build_ship()
								const orb = build_orb()
								const pad = build_pad()
								astro.g.visible = false
								astro.g.add(flag.g)
								flag.g.visible = false
								flag.base.visible = false // the base plate appears once the pole is planted
								flag.g.position.set(-0.55, 0.3, 0.25)
								ship.g.visible = false
								ship.g.position.set(SHIP_POS.x, 40, SHIP_POS.z)
								cat.g.visible = false
								pad.g.position.set(SHIP_POS.x, gy(SHIP_POS.x, SHIP_POS.z), SHIP_POS.z)
								site.add(astro.g, ship.g, orb.g, cat.g, pad.g, brand.g)

								// solid meshes cast shadows (high tier only)
								if (Q.shadows) {
									[astro.g, cat.g, ship.g, flag.g, brand.g].forEach((o) =>
										o.traverse((m) => {
											const me = m as THREE.Mesh
											const mt = me.material as THREE.Material & { isMeshBasicMaterial?: boolean }
											if (me.isMesh && !mt.isMeshBasicMaterial && !mt.transparent) me.castShadow = true
										})
									)
								}
								W = { astro, cat, flag, brand, ship, orb, pad }
							})
						})
					})
				})
			})

			// start after the very first frame so the planet appears instantly
			requestAnimationFrame(() => idle(pump))

			return () => {
				dead = true
				halt()
				vis?.disconnect()
				unlock()
				document.removeEventListener('visibilitychange', on_visibility)
				cancelAnimationFrame(rz_raf)
				removeEventListener('resize', on_resize)
				cv.removeEventListener('pointerdown', on_down)
				cv.removeEventListener('pointermove', on_move)
				cv.removeEventListener('pointerleave', on_leave)
				section.removeEventListener('focusin', on_focus_in)
				section.removeEventListener('focusout', on_focus_out)
				clearTimeout(typing_t)
				click_tl?.kill()
				ctx.kill()
				gsap.ticker.lagSmoothing(500, 33)
				purr_stop()
				eng_off()
				ac?.close()
				prefetch_link?.remove()
				shoot_geo.dispose()
				shoot_mat.dispose()
				ring_mat.dispose()
				ring.geometry.dispose()
				env?.dispose()
				disposers.forEach((d) => d())
				bloom?.dispose()
				renderer.dispose()
				renderer.forceContextLoss()
				if (cv.parentNode === host) host.removeChild(cv)
				host.classList.remove('is-on')
				api.current = null
			}
		}

		let io: IntersectionObserver | null = null
		if ('IntersectionObserver' in window) {
			io = new IntersectionObserver((es) => {
				if (!cleanup && es.some((e) => e.isIntersecting)) {
					cleanup = init()
					io?.disconnect()
				}
			}, { rootMargin: '150% 0px' })
			io.observe(section)
		} else cleanup = init()

		return () => {
			io?.disconnect()
			cleanup?.()
		}
	}, [logoSrc])

	const plant = () => {
		set_phase('planting')
		api.current?.plant(name.trim(), code)
	}

	return (
		<section ref={outer} className="st-cta" style={{ height: `${SCROLL_VH}vh` }}>
			<style>{CSS}</style>
			<div className="st-cta__stick">
				<div ref={mount} className="st-cta__canvas" />
				<div className="st-cta__shade" aria-hidden="true" />

				{!no_gl && (
					<>
						<div className="st-cta__tools">
							<button
								type="button"
								aria-pressed={muted_ui}
								aria-label={muted_ui ? 'Unmute sound' : 'Mute sound'}
								onClick={() => { const v = !muted_ui; set_muted_ui(v); api.current?.mute(v) }}
							>
								{muted_ui ? 'Sound off' : 'Sound on'}
							</button>
							{phase === 'done' && (
								<button type="button" onClick={() => api.current?.snap(name.trim() ? `${name.trim()} on ST planet` : 'ST planet')}>
									Take a photo
								</button>
							)}
							<a href={startHref}>Skip the trip</a>
						</div>
					</>
				)}

				{!no_gl && (
					<div ref={hint} className="st-cta__hint">
						<span>Scroll to approach ST planet</span>
						<i />
					</div>
				)}

				{no_gl && (
					<div className="st-cta__panel">
						<h2>Start your project</h2>
						<p>Start your dream project with ShivayTech.</p>
						<a className="st-cta__go" style={{ textAlign: 'center', textDecoration: 'none' }} href={startHref}>
							Let&apos;s Start
						</a>
					</div>
				)}

				{landed && phase === 'ready' && (
					<div className="st-cta__panel">
						<h2>Land on ST planet</h2>
						<p>
							Press the button and start your dream project with ShivayTech. Pick your country, add your name, and
							we will put your flag on this planet.
						</p>
						<label>
							Your name
							<input
								value={name}
								maxLength={18}
								autoComplete="given-name"
								enterKeyHint="next"
								onChange={(e) => set_name(e.target.value)}
								placeholder="Enter your name"
							/>
						</label>
						<label>
							Your country
							<span className="st-cta__select">
								{code && <img src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`} alt="" width={24} height={16} decoding="async" />}
								<select value={code} onChange={(e) => set_code(e.target.value)}>
									<option value="">Select your country</option>
									{countries.map((c) => (
										<option key={c.c} value={c.c}>{c.n}</option>
									))}
								</select>
							</span>
						</label>
						<button className="st-cta__go" disabled={!name.trim() || !code || !ready} onClick={plant}>
							{ready ? 'Plant my flag' : 'Preparing the planet…'}
						</button>
					</div>
				)}

				{phase === 'done' && landed && (
					<p className="st-cta__welcome">
						Welcome to ST planet, <b>{name.trim()}</b>
					</p>
				)}

				{msg && <p key={msg} className="st-cta__msg">{msg}</p>}

				{btn_on && (
					<a
						ref={btn}
						href={startHref}
						className="st-cta__start"
						onClick={(e) => {
							if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
							if (matchMedia('(prefers-reduced-motion: reduce)').matches || !api.current) return
							e.preventDefault()
							api.current.launch(startHref)
						}}
					>
						<span>Let&apos;s Start</span>
					</a>
				)}

				<div ref={veil} className="st-cta__veil" />
			</div>
		</section>
	)
}