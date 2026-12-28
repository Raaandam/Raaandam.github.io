(() => {
  const $ = id => document.getElementById(id);
  const {sin,cos,atan2,hypot,abs,exp,min,max,PI} = Math;
  const TAU=PI*2, radius=16.9, water=-7.4, pitch=.704, LINKS=5;
  const clamp = (n,a,b) => min(b,max(a,n));
  const delta = a => atan2(sin(a),cos(a));
  const small = () => innerWidth<=800 && innerHeight>=innerWidth;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const point = (a,y,r=radius) => [r*sin(a),y,r*cos(a)];
  const seconds = () => performance.now()/1000;

  // Sensor column at the centre of each picture. There are 150 columns around the wall.
  const columns=[134,85,61,36,110,10];
  const signs=[...document.querySelectorAll('#list article')].map((el,i)=>{
    const col=columns[i], row=3, angle=col/150*TAU;
    return {el,art:el.dataset.art,name:el.querySelector('h2').textContent,col,row,angle,point:point(angle,row*pitch),found:false,hit:-99};
  });
  const wall=wallSigns(signs), reveal=new Float32Array(6);
  const tank=$('tank');
  let draw;
  try { draw=detector(tank,wall); } catch (error) { console.warn(error); }
  document.body.classList.toggle('static',!draw);

  let mode='home', active=-1, low=false, freeCam, orbit=0, tilt=0, cam, move, drag, frameId=0, last=0, arrive=false;
  let target=[0,0,0], sent=-10, nextHit=seconds()+1.1, probe=[0,99,0], torch=0, torchGoal=0, house=1, settleTimer, quality=1, pace=.033, checked=0;

  // ---- camera
  function overview(bottom=low){
    const mobile=small(),aspect=innerWidth/innerHeight;
    if(bottom)return {eye:[13,water+1.3,0],yaw:mobile?-.765:-1.22,pitch:mobile?.17:.27,zoom:mobile?1.66:clamp(2.23/aspect,1.1,1.72)};
    return {eye:[15.35,12,0],yaw:mobile?-1.035:-1.35,pitch:mobile?-1.0:-.62,zoom:mobile?2.45:clamp(2.36/aspect,1.12,1.7)};
  }
  function facing(s){
    // Stand where the picture faces the camera squarely while it sits to one side of its text.
    const aspect=innerWidth/innerHeight, links=s===signs[LINKS], mobile=small();
    const zoom=mobile?2.15:clamp((links?2.35:2.05)/aspect,1.02,1.75);
    const shift=mobile?0:Math.atan((links?.17:.2)*zoom*aspect), back=point(s.angle+shift,0,links?25:23.5);
    const eye=[s.point[0]-back[0],low?water+1.5:s.point[1]-1,s.point[2]-back[2]];
    return {eye,yaw:s.angle,pitch:Math.atan((s.point[1]-eye[1])/23)-(mobile?.36:.02),zoom};
  }
  function pose(){
    if(mode==='free'&&freeCam){
      const {eye:[x,y,z],yaw,pitch:p,zoom}=freeCam;
      return {eye:[x*cos(orbit)+z*sin(orbit),y,z*cos(orbit)-x*sin(orbit)],yaw:yaw+orbit,pitch:clamp(p+tilt,-1.49,1.49),zoom};
    }
    return mode==='signal'?facing(signs[active]):overview();
  }
  function fly(duration=1.4){
    const to=pose();
    if(!cam||calm.matches||!draw){cam=to;move=null}
    else move={from:cam,to,time:seconds(),duration};
    wake();
  }
  function between(from,to,s){
    const mix=(a,b)=>a+(b-a)*s;
    // Travel around the axis so long moves follow the wall.
    const [a,b]=[from,to].map(c=>[atan2(c.eye[0],c.eye[2]),hypot(c.eye[0],c.eye[2])]);
    return {eye:point(a[0]+s*delta(b[0]-a[0]),mix(from.eye[1],to.eye[1]),mix(a[1],b[1])),yaw:from.yaw+s*delta(to.yaw-from.yaw),pitch:mix(from.pitch,to.pitch),zoom:mix(from.zoom,to.zoom)};
  }
  function updateCam(t){
    if(!move)return;
    const k=clamp((t-move.time)/move.duration,0,1);
    cam=between(move.from,move.to,k*k*k*(10-15*k+6*k*k));
    if(k===1)move=null;
  }
  function project([x,y,z]){
    x-=cam.eye[0];y-=cam.eye[1];z-=cam.eye[2];
    const a=x*cos(cam.yaw)-z*sin(cam.yaw), b=x*sin(cam.yaw)+z*cos(cam.yaw);
    const h=y*cos(cam.pitch)-b*sin(cam.pitch), depth=y*sin(cam.pitch)+b*cos(cam.pitch);
    const scale=innerHeight/cam.zoom/depth;
    return {x:innerWidth/2+a*scale,y:innerHeight/2-h*scale,depth,scale};
  }
  // Follow a line of sight to the sensors. At the water it bends and carries on to the submerged wall.
  function look(x,y){
    const u=(x-innerWidth/2)*cam.zoom/innerHeight, v=(innerHeight/2-y)*cam.zoom/innerHeight;
    const q=cos(cam.pitch)-v*sin(cam.pitch);
    let d=[u*cos(cam.yaw)+q*sin(cam.yaw),v*cos(cam.pitch)+sin(cam.pitch),q*cos(cam.yaw)-u*sin(cam.yaw)], o=cam.eye;
    const len=hypot(...d);d=d.map(n=>n/len);
    const reach=()=>{
      const a=max(1e-5,d[0]*d[0]+d[2]*d[2]), b=o[0]*d[0]+o[2]*d[2];
      const side=(-b+Math.sqrt(b*b+a*(radius*radius-o[0]*o[0]-o[2]*o[2])))/a;
      // The wall has no roof. It rises out of sight, so only the floor ends a ray early.
      return min(side,d[1]>0?(120-o[1])/max(1e-5,d[1]):(17.9+o[1])/max(1e-5,-d[1]));
    };
    const surface=(o[1]-water)/max(1e-5,-d[1]);
    if(surface<reach()){
      o=o.map((n,i)=>n+surface*d[i]);
      const h=[d[0]/1.333,d[2]/1.333];
      d=[h[0],-Math.sqrt(1-h[0]*h[0]-h[1]*h[1]),h[1]];
    }
    const k=reach();
    return o.map((n,i)=>n+k*d[i]);
  }

  // ---- signals
  const blips=signs.map((s,i)=>{
    const b=document.createElement('button');
    b.onclick=()=>face(i);
    b.innerHTML='<i></i><span></span>';
    $('trace').append(b);
    return b;
  });
  function label(){
    const n=signs.slice(0,LINKS).filter(s=>s.found).length;
    $('count').textContent=n===LINKS?'You found all five':n?n+' of 5 found':'';
    blips.forEach((b,i)=>{
      b.classList.toggle('found',signs[i].found);
      b.setAttribute('aria-label',signs[i].found?signs[i].name:'Turn to an unidentified signal');
      b.lastChild.textContent=signs[i].found?signs[i].name:'';
      b.setAttribute('aria-current',i===active);
    });
  }
  function neutrino(i,t){
    signs[i].hit=t;target=signs[i].point;sent=t;
    if(!calm.matches)blips[i].firstChild.animate([{transform:'scale(1)',opacity:1},{transform:'scale(5)',opacity:0}],{duration:1300,easing:'ease-out'});
  }
  function pickHit(t){
    // Prefer something in view, then the closest one still waiting to be found.
    const seen=i=>{const p=project(signs[i].point);return p.depth>0&&p.x>innerWidth*(mode==='home'&&!small()?.42:.05)&&p.x<innerWidth*.98&&p.y>0&&p.y<innerHeight};
    const cost=i=>(signs[i].found?6:0)+(seen(i)?0:2)+abs(delta(signs[i].angle-cam.yaw))+max(0,20-(t-signs[i].hit))*.2;
    return signs.map((_,i)=>i).sort((a,b)=>cost(a)-cost(b))[0];
  }
  function setMode(next){
    mode=document.body.dataset.mode=next;
    $('intro').inert=mode!=='home';
    if(mode!=='signal'){$('caption').classList.remove('show');$('caption').inert=true;active=-1;arrive=false}
    label();
  }
  function face(i){
    clearTimeout(settleTimer);
    active=(i+signs.length)%signs.length;
    setMode('signal');
    $('caption').classList.remove('show');
    arrive=true;
    neutrino(active,seconds()+.25);
    const away=abs(delta(facing(signs[active]).yaw-(cam?cam.yaw:0)));
    fly(clamp(.9+away*.75,1,2.6));
  }
  function identify(){
    const s=signs[active];
    s.found=true;arrive=false;
    $('caption').replaceChildren(...[...s.el.children].map(n=>n.cloneNode(true)));
    $('caption').inert=false;$('caption').scrollTop=0;
    $('caption').classList.add('show');
    label();
  }
  function home(){
    clearTimeout(settleTimer);
    low=false;orbit=tilt=0;freeCam=null;sent=-10;
    setMode('home');rideLabel();fly();
  }
  function free(){
    if(mode==='free'&&!move&&freeCam)return;
    low=cam.eye[1]-water<4;
    freeCam=cam;orbit=tilt=0;
    setMode('free');rideLabel();
    move=null;cam=pose();wake();
  }
  // When the visitor stops turning with a picture near the middle, the camera comes to rest on it.
  function settle(){
    if(mode!=='free'||drag||move)return;
    const middle=small()?.5:.55;
    const near=signs.map((s,i)=>({i,p:project(s.point)})).filter(({p})=>p.depth>0).map(({i,p})=>({i,off:abs(p.x/innerWidth-middle)})).sort((a,b)=>a.off-b.off)[0];
    if(near&&near.off<.27)face(near.i);
  }
  function rideLabel(){
    $('ride').querySelector('span').textContent=low?'Overhead':'Water level';
    $('ride').classList.toggle('up',low);
  }
  function ride(){
    clearTimeout(settleTimer);
    low=!low;orbit=tilt=0;freeCam=null;sent=-10;
    setMode('free');rideLabel();fly(2.85);
  }
  $('elevation').oninput=e=>{
    const value=e.target.valueAsNumber;
    low=value<10.35;
    if(mode!=='free')setMode('free');
    rideLabel();
    move=null;orbit=tilt=0;
    freeCam=cam=between(overview(true),overview(false),(value-1.3)/18.1);
    wake();
  };

  // ---- drawing
  function overlay(){
    [['github',-8],['linkedin',8]].forEach(([id,off])=>{
      const el=$(id),a=(signs[LINKS].col+off)/150*TAU,p=project(point(a,signs[LINKS].point[1]));
      const lit=reveal[LINKS]>.35&&p.depth>0&&p.x>(mode==='home'&&!small()?innerWidth*.46:0)&&p.x<innerWidth&&p.y>70&&p.y<innerHeight;
      el.classList.toggle('lit',lit);el.inert=!lit;
      if(lit){el.style.width=p.scale*9+'px';el.style.height=p.scale*12+'px';el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%)`}
    });
    const w=$('trace').clientWidth, centre=look(innerWidth*(mode==='signal'&&!small()?.7:.5),innerHeight*.3), here=atan2(centre[0],centre[2]);
    blips.forEach((b,i)=>{b.style.transform=`translateX(${(w/2+delta(signs[i].angle-here)/TAU*w).toFixed(1)}px)`});
    const height=(cam.eye[1]-water).toFixed(1);
    if($('height').textContent!==height+' m'){
      $('pointer').style.top=clamp((19.4-height)/18.1*100,0,100)+'%';
      $('height').textContent=height+' m';
      $('elevation').value=height;
    }
  }
  function wake(){if(!frameId&&!document.hidden)frameId=requestAnimationFrame(frame)}
  function frame(ms){
    frameId=0;
    const t=ms*.001;
    if(document.hidden)return;
    const animated=!calm.matches&&draw;
    if(animated&&!drag&&!move&&t-last<.03){wake();return}
    const dt=min(.1,t-last);
    last=t;
    updateCam(t);
    if(arrive&&!move)identify();
    if(animated&&mode!=='signal'&&!move&&!drag&&t>nextHit){neutrino(pickHit(t),t);nextHit=t+5.5}
    if(mode==='signal'||drag)nextHit=max(nextHit,t+1.6);
    signs.forEach((s,i)=>{
      const since=t-s.hit-.35;
      const rest=calm.matches?.8:i===LINKS&&(s.found||s.hit>0)?.62:s.found?.3:0;
      const goal=mode==='signal'?+(i===active):max(rest,since>0?min(1,since*1.6)*exp(-max(0,since-1.6)*.42):0);
      reveal[i]=calm.matches?goal:reveal[i]+(goal-reveal[i])*(1-exp(-dt*3.4));
    });
    const dark=mode==='signal'?.27:1;
    house=calm.matches?dark:house+(dark-house)*(1-exp(-dt*2.6));
    torch+=((mode==='signal'?0:torchGoal)-torch)*(1-exp(-dt*7));
    // Draw fewer pixels when this computer cannot hold about 27 frames a second.
    if(animated&&t>3){
      pace+=(dt-pace)*.1;
      if(pace>.037&&quality>.4&&t-checked>.6){quality*=.85;checked=t;pace=.033}
    }
    const pixels=(move||drag?1240000:2300000)*quality;
    const ratio=min(devicePixelRatio,Math.sqrt(pixels/(innerWidth*innerHeight)),2);
    if(draw)draw({water,w:Math.round(innerWidth*ratio),h:Math.round(innerHeight*ratio),t:calm.matches?0:t,zoom:cam.zoom,eye:cam.eye,
      dir:point(cam.yaw,sin(cam.pitch),cos(cam.pitch)),target,age:sent<0||calm.matches?-1:t-sent,strength:1,probe,torch,house,reveal});
    if(draw)overlay();
    if(animated||move)wake();
  }

  // ---- input
  $('home').onclick=home;
  $('ride').onclick=ride;
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{$('fullscreen').hidden=true}
  };
  document.addEventListener('fullscreenchange',()=>$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'));
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||!draw)return;
    if(e.key==='Escape')return home();
    if(e.target===$('elevation')||!['ArrowRight','ArrowLeft'].includes(e.key))return;
    const step=e.key==='ArrowRight'?1:-1;
    const here=active>=0?signs[active].angle:cam.yaw;
    const ahead=i=>((signs[i].angle-here)*step%TAU+TAU)%TAU;
    face(signs.map((_,i)=>i).filter(i=>i!==active).sort((a,b)=>ahead(a)-ahead(b))[0]);
  });
  tank.onpointerdown=e=>{
    if(!draw||!e.isPrimary||e.button!==0)return;
    clearTimeout(settleTimer);
    tank.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,moved:false};
  };
  tank.onpointermove=e=>{
    if(!e.isPrimary)return;
    if(e.pointerType==='mouse'&&draw){probe=look(e.clientX,e.clientY);torchGoal=1;wake()}
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&hypot(dx,dy)<5)return;
    if(!drag.moved){free();drag.moved=true;drag.orbit=orbit;drag.tilt=tilt}
    orbit=drag.orbit-dx*1.9/max(innerHeight,innerWidth*.6);
    tilt=clamp(drag.tilt+dy*cam.zoom/innerHeight,-1.49-freeCam.pitch,1.49-freeCam.pitch);
    cam=pose();wake();
  };
  tank.onpointerleave=()=>{torchGoal=0};
  tank.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    const moved=drag.moved;
    drag=null;
    if(moved)settleTimer=setTimeout(settle,240);
    else{
      const boat=project([2.4,water+.46,11.9]);
      if(mode!=='signal'&&boat.depth>0&&hypot(e.clientX-boat.x,e.clientY-boat.y)<boat.scale*1.75)ride();
      else{target=look(e.clientX,e.clientY);sent=seconds()}
    }
    wake();
  };
  tank.onlostpointercapture=()=>{drag=null;wake()};
  tank.onwheel=e=>{
    if(!draw||e.ctrlKey)return;
    e.preventDefault();free();
    orbit+=(e.deltaY+e.deltaX)*(e.deltaMode===1?.03:.0014);
    cam=pose();
    clearTimeout(settleTimer);settleTimer=setTimeout(settle,420);
    wake();
  };
  addEventListener('resize',()=>{
    if(mode==='free'&&freeCam)freeCam.zoom=between(overview(true),overview(false),clamp((freeCam.eye[1]-water-1.3)/18.1,0,1)).zoom;
    quality=1;move=null;cam=pose();wake();
  });
  document.addEventListener('visibilitychange',wake);
  calm.addEventListener('change',wake);
  tank.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;home();document.body.classList.add('static')});
  tank.addEventListener('webglcontextrestored',()=>{draw=detector(tank,wall);document.body.classList.remove('static');wake()});
  home();
})();
