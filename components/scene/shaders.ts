export const surfaceVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosW;
void main() {
  vUv = uv;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vPosW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const earthFragment = /* glsl */ `
uniform sampler2D dayMap, nightMap, cloudMap, waterMap, topoMap;
uniform vec3 sunDir; uniform float cloudShift;
varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosW;
void main() {
  vec3 n = normalize(vNormalW);
  // local tangent frame (east, north) for relief and cloud shadows
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5));
  vec3 north = cross(n, east);
  vec2 texel = vec2(1.0 / 2048.0, 1.0 / 1024.0);
  float hx = texture2D(topoMap, vUv + vec2(texel.x, 0.0)).r - texture2D(topoMap, vUv - vec2(texel.x, 0.0)).r;
  float hy = texture2D(topoMap, vUv + vec2(0.0, texel.y)).r - texture2D(topoMap, vUv - vec2(0.0, texel.y)).r;
  vec3 bumped = normalize(n - (east * hx + north * hy) * 2.5);

  float sunDot = dot(n, sunDir);
  float daylight = smoothstep(-0.12, 0.22, sunDot);
  float diffuse = max(dot(bumped, sunDir), 0.0);

  // clouds overhead towards the sun cast a shadow on the ground
  vec2 toSun = vec2(dot(sunDir, east), dot(sunDir, north)) / max(sunDot, 0.25);
  float shadow = texture2D(cloudMap, vUv + vec2(cloudShift, 0.0) + toSun * vec2(0.0007, 0.0014)).r;

  vec3 day = texture2D(dayMap, vUv).rgb;
  vec3 lit = day * (0.015 + 1.05 * diffuse) * (1.0 - 0.45 * shadow);

  float water = texture2D(waterMap, vUv).r;
  vec3 v = normalize(cameraPosition - vPosW);
  float spec = pow(max(dot(n, normalize(sunDir + v)), 0.0), 90.0) * water * (1.0 - shadow);
  lit += vec3(1.0, 0.86, 0.66) * spec * 0.3 * daylight;

  // warm light along the terminator
  lit *= mix(vec3(1.25, 0.82, 0.62), vec3(1.0), smoothstep(0.0, 0.35, sunDot));

  vec3 lights = texture2D(nightMap, vUv).rgb;
  vec3 night = lights * vec3(1.7, 1.35, 0.95) * (1.0 - 0.7 * shadow);
  gl_FragColor = vec4(mix(night, lit, daylight), 1.0);
  #include <colorspace_fragment>
}`;

export const cloudFragment = /* glsl */ `
uniform sampler2D cloudMap; uniform vec3 sunDir; uniform float cloudShift;
varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosW;
void main() {
  float c = smoothstep(0.14, 1.0, texture2D(cloudMap, vUv + vec2(cloudShift, 0.0)).r);
  float sunDot = dot(normalize(vNormalW), sunDir);
  vec3 col = mix(vec3(1.0, 0.55, 0.35), vec3(1.0), smoothstep(0.0, 0.3, sunDot));
  float light = 0.012 + max(sunDot, 0.0) * 0.82;
  gl_FragColor = vec4(col * light, c * 0.82);
  #include <colorspace_fragment>
}`;

/** Single-scattering Rayleigh + Mie, ray-marched through a thin shell. */
export const atmosphereFragment = /* glsl */ `
uniform vec3 sunDir;
varying vec3 vPosW;
const float R = 1.0, RA = 1.045, H = 0.011;
const vec3 BETA = vec3(5.5, 12.5, 30.0);
vec2 sphere(vec3 o, vec3 d, float r) {
  float b = dot(o, d), c = dot(o, o) - r * r, h = b * b - c;
  if (h < 0.0) return vec2(1e5, -1e5);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
void main() {
  vec3 o = cameraPosition;
  vec3 d = normalize(vPosW - o);
  vec2 atm = sphere(o, d, RA);
  vec2 ground = sphere(o, d, R);
  float t0 = max(atm.x, 0.0);
  float t1 = ground.x > 0.0 ? min(atm.y, ground.x) : atm.y;
  if (t1 <= t0) discard;
  const int STEPS = 16;
  float ds = (t1 - t0) / float(STEPS);
  float depth = 0.0;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 p = o + d * (t0 + ds * (float(i) + 0.5));
    float r = length(p);
    float density = exp(-max(r - R, 0.0) / H) * ds;
    depth += density;
    float mu = dot(p / r, sunDir);
    float visible = smoothstep(-0.22, 0.12, mu);
    float sunDepth = H * exp(-max(r - R, 0.0) / H) / max(mu + 0.15, 0.08);
    sum += density * visible * exp(-BETA * (depth + sunDepth));
  }
  float mu = dot(d, sunDir);
  float rayleigh = 0.75 * (1.0 + mu * mu);
  float mie = 0.012 / pow(1.5776 - 1.52 * mu, 1.5);
  vec3 col = sum * (BETA * rayleigh + vec3(mie * 10.0)) * 0.85;
  col = 1.0 - exp(-col);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export const pointVertex = /* glsl */ `
uniform float dt, gravity, pixelRatio;
attribute vec3 velocity; attribute vec3 tint; attribute float size;
varying vec3 vColor;
void main() {
  float r = length(position);
  vec3 p = position * (1.0 - 0.5 * gravity / (r * r * r) * dt * dt) + velocity * dt;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = size * pixelRatio * clamp(2.6 / -mv.z, 0.75, 1.8);
  vColor = tint;
}`;

export const pointFragment = /* glsl */ `
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.35, 0.55, d);
  float halo = (1.0 - smoothstep(0.3, 1.0, d)) * 0.35;
  float a = core + halo;
  if (a < 0.02) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}`;
