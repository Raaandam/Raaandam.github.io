(() => {
  const $ = id => document.getElementById(id);
  const {sin,cos,atan2,hypot,min,max,abs,exp,PI} = Math;
  const radius=16.9, water=-7.4;
  const clamp = (n,a,b) => min(b,max(a,n));
  const delta = a => atan2(sin(a),cos(a));
  const smooth = (a,b,n) => {n=clamp((n-a)/(b-a),0,1);return n*n*(3-2*n)};
  const small = () => innerWidth<=800 && innerHeight>=innerWidth;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const point = (a,y,r=radius) => [r*sin(a),y,r*cos(a)];
  const seconds = () => performance.now()/1000;

  const items=[...document.querySelectorAll('#list article')].map((el,i)=>{
    const tag=document.createElement('button');
    tag.innerHTML='<span></span>';
    const heading=el.querySelector('h2');
    tag.firstChild.textContent=heading.textContent;
    const link=heading.querySelector('a')||el.querySelector('a.primary');
    if(link && !heading.contains(link)){
      const title=document.createElement('a');
      title.href=link.href;
      title.textContent=heading.textContent;
      heading.replaceChildren(title);
    }
    tag.onclick=()=>detect(i);
    return {el,tag,link,shape:i};
  });
  const [github,linkedin]=[...document.querySelectorAll('#list>p a')].map((el,i)=>{
    const tag=el.cloneNode();
    tag.append(Object.assign(document.createElement('span'),{textContent:el.textContent}));
    return {tag,shape:5+i};
  });
  const globes=[items[0],items[2],linkedin,items[4],github,items[1],items[3]];
  const mounts=[[-8,3,10],[7.9,6.25,11.7],[13,1,5],[-10,2,-8],[5,10,-10],[-13,12,1],[1,1,13]];
  const lamps=new Float32Array(mounts.flat());
  globes.forEach((g,i)=>{
    g.at=mounts[i].slice();
    g.home=g.at[1];
  });
  for(const g of globes){
    g.bright=0;
    $('links').append(g.tag);
  }

  const hologramLink=document.createElement('a');
  $('links').append(hologramLink);

  const tank=$('tank');
  let draw,light,bodies;
  function start(){
    try{draw=detector(tank,lamps);light=draw&&holograms(tank);bodies=draw&&figures(tank,lamps)}
    catch(error){console.warn(error);draw=null}
    document.body.classList.toggle('static',!draw);
    $('list').hidden=!!draw;
  }
  start();

  let mode, active=-1, orbit=0, orbitGoal=0, tilt=0, cam, move, drag, frameId=0, last=0, startedAt=0;
  // How high the visitor is, from 0 at the water to 1 overhead. The camera eases towards the goal.
  let rise=0, riseGoal=0, lift=0, liftGoal=0, spin=0;
  let target=[0,0,0], sent=-10, reach=3.36, focusOn=-1, eventAt=-99, told=false, house=1, beam=0;
  let hoist=0, quality=1, pace=.033, checked=0;

  // ---- camera
  function aim(eye,at,zoom,right=0,down=0){
    // Point at something, then move it off centre by a fraction of the screen.
    const x=at[0]-eye[0],z=at[2]-eye[2],aspect=innerWidth/innerHeight;
    return {eye,yaw:atan2(x,z)-Math.atan(right*zoom*aspect),pitch:atan2(at[1]-eye[1],hypot(x,z))-Math.atan(down*zoom),zoom};
  }
  function overview(bottom){
    const mobile=small(),aspect=innerWidth/innerHeight;
    if(bottom)return mobile?{eye:[13,water+1.3,0],yaw:-1.13,pitch:.04,zoom:clamp(1.22/aspect,2,3.1)}
      :{eye:[3.2,water+1.3,-12.6],yaw:-.35,pitch:.25,zoom:clamp(2.66/aspect,1.38,2.1)};
    return {eye:mobile?[15.35,12,0]:[3.8,12,-14.85],yaw:mobile?-1.035:-.26,pitch:mobile?-1.0:-.675,zoom:mobile?2.45:clamp(2.36/aspect,1.12,1.7)};
  }
  const colossus=[4.2,.3,6.2], impact=point(-.12,2.4);
  const muonCentre=[colossus[0],colossus[1]+1.1,colossus[2]];
  const linkSizes=[[8,12],[10,12],[8,12],[13,6],[12,8]];
  const across=()=>aim([13.3-lift*1.5,-3.4+lift*17,-9+lift*1.5],colossus,small()?1.95:clamp(2.35/(innerWidth/innerHeight),1.25,1.75),small()?0:.19,small()?.2:0);
  function pose(){

    if(mode==='event')return across();
    const {eye:[x,y,z],yaw,pitch,zoom}=between(overview(true),overview(false),rise);
    return {eye:[x*cos(orbit)+z*sin(orbit),y,z*cos(orbit)-x*sin(orbit)],yaw:yaw+orbit,pitch:clamp(pitch+tilt,-1.49,1.49),zoom};
  }
  function fly(duration=1.15,sudden=false){
    const to=pose();
    if(!cam||calm.matches||!draw){cam=to;move=null}
    else move={from:cam,to,time:seconds(),duration,sudden};
    wake();
  }
  function between(from,to,s){
    const mix=(a,b)=>a+(b-a)*s;
    return {eye:to.eye.map((b,i)=>mix(from.eye[i],b)),yaw:from.yaw+s*delta(to.yaw-from.yaw),pitch:mix(from.pitch,to.pitch),zoom:mix(from.zoom,to.zoom)};
  }
  function updateCam(t){
    if(!move)return;
    const k=clamp((t-move.time)/move.duration,0,1);
    // A sudden move leaves at full speed and brakes for the rest of the way.
    cam=between(move.from,move.to,move.sudden?smooth(0,.16,k)*(1-(1-k)**3.2):k*k*k*(10-15*k+6*k*k));
    if(k===1)move=null;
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
    const wall=(-b+Math.sqrt(b*b+a*(radius*radius-ox*ox-oz*oz)))/max(.00001,a);
    const at=(oy-water)/max(.00001,-dy);
    const facing=-dy/hypot(dx,dy,dz);
    if(at<wall&&facing>.12){
      // Looking down into the water, the line of sight bends and carries on to the sensors below.
      const n=1.333*hypot(dx,dy,dz), ux=dx/n, uz=dz/n, uy=Math.sqrt(1-ux*ux-uz*uz), px=ox+at*dx, pz=oz+at*dz;
      const c=max(.00001,ux*ux+uz*uz), e=px*ux+pz*uz;
      const s=min((-e+Math.sqrt(e*e+c*(radius*radius-px*px-pz*pz)))/c,(17.9+water)/uy);
      target=[px+s*ux,water-s*uy,pz+s*uz];
    }else{
      const k=min(wall,(120-oy)/max(.00001,dy));
      target=[ox+k*dx,water+abs(oy+k*dy-water),oz+k*dz];
    }
    reach=3.36;sent=seconds();wake();
  }

  // ---- modes
  function setMode(next){
    mode=document.body.dataset.mode=next;
    $('intro').inert=mode!=='home';

    $('project').inert=mode!=='event';
    $('project').classList.remove('show');
    hologramLink.classList.remove('on');
    hologramLink.removeAttribute('href');
    $('back').lastChild.textContent=mode==='event'?'Back to projects':'Home';
  }
  function home(){
    focusOn=active;
    orbit=orbitGoal=tilt=rise=riseGoal=0;active=-1;
    setMode('home');fly(1.5);
  }
  let returnMode='home';
  function back(){
    if(mode!=='event'||returnMode==='home')return home();
    focusOn=active;active=-1;
    setMode('free');fly(1.5);
  }
  function detect(i){
    const again=mode==='event';
    if(!again)returnMode=mode;
    active=(i+5)%5;lift=liftGoal=spin=0;
    setMode('event');
    const {tag,link}=items[active];
    if(link){
      hologramLink.href=link.href;
      hologramLink.setAttribute('aria-label',link.hostname==='github.com'?tag.textContent+' on GitHub':link.textContent);
    }
    eventAt=seconds()+(again?-1:.12);told=false;
    $('project').replaceChildren(...[...items[active].el.children].map(n=>n.cloneNode(true)));
    $('project').scrollTop=0;
    fly(1.75,true);
    $('back').focus({preventScroll:true});
  }
  // Leave the opening view and look around.
  function free(){
    if(mode==='home')setMode('free');
    wake();
  }
  function turn(by){
    if(move)return;
    if(mode==='event'){spin+=by;return wake()}

    orbitGoal+=by;free();
  }
  function climb(by){
    if(move)return;
    if(mode==='event'){liftGoal=clamp(liftGoal+by,0,1);return wake()}
    riseGoal=clamp(riseGoal+by,0,1);free();
  }
  function ride(){
    riseGoal=riseGoal>.5?0:1;tilt=0;free();
  }
  $('elevation').oninput=e=>{riseGoal=(e.target.valueAsNumber-1.3)/18.1;free()};

  // ---- drawing
  function glowing(t){
    const list=[], still=calm.matches;
    const phase=still?1.04:(t-startedAt+.16)%7;
    if(mode==='home'&&phase<3.8){
      const source=small()?[-1,-6.4,5]:[1,-6.8,-3];
      const centre=small()?[2,-2.4,10]:[6.5,-4.7,-2];
      list.push({kind:3,source,centre,time:phase,gain:1.05,reflect:true});
    }
    if(mode==='event'){
      const age=still?99:t-eventAt;
      const vertex=impact.map((n,i)=>i===1?n:n*(1-9/radius));
      if(age>.95&&age<3)list.push({kind:1,source:[vertex[0]*-1.1+3,-4.5,vertex[2]-9],centre:vertex,size:.5,time:age-.95,gain:.8});
      if(age>1.3&&age<2.2)list.push({kind:2,centre:vertex,wall:impact,spread:9,time:age-1.3,gain:1});
      if(age>2)list.push({shape:active,centre:active===1?muonCentre:colossus,size:5.7,wall:impact,spread:9,time:age-2,gain:1.15,lean:[.05,.1,0,.12,.62][active],sway:spin+sin((still?0:t-eventAt)*.45)*.3,reflect:true});
    }
    for(const g of globes)list.push({shape:g.shape,centre:g.at,size:.88,reflect:true,source:g.at,time:99,gain:1.25+.8*g.bright,sway:still?0:sin(t*.5+g.shape*2)*.2});
    return list;
  }
  function overlay(){
    const near=!move&&(mode==='home'||mode==='free');
    const cover=(el,at,wide,tall,visible=near)=>{
      const p=project(at),on=visible&&p.depth>0&&p.x>0&&p.x<innerWidth&&p.y>0&&p.y<innerHeight;
      el.classList.toggle('on',on);el.inert=!on;
      if(on){el.style.width=max(48,p.scale*wide)+'px';el.style.height=max(48,p.scale*tall)+'px';el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%)`}
    };
    globes.forEach(g=>cover(g.tag,g.at,2.65,2.65));
    if(hologramLink.hasAttribute('href')){
      cover(hologramLink,colossus,...linkSizes[active],$('project').classList.contains('show'));
    }
    $('ride').querySelector('span').textContent=riseGoal>.5?'Water level':'Overhead';
    $('ride').classList.toggle('up',riseGoal<=.5);
    if(near&&focusOn>=0){
      items[focusOn].tag.focus({preventScroll:true});
      focusOn=-1;
    }
    const height=(cam.eye[1]-water).toFixed(1);
    if($('height').textContent!==height+' m'){
      $('pointer').style.top=clamp((19.4-height)/18.1*100,0,100)+'%';
      $('height').textContent=height+' m';
      $('elevation').value=height;
    }
  }
  function wake(){
    if(!frameId&&!document.hidden)frameId=requestAnimationFrame(frame);
  }
  function frame(ms){
    frameId=0;
    const t=ms*.001;
    if(document.hidden||!draw)return;
    const still=calm.matches;
    if(!startedAt){startedAt=t;last=t}
    if(!still&&!drag&&!move&&t>startedAt&&t-last<.03){wake();return}
    const dt=min(.1,t-last);
    last=t;
    updateCam(t);
    const ease=still?1:1-exp(-dt*7);
    if(!move){
      rise+=(riseGoal-rise)*ease;lift+=(liftGoal-lift)*ease;orbit+=(orbitGoal-orbit)*ease;
      cam=pose();
    }
    const lit=el=>el.matches(':hover,:focus-visible')?1:0;

    hoist+=((mode==='event'?1:0)-hoist)*(still?1:1-exp(-dt*2.2));
    for(const g of globes){g.bright+=(lit(g.tag)-g.bright)*ease;g.at[1]=g.home+hoist*32}
    const age=t-eventAt;
    if(mode==='event'){
      if(!told&&(still||age>1.38)){told=true;target=impact;reach=9;sent=still?-10:t}
      // More events follow while the visitor reads.
      if(told&&!still&&t-sent>7.5){target=impact;reach=9;sent=t}
      if(still||age>2.8)$('project').classList.add('show');
    }
    const dark=mode==='event'?.52:1, shine=mode==='event'?smooth(2.1,3.4,still?9:age):0;
    house=still?dark:house+(dark-house)*(1-exp(-dt*3.2));
    beam=still?shine:beam+(shine-beam)*(1-exp(-dt*6));
    // Wait until startup settles before adjusting resolution, and ignore single-frame tab hiccups.
    if(!still&&t-startedAt>2.5&&dt<.08){
      pace+=(dt-pace)*.08;
      if(pace>.042&&quality>.6&&t-checked>1.){quality=max(.6,quality*.88);checked=t;pace=.033}
    }
    const pixels=(move||drag?3200000:4600000)*quality;
    const ratio=min(devicePixelRatio,Math.sqrt(pixels/(innerWidth*innerHeight)),2);
    const dir=point(cam.yaw,sin(cam.pitch),cos(cam.pitch));
    draw({water,w:Math.round(innerWidth*ratio),h:Math.round(innerHeight*ratio),t:still?0:t,zoom:cam.zoom,eye:cam.eye,dir,target,
      age:sent<0?-1:still?.55:t-sent,strength:1,house,reach,beam:[...colossus,beam]});
    bodies({eye:cam.eye,look:dir,zoom:cam.zoom,level:water,t:still?0:t,house,beam:[...colossus,beam],globes});
    light(glowing(t),{eye:cam.eye,look:dir,zoom:cam.zoom,level:water});
    overlay();
    if(!still||move)wake();
  }

  // ---- input
  $('home').onclick=home;

  $('ride').onclick=ride;
  $('back').onclick=back;
  let noteTimer;
  // iPhones have no full screen for pages, so they get no button.
  $('fullscreen').hidden=!document.documentElement.requestFullscreen;
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{
      // Embedded previews can refuse. Say so and keep the button.
      $('note').textContent='This window blocks full screen. Try F11, or open the page in its own tab.';
      $('note').classList.add('show');
      clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('note').classList.remove('show'),5000);
    }
  };
  document.addEventListener('fullscreenchange',()=>$('fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'));
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||!draw)return;
    if(e.key==='Escape')return back();
    if(e.target===$('elevation'))return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();return climb(e.key==='ArrowUp'?.13:-.13)}
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    const step=e.key==='ArrowRight'?1:-1;
    const i=globes.findIndex(g=>g.tag===document.activeElement);
    if(mode==='event')detect(active+step);
    else if(i>=0){
      for(let n=1;n<=globes.length;n++){
        const next=globes[(i+step*n+globes.length)%globes.length].tag;
        if(!next.inert){next.focus();break}
      }
    }
    else turn(step*.22);
  });
  for(const type of ['mouseover','mouseout','focusin','focusout'])$('stage').addEventListener(type,wake);
  // A drag may start on a globe. Only a press that stays put counts as a click there.
  const stage=$('stage');
  let dragged=false;
  stage.onpointerdown=e=>{
    dragged=false;
    if(!draw||!e.isPrimary||e.button!==0||!(e.target===tank||e.target.closest('#links')))return;
    drag={x:e.clientX,y:e.clientY,moved:false,wall:e.target===tank};
  };
  stage.addEventListener('click',e=>{if(dragged){dragged=false;e.preventDefault();e.stopPropagation()}},true);
  stage.ondragstart=e=>e.preventDefault();
  stage.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&hypot(dx,dy)<5)return;
    if(!drag.moved){stage.setPointerCapture(e.pointerId);dragged=true;free();Object.assign(drag,{moved:true,orbit,tilt,rise:riseGoal,lift:liftGoal,spin})}
    const turn=dx*2.5/innerHeight, touch=e.pointerType!=='mouse';
    if(mode==='event'){spin=drag.spin-turn;liftGoal=clamp(drag.lift+dy/innerHeight,0,1)}
    else{
      orbit=orbitGoal=drag.orbit-turn;
      // A finger moves you up and down like a page. A mouse tilts the view.
      if(touch)riseGoal=clamp(drag.rise+dy/innerHeight*1.3,0,1);
      else tilt=clamp(drag.tilt+dy*cam.zoom/innerHeight,-1.1,1.1);
    }
    wake();
  };
  stage.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag.moved&&drag.wall){
      pulseAt(e.clientX,e.clientY);
    }
    drag=null;wake();
  };
  // A touch is first held by whatever it started on. Handing it to the stage fires a "lost" event from there, which is not the end of the drag.
  stage.onlostpointercapture=e=>{if(e.target===stage){drag=null;wake()}};
  stage.onpointercancel=()=>{drag=null;wake()};
  $('stage').addEventListener('wheel',e=>{
    if(!draw||e.ctrlKey)return;
    const text=$('project');
    if(text.contains(e.target)&&text.scrollHeight>text.clientHeight+2)return;
    e.preventDefault();
    const scale=e.deltaMode===1?32:1;
    if(e.deltaX)turn(e.deltaX*scale*.0025);
    if(e.deltaY)climb(-e.deltaY*scale*.00105);
  },{passive:false});
  addEventListener('resize',()=>{quality=1;move=null;cam=pose();wake()});
  document.addEventListener('visibilitychange',wake);
  calm.addEventListener('change',wake);
  tank.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;home();document.body.classList.add('static');$('list').hidden=false});
  tank.addEventListener('webglcontextrestored',()=>{start();wake()});
  home();
})();
