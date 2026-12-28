// Draws the modelled crew and dinghy from crew.js, and the glass globes that hold the links.
function figures(canvas){
  const gl=canvas.getContext('webgl2');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,`#version 300 es
precision highp float;
layout(location=0) in vec3 at;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 info;      // material and person, open air, work light, projector light
uniform vec3 eye, look, shift, low, high;
uniform vec2 screen;
uniform float zoom, t, level, mirror;
uniform highp int globe;
out vec3 P, N, baked;
out float above;
flat out int kind;
void main(){
  vec3 p=at,n=normal;
  int id=int(info.x+.5);
  kind=id&15;
  baked=info.yzw/255.;
  if(globe==0){
    p=mix(low,high,at);
    // The crew shift their weight a little.
    int who=id>>4;
    if(who>0){
      vec3 hip=vec3(who==1?-.74:.74,.45,.14);
      float k=smoothstep(.0,.6,p.y-hip.y), s=sin(t*(who==1?.8:1.15)+float(who)*2.)*k*.035, c=sin(t*.6+float(who))*k*.03;
      p.xz+=vec2(s,c)*(p.y-hip.y);
    }
    float roll=.012*sin(t*1.1), nod=.009*sin(t*.83+1.);
    p.y+=p.z*roll+p.x*nod+.022*sin(t*1.4);
    p=vec3(.6*p.x-.8*p.z,p.y,.8*p.x+.6*p.z);
    n=vec3(.6*n.x-.8*n.z,n.y,.8*n.x+.6*n.z);
  }else p.x+=.03*sin(t*.5+shift.z)*(1.-p.y*.02);
  above=p.y+shift.y-level;
  p+=shift;
  if(mirror>0.){
    p.y=2.*level-p.y;
    float deep=level-p.y;
    p.x+=(.02+.05*deep)*sin(p.y*9.+t*2.1+p.z*2.);
    p.z+=(.02+.03*deep)*sin(p.y*13.-t*1.7);
  }
  P=p;N=n;
  vec3 v=p-eye, right=normalize(vec3(look.z,0.,-look.x)), up=cross(look,right);
  float depth=dot(v,look);
  gl_Position=vec4(2.*dot(v,right)/(zoom*screen.y),2.*dot(v,up)/zoom,depth-.2,depth);
}`],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 P, N, baked;
in float above;
flat in int kind;
uniform vec3 eye, shift;
uniform vec4 beam;
uniform float house, glow, mirror, level, bright;
uniform highp int globe;
out vec4 color;
const vec3 lamp[5]=vec3[5](vec3(-8.,3.,10.),vec3(7.9,6.25,11.7),vec3(13.,1.,5.),vec3(-10.,2.,-8.),vec3(5.,10.,-10.));
// Colour, then how much each material shines and how sharp that shine is.
const vec3 paint[16]=vec3[16](
  vec3(1.45,.36,.012),vec3(.03,.034,.037),vec3(.98,1.02,1.03),vec3(.03,.16,.46),vec3(.95,.98,.95),vec3(.72,.40,.26),vec3(.03,.13,.17),vec3(1.35,.80,.03),
  vec3(.03,.18,.36),vec3(.045,.047,.045),vec3(.46,.49,.51),vec3(.72,.62,.42),vec3(.25,1.6,1.9),vec3(1.9,2.1,2.2),vec3(.15,.165,.17),vec3(.34,.2,.09));
const vec2 shine[16]=vec2[16](vec2(.34,30.),vec2(.2,18.),vec2(.05,8.),vec2(.05,8.),vec2(.5,20.),vec2(.12,14.),vec2(1.6,220.),vec2(.7,90.),
  vec2(.25,26.),vec2(.25,24.),vec2(1.2,60.),vec2(.03,6.),vec2(0.,1.),vec2(0.,1.),vec2(.12,14.),vec2(.14,16.));
vec3 room(vec3 d){
  // The room as a smooth object sees it: water below, golden wall around, darkness above.
  vec3 c=mix(vec3(.012,.05,.062),vec3(.30,.225,.125),smoothstep(-.25,.06,d.y));
  return mix(c,vec3(.02,.03,.036),smoothstep(.25,.95,d.y));
}
void main(){
  if(mirror>0.&&above<0.)discard;
  vec3 n=normalize(N), v=normalize(eye-P);
  if(mirror>0.)v=normalize(vec3(eye.x,2.*level-eye.y,eye.z)-vec3(P.x,2.*level-P.y,P.z));
  vec3 at=mirror>0.?vec3(P.x,2.*level-P.y,P.z):P;
  if(globe==2){
    // Glass adds a bright rim and the glints of the work lamps.
    float rim=pow(1.-abs(dot(n,v)),2.6);
    vec3 c=vec3(.16,.38,.42)*rim*(.5+bright)+vec3(.012,.035,.04)*(1.+3.*bright);
    vec3 r=reflect(-v,n);
    for(int i=0;i<5;i++)c+=vec3(.8,.95,1.)*exp(-dot(normalize(lamp[i]-at)-r,normalize(lamp[i]-at)-r)*320.)*house*1.3;
    color=vec4(c*(mirror>0.?.3:1.),0.);
    return;
  }
  vec3 base=paint[kind];
  vec2 s=shine[kind];
  float cloth=kind==2?.35:0.;
  // Light that has bounced off the walls and the water.
  vec3 light=(room(n)*1.15+vec3(.13,.145,.155)*(.6+.4*n.y))*baked.x*(.3+.7*house);
  vec3 gleam=room(reflect(-v,n))*baked.x*(.3+.7*house);
  float edge=pow(1.-max(0.,dot(n,v)),4.);
  vec3 spec=vec3(0.);
  for(int i=0;i<5;i++){
    vec3 l=lamp[i]-at;
    float d2=dot(l,l);
    l*=inversesqrt(d2);
    float f=max(0.,(dot(n,l)+cloth)/(1.+cloth)), power=house*46./(14.+d2)*mix(1.,baked.y,.8);
    light+=vec3(.88,.96,1.)*f*power*.62;
    spec+=vec3(.88,.96,1.)*pow(max(0.,dot(reflect(-v,n),l)),s.y)*power*step(0.,dot(n,l));
  }
  light+=vec3(.92,.97,1.)*max(0.,dot(n,vec3(.546,.836,.028)))*baked.y*.62*house;
  if(globe==0)light+=vec3(.62,.70,.76)*(.35+.65*max(0.,dot(n,normalize(vec3(.62,.55,-.5)))))*baked.x*(.42+.25*house);
  // The projector lights the crew from the middle of the boat.
  if(globe==0){
    vec3 l=vec3(2.45,level+.72,11.86)-at;
    float d2=dot(l,l);
    light+=vec3(.10,.72,.92)*glow*(.25+.75*baked.z)*max(0.,dot(n,l)*inversesqrt(d2)*.8+.2)*.62/(.2+d2);
  }
  if(beam.w>0.){vec3 l=normalize(beam.xyz-at);light+=vec3(.06,.42,.54)*beam.w*max(0.,dot(n,l)*.7+.3)*baked.x*.8;}
  vec3 c=base*light+spec*s.x*baked.x+gleam*(s.x*(.35+2.2*edge));
  if(kind==4)c+=base*pow(max(0.,dot(n,v)),3.)*.12*house;
  if(kind==12)c=base*(.35+.75*glow);
  if(kind==13)c=base;
  float far=distance(eye,P);
  c=mix(c,vec3(.044,.114,.151)*(.25+.75*house),1.-exp(-far*.009));
  if(globe==1)c*=exp(-pow(max(0.,at.y-6.)/17.,2.));
  c=1.-exp(-c*1.5);
  c=pow(max(vec3(0.),c),vec3(1.19,1.12,1.055));
  float alpha=1.;
  if(mirror>0.){
    vec3 d=normalize(P-eye);
    alpha=(.05+.95*pow(1.-clamp(-d.y,0.,1.),5.))*.85*exp(-above*.12);
    c*=vec3(.82,.93,1.);
  }else if(above<.0){c=mix(c,vec3(.004,.05,.062),.75);alpha=smoothstep(-.5,0.,above)*.75;}
  color=vec4(c,alpha);
}`]]){
    const part=gl.createShader(type);
    gl.shaderSource(part,source);gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program,part);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const u=Object.fromEntries(['eye','look','shift','low','high','screen','zoom','t','level','mirror','globe','beam','house','glow','bright'].map(k=>[k,gl.getUniformLocation(program,k)]));

  function mesh(points,normals,info,triangles,type,scaled){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    [[points,3,type,scaled],[normals,3,normals.BYTES_PER_ELEMENT===1?gl.BYTE:gl.FLOAT,true],[info,4,gl.UNSIGNED_BYTE,false]].forEach(([data,size,kind,unit],i)=>{
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,kind,unit,0,0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return {vao,count:triangles.length};
  }
  const bytes=Uint8Array.from(atob(CREW.data),c=>c.charCodeAt(0)).buffer, n=CREW.points;
  const crew=mesh(new Uint16Array(bytes.slice(0,n*6)),new Int8Array(bytes,n*6,n*3),new Uint8Array(bytes,n*9,n*4),new Uint16Array(bytes.slice(n*13)),gl.UNSIGNED_SHORT,true);

  // Turn an outline around the vertical axis.
  function lathe(outlines,sides=28){
    const p=[],nn=[],info=[],tri=[];
    for(const [material,line] of outlines){
      const first=p.length/3;
      line.forEach(([r,y],j)=>{
        const a=line[Math.max(0,j-1)],b=line[Math.min(line.length-1,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
        for(let i=0;i<=sides;i++){
          const q=i/sides*Math.PI*2,s=Math.sin(q),c=Math.cos(q);
          p.push(r*s,y,r*c);nn.push(-dy/l*s,dx/l,-dy/l*c);info.push(material,255,255,0);
          if(j&&i){const e=first+j*(sides+1)+i,f=e-sides-1;tri.push(f-1,f,e,f-1,e,e-1)}
        }
      });
    }
    return mesh(new Float32Array(p),new Float32Array(nn),new Uint8Array(info),new Uint16Array(tri),gl.FLOAT,false);
  }
  const G=.46, arc=(a,b,k,r=G)=>Array.from({length:k+1},(_,i)=>{const q=a+(b-a)*i/k;return [r*Math.sin(q),r*Math.cos(q)]});
  const fittings=lathe([
    [10,[[.0,.6],[.03,.6],[.034,.585],[.034,.53],[.085,.515],[.095,.5],[.095,.455],[.0,.44]]],
    [1,[[.006,60],[.014,.7],[.022,.66],[.022,.59]]],
  ]);
  const glass=lathe([[4,arc(.2,Math.PI,26)]],40);

  return ({eye,look,zoom,level,t,house,glow,beam,boat,globes})=>{
    gl.useProgram(program);
    gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.look,look);
    gl.uniform2f(u.screen,canvas.height,canvas.width/canvas.height);
    gl.uniform1f(u.zoom,zoom);gl.uniform1f(u.t,t);gl.uniform1f(u.level,level);
    gl.uniform1f(u.house,house);gl.uniform1f(u.glow,glow);gl.uniform4fv(u.beam,beam);
    gl.uniform3fv(u.low,CREW.low);gl.uniform3fv(u.high,CREW.high);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE);
    const solid=()=>{
      gl.uniform1i(u.globe,0);gl.uniform3f(u.shift,boat[0],level,boat[2]);
      gl.bindVertexArray(crew.vao);gl.drawElements(gl.TRIANGLES,crew.count,gl.UNSIGNED_SHORT,0);
      gl.uniform1i(u.globe,1);gl.bindVertexArray(fittings.vao);
      for(const g of globes){gl.uniform3fv(u.shift,g.at);gl.drawElements(gl.TRIANGLES,fittings.count,gl.UNSIGNED_SHORT,0)}
    };
    // First the reflections in the water, then the objects themselves.
    for(const mirror of [1,0]){
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.mirror,mirror);
      solid();
    }
    gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);
    gl.uniform1i(u.globe,2);gl.bindVertexArray(glass.vao);
    for(const g of globes){gl.uniform1f(u.bright,g.bright);gl.uniform3fv(u.shift,g.at);gl.drawElements(gl.TRIANGLES,glass.count,gl.UNSIGNED_SHORT,0)}
    gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  };
}
