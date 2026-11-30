/* SintBot flow field: one simulation with two read-outs, the dust behind the hero and the light behind the closing grille.
   The rules are "particle life": five species, every point pushed away by anything close and pulled or pushed by each species further out
   according to a table that is not symmetric (A follows B while B avoids A), which is why it never comes to rest. Heavy friction makes it
   move in slow sheets, like a liquid. Counting every pair costs the square of the number of points, so here the points are first counted
   into grids and the forces come from the grids: the long-range pull from a coarse grid with the exact kernel, the short-range push as the
   slope of the total density blurred by three Gaussians fitted to the exact potential. The cost then grows with the number of points only.
   WebGL2 with float render targets; returns null where that is missing, and the caller keeps what it had. */
(() => {
  "use strict";
  const SPECIES = 5;
  const LAYER = [0, 1, .3, .5, .78];   // each species' distance from the eye, 0 far to 1 near (the same list is DEPTH in the shaders)
  // Who is drawn to whom: row = the point that feels it, column = the point that causes it.
  const TABLE = [
    -.4854, -.0738, -.0896, .3532, -.5283,
    -.1522, -.4899, .3008, .4293, .0437,
    .3762, .0444, .0292, -.027, -.1947,
    -.2133, .5355, -.0763, .0657, .3928,
    -.1254, .0838, -.4296, -.1711, .0448];
  // The table drifts (user 11-29 18:26: a simple noise on the parameters, so the flow keeps changing over time): each entry moves off its
  // value by a smooth value noise of the simulated time, two octaves, by at most about DRIFT, so the sheets keep re-forming instead of
  // settling. One noise unit is 120 steps of the simulation (two seconds at the reference's own pace, about nine here at the calm pace).
  // The reference can animate its table the same way (its matrix noise, off in the mondrianflow preset), there replacing the table.
  const DRIFT = .35, NOISE = Array.from({ length: 256 }, () => Math.random() * 2 - 1);
  const noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return NOISE[i & 255] + (NOISE[(i + 1) & 255] - NOISE[i & 255]) * u; };
  const K = { friction: .61, maxForce: 2.945, maxVelocity: 1.238, near: 8.155, far: 16.937, push: .863, pull: .2743, attack: 2.0918, decay: .8008, gain: 1.1775, dt: 1 / 3 };
  const COARSE = 2, FINE = .5;                         // cell sizes in world units; the fine grid is four times the coarse one
  const BLUR = [[.7, .19], [1.8, .975], [3.3, 3.98]];  // sigma in world units and amplitude of the three Gaussians (fit error 9% rms)
  const REACH = Math.ceil((K.near + K.far) / COARSE), RADIUS = 20;

  // The pull between two points as a vector, sampled on the coarse grid: zero inside the push radius and beyond the reach.
  function kernel() {
    const side = 2 * REACH + 1, data = new Float32Array(side * side * 4), a = K.attack, b = K.decay;
    const peak = Math.pow(a + b, a + b) / (Math.pow(a, a) * Math.pow(b, b));
    const ease = x => { const n = .5 * Math.pow(2 * (x < .5 ? x : 1 - x), K.gain); return x < .5 ? n : 1 - n; };
    for (let oy = -REACH; oy <= REACH; oy += 1) for (let ox = -REACH; ox <= REACH; ox += 1) {
      const d = Math.hypot(ox, oy) * COARSE;
      if (d < K.near || d > K.near + K.far) continue;
      const g = ease(Math.min((d - K.near) / K.far, 1 - 1e-6)), f = peak * Math.pow(g, a) * Math.pow(1 - g, b) * K.pull, at = ((oy + REACH) * side + ox + REACH) * 4;
      data[at] = ox * COARSE / d * f; data[at + 1] = oy * COARSE / d * f;
    }
    return { side, data };
  }

  const HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n";
  const QUAD = HEAD + "in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const FLOAT = number => { const text = String(number); return /[.e]/.test(text) ? text : text + "."; };
  const SIGMA = `vec3(${BLUR.map(([sigma]) => FLOAT(1 / (2 * (sigma / FINE) ** 2))).join(",")})`;
  // Depth. The field is one sheet, but it is looked at as five: each species has its own distance from the eye (0 far, 1 near). The layers are
  // thin on purpose: with any thickness, the further the page scrolls the more each sheet is drawn out into vertical threads. A nearer layer is drawn larger, moves further when the page scrolls or the eye sways, and past the
  // plane in focus it goes soft. The same two functions place the pointer in each layer, so what is under the pointer is what it stirs.
  const SPACE = `uniform vec4 eye;uniform float layered;uniform int every;
const float DEPTH[5]=float[5](0.,1.,.3,.5,.78);
float depthOf(int id){return layered<.5?0.:DEPTH[id%5];}
float near(float z){return eye.w*mix(1.,1.6,z);}
vec2 gaze(float z){return eye.xy*mix(.3,1.6,z)-vec2(0.,eye.z*mix(.25,.8,z));}
`;
  const SOURCES = {
    // Every point adds one to the cell it is in: its species' channel, and the total.
    countV: HEAD + `uniform sampler2D state;uniform int side;uniform vec2 world;flat out int kind;
void main(){vec4 p=texelFetch(state,ivec2(gl_VertexID%side,gl_VertexID/side),0);kind=gl_VertexID%5;gl_Position=vec4(p.xy/world*2.,0.,1.);gl_PointSize=1.;}`,
    countF: HEAD + `flat in int kind;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){o0=vec4(float(kind==0),float(kind==1),float(kind==2),float(kind==3));o1=vec4(float(kind==4),1.,0.,0.);}`,
    coarse: HEAD + `uniform sampler2D d0,d1;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void main(){ivec2 c=ivec2(gl_FragCoord.xy)*4;vec4 s0=vec4(0.),s1=vec4(0.);
for(int y=0;y<4;y++)for(int x=0;x<4;x++){s0+=texelFetch(d0,c+ivec2(x,y),0);s1+=texelFetch(d1,c+ivec2(x,y),0);}o0=s0;o1=s1;}`,
    // The pull on each species, from the densities of all five around the cell.
    pull: HEAD + `uniform sampler2D c0,c1,kern;uniform float weight;uniform float table[25];
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;
void main(){ivec2 dim=textureSize(c0,0),c=ivec2(gl_FragCoord.xy);vec2 a[5];for(int i=0;i<5;i++)a[i]=vec2(0.);
for(int oy=-${REACH};oy<=${REACH};oy++)for(int ox=-${REACH};ox<=${REACH};ox++){vec2 k=texelFetch(kern,ivec2(ox+${REACH},oy+${REACH}),0).xy;if(k==vec2(0.))continue;
ivec2 s=ivec2((c.x+ox+dim.x)%dim.x,(c.y+oy+dim.y)%dim.y);vec4 r=texelFetch(c0,s,0);float r4=texelFetch(c1,s,0).x;
a[0]+=k*r.x;a[1]+=k*r.y;a[2]+=k*r.z;a[3]+=k*r.w;a[4]+=k*r4;}
vec2 f[5];for(int i=0;i<5;i++){f[i]=vec2(0.);for(int j=0;j<5;j++)f[i]+=table[i*5+j]*a[j];f[i]*=weight;}
o0=vec4(f[0],f[1]);o1=vec4(f[2],f[3]);o2=vec4(f[4],0.,0.);}`,
    blurX: HEAD + `uniform sampler2D d1;out vec4 o;
void main(){ivec2 dim=textureSize(d1,0),c=ivec2(gl_FragCoord.xy);vec3 s=vec3(0.);
for(int k=-${RADIUS};k<=${RADIUS};k++)s+=texelFetch(d1,ivec2((c.x+k+dim.x)%dim.x,c.y),0).y*exp(-float(k*k)*${SIGMA});o=vec4(s,1.);}`,
    blurY: HEAD + `uniform sampler2D h;uniform float weight;out vec4 o;
void main(){ivec2 dim=textureSize(h,0),c=ivec2(gl_FragCoord.xy);vec3 s=vec3(0.);
for(int k=-${RADIUS};k<=${RADIUS};k++)s+=texelFetch(h,ivec2(c.x,(c.y+k+dim.y)%dim.y),0).rgb*exp(-float(k*k)*${SIGMA});
o=vec4(dot(s,vec3(${BLUR.map(([, amplitude]) => FLOAT(amplitude)).join(",")}))*weight,0.,0.,1.);}`,
    // The push is the downhill slope of that blurred density (the two cells either side are one world unit apart).
    slope: HEAD + `uniform sampler2D u;out vec4 o;
void main(){ivec2 dim=textureSize(u,0),c=ivec2(gl_FragCoord.xy);
float l=texelFetch(u,ivec2((c.x+dim.x-1)%dim.x,c.y),0).x,r=texelFetch(u,ivec2((c.x+1)%dim.x,c.y),0).x,d=texelFetch(u,ivec2(c.x,(c.y+dim.y-1)%dim.y),0).x,t=texelFetch(u,ivec2(c.x,(c.y+1)%dim.y),0).x;
o=vec4(l-r,d-t,0.,1.);}`,
    // One step for every point. Friction is applied over time, not per frame, so 60 Hz and 120 Hz screens move alike:
    // the velocity closes in on the speed the force would settle at. Scrolling blows on the points, the nearer layers more,
    // so the sheets slide over one another while the page moves. stir and hold are given as places on the screen (world units from its
    // middle) and placed in each point's own layer. A moving pointer carries the points near it along and parts them to both sides of
    // its path, a wake that reads as the pointer passes (user 11-29 18:04: the pointer should show more, above all while it moves).
    // While a button or a finger is held down the points within reach are drawn in towards it, as the reference does with its left button
    // (ulucode's particle toy: towards the pointer by (1 - distance / range)^1.25, the same for every point; user 11-29 18:17). Let go and
    // they come apart again by their own push. They settle into the spark of the mark (two rhombi, sides 1:2, as the sparks are drawn;
    // the same size on screen in every layer; user 11-29 18:27, first it faded within 4 units, which made a ring): each point is drawn to
    // an outline of its own between 5.5 and 7.5 units out (tips about 54px on a desktop; 19:14: half as thick as the first 3.5 to 7.5), pushed out if it is inside it, so the spark is
    // a thick stroke, and in that band the points are slowed, so the flow's own push does not carry them round the outline and empty
    // an arm (user 11-29 18:34: a thicker edge, a smaller spark, a stronger pull; the pull stopped at one outline about 10 units out).
    // hold: x, y, strength (already eased in and scaled by the pace), range.
    step: HEAD + SPACE + `uniform sampler2D state,f0,f1,f2,grad;uniform vec2 world;uniform float pace;uniform vec4 stir;uniform vec4 hold;uniform float wind;out vec4 o;
void main(){ivec2 t=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(state,t,0);int id=t.y*textureSize(state,0).x+t.x,kind=id%5;vec2 uv=p.xy/world+.5;
float z=depthOf(id),g=near(z);vec2 e=gaze(z);
vec2 F=kind==0?textureLod(f0,uv,0.).xy:kind==1?textureLod(f0,uv,0.).zw:kind==2?textureLod(f1,uv,0.).xy:kind==3?textureLod(f1,uv,0.).zw:textureLod(f2,uv,0.).xy;
F+=textureLod(grad,uv,0.).xy;
float m=length(F);if(m>${FLOAT(K.maxForce)})F*=${FLOAT(K.maxForce)}/m;
float k=pow(${FLOAT(1 - K.friction)},pace);vec2 rest=F*${FLOAT(K.dt * (1 - K.friction) / K.friction)},v=rest+(p.zw-rest)*k;
// The flow's own forces never pass the speed limit; what the pointer or a press adds above it fades with friction instead of being cut.
m=length(v);float cap=max(${FLOAT(K.maxVelocity)},length(p.zw)*k);if(m>cap)v*=cap/m;
vec2 d=mod(p.xy-e-stir.xy/g+world*.5,world)-world*.5;float r2=dot(d,d),reach=exp(-r2/140.);v+=stir.zw/g*reach;v+=d*inversesqrt(max(r2,1e-4))*length(stir.zw)/g*.5*reach;
if(hold.z>0.){d=mod(hold.xy/g-p.xy+e+world*.5,world)-world*.5;m=length(d);vec2 a=abs(d)*g;float s=min(2.*a.x+a.y,a.x+2.*a.y)-6.5-(float((uint(id)*2654435761u)>>8)/16777216.-.5)*2.;
float n=pow(1.-min(m/(hold.w/g),1.),1.25);v+=d/max(m,1e-4)*hold.z*n*clamp(s/.6,-1.,1.);v*=1.-min(hold.z*.6,.5)*n*exp(-s*s*.3);}
v.y+=wind*mix(.7,1.3,z);
vec2 x=p.xy+v*(${FLOAT(K.dt)}*pace);x=mod(x+world*.5,world)-world*.5;o=vec4(x,v);}`,
    half: HEAD + "uniform sampler2D state;out vec4 o;void main(){o=texelFetch(state,ivec2(gl_FragCoord.xy)*2,0);}",
    // Dust: each point a short stroke along its heading, in five weights of the ink; a few are the spark of the mark, turned to the way
    // it is heading (user 11-29), small when far and large when near. No glow, and no cloud of dust
    // gathered and lit around it: both were tried and taken out again (user 11-29).
    // The canvas is fixed behind the page and looks into the field through an eye that scrolling and the pointer move. At the top of the
    // page the dust is faint behind the text and full beside it; further down (deep) it is an even, quiet ground.
    dustV: HEAD + SPACE + `uniform sampler2D state;uniform int side;uniform vec2 fit;uniform float ratio;uniform vec3 show;uniform float edge;uniform vec2 world;uniform float deep;uniform float clock;uniform float sparkSize;
out vec2 dir;flat out vec4 look;const float TONE[5]=float[5](.08,.065,.15,.24,.1);
void main(){int id=gl_VertexID;vec4 p=texelFetch(state,ivec2(id%side,id/side),0);bool spark=id%every==0;float z=depthOf(id),g=near(z);
// Past the plane in focus a point goes soft: it is drawn larger and fainter, and only some are drawn, each standing for its neighbours.
// The plane in focus is a little nearer than it was and the near layers soften less, so more of the dust reads as fine strokes (user 11-29 18:35:
// clearer points; there were more soft blots).
uint h=uint(id)*2246822519u;float blur=max(0.,z+(float((h>>4)&255u)/255.-.5)*.12-.66)*9.,keep=1./(1.+blur*blur*.9);
if(!spark&&float(h>>8)/16777216.>keep){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;look=vec4(0.);dir=vec2(1.,0.);return;}
vec2 c=(mod(p.xy-gaze(z)+world*.5,world)-world*.5)*fit*g;gl_Position=vec4(c,0.,1.);
float sp=length(p.zw);dir=sp>1e-4?p.zw/sp:vec2(1.,0.);vec2 uv=c*.5+.5;
float fade=mix(smoothstep(1.,.86,uv.y)*mix(.1,1.,smoothstep(edge-.06,edge+.22,uv.x)),.3,deep),grow=mix(1.,eye.w,.5);
// A spark drifts nearer and further in its own slow time: larger and softer as it comes, smaller and crisp as it goes. It does not
// breathe or flash (user 11-29, after trying both). sparkSize scales the whole spark, outline and softness alike (phones: smaller, user 11-29).
// About 5 to 10px across on a desktop, the near ones cut most (user 11-29 18:03 and 18:20: the large ones smaller still; they were 6 to 20px).
if(spark){float zs=clamp(z+.24*sin(clock*.3+float(id%89)*.71),0.,1.);blur=max(0.,zs-.62)*7.*sparkSize;float size=(mix(2.2,4.,zs)*2.4*sparkSize+2.*blur)*grow;
look=vec4(fade*show.y*mix(.55,1.,1.-abs(zs-.5)*2.),1.,blur,size);gl_PointSize=size*ratio;}
else{float size=(4.+2.*blur)*mix(.78,1.3,z)*grow;look=vec4(fade*TONE[id%5]*show.x*show.z/(keep*(1.25+blur)*(.5+blur)/.625),0.,blur,size);gl_PointSize=size*ratio;}}`,
    dustF: HEAD + `in vec2 dir;flat in vec4 look;uniform vec3 ink;uniform float ratio;out vec4 o;
void main(){vec2 q=(gl_PointCoord-.5)*vec2(1.,-1.)*look.w;float a,b=look.z;
if(look.y>.5){float r=(look.w-2.*b)/2.4;vec2 s=abs(vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x))));
a=clamp(max(r-2.*s.x-s.y,r-s.x-2.*s.y)/2.236/(1./ratio+b*.6)+.5,0.,1.);
}
else{float s=look.w/(4.+2.*b),soft=1./ratio+b;a=clamp((1.25*s-abs(dot(q,dir)))/soft+.5,0.,1.)*clamp((.5*s-abs(dot(q,vec2(-dir.y,dir.x))))/soft+.5,0.,1.);}
a*=look.x;o=vec4(ink*a,a);}`,
    // Grille: the plate and its holes stay as they are (9px pitch, 2.2px holes, whole holes only); the light behind each hole is how much
    // of two species is flowing there, kept under half so the spark stencilled into the plate (a steady light of its own) and the pointer
    // and the ring from a press still read on top of it.
    grille: HEAD + `uniform vec3 view;uniform vec3 pointer;uniform vec4 ring;uniform sampler2D c0,c1;uniform vec2 fit;uniform float mean;uniform float show;out vec4 o;
const float PITCH=9.;const float R=2.2;
float disc(vec2 d,float r,float aa){return 1.-smoothstep(r-aa,r+aa,length(d));}
void main(){vec2 p=vec2(gl_FragCoord.x,view.y*view.z-gl_FragCoord.y)/view.z;
vec2 n=floor(view.xy/PITCH),e=(view.xy-n*PITCH)*.5,cell=floor((p-e)/PITCH);
if(cell.x<0.||cell.y<0.||cell.x>=n.x||cell.y>=n.y){o=vec4(0.);return;}
vec2 c=(cell+.5)*PITCH+e,d=p-c;float aa=.6/view.z;
float hole=disc(d,R,aa),shade=hole*(1.-disc(d-vec2(0.,1.),R,aa)),lip=disc(d-vec2(0.,.55),R+.2,aa)*(1.-hole);
float lp=smoothstep(170.,0.,distance(c,pointer.xy));lp=lp*lp*pointer.z;
float lr=smoothstep(24.,0.,abs(distance(c,ring.xy)-ring.z))*ring.w;
vec2 uv=(c-view.xy*.5)*fit*vec2(1.,-1.)+.5;
float lf=smoothstep(.55,3.3,(textureLod(c0,uv,0.).w+textureLod(c1,uv,0.).x)/mean)*show;
vec2 s=abs(c-view.xy*.5);float sr=min(view.x,view.y)*.4;
float star=step(0.,max(sr-2.*s.x-s.y,(sr-s.x)*.5-s.y));
float light=clamp(max(max(lp,lr),lf*.42)+star*(.34+.2*lf),0.,1.);
vec3 tone=mix(vec3(.1725,.1725,.1843),vec3(.8,.8,.81),light)*(1.-.7*shade/max(hole,.001));
o=vec4(tone*hole+vec3(.11*lip),hole+.11*lip);}`
  };

  // opt: mode "dust" | "grille", side (points = side²), calm (speed once settled, 1 = the reference), sites (dust only: where the still
  // sparks are, CSS pixels from the canvas corner, nearest the middle of the field first), even (dust only: the same quiet level everywhere
  // from the start, for screens where the text fills the width), spark (dust only: the sparks' size, 1 = as on a desktop), sparks (dust only: how many, 300), onFail (called once if it has to give up).
  function create(canvas, opt) {
    let gl = null;
    try { gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch (error) {}
    // Why it could not start is kept for whoever looks (window.sbFlow.why); the caller only needs the null.
    const no = why => { window.sbFlow.why = why; return null; };
    if (!gl) return no("no webgl2");
    if (!gl.getExtension("EXT_color_buffer_float")) return no("no float targets");
    const dust = opt.mode !== "grille";
    let said = "";
    const compile = (type, source) => { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader; said = gl.getShaderInfoLog(shader) || ""; return null; };
    const programs = {};
    const build = (name, vertex, fragment) => {
      const program = gl.createProgram(), v = compile(gl.VERTEX_SHADER, vertex), f = compile(gl.FRAGMENT_SHADER, fragment);
      if (!v || !f) return false;
      gl.attachShader(program, v); gl.attachShader(program, f); gl.bindAttribLocation(program, 0, "a"); gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { said = gl.getProgramInfoLog(program) || ""; return false; }
      const at = {}; programs[name] = { program, set: key => at[key] ?? (at[key] = gl.getUniformLocation(program, key)) };
      return true;
    };
    const names = ["coarse", "pull", "blurX", "blurY", "slope", "step", "half"];
    if (!build("count", SOURCES.countV, SOURCES.countF) || !names.every(name => build(name, QUAD, SOURCES[name]) || (said = name + ": " + said, false))) return no("shader " + said.slice(0, 300));
    if (!(dust ? build("draw", SOURCES.dustV, SOURCES.dustF) : build("draw", QUAD, SOURCES.grille))) return no("shader draw: " + said.slice(0, 300));

    // World: as wide and as tall as the canvas wants, in whole coarse cells, never under 64 units (the reach is 25, and it wraps).
    const box = canvas.getBoundingClientRect(), aspect = box.width / Math.max(1, box.height);
    const cells = dust ? [Math.max(32, Math.min(128, 2 * Math.round(30 * aspect))), 60] : [48, 36];
    const world = [cells[0] * COARSE, cells[1] * COARSE], fine = [cells[0] * 4, cells[1] * 4];
    const texture = (width, height, half, linear, data) => {
      const made = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, made);
      gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA32F, width, height, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.FLOAT, data || null);
      const filter = linear ? gl.LINEAR : gl.NEAREST, wrap = linear ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return made;
    };
    let whole = true, broken = "";
    const target = (width, height, half, linear, count = 1) => {
      const buffer = gl.createFramebuffer(), textures = []; gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      for (let index = 0; index < count; index += 1) { textures.push(texture(width, height, half, linear)); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + index, gl.TEXTURE_2D, textures[index], 0); }
      gl.drawBuffers(textures.map((made, index) => gl.COLOR_ATTACHMENT0 + index));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { whole = false; broken += `${half ? 16 : 32}f×${count} `; }
      return { buffer, textures, width, height };
    };
    const counted = target(fine[0], fine[1], true, false, 2), coarse = target(cells[0], cells[1], true, true, 2), pulled = target(cells[0], cells[1], true, true, 3);
    const blurredX = target(fine[0], fine[1], false, false), blurred = target(fine[0], fine[1], false, false), slope = target(fine[0], fine[1], true, true);
    const kern = kernel(), kernTexture = texture(kern.side, kern.side, false, false, kern.data);
    if (!whole) return no("target " + broken);
    const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const none = gl.createVertexArray();

    // Points. Dust starts gathered on the sites of the still sparks (one spark exactly on each of the nearest sites), so the picture opens as
    // the matrix it replaces and then comes apart; the grille starts anywhere and is run ahead before it is shown.
    let side = opt.side, every = 1, states = [], current = 0;
    // One point in so many is a spark: opt.sparks of them (300; user 11-29 18:03 asked for more than the 150 there were), whether or not the
    // page opened at its top, and never a multiple of five apart, or they would all be one species and travel as a flock.
    const sparse = () => { const gap = Math.max(1, Math.floor(side * side / Math.max(1, opt.sparks || 300))); return gap % SPECIES ? gap : gap + 1; };
    const seed = () => {
      const total = side * side, data = new Float32Array(total * 4), sites = opt.sites || [];
      every = sparse();
      const scale = Math.max(box.width / world[0], box.height / world[1]);
      for (let index = 0; index < total; index += 1) {
        let x = (Math.random() - .5) * world[0], y = (Math.random() - .5) * world[1];
        if (sites.length) {
          // A spark takes a still site of its own while there are enough; the rest start among the dust.
          const spark = dust && index % every === 0 && index / every < sites.length, site = sites[spark ? index / every : Math.floor(Math.random() * sites.length)];
          const spread = spark ? 0 : .45 * Math.sqrt(-2 * Math.log(1 - Math.random())), turn = Math.random() * 6.2832;
          const nearness = 1 + .6 * LAYER[index % SPECIES];   // the layer's own magnification, so the site is where it is seen
          x = (site[0] - box.width / 2) / scale / nearness + spread * Math.cos(turn); y = -(site[1] - box.height / 2) / scale / nearness + spread * Math.sin(turn);
        }
        data[index * 4] = ((x + world[0] * 1.5) % world[0]) - world[0] / 2; data[index * 4 + 1] = ((y + world[1] * 1.5) % world[1]) - world[1] / 2;
      }
      return data;
    };
    const state = data => {
      const buffer = gl.createFramebuffer(), made = texture(side, side, false, false, data);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, made, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) whole = false;
      return { buffer, textures: [made], width: side, height: side };
    };
    states = [state(seed()), state(null)]; canvas.dataset.points = side * side;
    if (!whole) return no("state target");

    const use = (name, out) => {
      const made = programs[name]; gl.useProgram(made.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.buffer : null);
      if (out) gl.viewport(0, 0, out.width, out.height);
      return made.set;
    };
    const bind = (set, name, unit, made) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, made); gl.uniform1i(set(name), unit); };
    const fill = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let stir = [0, 0, 0, 0], holdNow = [0, 0, 0, 0], wind = 0, eye = [0, 0, 0, 1], depth = opt.depth === false ? 0 : 1;
    const table = new Float32Array(TABLE.length);
    let drifted = Math.random() * 120 * 256;
    const advance = pace => {
      drifted += pace; const when = drifted / 120;
      for (let k = 0; k < table.length; k += 1) table[k] = TABLE[k] + DRIFT * (noise(when + k * 9.73) * .67 + noise(when * 2 + k * 5.31 + 101) * .33);
      const weight = world[0] * world[1] / (side * side);   // one point's share of the density; the reference has one point per square unit
      let set = use("count", counted); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      bind(set, "state", 0, states[current].textures[0]); gl.uniform1i(set("side"), side); gl.uniform2f(set("world"), world[0], world[1]);
      gl.bindVertexArray(none); gl.drawArrays(gl.POINTS, 0, side * side);
      gl.disable(gl.BLEND);
      set = use("coarse", coarse); bind(set, "d0", 0, counted.textures[0]); bind(set, "d1", 1, counted.textures[1]); fill();
      set = use("pull", pulled); bind(set, "c0", 0, coarse.textures[0]); bind(set, "c1", 1, coarse.textures[1]); bind(set, "kern", 2, kernTexture);
      gl.uniform1f(set("weight"), weight); gl.uniform1fv(set("table"), table); fill();
      set = use("blurX", blurredX); bind(set, "d1", 0, counted.textures[1]); fill();
      set = use("blurY", blurred); bind(set, "h", 0, blurredX.textures[0]); gl.uniform1f(set("weight"), weight); fill();
      set = use("slope", slope); bind(set, "u", 0, blurred.textures[0]); fill();
      set = use("step", states[1 - current]); bind(set, "state", 0, states[current].textures[0]);
      bind(set, "f0", 1, pulled.textures[0]); bind(set, "f1", 2, pulled.textures[1]); bind(set, "f2", 3, pulled.textures[2]); bind(set, "grad", 4, slope.textures[0]);
      gl.uniform2f(set("world"), world[0], world[1]); gl.uniform1f(set("pace"), pace); gl.uniform4fv(set("stir"), stir); gl.uniform4fv(set("hold"), holdNow); gl.uniform1f(set("wind"), wind);
      gl.uniform4fv(set("eye"), eye); gl.uniform1f(set("layered"), dust ? depth : 0); gl.uniform1i(set("every"), every); fill();
      current = 1 - current;
    };

    const CALM = opt.calm || .22, PRESS = 900, GATHER = 4, GATHER_REACH = 30;   // gathering: velocity per unit of pace at the pointer; reach in world units
    let width = 0, height = 0, ratio = 1, scale = 1, running = false, wanted = false, lost = false, frame = 0, last = 0, age = 0, shown = false;
    let ink = [1, 1, 1], live = false, entered = false, px = 0, py = 0, sx = 0, sy = 0, glow = 0, rx = 0, ry = 0, pressed = -1e9, holding = false, down = 0, slow = 0, counted60 = 0, late = 26, edge = .42;
    // The eye: where in the field the middle of the canvas looks, and how close. Scrolling moves it (see scroll() below).
    let swayX = 0, swayY = 0, deep = 0, top = 0, topNow = 0, far = 0, fold = 1, gust = 0;
    const pulse = [];
    const screen = (x, y) => [(x - width / 2) / scale, -(y - height / 2) / scale];   // CSS pixels in the canvas to world units from its middle
    const size = () => {
      const now = canvas.getBoundingClientRect(); ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(now.width * ratio), h = Math.round(now.height * ratio);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      width = w / ratio; height = h / ratio; scale = Math.max(width / world[0], height / world[1]);
    };
    const draw = now => {
      const set = use("draw", null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const press = (now - pressed) / PRESS, ringing = press < 1;
      if (dust) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        bind(set, "state", 0, states[current].textures[0]); gl.uniform1i(set("side"), side); gl.uniform1i(set("every"), every);
        gl.uniform2f(set("fit"), scale * 2 / width, scale * 2 / height); gl.uniform1f(set("ratio"), ratio); gl.uniform3fv(set("ink"), ink); gl.uniform1f(set("edge"), edge);
        gl.uniform2f(set("world"), world[0], world[1]); gl.uniform4fv(set("eye"), eye); gl.uniform1f(set("layered"), depth); gl.uniform1f(set("deep"), deep); gl.uniform1f(set("clock"), age / 1000); gl.uniform1f(set("sparkSize"), opt.spark || 1);
        gl.uniform1i(set("every"), every);
        // Dust comes up after the sparks; with more points each one is fainter, but not below its weight at 512² (user 11-29 18:35: clearer;
        // at 768² each was at two thirds, and the strokes were narrower and the far layer fainter).
        const rise = Math.min(1, Math.max(0, (age - 350) / 1600));
        gl.uniform3f(set("show"), rise * rise * (3 - 2 * rise), .8 * Math.min(1, age / 500), Math.min(1.25, Math.max(1, 512 / side)));
        gl.bindVertexArray(none); gl.drawArrays(gl.POINTS, 0, side * side); gl.disable(gl.BLEND);
      } else {
        bind(set, "c0", 0, coarse.textures[0]); bind(set, "c1", 1, coarse.textures[1]);
        gl.uniform3f(set("view"), width, height, ratio); gl.uniform3f(set("pointer"), sx, sy, glow);
        gl.uniform4f(set("ring"), rx, ry, ringing ? 320 * (1 - (1 - press) * (1 - press)) : 0, ringing ? (1 - press) * .9 : 0);
        gl.uniform2f(set("fit"), 1 / (scale * world[0]), 1 / (scale * world[1])); gl.uniform1f(set("mean"), side * side / SPECIES / (cells[0] * cells[1]));
        gl.uniform1f(set("show"), Math.min(1, age / 900)); fill();
      }
    };
    // Fewer points when frames come late: a quarter each time, the survivors keep their places. Below the smallest size it gives up.
    const lighter = () => {
      if (side <= 256) { fail("slow"); return; }
      const before = states[current]; side /= 2; every = sparse();
      const next = [state(null), state(null)], set = use("half", next[0]); bind(set, "state", 0, before.textures[0]); fill();
      states.forEach(old => { gl.deleteTexture(old.textures[0]); gl.deleteFramebuffer(old.buffer); }); states = next; current = 0; canvas.dataset.points = side * side;
      opt.onLighter?.(side * side);
    };
    function fail(why) { lost = true; running = false; cancelAnimationFrame(frame); frame = 0; opt.onFail?.(why); }
    const tick = now => {
      frame = 0;
      if (!running || lost) return;
      const gap = last ? now - last : 16.7; last = now;
      // The first frames only time the screen: some run at 30 a second (low power mode, some laptops), and late must mean later than that.
      if (pulse.length < 24) { pulse.push(gap); if (pulse.length === 24) { pulse.sort((a, b) => a - b); late = Math.max(26, pulse[6] * 1.5); } frame = requestAnimationFrame(tick); return; }
      const step = Math.min(2, Math.max(.25, gap / 16.667));
      // Scrolling moves the eye through the field: the far layer follows the page at a quarter of its speed and the near one at eight tenths
      // (so the dust sits behind the page, in depth), and the eye comes a little closer towards the foot; it eases after the page rather than jumping with it. How fast the page is moving becomes a wind.
      if (dust) {
        const before = topNow; topNow += (top - topNow) * (1 - Math.exp(-gap / 90));
        if (Math.abs(top - topNow) < .05) topNow = top;
        gust += (Math.max(-50, Math.min(50, (topNow - before) / step)) - gust) * (1 - Math.exp(-gap / 160));
        if (Math.abs(gust) < .01) gust = 0;
        wind = gust / 50 * .6 * step;
        // The eye also leans a little towards the pointer, which moves the near layers across the far ones.
        const lean = live ? screen(sx, sy) : [0, 0], ease = 1 - Math.exp(-gap / 420);
        swayX += (lean[0] * .035 - swayX) * ease; swayY += (lean[1] * .035 - swayY) * ease;
        eye = [swayX, swayY, topNow / scale, 1 + .3 * far];
        const into = opt.even ? 1 : Math.min(1, Math.max(0, topNow / fold)); deep = into * into * (3 - 2 * into);
      }
      // The pointer stirs: points near it are carried along with its movement; held down, it gathers them (eased in and out, ~0.15 s).
      const target = live ? 1 : 0; glow += (target - glow) * (1 - Math.exp(-gap / 220));
      let carry = [0, 0];
      if (live) {
        const now2 = canvas.getBoundingClientRect(), tx = px - now2.left, ty = py - now2.top;
        if (!entered) { entered = true; sx = tx; sy = ty; }
        const follow = 1 - Math.exp(-gap / 80), mx = (tx - sx) * follow, my = (ty - sy) * follow; sx += mx; sy += my;
        const reach = Math.hypot(mx, my) / scale / step, limit = Math.min(1, 4 / Math.max(reach, 1e-6));
        carry = [mx / scale / step * limit * 1.2, -my / scale / step * limit * 1.2];
      }
      const at = screen(sx, sy);
      stir = [at[0], at[1], carry[0], carry[1]];
      down += ((holding && live ? 1 : 0) - down) * (1 - Math.exp(-gap / 150)); if (down < .002) down = 0;
      // It opens briskly, so the matrix has come apart within a few seconds, then settles to its calm pace. The grille is run ahead instead.
      const opening = dust ? Math.max(0, 1 - age / 5200) : 0, pace = (CALM + (.95 - CALM) * opening * opening) * step;
      if (!dust && age === 0) for (let ahead = 0; ahead < 260; ahead += 1) advance(1);
      holdNow = [at[0], at[1], down * GATHER * pace, GATHER_REACH];
      advance(pace); age += gap; draw(now);
      if (!shown) { shown = true; opt.onShow?.(); }
      // Late frames: after the first second, if sixty frames in a row average half as slow again as the screen's own pace, carry fewer points.
      if (age > 1200 && gap < 250) { slow += gap; counted60 += 1; if (counted60 === 60) { if (slow / 60 > late) lighter(); slow = 0; counted60 = 0; } }
      if (running && !lost) frame = requestAnimationFrame(tick);
    };
    const play = on => {
      wanted = on; const next = on && !document.hidden && !lost;
      if (next === running) return;
      running = next; last = 0; slow = 0; counted60 = 0;
      if (running) { size(); frame = requestAnimationFrame(tick); } else { cancelAnimationFrame(frame); frame = 0; }
    };
    document.addEventListener("visibilitychange", () => play(wanted));
    canvas.addEventListener("webglcontextlost", event => { event.preventDefault(); if (!lost) fail("context-lost"); });
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
    window.addEventListener("resize", size, { passive: true });
    size();
    const api = {
      play,
      move(x, y) { px = x; py = y; live = true; },
      leave() { live = false; entered = false; holding = false; },
      // A button or a finger goes down: the grille rings, and both read-outs gather the points towards it until release().
      press(x, y) { const now = canvas.getBoundingClientRect(); rx = x - now.left; ry = y - now.top; pressed = performance.now(); px = x; py = y; live = true; holding = true; },
      release() { holding = false; },
      // Dust only. top: how far the page is scrolled, in CSS pixels; share: the same as a share of the whole way down; turn: the scroll
      // distance over which the dust goes from its place beside the hero text to an even ground behind the page.
      scroll(to, share, turn) { top = to; far = Math.min(1, Math.max(0, share)); fold = Math.max(1, turn); if (!age) topNow = to; },
      ink(r, g, b) { ink = [r, g, b]; },
      // Where the text beside the dust ends, as a share of the canvas width: the dust is kept faint up to there.
      clear(share) { edge = Math.min(.9, Math.max(.2, share)); },
      get points() { return side * side; },
      // For measuring: the time one frame takes (step and draw, the graphics chip made to finish), with the layers or as one flat sheet.
      bench(frames = 60, layers = true) {
        const was = depth, pixel = new Uint8Array(4); depth = layers ? 1 : 0;
        const run = () => { for (let index = 0; index < frames; index += 1) { advance(CALM); draw(performance.now()); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
        run(); const start = performance.now(); run(); const each = (performance.now() - start) / frames;
        depth = was; return +each.toFixed(2);
      }
    };
    canvas.flow = api;
    return api;
  }
  window.sbFlow = { create };
})();
