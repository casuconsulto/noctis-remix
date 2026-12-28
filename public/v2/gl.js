// thin hand-rolled webgl2 renderer: low-poly flat-shaded geometry,
// vertex colour, one directional light, fog. no assets, no framework.
(function (root) {
  "use strict";

  // ---------- mat4 (column-major) ----------
  function ident() {
    return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    return o;
  }
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
    o[0] = f / aspect; o[5] = f;
    o[10] = (far + near) / (near - far); o[11] = -1;
    o[14] = (2 * far * near) / (near - far);
    return o;
  }
  function translate(x, y, z) {
    const o = ident(); o[12] = x; o[13] = y; o[14] = z; return o;
  }
  function scale(x, y, z) {
    const o = ident(); o[0] = x; o[5] = y; o[10] = z; return o;
  }
  function rotX(a) {
    const c = Math.cos(a), s = Math.sin(a), o = ident();
    o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o;
  }
  function rotY(a) {
    const c = Math.cos(a), s = Math.sin(a), o = ident();
    o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o;
  }
  function rotZ(a) {
    const c = Math.cos(a), s = Math.sin(a), o = ident();
    o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o;
  }
  // view matrix from eye position + yaw/pitch/roll (radians).
  // yaw 0 faces -z, positive yaw turns left, positive pitch looks up.
  function viewFrom(eye, yaw, pitch, roll) {
    let m = rotX(-pitch);
    m = mul(m, rotY(-yaw));
    if (roll) m = mul(rotZ(-roll), m);
    return mul(m, translate(-eye[0], -eye[1], -eye[2]));
  }
  function forward(yaw, pitch) {
    return [
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    ];
  }

  // ---------- mesh builder ----------
  // positions + colours + face normals, non-indexed triangles.
  function Builder() { this.data = []; }
  Builder.prototype.tri = function (a, b, c, color) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    let nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c])
      this.data.push(p[0], p[1], p[2], color[0], color[1], color[2], nx, ny, nz);
  };
  Builder.prototype.quad = function (a, b, c, d, color) {
    this.tri(a, b, c, color); this.tri(a, c, d, color);
  };
  // axis-aligned box centred at c with half-extents h. optional
  // per-face colours: [px, nx, py, ny, pz, nz] or single colour.
  Builder.prototype.box = function (c, h, colors) {
    const x0=c[0]-h[0], x1=c[0]+h[0], y0=c[1]-h[1], y1=c[1]+h[1],
      z0=c[2]-h[2], z1=c[2]+h[2];
    const col = Array.isArray(colors[0]) ? colors
      : [colors, colors, colors, colors, colors, colors];
    this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], col[0]);
    this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], col[1]);
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0], col[2]);
    this.quad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1], col[3]);
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], col[4]);
    this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], col[5]);
  };
  // low-poly sphere. colorFn(lat01, lon01, rand01) -> rgb, called per
  // face so planets get bands/caps/patchwork. rand is deterministic
  // per face from the supplied seed function.
  Builder.prototype.sphere = function (centre, radius, latSegs, lonSegs, colorFn, randFn) {
    const pt = (la, lo) => {
      const phi = (la / latSegs) * Math.PI;
      const th = (lo / lonSegs) * Math.PI * 2;
      return [
        centre[0] + radius * Math.sin(phi) * Math.cos(th),
        centre[1] + radius * Math.cos(phi),
        centre[2] + radius * Math.sin(phi) * Math.sin(th),
      ];
    };
    for (let la = 0; la < latSegs; la++)
      for (let lo = 0; lo < lonSegs; lo++) {
        const a = pt(la, lo), b = pt(la, lo + 1),
          c = pt(la + 1, lo + 1), d = pt(la + 1, lo);
        const col = colorFn((la + 0.5) / latSegs, (lo + 0.5) / lonSegs,
          randFn ? randFn(la, lo) : 0.5);
        if (la === 0) this.tri(a, d, c, col);
        else if (la === latSegs - 1) this.tri(a, d, b, col);
        else this.quad(a, d, c, b, col);
      }
  };
  // flat annulus in the xz-plane, tilted by the model matrix at draw.
  Builder.prototype.ring = function (centre, inner, outer, segs, colorFn) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p = (r, a) => [centre[0] + Math.cos(a) * r, centre[1],
        centre[2] + Math.sin(a) * r];
      const col = colorFn(i / segs);
      this.quad(p(inner, a0), p(outer, a0), p(outer, a1), p(inner, a1), col);
      // underside, so the ring reads from below too
      this.quad(p(inner, a1), p(outer, a1), p(outer, a0), p(inner, a0), col);
    }
  };
  Builder.prototype.cylinder = function (c, r0, r1, h, segs, color, capColor) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p = (r, a, y) => [c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r];
      this.quad(p(r0, a0, c[1]), p(r0, a1, c[1]),
        p(r1, a1, c[1] + h), p(r1, a0, c[1] + h), color);
      if (capColor) {
        this.tri([c[0], c[1] + h, c[2]], p(r1, a0, c[1] + h),
          p(r1, a1, c[1] + h), capColor);
      }
    }
  };

  // ---------- renderer ----------
  const VERT = `#version 300 es
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aColor;
    layout(location=2) in vec3 aNormal;
    uniform mat4 uMVP;
    uniform mat4 uModel;
    uniform float uPointSize;
    out vec3 vColor;
    out vec3 vNormal;
    out vec3 vWorld;
    void main() {
      vec4 world = uModel * vec4(aPos, 1.0);
      vWorld = world.xyz;
      vColor = aColor;
      vNormal = normalize(mat3(uModel) * aNormal);
      gl_Position = uMVP * vec4(aPos, 1.0);
      gl_PointSize = uPointSize;
    }`;
  const FRAG = `#version 300 es
    precision mediump float;
    in vec3 vColor;
    in vec3 vNormal;
    in vec3 vWorld;
    uniform vec3 uLightDir;
    uniform vec3 uLightColor;
    uniform vec3 uCamPos;
    uniform float uAmbient;
    uniform float uEmissive;
    uniform float uAlpha;
    uniform vec3 uTint;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    out vec4 outColor;
    void main() {
      vec3 n = normalize(vNormal);
      float diff = max(dot(n, normalize(uLightDir)), 0.0);
      float light = uAmbient + (1.0 - uAmbient) * diff;
      vec3 lit = vColor * (uAmbient + (1.0 - uAmbient) * diff * uLightColor);
      vec3 col = mix(lit, vColor, uEmissive) * uTint;
      float d = distance(uCamPos, vWorld);
      float fog = uFogFar > uFogNear ? smoothstep(uFogNear, uFogFar, d) : 0.0;
      col = mix(col, uFogColor, fog);
      outColor = vec4(col, uAlpha);
    }`;

  function Renderer(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) throw new Error("webgl2 unavailable");
    this.gl = gl;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(prog));
    this.prog = prog;
    this.u = {};
    for (const name of ["uMVP","uModel","uPointSize","uLightDir","uLightColor","uCamPos",
      "uAmbient","uEmissive","uAlpha","uTint","uFogColor","uFogNear","uFogFar"])
      this.u[name] = gl.getUniformLocation(prog, name);
    // textured-quad program for in-world display planes (canvas
    // texture, readable text on the ship's own screens)
    const TVERT = `#version 300 es
      layout(location=0) in vec3 aPos;
      layout(location=1) in vec2 aUV;
      uniform mat4 uMVP;
      out vec2 vUV;
      void main() { vUV = aUV; gl_Position = uMVP * vec4(aPos, 1.0); }`;
    // terminal glass: p4 phosphor on pure black, crt scanlines,
    // vhs-adjacent softness — analog imperfections, clean and
    // precise, subtle, never at readability's expense (oz)
    const TFRAG = `#version 300 es
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      in vec2 vUV;
      uniform sampler2D uTex;
      uniform float uTime;
      out vec4 outColor;
      void main() {
        vec2 uv = vUV - 0.5;
        uv *= 1.0 + dot(uv, uv) * 0.008; // slight barrel, gentler: resampling softens text
        uv += 0.5;
        // occasional tracking wobble, barely there
        uv.x += sin(uv.y * 60.0 + uTime * 7.0) * 0.00015 *
          smoothstep(0.92, 1.0, sin(uTime * 0.37));
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
          outColor = vec4(0.0, 0.0, 0.0, 1.0); return;
        }
        // mip bias -1: at reading distance the panel minifies ~2x
        // into trilinear mip ~1, which is most of the remaining
        // softness; bias trades a little shimmer for crisp glyphs
        vec4 c = texture(uTex, uv, -1.0);
        float scan = 0.975 + 0.025 * sin(uv.y * 900.0);
        vec2 d = vUV - 0.5;
        float vig = 1.0 - dot(d, d) * 0.3;
        float glow = 1.0 + max(c.g - 0.55, 0.0) * 0.06; // brightness only, no blur taps
        outColor = vec4(c.rgb * scan * vig * glow, 1.0);
      }`;
    const tprog = gl.createProgram();
    gl.attachShader(tprog, compile(gl.VERTEX_SHADER, TVERT));
    gl.attachShader(tprog, compile(gl.FRAGMENT_SHADER, TFRAG));
    gl.linkProgram(tprog);
    if (!gl.getProgramParameter(tprog, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(tprog));
    this.tprog = tprog;
    this.tu = { uMVP: gl.getUniformLocation(tprog, "uMVP"),
      uTex: gl.getUniformLocation(tprog, "uTex"),
      uTime: gl.getUniformLocation(tprog, "uTime") };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  // upload a Builder (or raw Float32Array in same layout) as a mesh.
  Renderer.prototype.mesh = function (builderOrData) {
    const gl = this.gl;
    const data = builderOrData instanceof Builder
      ? new Float32Array(builderOrData.data) : builderOrData;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.bindVertexArray(null);
    return { vao: vao, buf: buf, count: data.length / 9 };
  };

  // dynamic buffer for lines/points rebuilt per frame.
  Renderer.prototype.dynamicMesh = function (maxVerts) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, maxVerts * 9 * 4, gl.DYNAMIC_DRAW);
    const stride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 6 * 4);
    gl.bindVertexArray(null);
    return { vao: vao, buf: buf, count: 0, max: maxVerts };
  };
  Renderer.prototype.updateDynamic = function (mesh, data) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    mesh.count = data.length / 9;
  };

  Renderer.prototype.begin = function (clearColor) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(clearColor[0], clearColor[1], clearColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
  };
  Renderer.prototype.clearDepth = function () {
    this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
  };

  // opts: {vp, model, lightDir, camPos, ambient, emissive, alpha,
  //        fogColor, fogNear, fogFar, mode, pointSize, blend, noCull}
  Renderer.prototype.draw = function (mesh, opts) {
    const gl = this.gl, u = this.u;
    const model = opts.model || ident();
    gl.uniformMatrix4fv(u.uModel, false, model);
    gl.uniformMatrix4fv(u.uMVP, false, mul(opts.vp, model));
    const ld = opts.lightDir || [0.4, 0.8, 0.3];
    gl.uniform3f(u.uLightDir, ld[0], ld[1], ld[2]);
    const lc = opts.lightColor || [1, 1, 1];
    gl.uniform3f(u.uLightColor, lc[0], lc[1], lc[2]);
    const cp = opts.camPos || [0, 0, 0];
    gl.uniform3f(u.uCamPos, cp[0], cp[1], cp[2]);
    gl.uniform1f(u.uAmbient, opts.ambient != null ? opts.ambient : 0.32);
    gl.uniform1f(u.uEmissive, opts.emissive || 0);
    gl.uniform1f(u.uAlpha, opts.alpha != null ? opts.alpha : 1);
    const tn = opts.tint || [1, 1, 1];
    gl.uniform3f(u.uTint, tn[0], tn[1], tn[2]);
    const fc = opts.fogColor || [0.01, 0.012, 0.03];
    gl.uniform3f(u.uFogColor, fc[0], fc[1], fc[2]);
    gl.uniform1f(u.uFogNear, opts.fogNear != null ? opts.fogNear : 1e9);
    gl.uniform1f(u.uFogFar, opts.fogFar != null ? opts.fogFar : 2e9);
    gl.uniform1f(u.uPointSize, opts.pointSize || 2);
    if (opts.blend) {
      gl.enable(gl.DEPTH_TEST); // blended points/lines still occlude-test
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, opts.blend === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    }
    if (opts.noCull) gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(mesh.vao);
    // gl.POINTS is 0, so `opts.mode || gl.TRIANGLES` would silently
    // render every point cloud as sky-spanning additive triangles.
    gl.drawArrays(opts.mode != null ? opts.mode : gl.TRIANGLES, 0, mesh.count);
    gl.bindVertexArray(null);
    if (opts.noCull) gl.enable(gl.CULL_FACE);
    if (opts.blend) { gl.disable(gl.BLEND); gl.depthMask(true); }
  };

  // quad from 4 corners (bl, br, tr, tl) with uvs; canvas texture
  // re-uploaded on update() when the display content changes.
  Renderer.prototype.texturedQuad = function (corners, canvasEl) {
    const gl = this.gl;
    const [bl, br, tr, tl] = corners;
    const data = new Float32Array([
      ...bl, 0, 1, ...br, 1, 1, ...tr, 1, 0,
      ...bl, 0, 1, ...tr, 1, 0, ...tl, 0, 0,
    ]);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
    gl.bindVertexArray(null);
    const tex = gl.createTexture();
    const quad = { vao, buf, tex, canvas: canvasEl, count: 6 };
    this.updateTexture(quad);
    return quad;
  };
  Renderer.prototype.updateTexture = function (quad) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, quad.tex);
    // mipmaps: without them display text fragments/shimmers at
    // distance and oblique angles (webgl2 allows npot mipmaps)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // anisotropy: display text at oblique angles stays crisp
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) gl.texParameterf(gl.TEXTURE_2D,
      aniso.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(16, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA,
      gl.UNSIGNED_BYTE, quad.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindTexture(gl.TEXTURE_2D, null);
  };
  Renderer.prototype.drawTextured = function (quad, vp, time) {
    const gl = this.gl;
    gl.useProgram(this.tprog);
    gl.uniformMatrix4fv(this.tu.uMVP, false, vp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, quad.tex);
    gl.uniform1i(this.tu.uTex, 0);
    gl.uniform1f(this.tu.uTime, time || 0);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    // display planes win depth ties against their bezels: no
    // checker dither where a quad sits near a wall surface
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -2);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindVertexArray(quad.vao);
    gl.drawArrays(gl.TRIANGLES, 0, quad.count);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(this.prog);
  };

  root.NoctisGL = {
    ident, mul, perspective, translate, scale, rotX, rotY, rotZ,
    viewFrom, forward, Builder, Renderer,
  };
})(typeof self !== "undefined" ? self : this);
