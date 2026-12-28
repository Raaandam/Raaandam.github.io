// Seven objects made of points of light, and the particles that build them.
// They are drawn into the same WebGL context as the tank, in metres, so they keep their true size.
function holograms(canvas){
  const gl=canvas.getContext('webgl2');
  const {sin,cos,PI}=Math;
  const points=[];
  // The same points every visit.
  let seed=7;
  const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  function line(a,b,weight=1){
    const n=Math.ceil(62*Math.hypot(...b.map((v,i)=>v-a[i])));
    for(let j=0;j<=n;j++){
      const k=j/n;
      points.push([...a.map((v,i)=>v+(b[i]-v)*k),weight,random()]);
    }
  }
  function ring(y,r,weight=1,vertical=false){
    const p=a=>vertical?[y,r*cos(a),r*sin(a)]:[r*cos(a),y,r*sin(a)];
    for(let j=0;j<64;j++)line(p(j*PI/32),p((j+1)*PI/32),weight);
  }
  function board(y,w,d,h){
    const corners=[[-w,-d],[w,-d],[w,d],[-w,d]];
    corners.forEach(([x,z],i)=>{
      const [u,v]=corners[(i+1)%4];
      for(const j of [y,y+h])line([x,j,z],[u,j,v]);
      line([x,y,z],[x,y+h,z]);
    });
    for(let j=-w;j<w;j+=.045)line([j,y+h,-d],[j,y+h,d],.25);
  }
  function chair(){
    board(-.06,.49,.46,.1);
    for(const s of [-1,1]){
      for(const z of [-1,1]){
        const h=z<0?1.04:.01;
        for(const dx of [-.045,.045])for(const dz of [-.042,.042]){
          line([s*.475+dx,-1.02,z*.465+dz],[s*.436+dx,h,z*.418+dz]);
        }
      }
      line([s*.46,-.64,.44],[s*.46,-.64,-.44]);
    }
    for(let y=.8;y<1.05;y+=.035)line([-.47,y,-.42],[.47,y,-.42],.75);
    for(let x=-.3;x<.32;x+=.15){
      line([x,.02,-.42],[x,.86,-.42]);line([x+.023,.02,-.42],[x+.023,.86,-.42],.7);
    }
  }
  function muon(){
    line([0,-1.07,0],[0,1.07,0]);
    for(let i=0;i<=14;i++)ring(.8-i*.105,.056*i,i%7===0?1:.32);
    for(let i=0;i<26;i++){
      const a=i*PI/13;
      line([0,.8,0],[.784*cos(a),-.67,.784*sin(a)],.62);
    }
    for(let i=0;i<360;i++){
      const a=i*PI/40;
      points.push([.78*cos(a),-.67+.25*(random()-.5),.78*sin(a),.9,random()]);
    }
  }
  function knight(){
    const shape=[[-.53,-.48],[-.43,-.18],[-.27,.04],[-.06,.22],[-.34,.24],[-.57,.14],[-.73,.31],[-.56,.54],[-.46,.79],[-.26,.84],[-.22,1.07],[-.03,.91],[.22,.82],[.45,.61],[.56,.35],[.57,.06],[.48,-.22],[.49,-.48],[-.53,-.48]];
    for(let i=1;i<shape.length;i++){
      const a=shape[i-1],b=shape[i];
      for(const z of [-.16,.16])line([...a,z],[...b,z]);
      line([...a,-.16],[...a,.16],.72);
      if(i>10)line([...a,.16],[a[0]-.28,a[1]-.12,.165],.46);
    }
    for(const s of [-1,1])for(let i=0;i<60;i++){
      const a=2*i*PI/60;points.push([-.29+.044*cos(a),.64+.044*sin(a),s*.17,1,random()]);
    }
    for(let i=0;i<=14;i++)ring(-.49-i*.03,.52-.09*sin(i*.36),i%3?.36:1);
  }
  function barbell(){
    for(let i=0;i<10;i++){
      const a=i*.2*PI;
      line([-1.1,.053*cos(a),.053*sin(a)],[1.1,.053*cos(a),.053*sin(a)],.72);
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){
      const x=s*(.59+j*.145),r=.49-j*.067;
      for(const k of [0,.048,.105])ring(x+s*k,r,1,true);
      ring(x+s*.105,r-.06,.6,true);
      for(let i=0;i<32;i++){
        const a=i*PI/16;
        line([x,r*cos(a),r*sin(a)],[x+s*.105,r*cos(a),r*sin(a)],.6);
      }
    }
  }
  function book(){
    for(const s of [-1,1]){
      const page=(k,z,j)=>[s*k*.91,.2*sin(k*2.4)-.14+j*.15*k,z];
      for(let j=-2;j<=2;j++){
        for(const z of [-.68,.68]){
          for(let i=0;i<20;i++)line(page(i/20,z,j),page((i+1)/20,z,j));
        }
        line(page(1,-.68,j),page(1,.68,j));
      }
      for(let z=-.55;z<.59;z+=.094){
        for(let i=3;i<17;i++)line(page(i/20,z,2),page((i+1)/20,z,2),.56);
      }
    }
    line([0,-.14,-.68],[0,-.14,.68]);
  }
  // Trace the edge of a flat drawing, front and back, for the two link marks.
  function outline(paint){
    const n=64,cv=document.createElement('canvas');
    cv.width=cv.height=n;
    const c=cv.getContext('2d',{willReadFrequently:true});
    paint(c);
    const px=c.getImageData(0,0,n,n).data;
    const on=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&px[(y*n+x)*4+3]>127;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(!on(x,y))continue;
      const edge=!(on(x-1,y)&&on(x+1,y)&&on(x,y-1)&&on(x,y+1));
      const u=(x+.5)/n*1.7-.85,v=.85-(y+.5)/n*1.7;
      if(edge)for(let k=0;k<3;k++)points.push([u,v,-.02+k*.02,k===1?1:.5,random()]);
      else if(random()<.42)points.push([u,v,0,.3,random()]);
    }
  }
  function github(){
    outline(c=>{c.scale(4,4);c.fill(new Path2D('M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z'))});
  }
  function linkedin(){
    outline(c=>{
      c.scale(64/13,64/13);c.beginPath();c.roundRect(.3,.3,12.4,12.4,1.4);c.fill();
      c.globalCompositeOperation='destination-out';
      c.fillRect(2.2,5.2,1.8,5.6);c.beginPath();c.arc(3.1,3.2,1.1,0,7);c.fill();
      c.fillRect(5.4,5.2,1.7,5.6);c.lineWidth=1.7;c.beginPath();c.moveTo(6.25,10.8);c.lineTo(6.25,8);c.bezierCurveTo(6.25,5.4,9.9,5.4,9.9,8);c.lineTo(9.9,10.8);c.stroke();
    });
  }
  const ranges=[chair,muon,knight,barbell,book,github,linkedin].map(make=>{
    const first=points.length;make();
    return [first,points.length-first];
  });
  // Points along the track of a particle and around its cone of light.
  const spare=points.length;
  for(let i=0;i<2600;i++)points.push([random(),random(),random(),1,random()]);

  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,`#version 300 es
precision highp float;
layout(location=0) in vec3 at;
layout(location=1) in vec2 extra;     // brightness, random number
uniform vec3 eye, look, centre, source, wall;
uniform vec4 turn;                    // spin, lean, roll, metres per unit
uniform vec2 screen;                  // height in pixels, width over height
uniform float zoom, time, spread, gain, level, mirror;
uniform int kind;                     // 0 object, 1 particle track, 2 light cone, 3 particle shower
out vec3 tint;
// Where a ray of the light cone meets the wall. The shader for the tank lights the same circle.
vec3 landing(float turnTo,float slope){
  vec3 axis=normalize(vec3(wall.x,0.,wall.z)), side=vec3(axis.z,0.,-axis.x);
  vec3 from=wall-axis*spread, d=axis+slope*(side*cos(turnTo)+vec3(0.,sin(turnTo),0.));
  float a=dot(d.xz,d.xz), b=dot(from.xz,d.xz);
  return from+d*(sqrt(b*b+a*(16.7*16.7-dot(from.xz,from.xz)))-b)/a;
}
void main(){
  float r=extra.y, glow=extra.x*gain, size=.02+.018*r;
  vec3 p;
  if(kind==0){
    float a=turn.x, b=turn.y, c=turn.z;
    vec3 q=vec3(at.x*cos(a)-at.z*sin(a),at.y,at.x*sin(a)+at.z*cos(a));
    q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));
    glow*=clamp(.62+r*.5+.3*q.z,.1,1.3);
    q.xy=mat2(cos(c),-sin(c),sin(c),cos(c))*q.xy;
    // The object faces the camera, as the old flat holograms did.
    vec3 right=normalize(vec3(look.z,0.,-look.x)), front=vec3(-look.x,0.,-look.z)/max(.001,length(look.xz));
    vec3 home=centre+(right*q.x+vec3(0.,q.y,0.)+front*q.z)*turn.w;
    // Every point leaves a lit sensor and crosses the water to its place.
    float lag=fract(r*7.31), k=clamp((time-lag*.95)/(.75+.5*fract(r*3.7)),0.,1.);
    float s=k*k*(3.-2.*k);
    vec3 start=source;
    if(spread>0.){
      start=landing(fract(r*13.7)*6.2832,.83+.1*fract(r*5.1));
    }
    p=mix(start,home,s);
    float air=s*(1.-s)*4.;
    p+=air*turn.w*.35*vec3(sin(r*91.+time),cos(r*57.+time*.7),sin(r*33.-time));
    glow*=smoothstep(0.,.05,k)*mix(.55,1.,s);
    size*=turn.w>1.?turn.w*.32:turn.w*.6;
    size=max(size,air*.05*min(1.,turn.w));
  }else if(kind==1){
    // A neutrino leaves no light. The particle it knocks loose does.
    float head=clamp(time/.42,0.,1.);
    p=mix(source,centre,at.x*head)+(vec3(at.y,at.z,r)-.5)*.1*turn.w;
    glow*=exp(-max(0.,time-.35)*3.2)*(.35+1.4*smoothstep(.75,1.,at.x));
    size=(.05+.05*r)*min(1.,turn.w*2.);
  }else if(kind==3){
    // Secondary tracks split off the primary path, then branch again.
    float branch=floor(at.y*18.);
    float split=.04+.42*fract(branch*.618);
    float angle=branch*2.4;
    float end=.58+.42*fract(branch*.381+.2);
    float u=at.x*end;
    float fork=floor(at.z*4.);
    float a=angle+fork*1.57;
    vec3 axis=centre-source;
    vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
    vec3 up=normalize(cross(side,axis));
    vec2 offset=vec2(cos(angle),sin(angle))*(u-split)*step(split,u)*(.16+.32*fract(branch*.71));
    offset+=vec2(cos(a),sin(a))*max(0.,u-split-.16)*.23;
    p=source+axis*u+length(axis)*(side*offset.x+up*offset.y);
    p+=vec3(sin(r*91.),cos(r*57.),sin(r*33.))*.05*r*r*r;
    float age=time-u*1.15;
    glow*=step(0.,age)*exp(-age*1.9)*(.25+1.5*r*r)*(.18+.82*smoothstep(.05,.45,u));
    size=.017+.032*r*r;
  }else{
    float k=clamp(time/.5,0.,1.);
    vec3 rim=landing(at.x*6.2832,.85+.06*at.y);
    p=mix(centre,rim,max(0.,k-.16*at.z*at.z));
    glow*=(1.-smoothstep(.85,1.,k))*smoothstep(0.,.08,k)*.8;
    size=.05;
  }
  if(mirror>0.){
    p.y=2.*level-p.y;
    p.x+=.05*sin(p.y*5.+time*2.3)*(1.+.12*(level-p.y));
    vec3 v=normalize(p-eye);
    glow*=(.02+.98*pow(1.-clamp(-v.y,0.,1.),5.))*.85+.035;
  }
  vec3 v=p-eye;
  vec3 right=normalize(vec3(look.z,0.,-look.x)), up=cross(look,right);
  float depth=dot(v,look);
  gl_Position=vec4(2.*dot(v,right)/(zoom*screen.y),2.*dot(v,up)/zoom,depth-.2,depth);
  float px=size*screen.x/(zoom*max(.1,depth));
  gl_PointSize=clamp(px*2.2,1.6,14.);
  glow*=min(1.,px*2.2/1.6);
  tint=mix(vec3(.2,.86,1.),vec3(.8,1.,1.),step(.4,r))*glow;
  if(kind==3)tint=vec3(.08+.25*r,.56+.32*r,1.4)*glow;
}`],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec3 tint;
out vec4 color;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  color=vec4(tint*exp(-d*2.4)*step(d,1.),0.);
}`]]){
    const part=gl.createShader(type);
    gl.shaderSource(part,source);gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(part));
    gl.attachShader(program,part);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const u=Object.fromEntries(['eye','look','centre','source','wall','turn','screen','zoom','time','spread','gain','level','mirror','kind'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const state=gl.createVertexArray();
  gl.bindVertexArray(state);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  gl.bindVertexArray(null);
  const leans=[[-.62,.29,0],[.33,.3,.5],[.33,.14,0],[-.46,.36,-.42],[-.39,.7,0],[0,0,0],[0,0,0]];

  // items: {kind, shape, centre, size, time, source, wall, spread, gain, sway, lean, reflect}
  // spread is the distance from the wall to the event that lit it.
  return (items,{eye,look,zoom,level})=>{
    if(!items.length)return;
    gl.useProgram(program);
    gl.bindVertexArray(state);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.uniform3fv(u.eye,eye);gl.uniform3fv(u.look,look);
    gl.uniform1f(u.zoom,zoom);gl.uniform1f(u.level,level);
    gl.uniform2f(u.screen,canvas.height,canvas.width/canvas.height);
    for(const it of items){
      const kind=it.kind||0,[first,count]=kind?[spare,kind===1?900:2600]:ranges[it.shape];
      const [spin,lean,roll]=kind?[0,0,0]:leans[it.shape];
      gl.uniform1i(u.kind,kind);
      gl.uniform3fv(u.centre,it.centre);
      gl.uniform3fv(u.source,it.source||it.centre);
      gl.uniform3fv(u.wall,it.wall||[0,0,16.9]);
      gl.uniform4f(u.turn,spin+(it.sway||0),it.lean??lean,roll,it.size||1);
      gl.uniform1f(u.time,it.time);
      gl.uniform1f(u.spread,it.spread||0);
      gl.uniform1f(u.gain,it.gain??1);
      gl.uniform1f(u.mirror,0);
      gl.drawArrays(gl.POINTS,first,count);
      if(it.reflect){gl.uniform1f(u.mirror,1);gl.drawArrays(gl.POINTS,first,count)}
    }
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.bindVertexArray(null);
  };
}
