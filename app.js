import * as THREE from "three";

const $ = (s,root=document)=>root.querySelector(s);
const $$ = (s,root=document)=>[...root.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = matchMedia("(max-width: 640px)").matches;
const viewport=$("#storyViewport"), track=$("#storyTrack"), panels=$$(".story-panel");
const total=panels.length;
let sceneIndex=0, targetIndex=0, currentX=0, raf=0, wheelLock=0, pointerStart=null, toastTimer, orbitDragging=false, orbitPointer=null, orbitTarget=new THREE.Vector3(0,12,0), orbitSpherical=new THREE.Spherical(), orbitLast={x:0,y:0}, corridorActive=true, orbitalActive=false, emergencyActive=false, flightDensity=64, robotDeployment=72, scenarioState=null;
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
  if(world) setWorldMood(sceneIndex);closeInspector();$("#interactionHint").classList.remove("hidden");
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
viewport.addEventListener("contextmenu",e=>e.preventDefault());
viewport.addEventListener("pointerdown",e=>{if(e.button===2&&camera&&!e.target.closest("button,a,input,.object-inspector,.topbar,.bottom-bar,.side-rail,.overview-panel")){e.preventDefault();orbitDragging=true;orbitPointer=e.pointerId;orbitLast={x:e.clientX,y:e.clientY};const offset=camera.position.clone().sub(orbitTarget);orbitSpherical.setFromVector3(offset);viewport.setPointerCapture?.(e.pointerId);viewport.classList.add("is-orbiting");return}if(e.button!==0||e.target.closest("button,a,input,.object-inspector,.topbar,.bottom-bar,.side-rail,.overview-panel"))return;pointerStart={x:e.clientX,y:e.clientY,time:performance.now()};viewport.setPointerCapture?.(e.pointerId)});
viewport.addEventListener("pointermove",e=>{if(!orbitDragging||e.pointerId!==orbitPointer)return;const dx=e.clientX-orbitLast.x,dy=e.clientY-orbitLast.y;orbitLast={x:e.clientX,y:e.clientY};orbitSpherical.theta-=dx*.005;orbitSpherical.phi=clamp(orbitSpherical.phi+dy*.005,.18,Math.PI-.18);applyOrbitCamera()});
function endOrbit(e){if(!orbitDragging||e.pointerId!==orbitPointer)return;orbitDragging=false;orbitPointer=null;viewport.classList.remove("is-orbiting")}
viewport.addEventListener("pointerup",e=>{if(orbitDragging){endOrbit(e);return}if(!pointerStart)return;const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.2){dx<0?next():prev()}else if(Math.abs(dy)>70&&Math.abs(dy)>Math.abs(dx)*1.2){dy<0?next():prev()}else if(Math.abs(dx)<12&&Math.abs(dy)<12){inspectWorld(e)}pointerStart=null});
viewport.addEventListener("pointercancel",endOrbit);
$$("[data-action]").forEach(b=>b.addEventListener("click",()=>handleAction(b.dataset.action)));
function handleAction(action){
  if(action==="enter-city"){goTo(1);showToast("AERO GRID CONNECTED · EXPLORE THE CITY")}
  if(action==="toggle-corridor"){corridorActive=!corridorActive;const b=$("#corridorStatus");b.textContent=corridorActive?"ACTIVE":"CLOSED";const g=scene?.getObjectByName("aero-environment");if(g?.userData.corridor)g.userData.corridor.visible=corridorActive;if(g?.userData.secondaryRoute)g.userData.secondaryRoute.visible=corridorActive;showToast(corridorActive?"CENTRAL CORRIDOR REOPENED":"CENTRAL CORRIDOR CLOSED · ROUTES RE-ROUTED")}
  if(action==="construct"){const n=$("#buildingCount");n.textContent=String(Number(n.textContent)+1);addConstructionToWorld();showToast($("#forgeType").textContent+" ADDED TO 3D CITY MODEL")}
  if(action==="emergency"){emergencyActive=!emergencyActive;const c=scene?.getObjectByName("control-environment");if(c?.userData.alertBeacon)c.userData.alertBeacon.visible=emergencyActive;showToast(emergencyActive?"EMERGENCY DRILL ACTIVE · RESPONSE TEAMS DISPATCHED":"DRILL COMPLETE · RESPONSE NETWORK NOMINAL")}
  if(action==="run-simulation")runScenario();
  if(action==="toggle-orbit"){orbitalActive=!orbitalActive;const s=$("#orbitalState");s.textContent=orbitalActive?"LINK ACTIVE":"STANDBY";const o=scene?.getObjectByName("orbital");if(o?.userData.tether)o.userData.tether.visible=orbitalActive;showToast("ORBITAL CONCEPT LINK "+s.textContent)}
  if(action==="toggle-submersible"){submersible=!submersible;const o=scene?.getObjectByName("ocean");if(o?.userData.submersible)o.userData.submersible.visible=submersible;showToast("SUBMERSIBLE "+(submersible?"DEPLOYED TO DEPTH":"RETURNED TO HABITAT"))}
  if(action==="restart"){goTo(0);showToast("WELCOME BACK TO NEXA WORLD")}
}
let submersible=false;
function bindRange(id,output,fn){const el=$("#"+id);if(!el)return;const update=()=>{const v=Number(el.value);$("#"+output).textContent=fn(v);const pct=(v-Number(el.min))/(Number(el.max)-Number(el.min))*100;el.style.background=`linear-gradient(90deg,var(--cyan) ${pct}%,#34505d ${pct}%)`};el.addEventListener("input",update);update()}
bindRange("trafficRange","trafficValue",v=>v+"%");
$("#trafficRange").addEventListener("input",e=>{flightDensity=Number(e.target.value);$("#flightCount").textContent=Math.round(35+flightDensity*1.45);flyingVehicles.forEach((v,i)=>{v.visible=i<Math.max(1,Math.ceil(flightDensity/100*flyingVehicles.length));v.userData.speedScale=.55+flightDensity/100})});
bindRange("towerHeight","towerHeightValue",v=>v+" M");$("#towerHeight").addEventListener("input",e=>{const forge=scene?.getObjectByName("forge-environment"),core=forge?.userData.core;if(core)core.scale.y=Number(e.target.value)/420});
bindRange("energyRange","energyValue",v=>v+"%");
$("#energyRange").addEventListener("input",e=>{const v=Number(e.target.value);$("#energyMetric").innerHTML=v+"<small>%</small>";if(world?.userData.energyLight)world.userData.energyLight.intensity=.5+v/100*2.4;const control=scene?.getObjectByName("control-environment"),ring=control?.userData.commandRing;if(ring)ring.material.opacity=.25+v/100*.7});
bindRange("populationRange","populationValue",v=>"+"+v+"%");$("#populationRange").addEventListener("input",e=>{const v=Number(e.target.value);if(world?.userData.energyLight)world.userData.energyLight.distance=90+v*1.1;$("#populationMetric").textContent=(120000+v*2150).toLocaleString("en-US")});
bindRange("greenRange","greenValue",v=>v+"%");$("#greenRange").addEventListener("input",e=>{const assets=cityGroup?.userData.greenAssets||[],factor=.28+Number(e.target.value)/100*1.05;assets.forEach((tree,i)=>{tree.scale.setScalar(factor);tree.visible=Number(e.target.value)>4})});
bindRange("mobilityRange","mobilityValue",v=>v+"%");$("#mobilityRange").addEventListener("input",e=>{const v=Number(e.target.value);flyingVehicles.forEach((craft,i)=>{craft.userData.speedScale=.45+v/100*1.4;craft.visible=v>3&&i<Math.max(1,Math.ceil(v/100*flyingVehicles.length))})});
bindRange("robotRange","robotValue",v=>v+"%");
$("#robotRange").addEventListener("input",e=>{robotDeployment=Number(e.target.value);$("#robotCount").textContent=Math.round(350+robotDeployment*29).toLocaleString("en-US");const auto=scene?.getObjectByName("autonomous-environment"),rovers=auto?.userData.rovers||[];rovers.forEach((r,i)=>r.visible=i<Math.max(1,Math.ceil(robotDeployment/100*rovers.length)));if(auto?.userData.depotLight)auto.userData.depotLight.intensity=6+robotDeployment/100*24});
bindRange("depthRange","depthValue",v=>v.toLocaleString("en-US")+" M");
$("#depthRange").addEventListener("input",e=>{const v=Number(e.target.value);$("#depthReadout").textContent=v.toLocaleString("en-US")+" M";const o=scene?.getObjectByName("ocean");if(o?.userData.submersible)o.userData.submersible.position.y=-1-v/4000*5});
let buildType="tower";
$$("[data-build]").forEach(b=>b.addEventListener("click",()=>{$$("[data-build]").forEach(x=>x.classList.toggle("selected",x===b));buildType=b.dataset.build;$("#forgeType").textContent=({tower:"SKY TOWER",bridge:"SKYBRIDGE",hub:"TRANSIT HUB"})[buildType]}));
function runScenario(){const p=Number($("#populationRange").value),g=Number($("#greenRange").value),m=Number($("#mobilityRange").value);const load=clamp(Math.round(28+p*.58-m*.25-g*.12),8,95);const resilience=clamp(Math.round(42+g*.38+m*.22-p*.12),12,96);$("#scenarioResults").innerHTML=`<span>PROJECTED MOBILITY LOAD</span><b>${load}%</b><small>INFRASTRUCTURE RESILIENCE · ${resilience}% / Modelled scenario estimate</small>`;scenarioState={load,resilience};const lab=scene?.getObjectByName("lab-environment");if(lab?.userData.hologram){lab.userData.hologram.scale.setScalar(.75+resilience/160);lab.userData.hologram.material.color.setHex(resilience>65?0x7ce8ee:0xe8bd7b)}showToast("SCENARIO CALCULATED · 3D MODEL UPDATED")}

let world, camera, renderer, cityGroup, flyingVehicles=[], groundVehicles=[], stars, mood=0, clock;
function initWorld(){
  const host=$("#worldCanvas");scene=new THREE.Scene();world=scene;scene.background=new THREE.Color(0x081722);scene.fog=new THREE.FogExp2(0x081722,.012);
  camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,800);camera.position.set(0,23,62);camera.lookAt(0,9,0);
  renderer=new THREE.WebGLRenderer({antialias:!isMobile,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.35:1.8));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;host.appendChild(renderer.domElement);
  const hemi=new THREE.HemisphereLight(0x9bcbdc,0x101923,2.05);scene.add(hemi);
  const moon=new THREE.DirectionalLight(0xc7e8ff,2.2);moon.position.set(-35,55,24);scene.add(moon);
  const warm=new THREE.PointLight(0x4cc8d5,90,140);warm.position.set(22,18,-15);scene.add(warm);world.userData.energyLight=warm;
  const sky=new THREE.Mesh(new THREE.SphereGeometry(380,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:"varying vec3 vWorld; void main(){vec4 p=modelMatrix*vec4(position,1.0);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",fragmentShader:"varying vec3 vWorld; void main(){float h=normalize(vWorld).y;vec3 low=vec3(0.025,0.085,0.12);vec3 mid=vec3(0.055,0.18,0.24);vec3 high=vec3(0.012,0.035,0.07);float a=smoothstep(-0.18,0.38,h);float b=smoothstep(0.22,0.9,h);vec3 col=mix(low,mid,a);col=mix(col,high,b);float glow=exp(-pow((h-0.08)*9.0,2.0));col+=vec3(0.12,0.22,0.23)*glow*0.35;gl_FragColor=vec4(col,1.0);}"}));sky.renderOrder=-100;scene.add(sky);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(10,32,20),new THREE.MeshBasicMaterial({color:0x9ddfe2}));sun.position.set(-48,48,-145);scene.add(sun);const sunHalo=new THREE.Mesh(new THREE.SphereGeometry(16,32,20),new THREE.MeshBasicMaterial({color:0x4e9fae,transparent:true,opacity:.16,side:THREE.BackSide,depthWrite:false}));sunHalo.position.copy(sun.position);scene.add(sunHalo);
  const gold=new THREE.PointLight(0xd8a96d,70,110);gold.position.set(-28,12,-10);scene.add(gold);
  cityGroup=new THREE.Group();cityGroup.userData.greenAssets=[];scene.add(cityGroup);buildCity();buildAerialNetwork();buildStars();buildSpecialWorlds();clock=new THREE.Clock();
  addEventListener("resize",resizeWorld);renderer.setAnimationLoop(renderWorld);
}
let scene;
function mat(color,roughness=.55,metalness=.25,emissive=0x000000,intensity=0){return new THREE.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:intensity})}
const facadeMats=[mat(0x142633,.36,.62),mat(0x203542,.42,.48),mat(0x101d2b,.32,.72),mat(0x2b3c45,.48,.35),mat(0x182d3a,.3,.68)];
const windowMat=mat(0x8fe8e9,.22,.35,0x58cbd4,1.25),goldWindow=mat(0xdcb77e,.25,.4,0xc58b4b,1.1);
function building(x,z,w,h,d,seed){
  const group=new THREE.Group();group.position.set(x,0,z);group.userData.inspectTitle="Future tower";group.userData.inspectDescription="A modular high-rise in the NEXA urban fabric. Its layered facade, illuminated service ribs and rooftop systems connect housing, workspaces and city infrastructure.";group.userData.inspectScene=2;group.userData.inspectSpecs=["MODULAR FACADE","SMART ENERGY","VERTICAL DISTRICT"];
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),facadeMats[seed%facadeMats.length]);body.position.y=h/2;group.add(body);
  const top=new THREE.Mesh(new THREE.BoxGeometry(w*.92,.22,d*.92),mat(0x526c78,.3,.8));top.position.y=h+.1;group.add(top);
  if(seed%4===0){const spire=new THREE.Mesh(new THREE.CylinderGeometry(.04,.18,h*.24,5),mat(0x668c99,.3,.8,0x315b69,.5));spire.position.y=h+h*.12;group.add(spire)}
  if(seed%5===0){const crown=new THREE.Mesh(new THREE.BoxGeometry(w*.72,Math.max(.8,h*.055),d*.72),mat(0x365a68,.28,.82,0x1b6975,.5));crown.position.y=h*.84;group.add(crown);const beacon=new THREE.Mesh(new THREE.SphereGeometry(.18,8,8),new THREE.MeshBasicMaterial({color:0xffd69a}));beacon.position.y=h+1.1;group.add(beacon)}
  if(seed%3===1){for(const side of [-1,1]){const rib=new THREE.Mesh(new THREE.BoxGeometry(.09,h*.92,.09),mat(0x5e8791,.25,.72,0x1d7b86,.45));rib.position.set(side*(w/2-.16),h*.5,d/2+.055);group.add(rib)}}
  const rows=Math.min(18,Math.floor(h/2.1)),cols=Math.max(2,Math.floor(w/.85));
  const geo=new THREE.BoxGeometry(.36,.065,.035),litMatrices=[],goldMatrices=[],dummy=new THREE.Object3D();
  const pushWindow=(list,x,y,z,rotationY=0)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,rotationY,0);dummy.scale.set(1,1,1);dummy.updateMatrix();list.push(dummy.matrix.clone())};
  for(let r=1;r<rows;r++)for(let c=0;c<cols;c++){if(((r*7+c*11+seed*3)%9)<5)continue;const list=(r+c+seed)%7===0?goldMatrices:litMatrices,px=-w/2+.48+c*(w-.9)/Math.max(1,cols-1),py=r*(h/rows);pushWindow(list,px,py,d/2+.022);pushWindow(list,px,py,-d/2-.022,Math.PI);if(c===0&&seed%3===0){pushWindow(list,w/2+.022,py,0,Math.PI/2);pushWindow(list,-w/2-.022,py,0,-Math.PI/2)}}
  for(const [matr,material] of [[litMatrices,windowMat],[goldMatrices,goldWindow]])if(matr.length){const inst=new THREE.InstancedMesh(geo,material,matr.length);matr.forEach((matrix,index)=>inst.setMatrixAt(index,matrix));inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();group.add(inst)}
  if(seed%3===0){const strip=new THREE.Mesh(new THREE.BoxGeometry(.055,h*.8,.05),mat(0x74e2e8,.2,.4,0x3bbecb,1.5));strip.position.set(w/2-.13,h*.5,d/2+.04);group.add(strip)}
  if(seed%7===0){const garden=new THREE.Mesh(new THREE.BoxGeometry(w*.68,.16,d*.68),mat(0x286e62,.9,.05,0x103d32,.35));garden.position.y=h+.24;group.add(garden);for(let t=0;t<3;t++){const shrub=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,0),mat(0x397f69,.9,.02));shrub.position.set((t-1)*w*.18,h+.8,0);group.add(shrub)}}
  if(seed%9===0){const pad=new THREE.Mesh(new THREE.RingGeometry(1.1,1.28,32),goldWindow);pad.rotation.x=-Math.PI/2;pad.position.y=h+.26;group.add(pad)}
  cityGroup.add(group);return group;
}
function setInspect(o,title,description,sceneId,specs=[]){o.userData.inspectTitle=title;o.userData.inspectDescription=description;o.userData.inspectScene=sceneId;o.userData.inspectSpecs=specs;return o}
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
    bridge.position.set(x,18+Math.random()*12,z);setInspect(bridge,"Skybridge connection","An elevated pedestrian and transit connection links adjacent vertical districts.",2,["ELEVATED LINK","DISTRICT CONNECTOR"]);cityGroup.add(bridge);
    for(let k=-1;k<=1;k++){const support=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,bridge.position.y,8),mat(0x526d78,.3,.8));support.position.set(x+k*9,bridge.position.y/2,z);cityGroup.add(support)}
  }else{
    const hub=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(5,6,1.5,12),mat(0x526c78,.3,.75));base.position.y=1;hub.add(base);
    const core=new THREE.Mesh(new THREE.CylinderGeometry(2,2.8,8,10),mat(0x1a3b48,.25,.8,0x2b9eaa,.9));core.position.y=5.5;hub.add(core);
    const roof=new THREE.Mesh(new THREE.TorusGeometry(4.2,.18,8,48),new THREE.MeshBasicMaterial({color:0x70e2e8}));roof.rotation.x=Math.PI/2;roof.position.y=9.5;hub.add(roof);
    hub.position.set(x,0,z);setInspect(hub,"Autonomous transit hub","A compact mobility interchange links local transit, aerial arrivals and pedestrian movement.",2,["MULTIMODAL","TRANSIT HUB"]);cityGroup.add(hub);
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
  for(let i=0;i<22;i++){const tree=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,2,6),mat(0x5e5545));trunk.position.y=1;tree.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,1),mat(0x286e62,.9,.05,0x103d32,.4));crown.position.y=2.3;tree.add(crown);tree.position.set(-45+(i%8)*12,0,35+Math.floor(i/8)*6);cityGroup.add(tree);cityGroup.userData.greenAssets.push(tree)}
  // ground route markers
  const ringMat=new THREE.MeshBasicMaterial({color:0x72dbe2,transparent:true,opacity:.42,side:THREE.DoubleSide});for(let i=0;i<8;i++){const ring=new THREE.Mesh(new THREE.RingGeometry(1.7,1.9,48),ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(-50+i*14,.08,0);cityGroup.add(ring)}
}
function makeVehicle(color=0xe7f5f5){
  const g=new THREE.Group();g.userData.inspectTitle="AERO GRID / Autonomous aircraft";g.userData.inspectDescription="An electric vertical-takeoff craft follows dynamically assigned aerial corridors. Its flight path is coordinated with vertiports, airspace sensors and other autonomous vehicles.";g.userData.inspectScene=1;g.userData.inspectSpecs=["ELECTRIC VTOL","AUTONOMOUS PILOT","LIVE ROUTING"];const shell=new THREE.Mesh(new THREE.CapsuleGeometry(.45,.85,4,8),new THREE.MeshStandardMaterial({color,metalness:.8,roughness:.22,emissive:0x152e37,emissiveIntensity:.5}));shell.rotation.z=Math.PI/2;g.add(shell);
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(.3,12,8),new THREE.MeshPhysicalMaterial({color:0x78dfe7,metalness:.2,roughness:.08,transmission:.25,transparent:true,opacity:.9,emissive:0x235d66,emissiveIntensity:.8}));canopy.scale.set(1.25,.45,.85);canopy.position.y=.27;g.add(canopy);
  for(const s of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.85,.07,.13),mat(0x748f9b,.3,.8));arm.position.set(0,.05,s*.56);g.add(arm);const rotor=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.045,16),new THREE.MeshBasicMaterial({color:0x73dce5,transparent:true,opacity:.65}));rotor.position.set(0,.12,s*.85);g.add(rotor)}
  const light=new THREE.PointLight(0x72e5ed,2,6);light.position.set(0,0,0);g.add(light);return g;
}
function buildAerialNetwork(){for(let i=0;i<18;i++){const v=makeVehicle(i%4===0?0xd8b77b:0xe0eff1);v.position.set(-75+Math.random()*150,20+Math.random()*19,-35+Math.random()*70);v.userData={phase:Math.random()*Math.PI*2,radius:25+Math.random()*50,speed:.035+Math.random()*.045,baseY:v.position.y};scene.add(v);flyingVehicles.push(v)}for(let i=0;i<9;i++){const v=makeVehicle(0x9dbac2);v.scale.setScalar(.55);v.position.set(-80+Math.random()*160,2.2,-45+Math.random()*90);v.userData={phase:Math.random()*Math.PI*2,radius:25+Math.random()*55,speed:.018+Math.random()*.03,baseY:2.2,ground:true};scene.add(v);groundVehicles.push(v)}}
function buildStars(){const count=isMobile?500:1100,geo=new THREE.BufferGeometry(),arr=new Float32Array(count*3);for(let i=0;i<count;i++){arr[i*3]=(Math.random()-.5)*260;arr[i*3+1]=20+Math.random()*100;arr[i*3+2]=(Math.random()-.5)*180}geo.setAttribute("position",new THREE.BufferAttribute(arr,3));stars=new THREE.Points(geo,new THREE.PointsMaterial({color:0x9fcbd5,size:.22,transparent:true,opacity:.55}));scene.add(stars)}
function buildSpecialWorlds(){
  const makeGroup=(name)=>{const g=new THREE.Group();g.name=name;scene.add(g);return g};
  const metal=mat(0x526d7a,.28,.82,0x153b49,.35),dark=mat(0x10232e,.42,.7),glow=new THREE.MeshBasicMaterial({color:0x72e5ed}),goldGlow=new THREE.MeshBasicMaterial({color:0xe8bd7b});
  const setInspect=(o,title,description,sceneId,specs=[])=>{o.userData.inspectTitle=title;o.userData.inspectDescription=description;o.userData.inspectScene=sceneId;o.userData.inspectSpecs=specs;return o};
  const addBeacon=(g,x,y,z,color=0x72e5ed)=>{const b=new THREE.Mesh(new THREE.SphereGeometry(.32,12,10),new THREE.MeshBasicMaterial({color}));b.position.set(x,y,z);g.add(b);const l=new THREE.PointLight(color,5,12);l.position.set(x,y,z);g.add(l);return b};

  // AERO GRID: elevated vertiport, landing decks and luminous flight corridors.
  const aero=makeGroup("aero-environment");
  const terminal=new THREE.Group();terminal.position.set(-15,0,-8);aero.add(terminal);
  const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.1,3.2,22,12),mat(0x284653,.28,.78,0x1a5665,.45));tower.position.y=11;terminal.add(tower);
  for(let y of [5,10,15,20]){const band=new THREE.Mesh(new THREE.TorusGeometry(2.5,.13,8,40),glow);band.rotation.x=Math.PI/2;band.position.y=y;terminal.add(band)}
  const deck=new THREE.Mesh(new THREE.CylinderGeometry(11,12,1.1,48),mat(0x1b3541,.36,.76));deck.position.y=22;terminal.add(deck);
  const landingRing=new THREE.Mesh(new THREE.TorusGeometry(8.5,.16,8,64),goldGlow);landingRing.rotation.x=Math.PI/2;landingRing.position.y=22.7;terminal.add(landingRing);
  const padMark=new THREE.Mesh(new THREE.RingGeometry(3.4,3.55,48),glow);padMark.rotation.x=-Math.PI/2;padMark.position.y=22.65;terminal.add(padMark);
  setInspect(terminal,"AERO GRID / Vertiport One","A multi-level aerial terminal coordinates autonomous passenger craft, charging, boarding and protected approach paths. Flight corridors adapt as traffic density changes.",1,["VERTIPORT","AUTONOMOUS FLIGHT","DYNAMIC ROUTING"]);
  for(let i=0;i<3;i++){const mast=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,18+i*3,8),metal);mast.position.set(17+i*7,9+i*1.5,-17+i*5);aero.add(mast);addBeacon(aero,17+i*7,19+i*1.5,-17+i*5)}
  const routeCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-45,25,-24),new THREE.Vector3(-20,35,-8),new THREE.Vector3(8,31,12),new THREE.Vector3(38,25,25)]);
  const route=new THREE.Mesh(new THREE.TubeGeometry(routeCurve,90,.12,8,false),glow);aero.add(route);aero.userData.corridor=route;
  const routeCurve2=new THREE.CatmullRomCurve3([new THREE.Vector3(-35,18,32),new THREE.Vector3(-8,28,14),new THREE.Vector3(20,29,-8),new THREE.Vector3(45,20,-28)]);
  const secondaryRoute=new THREE.Mesh(new THREE.TubeGeometry(routeCurve2,90,.08,8,false),goldGlow);aero.add(secondaryRoute);aero.userData.secondaryRoute=secondaryRoute;

  // CITY FORGE: tower under construction, cranes, scaffold and active lift core.
  const forge=makeGroup("forge-environment");
  const core=new THREE.Group();core.position.set(16,0,-7);forge.add(core);
  const foundation=new THREE.Mesh(new THREE.CylinderGeometry(8,9,2,12),dark);foundation.position.y=1;core.add(foundation);
  const unfinished=new THREE.Mesh(new THREE.BoxGeometry(9,34,9),mat(0x29434e,.5,.55));unfinished.position.y=19;core.add(unfinished);forge.userData.previewTower=unfinished;
  for(let y=5;y<36;y+=5){const slab=new THREE.Mesh(new THREE.BoxGeometry(10.5,.38,10.5),metal);slab.position.y=y;core.add(slab)}
  for(let x of [-5,5])for(let z of [-5,5]){const col=new THREE.Mesh(new THREE.BoxGeometry(.28,38,.28),goldGlow);col.position.set(x,19,z);core.add(col)}
  const crane=new THREE.Group();crane.position.set(1,39,0);core.add(crane);forge.userData.core=core;
  const mast=new THREE.Mesh(new THREE.BoxGeometry(.65,28,.65),goldGlow);mast.position.y=0;crane.add(mast);
  const boom=new THREE.Mesh(new THREE.BoxGeometry(29,.55,.65),metal);boom.position.set(12,13,0);crane.add(boom);
  const counter=new THREE.Mesh(new THREE.BoxGeometry(5,2,2),dark);counter.position.set(-5,12,0);crane.add(counter);
  const cable=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,12,6),glow);cable.position.set(20,6,0);crane.add(cable);
  const load=new THREE.Mesh(new THREE.BoxGeometry(3,3,3),mat(0x7c9ca3,.28,.65,0x4abac5,.7));load.position.set(20,0,0);crane.add(load);
  setInspect(core,"CITY FORGE / Active Construction","A live construction zone combines precision tower fabrication, modular floor plates, vertical logistics and crane-assisted assembly. Select a building type in the control panel to add it to the 3D city.",2,["MODULAR BUILD","TOWER CRANE","LIVE CITY MODEL"]);
  for(let i=0;i<5;i++){const scaffold=new THREE.Mesh(new THREE.BoxGeometry(.18,30,.18),goldGlow);scaffold.position.set(9+i*2,15,0);core.add(scaffold)}

  // NEXA CONTROL: central command spire and spatial data rings.
  const control=makeGroup("control-environment");
  const command=new THREE.Group();command.position.set(0,0,-9);control.add(command);
  const plinth=new THREE.Mesh(new THREE.CylinderGeometry(12,14,2,48),dark);plinth.position.y=1;command.add(plinth);
  const monolith=new THREE.Mesh(new THREE.CylinderGeometry(3.2,4.4,28,8),mat(0x1c3d4b,.22,.82,0x287c8a,.8));monolith.position.y=16;command.add(monolith);const alertBeacon=new THREE.Mesh(new THREE.TorusGeometry(5,.24,8,48),new THREE.MeshBasicMaterial({color:0xff554f}));alertBeacon.rotation.x=Math.PI/2;alertBeacon.position.y=30;alertBeacon.visible=false;command.add(alertBeacon);control.userData.alertBeacon=alertBeacon;
  const ring1=new THREE.Mesh(new THREE.TorusGeometry(10,.18,8,90),glow);ring1.position.y=10;ring1.rotation.x=.18;command.add(ring1);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(14,.1,8,100),goldGlow);ring2.position.y=18;ring2.rotation.x=1.1;command.add(ring2);control.userData.commandRing=ring2;
  for(let i=0;i<6;i++){const p=new THREE.Mesh(new THREE.BoxGeometry(2.4,4,1.3),metal);const a=i*Math.PI/3;p.position.set(Math.cos(a)*8,4,Math.sin(a)*8);p.lookAt(0,4,0);command.add(p)}
  setInspect(command,"NEXA CONTROL / City Intelligence","The command layer visualises energy, water, mobility and network health as one coordinated system. Its operations model helps operators identify stress, compare responses and trigger emergency procedures.",3,["ENERGY GRID","TRANSIT FLOW","NETWORK HEALTH"]);
  for(let i=0;i<12;i++){const dot=new THREE.Mesh(new THREE.SphereGeometry(.2,8,8),i%3===0?goldGlow:glow);const a=i*Math.PI/6;dot.position.set(Math.cos(a)*18,12+Math.sin(a*2)*4,Math.sin(a)*18);control.add(dot)}

  // FUTURE LAB: transparent research domes, test chamber and holographic field.
  const lab=makeGroup("lab-environment");
  const labHub=new THREE.Group();labHub.position.set(-2,0,-8);lab.add(labHub);
  const labBase=new THREE.Mesh(new THREE.CylinderGeometry(15,16,1.4,48),dark);labBase.position.y=.7;labHub.add(labBase);
  for(let i=0;i<3;i++){const x=-11+i*11,z=(i%2)*8;const dome=new THREE.Mesh(new THREE.SphereGeometry(5.5,28,18,0,Math.PI*2,0,Math.PI/2),new THREE.MeshPhysicalMaterial({color:0x8bdde2,metalness:.12,roughness:.08,transmission:.72,transparent:true,opacity:.28,thickness:.7}));dome.position.set(x,1.4,z);labHub.add(dome);const baseRing=new THREE.Mesh(new THREE.TorusGeometry(5.5,.16,8,48),glow);baseRing.rotation.x=Math.PI/2;baseRing.position.set(x,1.5,z);labHub.add(baseRing);const pod=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.8,4,12),mat(0x345966,.22,.82,0x3b9eaa,.8));pod.position.set(x,3,z);labHub.add(pod)}
  const holo=new THREE.Mesh(new THREE.TorusKnotGeometry(4,.13,120,12,2,5),new THREE.MeshBasicMaterial({color:0x7ce8ee,wireframe:true,transparent:true,opacity:.85}));holo.position.set(0,13,0);labHub.add(holo);lab.userData.hologram=holo;
  setInspect(labHub,"FUTURE LAB / Scenario Chamber","Research habitats test alternative city futures. Change population, green infrastructure and autonomous mobility to model how different design decisions affect mobility load and resilience.",4,["SCENARIO ENGINE","WHAT-IF MODELS","RESILIENCE TESTING"]);

  // AUTONOMOUS CITY: robotic assembly line, warehouse and service rovers.
  const auto=makeGroup("autonomous-environment");
  const depot=new THREE.Group();depot.position.set(0,0,-10);auto.add(depot);
  const hall=new THREE.Mesh(new THREE.BoxGeometry(32,12,19),mat(0x1a303b,.48,.6));hall.position.y=6;depot.add(hall);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(34,.5,21),metal);roof.position.y=12.2;depot.add(roof);
  for(let i=0;i<5;i++){const door=new THREE.Mesh(new THREE.BoxGeometry(4,7,.18),glow);door.position.set(-12+i*6,4.5,9.62);depot.add(door)}
  for(let i=0;i<3;i++){const arm=new THREE.Group();arm.position.set(-9+i*9,8,0);depot.add(arm);const baseArm=new THREE.Mesh(new THREE.CylinderGeometry(1.1,1.3,1.2,12),metal);baseArm.position.y=.6;arm.add(baseArm);const upright=new THREE.Mesh(new THREE.BoxGeometry(.65,6,.65),goldGlow);upright.position.y=4;arm.add(upright);const upper=new THREE.Mesh(new THREE.BoxGeometry(7,.55,.55),metal);upper.position.set(3,7,0);arm.add(upper);const claw=new THREE.Mesh(new THREE.BoxGeometry(.7,2,.7),glow);claw.position.set(6,6,0);arm.add(claw);arm.userData.base=i}
  const depotLight=new THREE.PointLight(0x55cbd5,18,65);depotLight.position.set(0,18,0);depot.add(depotLight);auto.userData.depotLight=depotLight;const roverFleet=[];for(let i=0;i<4;i++){const rover=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(3,1.1,2),mat(0x8ba6aa,.25,.78));body.position.y=1.2;rover.add(body);for(let s of [-1,1])for(let z of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.3,12),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(s*1.25,.6,z*.8);rover.add(wheel)}rover.position.set(-12+i*8,0,13);rover.userData.phase=i;depot.add(rover);roverFleet.push(rover)}auto.userData.rovers=roverFleet;
  setInspect(depot,"AUTONOMOUS CITY / Robotics Depot","Robotic construction arms, autonomous service rovers and logistics bays coordinate maintenance and material movement. Fleet deployment controls change the number of active units in the simulation.",5,["ROBOTIC ASSEMBLY","SERVICE ROVERS","PREDICTIVE MAINTENANCE"]);

  // BEYOND EARTH: orbital habitat ring, central station and Earth below.
  const orbit=makeGroup("orbital");
  const earth=new THREE.Mesh(new THREE.SphereGeometry(12,48,32),new THREE.MeshStandardMaterial({color:0x1d6680,roughness:.82,metalness:.05,emissive:0x0c283b,emissiveIntensity:.25}));earth.position.set(0,-12,-12);orbit.add(earth);
  const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(12.35,48,32),new THREE.MeshBasicMaterial({color:0x51c8e4,transparent:true,opacity:.16,side:THREE.BackSide}));atmosphere.position.copy(earth.position);orbit.add(atmosphere);
  const habitatRing=new THREE.Mesh(new THREE.TorusGeometry(24,.55,12,160),metal);habitatRing.rotation.x=.68;orbit.add(habitatRing);
  const habitatGlow=new THREE.Mesh(new THREE.TorusGeometry(24,.12,8,160),glow);habitatGlow.rotation.x=.68;orbit.add(habitatGlow);
  const station=new THREE.Mesh(new THREE.CylinderGeometry(3,3,8,16),mat(0x9fb9c1,.22,.82,0x4b8c9a,.7));station.rotation.z=Math.PI/2;orbit.add(station);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;const pod=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.2,3.6),mat(0xb6c8c9,.28,.72));pod.position.set(Math.cos(a)*24,Math.sin(a)*24,0);pod.lookAt(0,0,0);orbit.add(pod);addBeacon(orbit,Math.cos(a)*24,Math.sin(a)*24,0,i%3===0?0xe8bd7b:0x72e5ed)}
  const tether=new THREE.Mesh(new THREE.CylinderGeometry(.08,.16,38,8),glow);tether.position.set(0,8,-12);tether.visible=false;orbit.add(tether);orbit.userData.tether=tether;
  setInspect(orbit,"BEYOND EARTH / Orbital Habitat","A speculative orbital settlement links rotating habitats, station modules and Earth-facing infrastructure. This concept scene explores how future communities could extend beyond the atmosphere.",6,["ORBITAL HABITAT","EARTH LINK","SPACE INFRASTRUCTURE"]);

  // OCEAN FRONTIER: deep-sea habitat, pressure domes, research spine and submersible.
  const ocean=makeGroup("ocean");
  const seabed=new THREE.Mesh(new THREE.PlaneGeometry(170,130),mat(0x082b3b,.98,.05));seabed.rotation.x=-Math.PI/2;seabed.position.y=-5;ocean.add(seabed);const abyssLight=new THREE.PointLight(0x1689a9,26,110);abyssLight.position.set(0,22,10);ocean.add(abyssLight);const deepFill=new THREE.PointLight(0x2f9eb2,14,90);deepFill.position.set(-35,5,-28);ocean.add(deepFill);
  const domeMat=new THREE.MeshPhysicalMaterial({color:0x6fc7d5,metalness:.12,roughness:.06,transmission:.78,transparent:true,opacity:.34,thickness:1.2,side:THREE.DoubleSide});
  for(let i=0;i<5;i++){const x=-22+(i%3)*22,z=-12+Math.floor(i/3)*22;const domeGroup=new THREE.Group();domeGroup.position.set(x,-4,z);ocean.add(domeGroup);const dome=new THREE.Mesh(new THREE.SphereGeometry(7,32,20,0,Math.PI*2,0,Math.PI/2),domeMat);dome.position.y=1;domeGroup.add(dome);const base=new THREE.Mesh(new THREE.CylinderGeometry(7,7,.8,40),mat(0x456d79,.3,.72));base.position.y=-3;domeGroup.add(base);const inner=new THREE.Mesh(new THREE.CylinderGeometry(2.3,2.3,3,12),mat(0x1a5363,.3,.72,0x247e95,.8));inner.position.y=-1.5;domeGroup.add(inner);const ring=new THREE.Mesh(new THREE.TorusGeometry(7,.15,8,48),glow);ring.rotation.x=Math.PI/2;ring.position.y=-2.6;domeGroup.add(ring);setInspect(domeGroup,"OCEAN FRONTIER / Pressure Habitat","A modular deep-ocean research habitat uses transparent pressure domes, sealed access corridors and marine sensor networks. The depth control changes the habitat's conceptual operating depth.",7,["PRESSURE SHELL","MARINE SENSORS","SUBSEA TRANSIT"])}
  const tunnel=new THREE.Mesh(new THREE.CylinderGeometry(1.3,1.3,44,16,1,true),new THREE.MeshPhysicalMaterial({color:0x6fd5e4,transmission:.65,transparent:true,opacity:.22,roughness:.1,side:THREE.DoubleSide}));tunnel.rotation.z=Math.PI/2;tunnel.position.set(0,-3,0);ocean.add(tunnel);
  const bubbleGeo=new THREE.BufferGeometry(),bubblePos=new Float32Array(180*3);for(let i=0;i<180;i++){bubblePos[i*3]=(Math.random()-.5)*110;bubblePos[i*3+1]=-4+Math.random()*45;bubblePos[i*3+2]=(Math.random()-.5)*90}bubbleGeo.setAttribute("position",new THREE.BufferAttribute(bubblePos,3));const bubbles=new THREE.Points(bubbleGeo,new THREE.PointsMaterial({color:0x75d9e8,size:.42,transparent:true,opacity:.42}));ocean.add(bubbles);ocean.userData.bubbles=bubbles;
  const sub=new THREE.Group();sub.name="submersible";sub.visible=false;const hull=new THREE.Mesh(new THREE.CapsuleGeometry(1.2,5,6,12),mat(0xb6c6c6,.2,.8,0x2d7483,.6));hull.rotation.z=Math.PI/2;sub.add(hull);const window=new THREE.Mesh(new THREE.SphereGeometry(.9,16,12),new THREE.MeshPhysicalMaterial({color:0x7ce3ed,transmission:.6,transparent:true,opacity:.7}));window.scale.set(1.3,.7,.8);window.position.x=1.6;sub.add(window);sub.position.set(0,-1,17);ocean.add(sub);setInspect(sub,"Deep Explorer / Submersible","A crewed research craft surveys the habitat perimeter, checks structural sensors and maps the surrounding marine environment.",7,["DEEP EXPLORATION","REMOTE SENSING"]);
  ocean.userData.submersible=sub;
}
function setWorldMood(i){
  mood=i;
  const colors=[0x081722,0x0a1c2a,0x15202b,0x091724,0x101c2a,0x0b2028,0x071321,0x062333,0x101d2b];
  scene.background.setHex(colors[i]);scene.fog.color.setHex(colors[i]);
  cityGroup.visible=i<=5||i===8;
  flyingVehicles.forEach(v=>v.visible=i<=5||i===8);groundVehicles.forEach(v=>v.visible=i<=5||i===8);
  stars.visible=i===6||i===8;
  ["aero-environment","forge-environment","control-environment","lab-environment","autonomous-environment","orbital","ocean"].forEach((name,k)=>{const g=scene.getObjectByName(name);if(g)g.visible=(i===k+1)});
  const positions=[
    [0,24,66],[4,31,65],[12,28,61],[0,30,65],[-3,25,58],[0,24,62],[0,12,31],[0,9,34],[0,25,70]
  ];
  camera.position.set(...positions[i]);
  orbitTarget.set(...([ [0,12,0],[0,12,0],[8,12,-5],[0,12,-5],[-2,8,-5],[0,8,-5],[0,0,-8],[0,-1,0],[0,12,0] ][i]));
  camera.lookAt(orbitTarget);
  orbitSpherical.setFromVector3(camera.position.clone().sub(orbitTarget));
}
const worldRaycaster=new THREE.Raycaster(),worldPointer=new THREE.Vector2();
function showInspector(object){
  let target=object;while(target&&!target.userData.inspectTitle)target=target.parent;
  if(!target)return;
  $("#inspectorKicker").textContent=locationNames[target.userData.inspectScene??sceneIndex]+" / SYSTEM DETAIL";
  $("#inspectorTitle").textContent=target.userData.inspectTitle;
  $("#inspectorDescription").textContent=target.userData.inspectDescription;
  $("#inspectorSpecs").innerHTML=(target.userData.inspectSpecs||[]).map(x=>"<span>"+x+"</span>").join("");
  $("#inspectorAction").dataset.go=String(target.userData.inspectScene??sceneIndex);
  $("#objectInspector").classList.add("open");$("#objectInspector").setAttribute("aria-hidden","false");
  $("#interactionHint").classList.add("hidden");
}
function closeInspector(){$("#objectInspector").classList.remove("open");$("#objectInspector").setAttribute("aria-hidden","true")}
$("#inspectorClose").addEventListener("click",closeInspector);
$("#inspectorAction").addEventListener("click",()=>{const n=Number($("#inspectorAction").dataset.go);closeInspector();goTo(n)});
function inspectWorld(e){
  if(!renderer||!camera||e.target.closest("button,a,input,.object-inspector"))return;
  const rect=renderer.domElement.getBoundingClientRect();
  worldPointer.x=((e.clientX-rect.left)/rect.width)*2-1;
  worldPointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
  worldRaycaster.setFromCamera(worldPointer,camera);
  const hits=worldRaycaster.intersectObjects(scene.children,true);
  for(const hit of hits){let node=hit.object,hidden=false;while(node&&node!==scene){if(!node.visible){hidden=true;break}node=node.parent}if(hidden)continue;node=hit.object;while(node&&!node.userData.inspectTitle)node=node.parent;if(node){showInspector(node);return}}
}
function renderWorld(){if(!renderer)return;const t=clock.getElapsedTime();const sceneShift=[0,.35,-.25,.15,0,-.15,.6,.3,0][sceneIndex];if(cityGroup.visible){cityGroup.rotation.y=Math.sin(t*.08)*.012+sceneShift*.025;cityGroup.position.y=Math.sin(t*.22)*.12}
  flyingVehicles.forEach((v,i)=>{const u=v.userData;const a=t*u.speed*(u.speedScale||1)+u.phase;v.position.set(Math.cos(a)*u.radius, u.baseY+Math.sin(t*.8+i)*.8, Math.sin(a)*u.radius*.64);v.rotation.y=-a+Math.PI/2;v.rotation.z=Math.sin(a*2)*.035});
  groundVehicles.forEach((v,i)=>{const u=v.userData,a=t*u.speed+u.phase;v.position.x=Math.cos(a)*u.radius;v.position.z=Math.sin(a)*u.radius*.75;v.rotation.y=-a+Math.PI/2});
  const labEnv=scene.getObjectByName("lab-environment");if(labEnv?.userData.hologram){const k=labEnv.userData.hologram;k.rotation.y=t*.22;k.rotation.x=t*.13}
  const auto=scene.getObjectByName("autonomous-environment");if(auto){const depot=auto.children[0];depot?.children.forEach(o=>{if(o.type==="Group"&&o.userData.base!==undefined){o.rotation.y=Math.sin(t*.65+o.userData.base)*.22}})}
  const ocean=scene.getObjectByName("ocean");if(ocean?.userData.submersible&&submersible){const sub=ocean.userData.submersible;sub.position.x=Math.sin(t*.28)*13;sub.position.y=-1+Math.sin(t*.9)*.55;sub.rotation.y=Math.cos(t*.28)*.18}if(ocean?.userData.bubbles){ocean.userData.bubbles.position.y=Math.sin(t*.2)*.7;ocean.userData.bubbles.rotation.y=t*.006}
  const forge=scene.getObjectByName("forge-environment");if(forge){const crane=forge.children[0]?.children.find(o=>o.type==="Group");if(crane)crane.rotation.y=Math.sin(t*.18)*.08}
  const controlEnv=scene.getObjectByName("control-environment");if(controlEnv?.userData.commandRing)controlEnv.userData.commandRing.rotation.y=t*.12;if(emergencyActive){const c=controlEnv?.userData.alertBeacon;if(c)c.rotation.z=t*1.8}if(stars)stars.rotation.y=t*.002;
  renderer.render(scene,camera);
}
function applyOrbitCamera(){if(!camera)return;camera.position.setFromSpherical(orbitSpherical).add(orbitTarget);camera.lookAt(orbitTarget)}
function resizeWorld(){if(!renderer||!camera)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.35:1.8));currentX=-targetIndex*innerWidth;track.style.transform=`translate3d(${currentX}px,0,0)`}
$("#soundToggle").addEventListener("click",()=>{const b=$("#soundToggle .sound-bars");b.classList.toggle("off");showToast(b.classList.contains("off")?"INTERFACE SOUND OFF":"INTERFACE SOUND ON")});
try{initWorld()}catch(err){console.error("3D initialization failed:",err);$("#worldCanvas").classList.add("fallback");showToast("3D MODE UNAVAILABLE · SHOWING CINEMATIC FALLBACK")}
updateActive();
if(renderer) setWorldMood(0);
setTimeout(()=>$("#bootScreen").classList.add("done"),1550);
