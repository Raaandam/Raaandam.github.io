(() => {
  const $ = id => document.getElementById(id);
  const {sin,cos,atan2,hypot,min,max,abs,exp,PI} = Math;
  const radius=16.9, water=-7.4, boat=[2.4,water,11.9];
  const clamp = (n,a,b) => min(b,max(a,n));
  const delta = a => atan2(sin(a),cos(a));
  const smooth = (a,b,n) => {n=clamp((n-a)/(b-a),0,1);return n*n*(3-2*n)};
  const small = () => innerWidth<=800 && innerHeight>=innerWidth;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const point = (a,y,r=radius) => [r*sin(a),y,r*cos(a)];
  const seconds = () => performance.now()/1000;

  // The last two items are the GitHub and LinkedIn links.
  const items=[...document.querySelectorAll('#list article'),...document.querySelectorAll('#list>p a')].map((el,i)=>{
    const link=i>4, tag=document.createElement(link?'a':'button');
    tag.innerHTML='<span></span>';
    tag.firstChild.textContent=link?el.textContent:el.querySelector('h2').textContent;
    if(link){tag.href=el.href;tag.target='_blank';tag.rel='noopener'}
    else tag.onclick=()=>detect(i);
    $('menu').append(tag);
    return {el,tag,link,glow:0};
  });

  const tank=$('tank');
  let draw,light;
  function start(){
    try{draw=detector(tank);light=draw&&holograms(tank)}
    catch(error){console.warn(error);draw=null}
    document.body.classList.toggle('static',!draw);
    $('list').hidden=!!draw;
  }
  start();

  let mode, active=-1, low=false, freeCam, orbit=0, tilt=0, cam, move, drag, frameId=0, last=0;
  let target=[0,0,0], sent=-10, reach=3.36, menuAt=0, focusOn=-1, eventAt=-99, told=false, house=1, beam=0;
  let quality=1, pace=.033, checked=0;

  // ---- camera
  function aim(eye,at,zoom,right=0,down=0){
    // Point at something, then move it off centre by a fraction of the screen.
    const x=at[0]-eye[0],z=at[2]-eye[2],aspect=innerWidth/innerHeight;
    return {eye,yaw:atan2(x,z)-Math.atan(right*zoom*aspect),pitch:atan2(at[1]-eye[1],hypot(x,z))-Math.atan(down*zoom),zoom};
  }
  function overview(bottom=low){
    const mobile=small(),aspect=innerWidth/innerHeight;
    if(bottom)return {eye:[13,water+1.3,0],yaw:mobile?-.765:-1.22,pitch:mobile?.17:.27,zoom:mobile?1.66:clamp(2.23/aspect,1.1,1.72)};
    return {eye:[15.35,12,0],yaw:mobile?-1.035:-1.35,pitch:mobile?-1.16:-.675,zoom:mobile?2.45:clamp(2.36/aspect,1.12,1.7)};
  }
  // A few metres from the crew, low over the water.
  const beside=()=>aim([10.1,-5.3,2.9],[boat[0],small()?-3:-3.7,boat[2]],small()?1.75:clamp(1.8/(innerWidth/innerHeight),1.05,1.4));
  // Across the tank, as far from the crew as the wall allows.
  const colossus=[4.2,.3,6.2], impact=point(-.12,2.4);
  const across=()=>aim([13.3,-3.4,-9],colossus,small()?1.95:clamp(2.35/(innerWidth/innerHeight),1.25,1.75),small()?0:.19,small()?.2:0);
  function pose(){
    if(mode==='free'&&freeCam){
      const {eye:[x,y,z],yaw,pitch,zoom}=freeCam;
      return {eye:[x*cos(orbit)+z*sin(orbit),y,z*cos(orbit)-x*sin(orbit)],yaw:yaw+orbit,pitch:clamp(pitch+tilt,-1.49,1.49),zoom};
    }
    return mode==='crew'?beside():mode==='event'?across():overview();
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
    $('menu').inert=mode!=='crew';
    $('project').inert=mode!=='event';
    $('project').classList.remove('show');
    $('back').lastChild.textContent=mode==='event'?'Back to the crew':'Home';
    $('ride').querySelector('span').textContent=low?'Overhead':'Water level';
    $('ride').classList.toggle('up',low);
  }
  function home(){
    low=false;orbit=tilt=0;active=-1;freeCam=null;
    setMode('home');fly();
  }
  function crew(){
    const from=active;
    active=-1;low=true;freeCam=null;
    setMode('crew');
    menuAt=seconds()+(from<0?1.05:.55);
    fly(from<0?1.75:1.3);
    focusOn=max(0,from);
  }
  // The visitor picks a project. The camera falls back, and the detector records an event that builds it.
  function detect(i){
    const again=mode==='event';
    active=(i+5)%5;low=true;freeCam=null;
    setMode('event');
    eventAt=seconds()+(again?-1:.12);told=false;
    $('project').replaceChildren(...[...items[active].el.children].map(n=>n.cloneNode(true)));
    $('project').scrollTop=0;
    fly(1.75,true);
    $('back').focus({preventScroll:true});
  }
  function free(){
    if(mode==='free'&&!move&&freeCam)return;
    low=cam.eye[1]-water<10.35;
    freeCam=cam;orbit=tilt=0;active=-1;
    setMode('free');
    move=null;cam=pose();wake();
  }
  function ride(){
    low=!low;
    orbit=tilt=0;freeCam=null;sent=-10;
    setMode('free');fly(2.85);
  }
  $('elevation').oninput=e=>{
    const value=e.target.valueAsNumber;
    low=value<10.35;
    setMode('free');
    move=null;orbit=tilt=0;
    freeCam=cam=between(overview(true),overview(false),(value-1.3)/18.1);
    wake();
  };

  // ---- drawing
  const toward=(from,to,k)=>from.map((n,i)=>n+(to[i]-n)*k);
  const projector=[boat[0]+.1,water+.75,boat[2]];
  // Where each object floats above the boat. Phones get two rows.
  function place(i){
    const c=beside(),right=[cos(c.yaw),0,-sin(c.yaw)];
    const mobile=small(), reachX=c.zoom*innerWidth/innerHeight*11.9;
    let x,y;
    if(i>4){const s=i*2-11;x=s*(mobile?reachX*.2:min(5,reachX*.29));y=mobile?-4.7:-5.6}
    else if(mobile){const row=i>2;x=(row?(i-3.5):(i-1))*reachX*.31;y=row?-2.4:i===1?.75:.1}
    else{x=(i-2)*min(innerHeight<520?4:2.6,reachX*.165);y=-2.2-(i-2)**2*.2}
    return [boat[0]+right[0]*x,y,boat[2]+right[2]*x];
  }
  function glowing(t){
    const list=[], still=calm.matches;
    if(mode==='home'||mode==='free'){
      // From a distance, the crew's projector plays the five objects one at a time.
      const cycle=t%22.5, age=cycle%4.5;
      list.push({shape:still?0:Math.floor(cycle/4.5),centre:[boat[0],water+3.1,boat[2]],size:.95,source:projector,time:still?99:age,gain:(still?1:1-smooth(3.8,4.4,age))*1.1,sway:sin(t*.7)*.35,reflect:true});
    }
    if(mode==='crew'||mode==='event'&&!still&&t-eventAt<.45){
      items.forEach((it,i)=>{
        const lit=mode==='crew'&&it.tag.matches(':hover,:focus-visible');
        it.glow+=(lit-it.glow)*(still?1:.2);
        let size=(it.link?.36:small()?.74:.86)*(1+.16*it.glow), gain=.8+.8*it.glow, centre=place(i);
        if(mode==='event'){
          // The chosen object collapses to a point as the camera leaves.
          const k=smooth(0,.3,t-eventAt+.12);
          if(i!==active)gain*=1-k;
          else{size*=1-.94*k;gain*=1+k}
        }
        const time=still?99:t-menuAt-i*.09;
        if(time<0)return;
        list.push({shape:i,centre,size,source:projector,time,gain,sway:it.link?sin(t*.6+i)*.3:sin(t*.7+i)*.35*(1-it.glow),reflect:true});
        list.push({kind:1,centre:toward(centre,projector,it.link?0:.12),source:projector,size:.12+.1*it.glow,time:still?.35:min(.35,time),gain:.24+.3*it.glow});
      });
    }
    if(mode==='event'){
      const age=still?99:t-eventAt;
      const vertex=impact.map((n,i)=>i===1?n:n*(1-9/radius));
      if(age>.95&&age<3)list.push({kind:1,source:[vertex[0]*-1.1+3,-4.5,vertex[2]-9],centre:vertex,size:.5,time:age-.95,gain:.8});
      if(age>1.3&&age<2.2)list.push({kind:2,centre:vertex,wall:impact,spread:9,time:age-1.3,gain:1});
      if(age>2)list.push({shape:active,centre:[colossus[0],colossus[1]+(active===1?1.1:0),colossus[2]],size:5.7,wall:impact,spread:9,time:age-2,gain:1.15,lean:[.05,.1,0,.12,.62][active],sway:sin((still?0:t-eventAt)*.45)*.3,reflect:true});
    }
    return list;
  }
  function overlay(){
    const at=project([boat[0],water+.5,boat[2]]);
    const seen=(mode==='home'||mode==='free')&&!move&&at.depth>0&&at.x>30&&at.x<innerWidth-30&&at.y>110&&at.y<innerHeight-60;
    $('hail').classList.toggle('show',seen);$('hail').inert=!seen;
    if(seen){
      // The label moves above the crew when the buttons need the space below them.
      const above=at.y+at.scale*1.5+44>innerHeight-(small()?90:110);
      $('hail').classList.toggle('above',above);
      $('hail').style.transform=`translate(${clamp(at.x,140,innerWidth-140)}px,${above?max(70,at.y-at.scale*4.4-52):at.y+at.scale*1.5}px) translateX(-50%)`;
    }
    if(mode==='crew'){
      items.forEach((it,i)=>{
        const p=project(place(i)),s=p.scale*(it.link?.74:small()?1.3:1.55);
        it.tag.style.width=max(48,s)+'px';it.tag.style.height=max(48,s*(it.link?1:1.14))+'px';
        it.tag.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
      });
      const ready=calm.matches||seconds()>menuAt+.7;
      $('menu').classList.toggle('show',ready);
      if(ready&&focusOn>=0){items[focusOn].tag.focus({preventScroll:true});focusOn=-1}
    }else $('menu').classList.remove('show');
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
    if(!still&&!drag&&!move&&t-last<.03){wake();return}
    const dt=min(.1,t-last);
    last=t;
    updateCam(t);
    const age=t-eventAt;
    if(mode==='event'){
      if(!told&&(still||age>1.38)){told=true;target=impact;reach=9;sent=still?-10:t}
      // More events follow while the visitor reads.
      if(told&&!still&&t-sent>7.5){target=impact;reach=9;sent=t}
      if(still||age>2.8)$('project').classList.add('show');
    }
    const dark=mode==='event'?.52:mode==='crew'?.5:1, shine=mode==='event'?smooth(2.1,3.4,still?9:age):0;
    house=still?dark:house+(dark-house)*(1-exp(-dt*3.2));
    beam=still?shine:beam+(shine-beam)*(1-exp(-dt*6));
    // Draw fewer pixels when this computer cannot hold about 27 frames a second.
    if(!still&&t>3){
      pace+=(dt-pace)*.1;
      if(pace>.037&&quality>.4&&t-checked>.6){quality*=.85;checked=t;pace=.033}
    }
    const pixels=(move||drag?1240000:2300000)*quality;
    const ratio=min(devicePixelRatio,Math.sqrt(pixels/(innerWidth*innerHeight)),2);
    const dir=point(cam.yaw,sin(cam.pitch),cos(cam.pitch));
    draw({water,w:Math.round(innerWidth*ratio),h:Math.round(innerHeight*ratio),t:still?0:t,zoom:cam.zoom,eye:cam.eye,dir,target,
      age:sent<0?-1:still?.55:t-sent,strength:1,house,reach,beam:[...colossus,beam]});
    light(glowing(t),{eye:cam.eye,look:dir,zoom:cam.zoom,level:water});
    overlay();
    if(!still||move)wake();
  }

  // ---- input
  $('home').onclick=home;
  $('hail').onclick=crew;
  $('ride').onclick=ride;
  $('back').onclick=()=>mode==='event'?crew():home();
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
    if(e.key==='Escape')return mode==='event'?crew():home();
    if(e.target===$('elevation')||!['ArrowRight','ArrowLeft'].includes(e.key))return;
    const step=e.key==='ArrowRight'?1:-1;
    if(mode==='crew'){
      const i=items.findIndex(it=>it.tag===document.activeElement);
      items[(i+step+items.length)%items.length].tag.focus();
    }else if(mode==='event')detect(active+step);
    else crew();
  });
  for(const type of ['mouseover','mouseout','focusin','focusout'])$('menu').addEventListener(type,wake);
  tank.onpointerdown=e=>{
    if(!draw||!e.isPrimary||e.button!==0)return;
    tank.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,moved:false};
  };
  tank.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&hypot(dx,dy)<5)return;
    if(!drag.moved){free();drag.moved=true;drag.orbit=orbit;drag.tilt=tilt}
    orbit=drag.orbit-dx*(freeCam.zoom<1.2?1.18:2.5)/innerHeight;
    tilt=clamp(drag.tilt+dy*cam.zoom/innerHeight,-1.49-freeCam.pitch,1.49-freeCam.pitch);
    cam=pose();wake();
  };
  tank.onpointerup=e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag.moved){
      const p=project([boat[0],water+.46,boat[2]]);
      if(mode!=='crew'&&p.depth>0&&hypot(e.clientX-p.x,e.clientY-p.y)<p.scale*1.75)crew();
      else pulseAt(e.clientX,e.clientY);
    }
    drag=null;wake();
  };
  tank.onlostpointercapture=()=>{drag=null;wake()};
  tank.onwheel=e=>{
    if(!draw||e.ctrlKey)return;
    e.preventDefault();free();
    orbit+=(e.deltaY+e.deltaX)*(e.deltaMode===1?.035:.0021);
    cam=pose();wake();
  };
  addEventListener('resize',()=>{
    if(mode==='free'&&freeCam)freeCam.zoom=between(overview(true),overview(false),clamp((freeCam.eye[1]-water-1.3)/18.1,0,1)).zoom;
    quality=1;move=null;cam=pose();wake();
  });
  document.addEventListener('visibilitychange',wake);
  calm.addEventListener('change',wake);
  tank.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;home();document.body.classList.add('static');$('list').hidden=false});
  tank.addEventListener('webglcontextrestored',()=>{start();wake()});
  home();
})();
