function signals(canvas) {
  const ctx=canvas.getContext('2d');
  const {sin,cos,PI}=Math;
  const points=[];
  function line(a,b,weight=1){
    const n=Math.ceil(62*Math.hypot(...b.map((v,i)=>v-a[i])));
    for(let j=0;j<=n;j++){
      const k=j/n;
      points.push([...a.map((v,i)=>v+(b[i]-v)*k),weight,Math.random()]);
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
      points.push([.78*cos(a),-.67+.25*(Math.random()-.5),.78*sin(a),.9,Math.random()]);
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
      const a=2*i*PI/60;points.push([-.29+.044*cos(a),.64+.044*sin(a),s*.17,1,Math.random()]);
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
  let index;
  function build(i){
    index=i;points.length=0;
    [chair,muon,knight,barbell,book][i]();
  }
  function paint(x,y,size,t,preview=false){
    const dim=Math.round(size*Math.min(2,devicePixelRatio));
    if(canvas.width!==dim)canvas.width=canvas.height=dim;
    if(!preview)Object.assign(canvas.style,{width:size+'px',height:size+'px',left:x+'px',top:y+'px'});
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,dim,dim);
    const bg=ctx.createRadialGradient(dim/2,dim/2,0,dim/2,dim/2,dim*.5);
    bg.addColorStop(0,'#001c27eb');bg.addColorStop(.56,'#001625c7');bg.addColorStop(1,'#00253300');
    if(!preview){ctx.fillStyle=bg;ctx.fillRect(0,0,dim,dim)}
    const a=[-.62,.3,.33,-.46,-.39][index]+sin(t*.7)*.35;
    const b=[.29,.30,.14,.36,.7][index],roll=[0,.5,0,-.42,0][index];
    ctx.translate(dim*.5,dim*.5);
    ctx.rotate(roll);
    const r=dim*.355;
    for(const [u,v,w,k,rand] of points){
      const grow=Math.max(0,1-t*1.7+rand*.36);
      const xx=u*cos(a)-w*sin(a),zz=u*sin(a)+w*cos(a);
      const yy=v*cos(b)-zz*sin(b);
      const h=(.0018+.0022*rand)*dim+(preview?.88:.52);
      ctx.fillStyle=rand>.4?'#e3ffff':'#5af6ff';
      ctx.globalAlpha=Math.min(1,(.55+rand*.6+.27*zz)*k*(1-Math.min(1,grow)));
      ctx.fillRect(xx*r+grow*(rand-.5)*dim,-yy*r+grow*sin(rand*61)*dim,h,h);
    }
    ctx.globalAlpha=1;
  }
  return {build,paint};
}
