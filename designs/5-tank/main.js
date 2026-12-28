(() => {
  const $ = id => document.getElementById(id);
  const projects = [
    {
      id:"fourth-chair", name:"The Fourth Chair", kind:"First-person mystery", angle:.59, y:6.34,
      text:"Dad has died. You have until Monday to list everything he owned. Why are there four chairs at the table? In this browser game, you step inside old family videos, change what happened and come back to a different house."
    },
    {
      id:"muons", name:"Muons in water", kind:"Particle physics", angle:1.17, y:1.41,
      text:"I used Geant4 to simulate cosmic-ray muons passing through water and track the particles they produced."
    },
    {
      id:"chess", name:"Talficer Chess Club", kind:"Chess training", angle:2.63, y:5.63,
      text:"I built a chess opponent for practicing specific positions. Choose a theme like an isolated pawn, and your opponent steers the game toward it. You get to play out the whole game."
    },
    {
      id:"liftlog", name:"LiftLog", kind:"Android", angle:4.06, y:3.52,
      text:"I built an offline workout journal for Android. You can plan a training cycle, log a set from your home screen and check what you lifted last time. Everything stays on your phone."
    },
    {
      id:"booklog", name:"Booklog", kind:"Android and iOS", angle:5.39, y:7.04,
      text:"I built a reading notebook that keeps your notes beside the page or chapter they belong to. You can pick up a novel where you left off or revisit a question you wrote in the middle of a textbook."
    }
  ];
  const radius=16.9, water=-7.4;
  let low=false, galleryStart=0;
  const {sin,cos,atan2,hypot} = Math;
  const clamp = (n,min,max) => Math.min(max, Math.max(min,n));
  const delta = a => atan2(sin(a),cos(a));
  const small = () => innerWidth<=800 && innerHeight>=innerWidth;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const tank = $('tank');
  let draw;
  try { draw=detector(tank); } catch (error) { console.warn(error); }
  document.body.classList.toggle('static',!draw);
  const sculpture = signals($('signal'));
  const point = (a,y,r=radius) => [r*sin(a),y,r*cos(a)];
  projects.forEach((p,i) => {
    p.point=point(p.angle,p.y);
    const row=document.createElement('button');
    row.className='piece';
    row.innerHTML='<span class="plinth"><canvas aria-hidden="true"></canvas></span><strong>'+p.name+'</strong><small>'+p.kind+'</small>';
    row.onclick=()=>choose(i);
    $('rows').append(row);
    p.button=row;
    p.icon=signals(row.querySelector('canvas'));
    p.icon.build(i);
  });

  let mode,freeCam,active=-1,orbit=0,tilt=0,cam,move,drag,frameId=0,last=0;
  let target=[0,0,0], sent=-10, pending=false, start=0;
  const seconds=()=>performance.now()/1000;
  function overview(bottom=low){
    const mobile=small(),aspect=innerWidth/innerHeight;
    if(bottom)return {
      eye:[13,water+1.3,0],yaw:mobile?-.765:-1.22,
      pitch:mobile?.17:.27,zoom:mobile?1.66:clamp(2.23/aspect,1.1,1.72)
    };
    return {
      eye:[15.35,12,0],yaw:mobile?-1.035:-1.35,
      pitch:mobile?-1.16:-.675,zoom:mobile?2.45:clamp(2.36/aspect,1.12,1.7)
    };
  }
  function pose(){
    const aspect=innerWidth/innerHeight;
    if(mode==='free'&&freeCam){
      const {eye:[x,y,z],yaw,pitch,zoom}=freeCam;
      return {eye:[x*cos(orbit)+z*sin(orbit),y,z*cos(orbit)-x*sin(orbit)],yaw:yaw+orbit,pitch:clamp(pitch+tilt,-1.49,1.49),zoom};
    }
    if(mode==='gallery')return {eye:[7,water+2.4,0],yaw:-1.93,pitch:-.025,zoom:1.36};
    if(mode!=='project')return overview();
    const p=projects[active];
    const eye=point(p.angle+.88,4.15,6.2);
    const x=p.point[0]-eye[0],z=p.point[2]-eye[2];
    const aim=atan2(p.y-eye[1],hypot(x,z));
    const zoom=small()?1.55:clamp(1.68/aspect,.86,1.32);
    const shift=small()?0:Math.atan(.223*zoom*aspect);
    return {eye, yaw:atan2(x,z)-shift,pitch:aim-(small()?.36:.048), zoom};
  }
  function fly(duration=1.15){
    const to=pose();
    if(!cam || calm.matches || !draw){
      cam=to;move=null;
    } else {
      move={from:cam,to,time:seconds(),duration};
    }
    wake();
  }
  function between(from,to,s){
    const mix=(a,b)=>a+(b-a)*s;
    return {eye:to.eye.map((b,i)=>mix(from.eye[i],b)),yaw:from.yaw+s*delta(to.yaw-from.yaw),
      pitch:mix(from.pitch,to.pitch),zoom:mix(from.zoom,to.zoom)};
  }
  function updateCam(t){
    if(!move)return;
    const {from,to,time,duration}=move;
    const k=clamp((t-time)/duration,0,1);
    const s=k*k*k*(10-15*k+6*k*k);
    cam=between(from,to,s);
    if(k===1) move=null;
  }
  function project([x,y,z]){
    x-=cam.eye[0];y-=cam.eye[1];z-=cam.eye[2];
    const a=x*cos(cam.yaw)-z*sin(cam.yaw), b=x*sin(cam.yaw)+z*cos(cam.yaw);
    const h=y*cos(cam.pitch)-b*sin(cam.pitch), depth=y*sin(cam.pitch)+b*cos(cam.pitch);
    const scale=innerHeight/cam.zoom/depth;
    return {x:innerWidth/2+a*scale,y:innerHeight/2-h*scale,depth,scale};
  }
  function pulseAt(x,y){
    const u=(x-innerWidth/2)*cam.zoom/innerHeight;
    const v=(innerHeight/2-y)*cam.zoom/innerHeight;
    const q=cos(cam.pitch)-v*sin(cam.pitch);
    const dx=u*cos(cam.yaw)+q*sin(cam.yaw), dz=q*cos(cam.yaw)-u*sin(cam.yaw);
    const dy=v*cos(cam.pitch)+sin(cam.pitch);
    const [ox,oy,oz]=cam.eye;
    const a=dx*dx+dz*dz, b=ox*dx+oz*dz;
    const wall=(-b+Math.sqrt(b*b+a*(radius*radius-ox*ox-oz*oz)))/Math.max(.00001,a);
    const at=(oy-water)/Math.max(.00001,-dy);
    const roof=wall<at?(17.9-oy)/Math.max(.00001,dy):at+(17.9-water)/-dy;
    const k=Math.min(wall,roof);
    target=[ox+k*dx,water+Math.abs(oy+k*dy-water),oz+k*dz];
    sent=seconds();wake();
  }
  function setMode(next){
    mode=document.body.dataset.mode=next;
    $('intro').hidden=mode!=='home';
    $('project').hidden=mode!=='project';
    $('tips').hidden=mode!=='home';
    $('return').hidden=mode==='home';
    $('copy').hidden=mode==='free'||mode==='gallery';
    $('catalog').hidden=mode!=='gallery';
    $('index').hidden=mode==='gallery';
    $('ride').hidden=!draw||mode==='gallery'||mode==='project';
    $('gauge').hidden=$('ride').hidden;
    rideLabel();
    $('signal').classList.remove('show');
    pending=false;
  }
  function choose(i){
    active=(i+projects.length)%projects.length;
    const p=projects[active];
    setMode('project');
    sent=-10;
    $('title').textContent=p.name;
    $('kind').textContent=p.kind;
    $('story').textContent=p.text;
    $('play').hidden=active!==0;
    $('project').scrollTop=0;
    sculpture.build(active);
    $('signal').classList.remove('show');
    pending=true;
    fly();
    if(!calm.matches) $('project').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1}],{duration:440});
    $('all').focus({preventScroll:true});
  }
  function home(){
    low=false;orbit=tilt=0;active=-1;freeCam=null;sent=-10;
    setMode('home');fly();
  }
  function free(){
    if(mode==='free'&&!move&&freeCam)return;
    low=cam.eye[1]-water<10.35;
    freeCam=cam; orbit=tilt=0;
    setMode('free');
    move=null;cam=pose();
    wake();
  }
  function rideLabel(){
    $('ride').querySelector('span').textContent=low?'Overhead':'Water level';
    $('ride').classList.toggle('up',low);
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
  function ride(){
    low=!low;
    orbit=tilt=0;freeCam=null;sent=-10;
    setMode('free');
    fly(2.85);
  }
  function gallery(){
    galleryStart=seconds();
    setMode('gallery');
    sent=-10;
    fly(1.45);
    projects[Math.max(0,active)].button.focus({preventScroll:true});
  }
  function showPieces(t){
    for(const p of projects){
      const hover=p.button.matches(':hover,:focus-visible');
      const forming=t-galleryStart<1.2;
      if(!p.size)p.size=p.button.firstElementChild.clientWidth;
      if(!forming&&!hover&&p.painted)continue;
      const time=calm.matches||!forming&&!hover?1.2:t-galleryStart;
      p.icon.paint(0,0,p.size,time,true);
      p.painted=!forming&&!hover;
    }
  }
  function wake(){
    if(!frameId && !document.hidden) frameId=requestAnimationFrame(frame);
  }
  function frame(ms){
    frameId=0;
    const t=ms*.001;
    if(document.hidden)return;
    const animated=!calm.matches&&(draw||mode==='project'||mode==='gallery');
    const interval=t-sent<4 || mode==='project' ? .031 : .04;
    if(animated && !drag && !move && t-last<interval){wake();return;}
    last=t;
    updateCam(t);
    if(pending && !move){
      pending=false;start=t;
      target=projects[active].point;sent=t;
      $('signal').classList.add('show');
    }
    const age=calm.matches ? .55 : t-sent;
    const pixels=move||drag ? 1240000 : 2540000;
    const ratio=Math.min(devicePixelRatio, Math.sqrt(pixels/(innerWidth*innerHeight)),2);
    const dir=point(cam.yaw,sin(cam.pitch),cos(cam.pitch));
    if(draw)draw({water,w:Math.round(innerWidth*ratio),h:Math.round(innerHeight*ratio),t:calm.matches?0:t,zoom:cam.zoom,eye:cam.eye,dir,target,age:sent<0?-1:age,strength:1});
    if(mode==='gallery')showPieces(t);
    if(!$('gauge').hidden){
      const height=cam.eye[1]-water;
      const reading=height.toFixed(1);
      if($('height').textContent!==reading+' m'){
        $('pointer').style.top=clamp((19.4-height)/18.1*100,0,100)+'%';
        $('height').textContent=reading+' m';
        $('elevation').value=reading;
      }
    }
    if(mode==='project'&&!pending){
      const {x,y,scale}=project(projects[active].point);
      const sz=Math.min(scale*5.4,innerWidth*(small()?.59:.32),innerHeight*(small()?.255:.52));
      sculpture.paint(x,y,sz,calm.matches?1.6:t-start);
    }
    if(animated || move)wake();
  }

  $('home').onclick=$('return').onclick=home;
  $('ride').onclick=ride;
  $('explore').onclick=$('index').onclick=$('all').onclick=gallery;
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{$('fullscreen').hidden=true;}
  };
  document.addEventListener('fullscreenchange',()=>{
    $('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');
  });
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Escape'){
      if(mode==='project')gallery();
      else home();
      return;
    }
    if(e.target===$('elevation'))return;
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    const step=e.key==='ArrowRight'?1:-1;
    if(mode==='gallery'){
      const i=projects.findIndex(p=>p.button===document.activeElement);
      projects[(i+step+projects.length)%projects.length].button.focus();
    }else choose(active<0?(step===1?0:projects.length-1):active+step);
  });
  tank.onpointerdown=e=>{
    if(!draw||mode==='gallery'||!e.isPrimary||e.button!==0)return;
    tank.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,moved:false};
  };
  tank.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&hypot(dx,dy)<5)return;
    if(!drag.moved){
      free();drag.moved=true;drag.orbit=orbit;drag.tilt=tilt;
    }
    orbit=drag.orbit-dx*(freeCam.zoom<1.2?1.18:2.5)/innerHeight;
    tilt=clamp(drag.tilt+dy*cam.zoom/innerHeight,-1.49-freeCam.pitch,1.49-freeCam.pitch);
    cam=pose();wake();
  };
  tank.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag.moved){
      const boat=project([2.4,water+.46,11.9]);
      if(mode!=='project'&&boat.depth>0&&hypot(e.clientX-boat.x,e.clientY-boat.y)<boat.scale*1.75)ride();
      else pulseAt(e.clientX,e.clientY);
    }
    drag=null;wake();
  };
  tank.onlostpointercapture=()=>{drag=null;wake()};
  tank.onwheel=e=>{
    if(!draw||mode==='gallery'||e.ctrlKey)return;
    e.preventDefault();
    free();
    orbit+=(e.deltaY+e.deltaX)*(e.deltaMode===1?.035:.0021);
    cam=pose();wake();
  };
  addEventListener('resize',()=>{
    if(mode==='free'&&freeCam){
      const view=between(overview(true),overview(false),clamp((freeCam.eye[1]-water-1.3)/18.1,0,1));
      freeCam.zoom=view.zoom;
    }
    move=null;cam=pose();projects.forEach(p=>{p.size=0;p.painted=false});wake();
  });
  document.fonts.ready.then(()=>{projects.forEach(p=>{p.size=0;p.painted=false});wake()});
  document.addEventListener('visibilitychange',wake);
  calm.addEventListener('change',wake);
  tank.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;document.body.classList.add('static');$('gauge').hidden=$('ride').hidden=true;if(mode==='free')home()});
  tank.addEventListener('webglcontextrestored',()=>{draw=detector(tank);document.body.classList.remove('static');$('gauge').hidden=$('ride').hidden=!['home','free'].includes(mode);wake()});
  home();
})();
