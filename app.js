import * as THREE from "three";

const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>[...root.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = matchMedia("(max-width: 640px)").matches;
const viewport=$("#storyViewport"), track=$("#storyTrack"), panels=$$(".story-panel");
const total=panels.length;
let sceneIndex=0, targetIndex=0, currentX=0, raf=0, wheelLock=0, pointerStart=null, toastTimer, orbitDragging=false, orbitPointer=null, orbitTarget=new THREE.Vector3(0,12,0), orbitSpherical=new THREE.Spherical(), orbitLast={x:0,y:0};
const locationNames=["NEXA WORLD / CENTRAL DISTRICT","AERO GRID / UPPER SKYWAY","CITY FORGE / ARCHITECTURE ZONE","NEXA CONTROL / CENTRAL COMMAND","FUTURE LAB / SCENARIO CHAMBER","AUTONOMOUS CITY / ROBOTIC NETWORK","BEYOND EARTH / ORBITAL FRONTIER","OCEAN FRONTIER / BLUE HABITAT","NEXA WORLD / NEXT CHAPTER"];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function showToast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2500)}
function goTo(index){targetIndex=clamp(index,0,total-1);updateActive();if(!raf)raf=requestAnimationFrame(animateTrack)}
function updateActive(){
  sceneIndex=targetIndex;
  panels.forEach((p,i)=>p.classList.toggle("is-active",i===sceneIndex));
  $$(".rail-dot").forEach((d,i)=>d.classList.toggle("active",i===sceneIndex));
  $("#railCurrent").textContent=String(sceneIndex+1).padStart(2,"0")+" — 09";
  $("#progressLabel").textContent=String(sceneIndex+1).padStart(2,"0");
  $("#progressFill").style.width=((sceneIndex+1)/total*100)+"%";
  $("#locationLabel").textContent=locationNames[sceneIndex];
  $("#systemStatus").textContent=sceneIndex===4?"SCENARIO ENGINE READY":sceneIndex===6||sceneIndex===7?"CONCEPT ENVIRONMENT":"CITY NETWORK ONLINE";
  if(world) setWorldMood(sceneIndex);
}
function animateTrack(){
  const target=-targetIndex*innerWidth;
  currentX += (target-currentX)*(reduced?1:.105);
  if(Math.abs(target-currentX)<.2) currentX=target;
  track.style.transform=`translate3d(${currentX}px,0,0)`;
  if(currentX!==target) raf=requestAnimationFrame(animateTrack); else raf=0;
}
function next(){goTo(targetIndex+1)}function prev(){goTo(targetIndex-1)}
$("#nextButton").addEventListener("click",next);$("#prevButton").addEventListener("click",prev);
$$("[data-go]").forEach(b=>b.addEventListener("click",()=>{goTo(Number(b.dataset.go));closeOverview()}));
$("#overviewButton").addEventListener("click",openOverview);$("#closeOverview").addEventListener("click",closeOverview);
function openOverview(){$("#overviewPanel").classList.add("open");$("#overviewPanel").setAttribute("aria-hidden","false")}
function closeOverview(){$("#overviewPanel").classList.remove("open");$("#overviewPanel").setAttribute("aria-hidden","true")}
addEventListener("keydown",e=>{if($("#overviewPanel").classList.contains("open")){if(e.key==="Escape")closeOverview();return}if(["ArrowRight","PageDown"].includes(e.key)){e.preventDefault();next()}if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();prev()}if(e.key==="Home")goTo(0);if(e.key==="End")goTo(8)});
viewport.addEventListener("wheel",e=>{if(orbitDragging){e.preventDefault();orbitSpherical.radius=clamp(orbitSpherical.radius*Math.exp(e.deltaY*.001),18,150);applyOrbitCamera();return}if($("#overviewPanel").classList.contains("open"))return;const now=performance.now();if(now-wheelLock<620)return;const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(Math.abs(delta)<12)return;wheelLock=now;if(delta>0)next();else prev()},{passive:false});
viewport.addEventListener("contextmenu",e=>e.preventDefault());\nviewport.addEventListener("pointerdown",e=>{if(e.button===2&&camera){e.preventDefault();orbitDragging=true;orbitPointer=e.pointerId;orbitLast={x:e.clientX,y:e.clientY};const offset=camera.position.clone().sub(orbitTarget);orbitSpherical.setFromVector3(offset);viewport.setPointerCapture?.(e.pointerId);viewport.classList.add("is-orbiting");return}pointerStart={x:e.clientX,y:e.clientY,time:performance.now()};viewport.setPointerCapture?.(e.pointerId)});
viewport.addEventListener("pointermove",e=>{if(!orbitDragging||e.pointerId!==orbitPointer)return;const dx=e.clientX-orbitLast.x,dy=e.clientY-orbitLast.y;orbitLast={x:e.clientX,y:e.clientY};orbitSpherical.theta-=dx*.005;orbitSpherical.phi=clamp(orbitSpherical.phi+dy*.005,.18,Math.PI-.18);applyOrbitCamera()});\nfunction endOrbit(e){if(!orbitDragging||e.pointerId!==orbitPointer)return;orbitDragging=false;orbitPointer=null;viewport.classList.remove("is-orbiting")}\nviewport.addEventListener("pointerup",e=>{if(orbitDragging){endOrbit(e);return}if(!pointerStart)return;const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.2){dx<0?next():prev()}else if(Math.abs(dy)>70&&Math.abs(dy)>Math.abs(dx)*1.2){dy<0?next():prev()}pointerStart=null});\nviewport.addEventListener("pointercancel",endOrbit);
$$("[data-action]").forEach(b=>b.addEventListener("click",()=>handleAction(b.dataset.action)));
function handleAction(action){
  if(action==="enter-city"){goTo(1);showToast("AERO GRID CONNECTED · EXPLORE THE CITY")}
  if(action==="toggle-corridor"){const b=$("#corridorStatus");const closed=b.textContent==="CLOSED";b.textContent=closed?"ACTIVE":"CLOSED";showToast(closed?"CENTRAL CORRIDOR REOPENED":"CENTRAL CORRIDOR CLOSED · ROUTES RE-ROUTED")}
  if(action==="construct"){const n=$("#buildingCount");n.textContent=String(Number(n.textContent)+1);addConstructionToWorld();showToast($("#forgeType").textContent+" ADDED TO 3D CITY MODEL")}
  if(action==="emergency"){showToast("DRILL COMPLETE · RESPONSE NETWORK NOMINAL")}
  if(action==="run-simulation")runScenario();
  if(action==="toggle-orbit"){const s=$("#orbitalState");s.textContent=s.textContent==="STANDBY"?"LINK ACTIVE":"STANDBY";showToast("ORBITAL CONCEPT LINK "+s.textContent)}
  if(action==="toggle-submersible"){showToast("SUBMERSIBLE "+(submersible?"RETURNED TO HABITAT":"DEPLOYED TO DEPTH"));submersible=!submersible}
  if(action==="restart"){goTo(0);showToast("WELCOME BACK TO NEXA WORLD")}
}
let submersible=false;
function bindRange(id,output,fn){const el=$("#"+id);if(!el)return;const update=()=>{const v=Number(el.value);$("#"+output).textContent=fn(v);const pct=(v-Number(el.min))/(Number(el.max)-Number(el.min))*100;el.style.background=`linear-gradient(90deg,var(--cyan) ${pct}%,#34505d ${pct}%)`};el.addEventListener("input",update);update()}
bindRange("trafficRange","trafficValue",v=>v+"%");
$("#trafficRange").addEventListener("input",e=>$("#flightCount").textContent=Math.round(35+Number(e.target.value)*1.45));
bindRange("towerHeight","towerHeightValue",v=>v+" M");
bindRange("energyRange","energyValue",v=>v+"%");
$("#energyRange").addEventListener("input",e=>$("#energyMetric").innerHTML=e.target.value+"<small>%</small>");
bindRange("populationRange","populationValue",v=>"+"+v+"%");
bindRange("greenRange","greenValue",v=>v+"%");
bindRange("mobilityRange","mobilityValue",v=>v+"%");
bindRange("robotRange","robotValue",v=>v+"%");
$("#robotRange").addEventListener("input",e=>$("#robotCount").textContent=Math.round(350+Number(e.target.value)*29).toLocaleString("en-US"));
bindRange("depthRange","depthValue",v=>v.toLocaleString("en-US")+" M");
$("#depthRange").addEventListener("input",e=>$("#depthReadout").textContent=Number(e.target.value).toLocaleString("en-US")+" M");
let buildType="tower";
$$("[data-build]").forEach(b=>b.addEventListener("click",()=>{$$("[data-build]").forEach(x=>x.classList.toggle("selected",x===b));buildType=b.dataset.build;$("#forgeType").textContent=({tower:"SKY TOWER",bridge:"SKYBRIDGE",hub:"TRANSIT HUB"})[buildType]}));
function runScenario(){const p=Number($("#populationRange").value),g=Number($("#greenRange").value),m=Number($("#mobilityRange").value);const load=clamp(Math.round(28+p*.58-m*.25-g*.12),8,95);const resilience=clamp(Math.round(42+g*.38+m*.22-p*.12),12,96);$("#scenarioResults").innerHTML=`<span>PROJECTED MOBILITY LOAD</span><b>${load}%</b><small>INFRASTRUCTURE RESILIENCE · ${resilience}% / Modelled scenario estimate</small>`;showToast("SCENARIO CALCULATED · RESULTS UPDATED")}

let world, camera, renderer, cityGroup, flyingVehicles=[], groundVehicles=[], stars, mood=0, clock;
function initWorld(){
  const host=$("#worldCanvas");scene=new THREE.Scene();world=scene;scene.background=new THREE.Color(0x081722);scene.fog=new THREE.FogExp2(0x081722,.012);
  camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,800);camera.position.set(0,23,62);camera.lookAt(0,9,0);
  renderer=new THREE.WebGLRenderer({antialias:!isMobile,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.35:1.8));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.appendChild(renderer.domElement);
  const hemi=new THREE.HemisphereLight(0x9bcbdc,0x101923,2.05);scene.add(hemi);
  const moon=new THREE.DirectionalLight(0xc7e8ff,2.2);moon.position.set(-35,55,24);scene.add(moon);
  const warm=new THREE.PointLight(0x4cc8d5,90,140);warm.position.set(22,18,-15);scene.add(warm);
  const gold=new THREE.PointLight(0xd8a96d,70,110);gold.position.set(-28,12,-10);scene.add(gold);
  cityGroup=new THREE.Group();scene.add(cityGroup);buildCity();buildAerialNetwork();buildStars();buildSpecialWorlds();clock=new THREE.Clock();
  addEventListener("resize",resizeWorld);renderer.setAnimationLoop(renderWorld);
}
let scene;
function mat(color,roughness=.55,metalness=.25,emissive=0x000000,intensity=0){return new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:intensity})}
const facadeMats=[mat(0x142633,.36,.62),mat(0x203542,.42,.48),mat(0x101d2b,.32,.72),mat(0x2b3c45,.48,.35),mat(0x182d3a,.3,.68)];
const windowMat=mat(0x8fe8e9,.22,.35,0x58cbd4,1.25),goldWindow=mat(0xdcb77e,.25,.4,0xc58b4b,1.1);
function building(x,z,w,h,d,seed){
  const group=new THREE.Group();group.position.set(x,0,z);
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),facadeMats[seed%facadeMats.length]);body.position.y=h/2;group.add(body);
  const top=new THREE.Mesh(new THREE.BoxGeometry(w*.92,.22,d*.92),mat(0x526c78,.3,.8));top.position.y=h+.1;group.add(top);
  if(seed%4===0){const spire=new THREE.Mesh(new THREE.CylinderGeometry(.04,.18,h*.24,5),mat(0x668c99,.3,.8,0x315b69,.5));spire.position.y=h+h*.12;group.add(spire)}\n  if(seed%5===0){const crown=new THREE.Mesh(new THREE.BoxGeometry(w*.72,Math.max(.8,h*.055),d*.72),mat(0x365a68,.28,.82,0x1b6975,.5));crown.position.y=h*.84;group.add(crown);const beacon=new THREE.Mesh(new THREE.SphereGeometry(.18,8,8),new THREE.MeshBasicMaterial({color:0xffd69a}));beacon.position.y=h+1.1;group.add(beacon)}\n  if(seed%3===1){for(const side of [-1,1]){const rib=new THREE.Mesh(new THREE.BoxGeometry(.09,h*.92,.09),mat(0x5e8791,.25,.72,0x1d7b86,.45));rib.position.set(side*(w/2-.16),h*.5,d/2+.055);group.add(rib)}}
  const rows=Math.min(18,Math.floor(h/2.1)),cols=Math.max(2,Math.floor(w/.85));
  const geo=new THREE.BoxGeometry(.36,.065,.035),positions=[];
  for(let r=1;r<rows;r++)for(let c=0;c<cols;c++){if(((r*7+c*11+seed*3)%9)<5)continue;const m=(r+c+seed)%7===0?goldWindow:windowMat;const win=new THREE.Mesh(geo,m);win.position.set(-w/2+.48+c*(w-.9)/Math.max(1,cols-1),r*(h/rows),d/2+.022);group.add(win)}
  if(seed%3===0){const strip=new THREE.Mesh(new THREE.BoxGeometry(.055,h*.8,.05),mat(0x74e2e8,.2,.4,0x3bbecb,1.5));strip.position.set(w/2-.13,h*.5,d/2+.04);group.add(strip)}
  cityGroup.add(group);return group;
}
function addConstructionToWorld(){
  if(!cityGroup)return;
  const x=-66+Math.random()*132,z=-42+Math.random()*84;
  if(buildType==="tower"){
    const h=Number($("#towerHeight").value)/10;
    const b=building(x,z,6+Math.random()*3,h,6+Math.random()*3,Math.floor(Math.random()*90)+50);
    b.scale.setScalar(1);
    const beacon=new THREE.Mesh(new THREE.CylinderGeometry(.08,.18,3,8),new THREE.MeshBasicMaterial({color:0x75e7ee}));
    beacon.position.set(0,h+1.6,0);b.add(beacon);
  }else if(buildType==="bridge"){
    const bridge=new THREE.Mesh(new THREE.BoxGeometry(24,.65,3),mat(0x557984,.24,.82,0x42c4cf,.8));
    bridge.position.set(x,18+Math.random()*12,z);cityGroup.add(bridge);
    for(let k=-1;k<=1;k++){const support=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,bridge.position.y,8),mat(0x526d78,.3,.8));support.position.set(x+k*9,bridge.position.y/2,z);cityGroup.add(support)}
  }else{
    const hub=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(5,6,1.5,12),mat(0x526c78,.3,.75));base.position.y=1;hub.add(base);
    const core=new THREE.Mesh(new THREE.CylinderGeometry(2,2.8,8,10),mat(0x1a3b48,.25,.8,0x2b9eaa,.9));core.position.y=5.5;hub.add(core);
    const roof=new THREE.Mesh(new THREE.TorusGeometry(4.2,.18,8,48),new THREE.MeshBasicMaterial({color:0x70e2e8}));roof.rotation.x=Math.PI/2;roof.position.y=9.5;hub.add(roof);
    hub.position.set(x,0,z);cityGroup.add(hub);
  }
}
function buildCity(){
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(250,190),mat(0x0a1821,.92,.18));ground.rotation.x=-Math.PI/2;ground.position.y=-.15;cityGroup.add(ground);
  const roadMat=mat(0x101d27,.78,.45),laneMat=new THREE.MeshBasicMaterial({color:0x4b9eaa,transparent:true,opacity:.42});
  for(let z=-55;z<=55;z+=18){const road=new THREE.Mesh(new THREE.PlaneGeometry(220,4.5),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,.02,z);cityGroup.add(road);for(let x=-105;x<105;x+=8){const dash=new THREE.Mesh(new THREE.PlaneGeometry(3,.07),laneMat);dash.rotation.x=-Math.PI/2;dash.position.set(x,.04,z);cityGroup.add(dash)}}
  for(let x=-90;x<=90;x+=22){const road=new THREE.Mesh(new THREE.PlaneGeometry(4.5,150),roadMat);road.rotation.x=-Math.PI/2;road.position.set(x,.03,0);cityGroup.add(road)}
  let seed=0;for(let x=-80;x<=80;x+=11)for(let z=-50;z<=50;z+=12){if(Math.abs(x)<13&&Math.abs(z)<15)continue;seed++;const h=10+((seed*37)%47);building(x+(seed%3-1)*1.5,z+(seed%2)*1.2,5.5+(seed%3),h,6,seed)}
  // Signature central spires
  for(let i=0;i<7;i++){const h=40+i*7;const x=-12+i*4;const tower=building(x,-7,3.8,h,4,i+31);tower.rotation.y=(i%2)*.1}
  // elevated skyway ribbons
  const railMat=new THREE.MeshStandardMaterial({color:0x42616d,metalness:.85,roughness:.24,emissive:0x0e6570,emissiveIntensity:.45});
  for(let z of [-20,20]){const rail=new THREE.Mesh(new THREE.BoxGeometry(210,.34,.5),railMat);rail.position.set(0,19,z);cityGroup.add(rail);const glow=new THREE.Mesh(new THREE.BoxGeometry(210,.06,.08),new THREE.MeshBasicMaterial({color:0x6fe2e8}));glow.position.set(0,19.2,z+.28);cityGroup.add(glow);for(let x=-95;x<=95;x+=19){const p=new THREE.Mesh(new THREE.CylinderGeometry(.22,.3,19,7),railMat);p.position.set(x,9.5,z);cityGroup.add(p)}}
  // bridge between towers
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(34,.7,3),mat(0x34515c,.28,.78,0x2a8792,.35));bridge.position.set(0,28,3);cityGroup.add(bridge);
  // park / green rooftop canopy
  for(let i=0;i<22;i++){const tree=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,2,6),mat(0x5e5545));trunk.position.y=1;tree.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,1),mat(0x286e62,.9,.05,0x103d32,.4));crown.position.y=2.3;tree.add(crown);tree.position.set(-45+(i%8)*12,0,35+Math.floor(i/8)*6);cityGroup.add(tree)}
  // ground route markers
  const ringMat=new THREE.MeshBasicMaterial({color:0x72dbe2,transparent:true,opacity:.42,side:THREE.DoubleSide});for(let i=0;i<8;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(1.7,1.9,48),ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(-50+i*14,.08,0);cityGroup.add(ring)}
}
function makeVehicle(color=0xe7f5f5){
  const g=new THREE.Group();const shell=new THREE.Mesh(new THREE.CapsuleGeometry(.45,.85,4,8),new THREE.MeshStandardMaterial({color,metalness:.8,roughness:.22,emissive:0x152e37,emissiveIntensity:.5}));shell.rotation.z=Math.PI/2;g.add(shell);
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(.3,12,8),new THREE.MeshPhysicalMaterial({color:0x78dfe7,metalness:.2,roughness:.08,transmission:.25,transparent:true,opacity:.9,emissive:0x235d66,emissiveIntensity:.8}));canopy.scale.set(1.25,.45,.85);canopy.position.y=.27;g.add(canopy);
  for(const s of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.85,.07,.13),mat(0x748f9b,.3,.8));arm.position.set(0,.05,s*.56);g.add(arm);const rotor=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.045,16),new THREE.MeshBasicMaterial({color:0x73dce5,transparent:true,opacity:.65}));rotor.position.set(0,.12,s*.85);g.add(rotor)}
  const light=new THREE.PointLight(0x72e5ed,2,6);light.position.set(0,0,0);g.add(light);return g;
}
function buildAerialNetwork(){for(let i=0;i<18;i++){const v=makeVehicle(i%4===0?0xd8b77b:0xe0eff1);v.position.set(-75+Math.random()*150,20+Math.random()*19,-35+Math.random()*70);v.userData={phase:Math.random()*Math.PI*2,radius:25+Math.random()*50,speed:.035+Math.random()*.045,baseY:v.position.y};scene.add(v);flyingVehicles.push(v)}for(let i=0;i<9;i++){const v=makeVehicle(0x9dbac2);v.scale.setScalar(.55);v.position.set(-80+Math.random()*160,2.2,-45+Math.random()*90);v.userData={phase:Math.random()*Math.PI*2,radius:25+Math.random()*55,speed:.018+Math.random()*.03,baseY:2.2,ground:true};scene.add(v);groundVehicles.push(v)}}
function buildStars(){const count=isMobile?500:1100,geo=new THREE.BufferGeometry(),arr=new Float32Array(count*3);for(let i=0;i<count;i++){arr[i*3]=(Math.random()-.5)*260;arr[i*3+1]=20+Math.random()*100;arr[i*3+2]=(Math.random()-.5)*180}geo.setAttribute("position",new THREE.BufferAttribute(arr,3));stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0x9fcbd5,size:.22,transparent:true,opacity:.55}));scene.add(stars)}
function buildSpecialWorlds(){
  // Orbital habitat ring and tether, visible in the far sky during orbital scene.
  const orbit=new THREE.Group();orbit.name="orbital";const ring=new THREE.Mesh(new THREE.TorusGeometry(15,.35,8,120),mat(0x8aaebc,.25,.85,0x367b8b,.6));ring.rotation.x=.55;orbit.add(ring);const hub=new THREE.Mesh(new THREE.SphereGeometry(2.2,24,16),mat(0x9fb9c1,.2,.8,0x477b8a,.8));orbit.add(hub);for(let i=0;i<8;i++){const pod=new THREE.Mesh(new THREE.BoxGeometry(1.2,.65,1.8),mat(0xb6c8c9,.3,.7));const a=i*Math.PI/4;pod.position.set(Math.cos(a)*15,Math.sin(a)*15,0);orbit.add(pod)}orbit.position.set(42,65,-65);scene.add(orbit);
  const tether=new THREE.Mesh(new THREE.CylinderGeometry(.06,.12,64,8),new THREE.MeshBasicMaterial({color:0x73dce5,transparent:true,opacity:.5}));tether.position.set(42,32,-65);scene.add(tether);
  // Undersea domes, suspended far to the side of city.
  const ocean=new THREE.Group();ocean.name="ocean";const domeMat=new THREE.MeshPhysicalMaterial({color:0x6fc7d5,metalness:.15,roughness:.08,transmission:.65,transparent:true,opacity:.38,thickness:1});
  for(let i=0;i<4;i++){const x=35+(i%2)*15,z=35+Math.floor(i/2)*15;const dome=new THREE.Mesh(new THREE.SphereGeometry(6,24,16,0,Math.PI*2,0,Math.PI/2),domeMat);dome.position.set(x,-1,z);ocean.add(dome);const base=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.8,32),mat(0x456d79,.3,.7));base.position.set(x,-.8,z);ocean.add(base);const glow=new THREE.PointLight(0x2ca9c4,8,18);glow.position.set(x,2,z);ocean.add(glow)}ocean.position.set(0,-5,0);scene.add(ocean);
}
function setWorldMood(i){mood=i;const moods=[0x081722,0x0a1c2a,0x15202b,0x091724,0x101c2a,0x0b2028,0x080f21,0x062333,0x101d2b];const colors=[0x081722,0x0a1c2a,0x15202b,0x091724,0x101c2a,0x0b2028,0x080f21,0x062333,0x101d2b];scene.background.setHex(colors[i]);scene.fog.color.setHex(colors[i]);cityGroup.visible=i<6||i===8;stars.visible=i===6||i===8;scene.getObjectByName("orbital").visible=i===6;scene.getObjectByName("ocean").visible=i===7;camera.position.x=[0,8,-8,0,5,-5,4,2,0][i];camera.position.y=[23,27,22,25,22,23,36,16,25][i];camera.position.z=[62,57,62,58,60,60,82,64,68][i];orbitTarget.copy(i===6?new THREE.Vector3(30,34,-35):i===7?new THREE.Vector3(25,0,30):new THREE.Vector3(0,12,0));camera.lookAt(orbitTarget);const offset=camera.position.clone().sub(orbitTarget);orbitSpherical.setFromVector3(offset);}
function renderWorld(){if(!renderer)return;const t=clock.getElapsedTime();const active=panels[sceneIndex];const sceneShift=[0,.35,-.25,.15,0,-.15,.6,.3,0][sceneIndex];if(cityGroup.visible){cityGroup.rotation.y=Math.sin(t*.08)*.012+sceneShift*.025;cityGroup.position.y=Math.sin(t*.22)*.12}
  flyingVehicles.forEach((v,i)=>{const u=v.userData;const a=t*u.speed+u.phase;v.position.set(Math.cos(a)*u.radius, u.baseY+Math.sin(t*.8+i)*.8, Math.sin(a)*u.radius*.64);v.rotation.y=-a+Math.PI/2;v.rotation.z=Math.sin(a*2)*.035});
  groundVehicles.forEach((v,i)=>{const u=v.userData,a=t*u.speed+u.phase;v.position.x=Math.cos(a)*u.radius;v.position.z=Math.sin(a)*u.radius*.75;v.rotation.y=-a+Math.PI/2});
  if(stars)stars.rotation.y=t*.002;
  renderer.render(scene,camera);
}
function applyOrbitCamera(){if(!camera)return;camera.position.setFromSpherical(orbitSpherical).add(orbitTarget);camera.lookAt(orbitTarget)}\nfunction resizeWorld(){if(!renderer||!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.35:1.8));currentX=-targetIndex*innerWidth;track.style.transform=`translate3d(${currentX}px,0,0)`}
$("#soundToggle").addEventListener("click",()=>{const b=$("#soundToggle .sound-bars");b.classList.toggle("off");showToast(b.classList.contains("off")?"INTERFACE SOUND OFF":"INTERFACE SOUND ON")});
try{initWorld()}catch(err){console.error("3D initialization failed:",err);$("#worldCanvas").classList.add("fallback");showToast("3D MODE UNAVAILABLE · SHOWING CINEMATIC FALLBACK")}
updateActive();
if(renderer) setWorldMood(0);
setTimeout(()=>$("#bootScreen").classList.add("done"),1550);
