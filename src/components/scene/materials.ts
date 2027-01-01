import * as THREE from "three";

/**
 * Subsurface scattering for petals. Light that enters the far side is bent by the surface normal and
 * leaves towards the camera, tinted by how much petal it crossed (Barré-Brisebois and Bouchard, 2011),
 * with wrapped diffuse so the shaded side never goes flat.
 */
export function petalMaterial(light: THREE.Vector3) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffe3dc"), side: THREE.DoubleSide, envMapIntensity: 0.4 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLight = { value: light };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aThick; varying float vThick; varying vec3 vWorld;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vThick = aThick; vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorld = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uLight; varying float vThick; varying vec3 vWorld;")
      .replace("#include <opaque_fragment>", `
        vec3 L = normalize((viewMatrix * vec4(uLight, 1.0)).xyz - (viewMatrix * vec4(vWorld, 1.0)).xyz);
        vec3 V = normalize(vViewPosition);
        float through = pow(clamp(dot(V, -normalize(L + normal * 0.38)), 0.0, 1.0), 2.2);
        float wrap = clamp((dot(normal, L) + 0.6) / 1.6, 0.0, 1.0);
        vec3 absorb = exp(-vThick * vec3(0.35, 1.5, 1.75)); // red travels furthest through the petal
        outgoingLight += diffuseColor.rgb * absorb * (through * 4.2 + 0.1) + diffuseColor.rgb * wrap * vec3(0.26, 0.17, 0.15);
        #include <opaque_fragment>`);
  };
  return m;
}

/** Volumetric beam: marches each view ray through a cone of drifting haze and adds up the light it meets. */
export function beamMaterial(apex: THREE.Vector3, dir: THREE.Vector3, angle: number, length: number, steps: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { uApex: { value: apex }, uDir: { value: dir.clone().normalize() }, uCos: { value: Math.cos(angle) }, uLen: { value: length }, uTime: { value: 0 }, uPower: { value: 1 }, uColor: { value: new THREE.Color("#f0a070") } },
    defines: { STEPS: steps },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `
      varying vec3 vW; uniform vec3 uApex, uDir, uColor; uniform float uCos, uLen, uTime, uPower;
      float hash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec3 ro = cameraPosition, rd = normalize(vW - ro); float far = min(length(vW - ro), length(ro - uApex) + 5.), near = 1.5, dt = (far - near) / float(STEPS);
        float t = near + dt * hash(vec3(gl_FragCoord.xy, 1.)), sum = 0.;
        for (int i = 0; i < STEPS; i++, t += dt) {
          vec3 p = ro + rd * t, a = p - uApex; float d = length(a), c = dot(a / max(d, .001), uDir);
          vec3 side = a / max(d, .001) - uDir * c;
          float shafts = .35 + 1.3 * smoothstep(.35, .8, noise(side * 21. + vec3(0., 0., uTime * .03)));
          float cone = smoothstep(uCos, mix(uCos, 1., .7), c) * shafts;
          float haze = .45 + .85 * noise(p * 1.25 + vec3(0., -uTime * .1, uTime * .06)) * noise(p * 2.7 - uTime * .05);
          sum += cone * haze * exp(-d * .13) * dt;
        }
        gl_FragColor = vec4(uColor * sum * .1 * uPower, 1.);
      }`,
  });
}

/** Backdrop: a lit burgundy wall with the headline printed on it, so the stone can refract the letters. */
export function wallMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uText: { value: null }, uShow: { value: 0 }, uAspect: { value: 1.6 } }, toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `
      varying vec2 vUv; uniform sampler2D uText; uniform float uShow, uAspect;
      void main(){
        vec2 p = (vUv - vec2(.66,.62)) * vec2(uAspect, 1.);
        float glow = exp(-dot(p,p) * 2.1);
        vec3 wall = mix(vec3(.022,.003,.008), vec3(.150,.013,.032), glow);
        float a = texture2D(uText, vUv).a * uShow;
        vec3 ink = mix(vec3(.80,.66,.50), vec3(1.0,.93,.82), glow);
        gl_FragColor = vec4(mix(wall, ink, a), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * Diamond. Each pixel follows a ray into the stone, reflects it between facets and lets red, green and
 * blue leave at slightly different angles, which is where the fire comes from.
 */
export function diamondMaterial(planes: THREE.Vector4[], bounces: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uPlanes: { value: planes }, uTime: { value: 0 } }, defines: { N: planes.length, BOUNCES: bounces },
    vertexShader: `
      varying vec3 vP, vRo; varying mat3 vToWorld;
      void main(){
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vP = position; vRo = (inverse(m) * vec4(cameraPosition, 1.)).xyz; vToWorld = mat3(m);
        gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 vP, vRo; varying mat3 vToWorld; uniform vec4 uPlanes[N];
      float box(vec3 d, vec3 dir, float size, float soft){ return smoothstep(size - soft, size + soft, dot(d, normalize(dir))); }
      vec3 studio(vec3 d){
        d = normalize(vToWorld * d);
        vec3 c = mix(vec3(.05,.012,.022), vec3(.20,.10,.10), smoothstep(-.6,.9,d.y));
        c += vec3(3.6,3.1,2.6) * box(d, vec3(.5,.9,.5), .93, .03);
        c += vec3(2.2,2.3,2.7) * box(d, vec3(-.9,.35,.6), .92, .02);
        c += vec3(2.6,1.5,.9) * box(d, vec3(.9,.1,-.4), .95, .02);
        c += vec3(1.5,1.4,1.5) * box(d, vec3(-.2,.2,1.), .965, .01);
        c += vec3(1.1,.5,.6) * box(d, vec3(.2,-.9,.3), .9, .05);
        float band = abs(fract(atan(d.z, d.x) * 2.55) - .5); c += vec3(.55,.5,.5) * smoothstep(.34,.4,band) * smoothstep(-.1,.5,d.y);
        return c;
      }
      void main(){
        vec3 rd = normalize(vP - vRo); float best = -1e9; vec3 n = vec3(0.,1.,0.);
        for (int i=0;i<N;i++){ float e = dot(uPlanes[i].xyz, vP) - uPlanes[i].w; if (e > best){ best = e; n = uPlanes[i].xyz; } }
        float f = .17 + .83 * pow(1. - max(0., dot(-rd, n)), 5.);
        vec3 col = studio(reflect(rd, n)) * f, d = refract(rd, n, 1. / 2.42), p = vP; float keep = 1. - f;
        for (int b=0;b<BOUNCES;b++){
          float t = 1e9; vec3 m = n;
          for (int i=0;i<N;i++){ float dn = dot(d, uPlanes[i].xyz); if (dn > 1e-4){ float q = (uPlanes[i].w - dot(uPlanes[i].xyz, p)) / dn; if (q > 1e-3 && q < t){ t = q; m = uPlanes[i].xyz; } } }
          p += d * min(t, 4.);
          vec3 r = refract(d, -m, 2.385), g = refract(d, -m, 2.42), u = refract(d, -m, 2.465);
          float esc = 1. - (.17 + .83 * pow(1. - abs(dot(d, m)), 5.));
          vec3 leave = vec3(dot(r,r) > 0. ? studio(r).r : 0., dot(g,g) > 0. ? studio(g).g : 0., dot(u,u) > 0. ? studio(u).b : 0.);
          float out1 = dot(g,g) > 0. ? esc : 0.;
          col += leave * keep * max(out1, .12); keep *= 1. - out1 * .9; d = reflect(d, m);
        }
        col += studio(d) * keep * .55;
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
