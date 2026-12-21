import * as T from "three";
import { box, group, grain, texture } from "./city";
export function cockpit(scene: T.Scene, renderer: T.WebGLRenderer) {
  const g = group(scene),
    wheel = group(g, -0.36, -0.34, -0.56),
    trim = grain("#272934"),
    leather = grain("#171619");
  box(g, trim, 0, -0.49, -0.87, 2.04, 0.49, 0.55);
  box(g, leather, 0, -0.26, -0.88, 2.05, 0.085, 0.56);
  box(g, trim, 0, 0.54, -0.09, 2, 0.15, 1.95);
  for (let i = 0; i < 80; i++)
    box(g, "#464652", i * 0.025 - 1, -0.21, -0.91, 0.009, 0.015, 0.38);
  for (const s of [-1, 1]) {
    box(g, leather, s * 0.96, 0.11, -0.81, 0.085, 0.96, 0.08).rotation.x = 0.42;
    box(g, trim, s * 0.97, -0.46, 0, 0.09, 0.51, 1.7);
    for (const x of [0.2, 0.79]) {
      box(
        g,
        "#090909",
        x * s,
        -0.32,
        -0.585,
        0.125,
        0.125,
        0.02,
        new T.CylinderGeometry(0.5, 0.5, 1, 20),
      ).rotation.x = Math.PI / 2;
      box(
        g,
        "#a5a3a7",
        x * s,
        -0.32,
        -0.565,
        1,
        1,
        1,
        new T.TorusGeometry(0.063, 0.006, 6, 28),
      );
      for (let i = -2; i < 3; i++)
        box(g, "#4c4b4f", x * s, -0.32 + 0.017 * i, -0.56, 0.09, 0.007, 0.01);
    }
  }
  box(
    wheel,
    leather,
    0,
    0,
    0,
    1,
    1,
    1,
    new T.TorusGeometry(0.192, 0.024, 9, 42),
  );
  box(wheel, "!#ff3333", 0, 0.192, 0, 0.023, 0.051, 0.05);
  box(wheel, trim, 0, 0, 0, 0.37, 0.039, 0.035);
  box(wheel, trim, 0, -0.09, 0, 0.05, 0.2, 0.04);
  box(wheel, leather, 0, 0, 0.015, 0.154, 0.112, 0.07);
  box(wheel, "#bbbcc0", 0, 0, 0.052, 0.05, 0.018, 0.005);
  const panel = texture(512, 180, () => {}),
    ctx = (panel.image as HTMLCanvasElement).getContext("2d")!;
  box(
    g,
    new T.MeshBasicMaterial({ map: panel }),
    -0.36,
    -0.234,
    -0.583,
    0.286,
    0.106,
    0.022,
  );
  const display = texture(512, 300, (c) => {
    c.fillStyle = "#121820";
    c.fillRect(0, 0, 512, 300);
    c.fillStyle = "#c8f852";
    c.font = "italic bold 49px sans-serif";
    c.fillText("GaysHaven", 31, 83);
    c.fillStyle = "white";
    c.font = "30px sans-serif";
    c.fillText("DRIVE   /   01", 34, 153);
    for (let i = 0; i < 34; i++)
      c.fillRect(32 + i * 13, 260, 7, -Math.random() * 58);
  });
  box(
    g,
    new T.MeshBasicMaterial({ map: display }),
    0.035,
    -0.286,
    -0.569,
    0.31,
    0.18,
    0.02,
  );
  const mirrors = [0, -1, 1].map((i) => {
    const rt = new T.WebGLRenderTarget(288, 112),
      camera = new T.PerspectiveCamera(49, 2.57, 0.2, 400),
      x = i * 1.04,
      y = i ? -0.076 : 0.29,
      z = i ? -0.72 : -0.64,
      w = i ? 0.25 : 0.36;
    box(g, leather, x, y, z, w + 0.032, w * 0.41 + 0.025, 0.046);
    const m = box(
      g,
      new T.MeshBasicMaterial({ map: rt.texture }),
      x,
      y,
      z + 0.025,
      w,
      w * 0.41,
      1,
      new T.PlaneGeometry(),
    );
    m.scale.x *= -1;
    return { rt, camera, i };
  });
  let old = "",
    n = 0;
  return {
    g,
    draw(speed: number, turn: number, passenger: boolean, suv = false) {
      wheel.rotation.z = turn * 0.7;
      const txt = `${Math.round(Math.abs(speed * 3.6))}   ${speed < 0 ? "R" : Math.min(6, Math.floor(speed / 8) + 1)}`;
      if (old !== txt + suv) {
        old = txt + suv;
        ctx.fillStyle = "#090a0f";
        ctx.fillRect(0, 0, 512, 180);
        ctx.fillStyle = suv ? "#ffbb42" : "#69fff1";
        ctx.font = "bold 84px monospace";
        ctx.fillText(txt, 66, 98);
        ctx.font = "29px monospace";
        ctx.fillText("KM/H          GEAR", 66, 143);
        panel.needsUpdate = true;
      }
      g.visible = false;
      const { rt, camera, i } = mirrors[n++ % 3];
      camera.position
        .set(i * 0.9, 0, 0)
        .applyQuaternion(g.quaternion)
        .add(g.position);
      camera.rotation.y = g.rotation.y + Math.PI + i * 0.34;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      g.visible = true;
      wheel.visible = !passenger;
    },
    dispose() {
      mirrors.forEach((m) => m.rt.dispose());
    },
  };
}
export function sky(scene: T.Scene) {
  const uniforms = {
    day: { value: 1 },
    horizon: { value: new T.Color() },
    aurora: { value: 0 },
    drift: { value: 0 },
    time: { value: 0 },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(590, 48, 24),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v; uniform float day,time,aurora,drift; uniform vec3 horizon;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
 float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec2 p=d.xz/(1.+y)*6.;float a=noise(p)*.55+noise(p*3.)*.27+noise(p*8.)*.12+noise(p*22.)*.06;float band=exp(-abs(dot(d,normalize(vec3(.7,.26,-.25))))*8.);vec3 n=vec3(.003,.005,.028)+vec3(.16,.13,.31)*band*a*a*3.;if(aurora>0. && y>.04){
 float wave=.37+.13*sin(d.x*5.+drift)+.08*sin(d.z*9.-drift*.6);
 float curtain=exp(-abs(y-wave)*10.)*(.33+.67*noise(vec2(p.x*15.+drift,p.y*6.)));
 n+=mix(vec3(.02,.85,.45),vec3(.48,.12,.94),smoothstep(wave,wave+.24,y))*curtain*aurora;
 }
 vec3 sky=mix(horizon,vec3(.075,.29,.71),smoothstep(0.,.78,y));
 sky=mix(sky,vec3(1.1,1.05,.99),smoothstep(.56,.82,a)*smoothstep(0.,.19,y)*.8);
 vec3 col=mix(mix(horizon,n,smoothstep(0.,.38,y)),sky,day);
 float phase=sin(time)>=0.?1.:-1.;
 vec3 key=normalize(vec3(phase*cos(time),max(.08,abs(sin(time))),-.46*phase));
 float alignment=clamp(dot(d,key),0.,1.);
 vec3 tint=mix(vec3(.46,.65,1.),vec3(1.,.76,.46),day);
 col+=tint*((.09+.52*day)*pow(alignment,90.)+.6*pow(alignment,1300.)+6.*smoothstep(.99971,.99979,alignment));
 #ifdef ENV_CAPTURE
   float longitude=atan(d.x,d.z)*10.;
   float roof=.025+.21*hash(vec2(floor(longitude),3.));
   if(d.y<roof){
     vec3 base=mix(vec3(.012,.019,.047),vec3(.15,.16,.17),day);
     float pane=step(.84,hash(floor(vec2(longitude*5.,d.y*75.))));
     col=base+step(0.,d.y)*pane*mix(vec3(1.4,.88,.46),vec3(.22,.28,.35),day);
   }
 #endif
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
  const points = [];
  for (let i = 0; i < 980; i++) {
    const y = 0.045 + Math.random() * 0.955,
      a = Math.random() * Math.PI * 2,
      r = Math.sqrt(1 - y * y);
    points.push(r * Math.sin(a) * 1130, y * 1130, r * Math.cos(a) * 1130);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const stars = new T.Points(
    geometry,
    new T.PointsMaterial({
      fog: false,
      transparent: true,
      sizeAttenuation: false,
      size: 1.35,
      depthWrite: false,
    }),
  );
  dome.add(stars);
  return { dome, uniforms, stars };
}
