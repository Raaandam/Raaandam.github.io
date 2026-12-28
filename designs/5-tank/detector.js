// Rounded tubes and short segments describe the dinghy and its crew in metres.
function inspectionBoat(){
  const parts=[];
  const rubber=1, charcoal=2, suit=3, blue=4, visor=5, steel=6, rope=7;
  function tube(a,b,r,m){parts.push(...a,r,...b,m)}
  function ball([x,y,z],r,m){tube([x,y,z],[x,y+.001,z],r,m)}
  for(const side of [-1,1]){
    const z=side*.66;
    tube([-1.12,.17,z],[1.12,.17,z],.222,rubber);
    tube([-1.12,.17,z*1.33],[1.12,.17,z*1.33],.021,charcoal);
    for(const x of [-1.08,-.38,.38,1.08]){
      ball([x,.386,z],.05,charcoal);
      tube([x,.36,z],[x,.29,z+side*.19],.026,charcoal);
      if(x<1)tube([x,.405,z],[x+.71,.405,z],.014,rope);
    }
    tube([side*1.57,.22,-.24],[side*1.57,.22,.24],.222,rubber);
    for(const sign of [-1,1]){
      tube([side*1.12,.17,sign*.66],[side*1.57,.22,sign*.24],.222,rubber);
      tube([side*1.15,.18,sign*.87],[side*1.78,.23,sign*.27],.018,charcoal);
    }
    tube([side*.63,.25,-.58],[side*.63,.25,.58],.095,steel);
  }
  for(let i=-2;i<=2;i++)tube([-1.3,.08,i*.2],[1.3,.08,i*.2],.128,charcoal);
  for(let i=-1;i<=1;i++)tube([-.18,.3,i*.104],[.14,.3,i*.104],.094,steel);
  tube([-.12,.398,0],[.12,.398,0],.032,charcoal);
  for(const side of [-1,1]){
    const x=side*.68;
    const leaning=side===1;
    const front=leaning?.23:-.1;
    const h=leaning?.94:1.01;
    const dx=leaning?.12:.06;
    tube([x,.46,0],[x+dx,h,front],.193,suit);
    tube([x+.04,.62,front*.5],[x+dx,h-.07,front],.213,blue);
    for(const s of [-1,1]){
      const hip=[x+s*.103,.44,0],knee=[x+s*.128,.435,-.29];
      tube(hip,knee,.112,suit);
      tube(knee,[knee[0],.215,-.31],.087,suit);
      const shoulder=[x+dx+s*.178,h,front];
      const elbow=[shoulder[0]+.065,h-.215,front-.1];
      const hand=[x+(leaning?.35:-.24)+s*.11,h-.305,leaning?-.21:-.345];
      tube(shoulder,elbow,.084,suit);tube(elbow,hand,.072,suit);
      ball(hand,.065,blue);
    }
    const head=[x+dx,h+.19,front-.078];
    tube([x+dx,h+.08,front],head,.151,suit);
    ball([head[0]+side*.065,head[1]-.024,head[2]-.08],.097,visor);
    tube([head[0]-.09,h+.29,head[2]-.06],[head[0]+.12,h+.29,head[2]-.06],.085,suit);
    tube([x+dx-.15,h+.028,front],[x+dx+.15,h+.028,front],.105,suit);
  }
  tube([.72,.8,-.04],[1.46,-.09,-1.62],.019,steel);
  tube([1.29,.12,-1.22],[1.45,-.08,-1.58],.065,blue);
  return new Float32Array(parts);
}

function detector(canvas,wall) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false});
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const part = gl.createShader(type);
    gl.shaderSource(part, source);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
  }
  shader(gl.VERTEX_SHADER, `#version 300 es
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(p * 2. - 1., 0., 1.);
    }`);
  shader(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;
out vec4 color;
uniform vec2 resolution;
uniform vec3 eye, direction;
uniform float t, zoom, age, strength;
uniform vec3 target;
uniform highp sampler2D boat;
uniform int count;
uniform float level;
uniform highp sampler2D signs;   // one texel per wall sensor: brightness, signal number
uniform float reveal[6];         // how far each signal has formed
uniform vec3 probe;              // where the visitor's torch meets the wall
uniform float torch, house;      // torch strength, work light strength
const vec2 mooring=vec2(2.4,11.9);
const float R = 16.9, H = 17.9, TOP = 120., PI = 3.14159265;
const float pitch = .704, da = 6.28318531/150.;
const vec3 cyan = vec3(.04,.8,1.2);
const vec3 lamp[5] = vec3[5](
  vec3(-8.,3.,10.), vec3(7.9,6.25,11.7), vec3(13.,1.,5.),
  vec3(-10.,2.,-8.), vec3(5.,10.,-10.));
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 a = fract(p.xyx*vec3(.1031,.1030,.0973));
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
  vec2 a = floor(p), b = fract(p);
  b = b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
             mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float distWall(vec3 o,vec3 d,float r){
  float b = dot(o.xz,d.xz), a = max(.00001,dot(d.xz,d.xz));
  return (sqrt(max(0.,b*b+a*(r*r-dot(o.xz,o.xz))))-b)/a;
}
// The wall has a floor but no roof. It rises until the light gives out.
float cap(vec3 o,vec3 d,float h){
  return d.y>0. ? (TOP-o.y)/max(.00001,d.y) : (h+o.y)/max(.00001,-d.y);
}
float lit(float y){return exp(-sq(max(0.,y-6.)/17.));}
vec2 grid(vec3 p, bool roof){
  return roof ? p.xz/pitch : vec2(atan(p.x,p.z)/da,p.y/pitch);
}
vec3 center(vec2 id,bool roof,float side){
  return roof ? vec3(id.x*pitch,side*H,id.y*pitch)
              : vec3(R*sin(id.x*da),id.y*pitch,R*cos(id.x*da));
}
float lights(vec3 c,vec3 n){
  float e = .0;
  for(int i=0;i<5;i++){
    vec3 v = lamp[i]-c;
    float r2 = dot(v,v);
    e += (max(dot(v,n)*inversesqrt(r2),.0)+.18)*55./(8.+r2);
  }
  vec3 near=c-probe;
  return e*house+torch*1.5*exp(-dot(near,near)*.07);
}
// Sensors fire one by one until the picture stored in the wall is complete.
float sign_(vec2 cell,vec3 at){
  int row=int(cell.y)+25;
  if(row<0||row>50)return 0.;
  vec2 s=texelFetch(signs,ivec2(int(mod(cell.x+300.,150.)),row),0).rg;
  if(s.r<.02)return 0.;
  int id=int(s.g*255./40.+.5);
  vec3 near=at-probe;
  float form=max(reveal[id],torch*.8*exp(-dot(near,near)*.055));
  float order=hash(cell+7.)*.68;
  return s.r*smoothstep(order,order+.3,form)*(.68+.32*hash(cell+3.))*(.93+.07*sin(t*(1.6+order*3.)+order*40.));
}
float pulse(vec3 c){
  if(age<0. || age>6. || strength<.01) return 0.;
  // Project the Cherenkov cone onto the curved wall, then slow down the arrival times.
  vec3 axis = target.y< -17.88 ? vec3(0.,-1.,0.) : normalize(vec3(target.x,0.,target.z));
  vec3 path = c-target+3.36*axis;
  float along = dot(path,axis);
  if(along<=0.)return 0.;
  float r = length(path-along*axis);
  float k = age-length(path)*.033;
  float scatter = hash(floor(c.xz*1.4)+floor(c.y*1.4));
  float band = (r-along*.88+.58*(scatter-.5))*1.9;
  return step(0.,k)*smoothstep(0.,.12,k)*exp(-max(k-.2,0.)*1.3)*
      (.5+scatter)*(exp(-band*band)*2.6+.6*exp(-sq((r-4.6*k)*1.8)))*strength;
}
vec3 reflected(vec3 p,vec3 d,float blur){
  float w = distWall(p,d,R), h = cap(p,d,H);
  vec3 q = p+d*min(w,h);
  vec2 g = fract(grid(q,h<w)+.5)-.5;
  float dots = 1.-smoothstep(.2,.365,length(g));
  float top = smoothstep(-.08,.03,d.y);
  vec3 col = mix(vec3(.045,.08,.089),vec3(.095,.088,.074),top);
  col += mix(dots,.35,blur)*vec3(.40,.299,.163)*(.13+.87*top);
  col += vec3(.18,.36,.51)*exp(-abs(d.y+.065)*14.);
  for(int i=0;i<5;i++){
    vec3 l = normalize(lamp[i]-p);
    float k = dot(l-d,l-d);
    col += vec3(.9,.99,1.)*(.005/(k+.003)+2.3*exp(-k/(.0009+.011*blur)));
  }
  return col*house*(.12+.88*lit(q.y));
}
// Each tube has an outer acrylic dome, a recessed photocathode and a mounting flange.
vec3 tubes(vec3 o,vec3 d,out float depth){
  float w = distWall(o,d,R), h = cap(o,d,H);
  depth = min(w,h);
  bool roof = h<w;
  if(roof && d.y>0.) return vec3(.0012,.0026,.0036);
  vec3 p = o+depth*d;
  float side = sign(p.y);
  vec2 uv = grid(p,roof);
  vec2 id = floor(uv+.5);
  vec3 c = center(id,roof,side);
  vec3 n = roof ? vec3(0,-side,0) : -vec3(c.x,0,c.z)/R;
  float e = lights(c,n);
  float px = clamp(depth*zoom/resolution.y,.0001,.12);
  vec2 f = (uv-id)*pitch;
  float rad = length(f);
  float film = noise(uv*vec2(18.,3.)+.65*noise(uv*8.));
  vec3 col = vec3(.028,.035,.04)*(.4+film*film*2.)*sqrt(e);
  vec2 seams = abs(fract((uv+.5)/vec2(3.,4.))-.5);
  col += vec3(.105,.096,.078)*smoothstep(.488,.499,max(seams.x,seams.y))*e;
  float a = atan(f.y,f.x);
  float bolts = length(vec2(rad-.310, .31*asin(sin(6.*a))/6.));
  if(rad<.32) col = vec3(.056,.049,.038)*e;
  if(abs(rad-.30)<.008 || bolts<.011) col = vec3(.38,.36,.32)*e;
  if(abs(rad-.288)<.007) col = vec3(.008);
  float best = 1e4;
  vec3 normal = n;
  vec3 hit = c;
  vec2 hitCell = id;
  // Test successive rows along the ray so that near domes occlude distant ones.
  float nearD = min(distWall(o,d,R-.286),cap(o,d,H-.286));
  for(int j=0;j<3;j++){
    vec3 x = mix(o+nearD*d,p,float(j)*.5);
    vec2 cell = floor(grid(x,roof)+.5);
    vec3 b = center(cell,roof,side);
    vec3 axis = roof ? n : -vec3(b.x,0,b.z)/R;
    vec3 v = b-o;
    float along = dot(v,d);
    vec3 off = v-d*along;
    float disc = .284*.284-dot(off,off);
    float k = along-sqrt(max(0.,disc));
    if(disc>0. && k<best && k<depth+.008 && b.y>=-H && dot(b.xz,b.xz)<R*R+.05){
      best = k;
      hit = b;
      hitCell = cell;
      n = axis;
      normal = normalize(d*k-v);
    }
  }
  if(best<1e4){
    depth = best;
    vec3 x = o+d*best;
    float random = hash(hit.xz+hit.y);
    float cosV = max(.0,dot(-d,normal));
    float z = max(0.,dot(normal,n));
    vec3 up = roof ? vec3(1,0,0) : vec3(0,1,0);
    vec3 right = cross(up,n);
    vec2 q = vec2(dot(normal,right),dot(normal,up));
    vec3 r = reflect(d,normal);
    float blur = smoothstep(.002,.035,px);
    vec3 env = reflected(x,r,blur);
    e = lights(hit,n);
    float gain = sqrt(e)*(.37+.85*random);
    float fresnel = pow(1.-cosV,3.);
    float band = smoothstep(.08,.28,z);
    float bowl = length(q+vec2(.06,-.14)+.38*vec2(dot(d,right),dot(d,up)));
    float sheen = .38 + .45*cos(7.8*bowl-2.1);
    float copper = smoothstep(.42,.67,random)*.16;
    vec3 gold = vec3(1.,.535-copper,.122-.42*copper);
    vec3 base = gold*(.115+.54*sheen+.18*q.y)*gain;
    base += vec3(1.,.74,.26)*(.42+.58*random)*exp(-sq((z-.64)/.13))*gain;
    base *= .24+.76*smoothstep(.14,.22,bowl);
    base *= .24+.76*smoothstep(.09,.35,cosV);
    base *= .12+.88*band;
    base += vec3(.95,.67,.3)*gain*.6*exp(-sq((z-.31)/.045));
    vec3 refl = env*(.26+fresnel*1.16);
    float glints = 0.;
    for(int i=0;i<5;i++){
      vec3 v = lamp[i]-x;
      vec3 l = normalize(v);
      vec3 diff = l-r;
      float u = dot(diff,up), m = dot(diff,diff);
      float s = .002+px*.38;
      glints += (1.6*exp(-(m+3.*u*u)/s)+.45*exp(-m/(s*9.)))*min(1.,100./dot(v,v));
    }
    col = base*(1.-fresnel*.77)+refl+vec3(.79,.95,1.)*glints*1.65*house;
    col += vec3(.29,.36,.38)*smoothstep(.82,1.,fresnel)*house;
    col += vec3(.38,.39,.35)*exp(-sq((z-.18)/(.029+px)))*gain;
    col *= 1.-.36*exp(-sq((z-.255)/(.023+px)));
    col += vec3(.07,.14,.18)*exp(-sq((z-.38)/.05))*house;
    float flash = pulse(hit)+(roof?0.:sign_(hitCell,hit)*1.25);
    col = mix(col,cyan*(.6+.55*z)+vec3(.62)*z*z,clamp(flash,0.,1.))+flash*cyan*.42;
  }
  col += (pulse(p)+(roof?0.:sign_(id,c)*.55))*cyan*.26;
  float fog = 1.-exp(-depth*.009);
  float high = lit(o.y+depth*d.y);
  return mix(col*high,vec3(.044,.114,.151)*(.25+.75*house)*(.03+.97*high),fog);
}
vec3 hanging(vec3 o,vec3 d,float depth,vec3 col){
  for(int i=0;i<5;i++){
    vec3 v = lamp[i]-o;
    float along = dot(v,d);
    if(along<0.) continue;
    // With the work lights down, a lamp close to the camera would cover the text.
    float seen = smoothstep(9.,14.,along+14.*smoothstep(.35,.9,house));
    vec3 behind = col;
    vec3 dif = v-along*d;
    float rad = length(dif);
    float wireT = dot(v.xz,d.xz)/max(.0001,dot(d.xz,d.xz));
    float y = o.y+wireT*d.y-lamp[i].y;
    float wire = length(v.xz-wireT*d.xz);
    float aa = max(.002,wireT*zoom/resolution.y);
    if(y>0. && wireT<depth && wireT>0.){
      col = mix(col,vec3(.026,.035,.04),(1.-smoothstep(.01,.016+aa,wire))*lit(o.y+wireT*d.y));
      if(wire<.075 && y<.58) col = vec3(.17,.18,.19);
      if(wire<.22 && y<.23) col=vec3(.09,.11,.13);
    }
    float u = dif.y;
    vec3 light = vec3(.76,.918,1.)*house;
    if(rad<.31 && abs(u)<.15) col = light*3.;
    col += light*(1.02*exp(-rad*2.)+.46*exp(-rad*.56)+.078*exp(-rad*.15));
    col += light*.47*exp(-abs(u)*18.-rad*.48);
    col = mix(behind,col,seen);
  }
  return col;
}
vec3 scene(vec3 o,vec3 d){
  float depth;
  vec3 col = tubes(o,d,depth);
  return hanging(o,d,depth,col);
}
// Intersect a ray with the launch in its own frame. Reflections use the same geometry.
bool launch(vec3 origin,vec3 ray,out vec3 color){
  vec3 o=origin-vec3(mooring.x,level+.022*sin(t*1.4),mooring.y);
  float depth=-dot(o,ray);
  if(depth< -2.2 || length(o+depth*ray)>2.24)return false;
  mat2 basis=mat2(.6,-.8,.8,.6);
  o.xz=basis*o.xz;
  vec3 d=ray;
  d.xz=basis*d.xz;
  float best=1e3;
  vec3 N=vec3(0.);
  int material=0;
  for(int i=0;i<count;i++){
    vec4 p=texelFetch(boat,ivec2(0,i),0), q=texelFetch(boat,ivec2(1,i),0);
    vec3 ba=q.xyz-p.xyz,oa=o-p.xyz;
    float L=length(ba);
    ba/=L;
    float u=dot(d,ba),v=dot(oa,ba),w=dot(d,oa);
    float a=max(.000001,1.-u*u),b=w-u*v,c=dot(oa,oa)-v*v-p.w*p.w;
    float disc=b*b-a*c;
    if(disc<0.)continue;
    float k=(-b-sqrt(disc))/a;
    float h=v+k*u;
    if(h<0. || h>L){
      h=clamp(h,0.,L);
      vec3 end=oa-ba*h;
      float along=dot(end,d);
      float det=p.w*p.w-dot(end-d*along,end-d*along);
      if(det<0.)continue;
      k=-along-sqrt(det);
    }
    if(k<best && k>0. && origin.y+ray.y*k>level-.005){
      best=k;N=normalize(oa+d*k-ba*h);material=int(q.w);
    }
  }
  if(material==0)return false;
  vec3 hit=o+d*best;
  vec3 pigment=vec3(1.98,.53,.009);
  if(material==2)pigment=vec3(.012,.021,.023);
  if(material==3)pigment=vec3(1.26,1.39,1.44);
  if(material==4)pigment=vec3(.026,.19,.39);
  if(material==5)pigment=vec3(.12,.06,.035);
  if(material==6)pigment=vec3(.28,.34,.37);
  if(material==7)pigment=vec3(.97,.8,.52);
  vec3 key=normalize(vec3(.12,1.,-.56));
  float shade=.33+.82*max(0.,dot(N,key))+.19*max(0.,N.z);
  if(hit.y<.4)shade*=.6+.4*smoothstep(.04,.4,hit.y);
  float gloss=pow(max(0.,dot(reflect(d,N),key)),28.);
  color=pigment*shade+vec3(.85,.95,1.)*gloss*.5+vec3(.018,.041,.053);
  color*=.16+.84*house;
  return true;
}
vec2 ripples(vec2 p,float dist){
  vec2 drift = vec2(.53,-.34)*t;
  float k = 1.-smoothstep(8.,36.,dist);
  vec2 a = p*vec2(1.32,2.45);
  float s = noise(a+drift)+noise(a*2.1-drift)*.6;
  float b = noise(a.yx*2.3+drift*.7)+noise(a*4.2+drift)*.5;
  vec2 fine = vec2(noise(a*8.-drift),noise(a.yx*16.+drift));
  return (vec2(s-.8,b-.75)+k*k*(fine-.5)*.17)*.019;
}
void main(){
  vec2 uv = (gl_FragCoord.xy-.5*resolution)/resolution.y*zoom;
  vec3 right = normalize(cross(vec3(0,1,0),direction));
  vec3 up = cross(direction,right);
  vec3 d = normalize(direction+uv.x*right+uv.y*up);
  float water = (eye.y-level)/max(.00001,-d.y);
  vec3 col;
  if(water<distWall(eye,d,R)){
    vec3 p = eye+water*d;
    vec2 wave = ripples(p.xz,water);
    vec3 normal = normalize(vec3(wave.x,1.,wave.y));
    vec3 r = reflect(d,normal);
    // Fresnel: water returns 2% of light from straight above and nearly all of it at a glance.
    float facing = clamp(-dot(normal,d),0.,1.);
    float F = .02+.98*pow(1.-facing,5.);
    float wake=length((p.xz-mooring)*vec2(1.,.89));
    vec3 reflection = hanging(p,r,1e3,vec3(.012,.022,.028)*house);
    float detail = smoothstep(.032,.06,F);
    if(detail>0. || wake<4.){
      vec3 mirror;
      if(!launch(p,r,mirror))mirror=detail>0.?scene(p,r):reflection;
      reflection=mix(reflection,mirror,wake<4.?1.:detail);
    }
    // The rest enters the water, bends, and reaches the sensors below.
    vec3 b = refract(d,normal,1./1.333);
    float path;
    vec3 below = tubes(p,b,path);
    vec3 floor_ = p+b*path;
    float caustic = noise(floor_.xz*.9+floor_.y*.7+t*.22)*noise(floor_.zx*1.3-floor_.y*.5-t*.17);
    below *= 1.5+2.2*caustic;
    below *= exp(-path*vec3(.17,.034,.02));
    below += vec3(.004,.034,.05)*(1.-exp(-path*.11))*(.2+.8*house);
    below *= .3+.7*smoothstep(.5,1.9,wake);
    float ring = exp(-abs(wake-1.5))*max(0.,sin(23.*wake-t*2.8+wave.x*98.));
    col = mix(below,reflection*vec3(.88,.96,1.),F)+vec3(.02,.05,.07)*ring*house;
  }else col = scene(eye,d);
  vec3 craft;
  if(launch(eye,d,craft))col=craft;
  vec2 v = gl_FragCoord.xy/resolution-.5;
  col *= 1.04-.72*dot(v,v);
  col = 1.-exp(-col*1.5);
  col = pow(max(vec3(.0),col),vec3(1.19,1.12,1.055));
  col += (hash(gl_FragCoord.xy)-.5)*.026;
  color = vec4(col,1.);
}`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u = Object.fromEntries(['resolution','t','zoom','eye','direction','target','age','strength','probe','torch','house','reveal'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const parts=inspectionBoat();
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,2,parts.length/8,0,gl.RGBA,gl.FLOAT,parts);
  gl.uniform1i(gl.getUniformLocation(program,'count'),parts.length/8);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,150,51,0,gl.RG,gl.UNSIGNED_BYTE,wall);
  gl.uniform1i(gl.getUniformLocation(program,'signs'),1);
  const level=gl.getUniformLocation(program,'level');
  return ({w,h,t,zoom,eye,dir,target,age,strength,water,probe,torch,house,reveal})=>{
    gl.uniform3fv(u.probe,probe);
    gl.uniform1f(u.torch,torch);
    gl.uniform1f(u.house,house);
    gl.uniform1fv(u.reveal,reveal);
    gl.uniform1f(level,water);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width=w; canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.uniform2f(u.resolution,w,h);
    gl.uniform1f(u.t,t);
    gl.uniform1f(u.zoom,zoom);
    gl.uniform3fv(u.eye,eye);
    gl.uniform3fv(u.direction,dir);
    gl.uniform3fv(u.target,target);
    gl.uniform1f(u.age,age);
    gl.uniform1f(u.strength,strength);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
