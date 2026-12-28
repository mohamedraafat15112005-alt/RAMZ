/* RAMZ: the logo gradient, alive, with the lightning bolt from the Z cut out of it in ribbed glass.
   script.js drives it through window.RAMZ:
     intro 0..1  the bolt strikes in
     zoom  0..1  the bolt grows into a doorway to the next section
     end   0..1  calmer, darker version behind the contact form and footer */
(() => {
  const root = document.documentElement;
  const canvas = document.querySelector('.scene');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = (window.RAMZ = { intro: reduced ? 1 : 0, zoom: 0, end: 0, flash: 0, covered: false, ready: false });
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { canvas.remove(); return; } // the CSS gradient on <body> takes over

  const vert = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  const frag = `
    precision highp float;
    uniform vec2 uRes, uMouse;
    uniform float uTime, uIntro, uZoom, uEnd, uFlash;

    const vec3 PLUM  = vec3(0.282, 0.071, 0.298);
    const vec3 RED   = vec3(0.655, 0.192, 0.278);
    const vec3 AMBER = vec3(0.933, 0.608, 0.345);
    const vec3 PEACH = vec3(0.996, 0.827, 0.690);
    const vec3 CREAM = vec3(0.984, 0.961, 0.914);
    const vec3 INK   = vec3(0.208, 0.063, 0.227); // same as --ink, the next section

    vec3 ramp(float d) {
      vec3 c = mix(PLUM, RED, smoothstep(0.10, 0.62, d));
      c = mix(c, AMBER, smoothstep(0.60, 0.86, d));
      return mix(c, PEACH, smoothstep(0.84, 1.02, d));
    }

    // signed distance to the bolt, using the exact corners from the logo
    void edge(vec2 p, vec2 vi, vec2 vj, inout float d, inout float s) {
      vec2 e = vj - vi, w = p - vi;
      vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
      d = min(d, dot(b, b));
      bvec3 c = bvec3(p.y >= vi.y, p.y < vj.y, e.x * w.y > e.y * w.x);
      if (all(c) || all(not(c))) s = -s;
    }
    float bolt(vec2 p) {
      vec2 a = vec2(.150, .5), b = vec2(.361, .5), c = vec2(.107, .028), d = vec2(.190, .028);
      vec2 e = vec2(-.153, -.5), f = vec2(-.361, -.5), g = vec2(-.114, -.028), h = vec2(-.196, -.028);
      float m = 1e5, s = 1.0;
      edge(p, a, h, m, s); edge(p, b, a, m, s); edge(p, c, b, m, s); edge(p, d, c, m, s);
      edge(p, e, d, m, s); edge(p, f, e, m, s); edge(p, g, f, m, s); edge(p, h, g, m, s);
      return s * sqrt(m);
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      float aspect = uRes.x / uRes.y;
      vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
      float t = uTime * 0.22;

      // the gradient runs corner to corner like the logo, and drifts like fabric
      float wave = sin(p.x * 2.3 + p.y * 1.4 + t) * 0.055
                 + sin(p.y * 3.1 - p.x * 1.7 - t * 1.3) * 0.045
                 + sin((p.x + p.y) * 4.6 + t * 0.8) * 0.02;
      vec2 m = vec2((uMouse.x - 0.5) * aspect, uMouse.y - 0.5);
      float near = exp(-dot(p - m, p - m) * 5.0) * 0.12;
      float d = uv.x * 0.5 + uv.y * 0.5 + wave + near;
      float narrow = 1.0 - smoothstep(0.6, 1.1, aspect);
      // phones: text spans the full width, so keep the bright end up in the corner
      d -= mix(0.20 * uEnd, 0.17 + 0.25 * uEnd, narrow);
      vec3 col = ramp(d);

      // the bolt
      float size = mix(0.76, 0.31, narrow);
      vec2 center = mix(vec2(aspect * 0.27, -0.055), vec2(aspect * 0.14, 0.255), narrow);
      center += (uMouse - 0.5) * vec2(0.05, 0.03);
      center = mix(center, vec2(0.0), smoothstep(0.0, 0.7, uZoom));
      float grow = size * pow(42.0, uZoom * uZoom * (0.6 + 0.4 * uZoom));
      vec2 q = (p - center) / grow;
      float sd = bolt(q) * grow;
      float px = 1.0 / uRes.y;
      float inside = 1.0 - smoothstep(-px, px, sd);
      // the strike runs from the top corner to the bottom one
      inside *= step(0.52 - uIntro * 1.04, q.y) * step(0.001, uIntro) * (1.0 - step(0.001, uEnd));

      // ribbed glass: each flute bends the gradient, and the colours run the other way
      float flute = fract(q.x * 13.0 + 0.5) - 0.5;
      float glass = 1.12 - (d + flute * 0.34 + q.y * 0.10);
      vec3 inner = ramp(glass);
      inner += (0.5 - abs(flute)) * 0.10;
      inner += exp(min(sd, 0.0) * 60.0) * 0.16; // clamped: far outside the bolt this would overflow to black
      inner = mix(inner, INK, smoothstep(0.12, 0.55, uZoom));
      inner = mix(inner, CREAM, uFlash);

      // warm light spills out of the bolt
      col += AMBER * exp(-max(sd, 0.0) * 7.0) * (0.10 * uIntro + 0.5 * uFlash) * (1.0 - uEnd) * (1.0 - uZoom);

      // fine grain hides banding; it stays outside the bolt so the next section joins without a seam
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += grain * 0.022;
      gl_FragColor = vec4(mix(col, inner, inside), 1.0);
    }`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.warn('Background could not start:', err);
    canvas.remove();
    return;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uRes', 'uMouse', 'uTime', 'uIntro', 'uZoom', 'uEnd', 'uFlash'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const small = innerWidth < 760;
  const mouse = { x: 0.6, y: 0.5 }, soft = { x: 0.6, y: 0.5 };
  if (!reduced) addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / innerWidth;
    mouse.y = 1 - e.clientY / innerHeight;
  }, { passive: true });

  function draw(now) {
    soft.x += (mouse.x - soft.x) * 0.05;
    soft.y += (mouse.y - soft.y) * 0.05;
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uMouse, soft.x, soft.y);
    gl.uniform1f(u.uTime, now / 1000);
    gl.uniform1f(u.uIntro, state.intro);
    gl.uniform1f(u.uZoom, state.zoom);
    gl.uniform1f(u.uEnd, state.end);
    gl.uniform1f(u.uFlash, state.flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function resize() {
    const scale = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5);
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    draw(performance.now());
  }
  resize();
  addEventListener('resize', resize);
  state.ready = true;
  state.draw = () => draw(performance.now());
  root.classList.add('has-scene');

  if (!reduced) (function loop(now) {
    requestAnimationFrame(loop);
    if (!state.covered) draw(now || 0); // no work while solid sections hide the canvas
  })();
})();
