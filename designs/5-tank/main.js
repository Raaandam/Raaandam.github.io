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

  const items=[...document.querySelectorAll('#list article')].map((el,i)=>{
    const tag=document.createElement('button');
    tag.innerHTML='<span></span>';
    const heading=el.querySelector('h2');
    tag.firstChild.textContent=heading.textContent;
    const link=el.querySelector('a.primary');
    if(link){
      const title=document.createElement('a');
      title.href=link.href;
      title.textContent=heading.textContent;
      heading.replaceChildren(title);
    }
    tag.onclick=()=>detect(i);
    $('menu').append(tag);
    return {el,tag,link,glow:0};
  });
  // GitHub and LinkedIn sit in glass globes on cables, like the light sources lowered into real detectors.
  const globes=[...document.querySelectorAll('#list>p a')].map((el,i)=>{
    const tag=el.cloneNode();
    tag.append(Object.assign(document.createElement('span'),{textContent:el.textContent}));
    $('links').append(tag);
    return {tag,shape:5+i,at:[0,0,0],bright:0};
  });

  const hologramLink=document.createElement('a');
  $('links').append(hologramLink);

  const tank=$('tank');
  let draw,light,bodies;
  function start(){
    try{draw=detector(tank);light=draw&&holograms(tank);bodies=draw&&figures(tank)}
    catch(error){console.warn(error);draw=null}
    document.body.classList.toggle('static',!draw);
    $('list').hidden=!!draw;
  }
  start();

  let mode, active=-1, orbit=0, orbitGoal=0, tilt=0, cam, move, drag, frameId=0, last=0, startedAt=0;
  // How high the visitor is, from 0 at the water to 1 overhead. The camera eases towards the goal.
  let rise=0, riseGoal=0, lift=0, liftGoal=0, spin=0;
  let target=[0,0,0], sent=-10, reach=3.36, menuAt=0, focusOn=-1, eventAt=-99, told=false, house=1, beam=0;
  let hoist=0, quality=1, pace=.033, checked=0;

  // ---- camera
  function aim(eye,at,zoom,right=0,down=0){
    // Point at something, then move it off centre by a fraction of the screen.
    const x=at[0]-eye[0],z=at[2]-eye[2],aspect=innerWidth/innerHeight;
    return {eye,yaw:atan2(x,z)-Math.atan(right*zoom*aspect),pitch:atan2(at[1]-eye[1],hypot(x,z))-Math.atan(down*zoom),zoom};
  }
  function overview(bottom){
    const mobile=small(),aspect=innerWidth/innerHeight;
    if(bottom)return mobile?aim([13,water+1.3,0],[boat[0],water+1,boat[2]],1.9,0,.1)
      :{eye:[13,water+1.3,0],yaw:-1.22,pitch:.27,zoom:clamp(2.23/aspect,1.1,1.72)};
    return {eye:[15.35,12,0],yaw:mobile?-1.035:-1.35,pitch:mobile?-1.0:-.675,zoom:mobile?2.45:clamp(2.36/aspect,1.12,1.7)};
  }
  // A few metres from the crew, low over the water.
  const beside=()=>aim([8.7,-5.5,4.5],[boat[0],small()?-3.6:-4.35,boat[2]],small()?1.75:clamp(1.8/(innerWidth/innerHeight),1.05,1.4));
  // Across the tank, as far from the crew as the wall allows.
  const colossus=[4.2,.3,6.2], impact=point(-.12,2.4);
  const muonCentre=[colossus[0],colossus[1]+1.1,colossus[2]];
  const linkSizes=[[8,12],[10,12],[8,12],[13,6],[12,8]];
  const across=()=>aim([13.3-lift*1.5,-3.4+lift*17,-9+lift*1.5],colossus,small()?1.95:clamp(2.35/(innerWidth/innerHeight),1.25,1.75),small()?0:.19,small()?.2:0);
  function pose(){
    if(mode==='crew'){const c=beside();return {...c,yaw:c.yaw+orbit,pitch:c.pitch+tilt}}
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
    $('menu').inert=mode!=='crew';
    $('project').inert=mode!=='event';
    $('project').classList.remove('show');
    hologramLink.classList.remove('on');
    hologramLink.removeAttribute('href');
    $('back').lastChild.textContent=mode==='event'?'Back to the crew':'Home';
  }
  function home(){
    orbit=orbitGoal=tilt=rise=riseGoal=0;active=-1;
    setMode('home');fly(mode==='crew'?1.2:1.5);
  }
  function crew(){
    const from=active;
    active=-1;orbit=orbitGoal=tilt=rise=riseGoal=0;
    setMode('crew');
    menuAt=seconds()+(from<0?1.05:.55);
    fly(from<0?1.75:1.3);
    focusOn=max(0,from);
  }
  // The visitor picks a project. The camera falls back, and the detector records an event that builds it.
  function detect(i){
    const again=mode==='event';
    active=(i+5)%5;lift=liftGoal=spin=0;
    setMode('event');
    const {tag,link}=items[active];
    if(link){
      hologramLink.href=link.href;
      hologramLink.setAttribute('aria-label',tag.textContent+' · '+link.textContent);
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
    if(mode==='crew'){orbitGoal=clamp(orbitGoal+by*.4,small()?-.03:-.5,small()?.03:.5);return wake()}
    orbitGoal+=by;free();
  }
  function climb(by){
    if(move||mode==='crew')return;
    if(mode==='event'){liftGoal=clamp(liftGoal+by,0,1);return wake()}
    riseGoal=clamp(riseGoal+by,0,1);free();
  }
  function ride(){
    riseGoal=riseGoal>.5?0:1;tilt=0;free();
  }
  $('elevation').oninput=e=>{riseGoal=(e.target.valueAsNumber-1.3)/18.1;free()};

  // ---- drawing
  const toward=(from,to,k)=>from.map((n,i)=>n+(to[i]-n)*k);
  const projector=[boat[0]+.05,water+.47,boat[2]-.04];
  // Where each object floats above the boat. Phones get two rows.
  function place(i){
    const c=beside(),right=[cos(c.yaw),0,-sin(c.yaw)];
    const mobile=small(), reachX=c.zoom*innerWidth/innerHeight*9.7;
    let x,y;
    if(mobile){const row=i>2;x=(row?(i-3.5):(i-1))*reachX*.31;y=row?-4.05:i===1?-1.35:-2}
    else{x=(i-2)*min(innerHeight<520?3.3:2.3,reachX*.17);y=-3.1-(i-2)**2*.17}
    return [boat[0]+right[0]*x,y,boat[2]+right[2]*x];
  }
  function glowing(t){
    const list=[], still=calm.matches;
    if(mode==='crew'||mode==='event'&&!still&&t-eventAt<.45){
      items.forEach((it,i)=>{
        const lit=mode==='crew'&&it.tag.matches(':hover,:focus-visible');
        it.glow+=(lit-it.glow)*(still?1:.2);
        let size=(small()?.68:.76)*(1+.16*it.glow), gain=.8+.8*it.glow, centre=place(i);
        if(mode==='event'){
          // The chosen object collapses to a point as the camera leaves.
          const k=smooth(0,.3,t-eventAt+.12);
          if(i!==active)gain*=1-k;
          else{size*=1-.94*k;gain*=1+k}
        }
        const time=still?99:t-menuAt-i*.09;
        if(time<0)return;
        list.push({shape:i,centre,size,source:projector,time,gain,sway:sin(t*.7+i)*.35*(1-it.glow),reflect:true});
        list.push({kind:1,centre:toward(centre,projector,small()?.05:.12),source:projector,size:.12+.1*it.glow,time:still?.35:min(.35,time),gain:.24+.3*it.glow});
      });
    }
    if(mode==='event'){
      const age=still?99:t-eventAt;
      const vertex=impact.map((n,i)=>i===1?n:n*(1-9/radius));
      if(age>.95&&age<3)list.push({kind:1,source:[vertex[0]*-1.1+3,-4.5,vertex[2]-9],centre:vertex,size:.5,time:age-.95,gain:.8});
      if(age>1.3&&age<2.2)list.push({kind:2,centre:vertex,wall:impact,spread:9,time:age-1.3,gain:1});
      if(age>2)list.push({shape:active,centre:active===1?muonCentre:colossus,size:5.7,wall:impact,spread:9,time:age-2,gain:1.15,lean:[.05,.1,0,.12,.62][active],sway:spin+sin((still?0:t-eventAt)*.45)*.3,reflect:true});
    }
    for(const g of globes)list.push({shape:g.shape,centre:g.at,size:.335,source:g.at,time:99,gain:1.25+.8*g.bright,sway:still?0:sin(t*.5+g.shape*2)*.2});
    return list;
  }
  function overlay(){
    const near=!move&&(mode==='home'||mode==='free');
    const cover=(el,at,wide,tall,visible=near)=>{
      const p=project(at),on=visible&&p.depth>0&&p.x>0&&p.x<innerWidth&&p.y>0&&p.y<innerHeight;
      el.classList.toggle('on',on);el.inert=!on;
      if(on){el.style.width=max(48,p.scale*wide)+'px';el.style.height=max(48,p.scale*tall)+'px';el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%)`}
    };
    cover($('hail'),[boat[0],water+.7,boat[2]],3.8,2.4);
    globes.forEach(g=>cover(g.tag,g.at,1.05,1.05));
    if(hologramLink.hasAttribute('href')){
      cover(hologramLink,colossus,...linkSizes[active],$('project').classList.contains('show'));
    }
    $('ride').querySelector('span').textContent=riseGoal>.5?'Water level':'Overhead';
    $('ride').classList.toggle('up',riseGoal<=.5);
    if(mode==='crew'){
      items.forEach((it,i)=>{
        const p=project(place(i)),s=p.scale*(small()?1.2:1.4);
        it.tag.style.width=max(48,s)+'px';it.tag.style.height=max(48,s*1.14)+'px';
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
    // The globes are winched up out of the way while the crew or a project has the stage.
    hoist+=((mode==='crew'||mode==='event'?1:0)-hoist)*(still?1:1-exp(-dt*2.2));
    for(const g of globes){g.bright+=(lit(g.tag)-g.bright)*ease;g.at[1]=g.home+hoist*14}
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
  $('hail').onclick=crew;
  // The globes hang between the name and the boat in the opening view.
  function hang(){
    const c=overview(true),mobile=small(),aspect=innerWidth/innerHeight;
    (mobile?[[.24,.2,9],[.72,.14,10.5]]:[[.56,.36,8.6],[.69,.2,10.4]]).forEach(([sx,sy,depth],i)=>{
      const a=(sx-.5)*c.zoom*aspect*depth,b=(.5-sy)*c.zoom*depth;
      const f=depth*cos(c.pitch)-b*sin(c.pitch);
      const at=globes[i].at=[c.eye[0]+a*cos(c.yaw)+f*sin(c.yaw),c.eye[1]+b*cos(c.pitch)+depth*sin(c.pitch),c.eye[2]-a*sin(c.yaw)+f*cos(c.yaw)];
      globes[i].home=at[1];
    });
  }
  hang();
  $('ride').onclick=ride;
  $('back').onclick=()=>mode==='event'?crew():home();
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
    if(e.key==='Escape')return mode==='event'?crew():home();
    if(e.target===$('elevation'))return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();return climb(e.key==='ArrowUp'?.13:-.13)}
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    const step=e.key==='ArrowRight'?1:-1;
    if(mode==='crew'){
      const i=items.findIndex(it=>it.tag===document.activeElement);
      items[(i+step+items.length)%items.length].tag.focus();
    }else if(mode==='event')detect(active+step);
    else turn(step*.22);
  });
  for(const type of ['mouseover','mouseout','focusin','focusout'])$('stage').addEventListener(type,wake);
  // A drag may start on the boat, a globe or a menu item. Only a press that stays put counts as a click there.
  const stage=$('stage');
  let dragged=false;
  stage.onpointerdown=e=>{
    dragged=false;
    if(!draw||!e.isPrimary||e.button!==0||!(e.target===tank||e.target.closest('#hail,#links,#menu')))return;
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
    else if(mode==='crew'){
      orbit=orbitGoal=clamp(drag.orbit-turn*.4,small()?-.03:-.5,small()?.03:.5);tilt=clamp(drag.tilt+dy*.4/innerHeight,-.12,.4);
      if(touch&&dy>innerHeight*.16){drag=null;home()}
    }else{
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
  addEventListener('resize',()=>{quality=1;move=null;hang();cam=pose();wake()});
  document.addEventListener('visibilitychange',wake);
  calm.addEventListener('change',wake);
  tank.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;home();document.body.classList.add('static');$('list').hidden=false});
  tank.addEventListener('webglcontextrestored',()=>{start();wake()});
  home();
})();
