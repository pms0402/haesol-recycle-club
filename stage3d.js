import * as THREE from "./vendor/three.module.min.js";
import {makeRoom,makeBins,makeHands,makeCollector,makeLift,makeServiceDeck,makeHandTools,binSpots} from "./models3d.js?v=15";
import {makePileField} from "./piles3d.js?v=16";
import {cellsNear,closestCells,distanceToCell,shopSpot} from "./scatter.js?v=7";
import {deckSpacing,floorHeightAt,startPlatform} from "./heap.js?v=3";
import {makeDistantPiles} from "./distant-piles.js?v=2";
import {reflectionMap,visualAssets,yardSky} from "./visuals3d.js?v=5";
import {articulateWorkArm,gripNozzle,poseWorkHand} from "./hands3d.js?v=12";
import {blendGripPose,carryGripPose,createGraspDisplay,floorGripPose,reachProgress,viewPose} from "./grasp3d.js?v=12";
import {compressible,pressShape,wasteById,wasteDimensions} from "./waste.js";
import {showWaste} from "./waste3d.js?v=7";

const eyeHeight=1.72;
const walkSpeed=.00284;
const runSpeed=.00483;
const spawn={x:startPlatform.x,z:startPlatform.z,yaw:-.028,pitch:-.15};
const clamp=THREE.MathUtils.clamp;
const mix=THREE.MathUtils.lerp;
const keyDirections={
  KeyW:[0,-1],ArrowUp:[0,-1],KeyS:[0,1],ArrowDown:[0,1],
  KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0],
};
const sprintControls=new Set(["ShiftLeft","ShiftRight","SprintTouch"]);
function yardFixtures(level) {
  const bins=Object.entries(binSpots).map(([type,[x,z]])=>({
    id:"bin-"+type,kind:"bin",type,x,z,y:level*deckSpacing,standX:3.51,standZ:z,reach:1.83,level,
  }));
  return level===0 ? [...bins,{...shopSpot,level:0}] : bins;
}

export function createStage(canvas, {onFocus,onGrab,onDrag,onRelease,onPointerMode,onUse,onRange,onScan,onLift=()=>{}}) {
  const context=canvas.getContext("webgl2",{antialias:true,alpha:false});
  if (!context) return null;
  const renderer=new THREE.WebGLRenderer({canvas,context,antialias:true});
  const rendererInfo=context.getExtension("WEBGL_debug_renderer_info");
  const software=rendererInfo && /swiftshader|llvmpipe/i.test(context.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
  renderer.autoClear=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.94;

  const scene=new THREE.Scene();
  scene.background=yardSky();
  const fieldDistance=software ? 5.9 : 8.4;
  const horizon=software ? 58 : 84;
  scene.fog=new THREE.Fog("#b9c5c7",15,horizon+10);
  scene.add(new THREE.HemisphereLight("#dfebf3","#a29b8c",.93));
  const reflection=reflectionMap(renderer);
  scene.environment=reflection.texture;
  scene.environmentIntensity=.51;
  const sun=new THREE.DirectionalLight("#fff1dd",2.54);
  sun.position.set(-4.65,9.3,5.8);
  sun.target.position.set(.58,.30,-1.70);
  sun.castShadow=true;
  const shadowSize=software ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:1,far:24});
  sun.shadow.bias=-.00014;
  sun.shadow.normalBias=.026;
  sun.shadow.radius=3;
  scene.add(sun,sun.target);

  const collector=makeCollector(scene);
  let collectorCargo;
  const props=Object.fromEntries(Object.keys(binSpots).map(type=>[type,{}]));
  const indicatorGeometry=new THREE.TorusGeometry(1,.022,6,48);
  indicatorGeometry.rotateX(-Math.PI/2);
  const indicator=new THREE.Mesh(indicatorGeometry,new THREE.MeshBasicMaterial({color:"#f5c558"}));
  scene.add(indicator);
  const rangeGeometry=new THREE.RingGeometry(.988,1,64);
  rangeGeometry.rotateX(-Math.PI/2);
  const range=new THREE.Mesh(rangeGeometry,new THREE.MeshBasicMaterial({color:"#9ee6c9",opacity:.66,
    transparent:true,depthWrite:false}));
  scene.add(range);
  const scanMarker=new THREE.Group();
  const scanRing=new THREE.Mesh(new THREE.TorusGeometry(.18,.015,8,36),
    new THREE.MeshBasicMaterial({color:"#7dffce",depthTest:false,depthWrite:false,toneMapped:false}));
  scanRing.rotation.x=-Math.PI/2;
  scanRing.renderOrder=5;
  const scanPin=new THREE.Mesh(new THREE.OctahedronGeometry(.082),scanRing.material);
  scanPin.position.y=.35;
  scanPin.scale.y=1.55;
  scanPin.renderOrder=5;
  scanMarker.add(scanRing,scanPin);
  scanMarker.visible=false;
  scene.add(scanMarker);
  const splashGeometry=new THREE.SphereGeometry(.025,6,4);
  const splashMaterial=new THREE.MeshPhysicalMaterial({color:"#b2eff1",roughness:.16,clearcoat:1,transparent:true,opacity:.72,depthWrite:false});
  const splash=Array.from({length:19},()=>{
    const dot=new THREE.Mesh(splashGeometry,splashMaterial);
    scene.add(dot);
    return dot;
  });
  const moteGeo=new THREE.OctahedronGeometry(.024);
  const moteMat=new THREE.MeshBasicMaterial({color:"#fff2be",toneMapped:false});
  const motes=Array.from({length:13},()=>{
    const mote=new THREE.Mesh(moteGeo,moteMat);
    mote.visible=false;
    scene.add(mote);
    return mote;
  });
  let pickupBurst;
  for (const prop of Object.values(props)) {
    prop.drop=new THREE.Group();
    prop.form=new THREE.Group();
    prop.drop.add(prop.form);
    scene.add(prop.drop);
    prop.drop.visible=false;
    prop.dropStart=0;
  }

  const handsScene=new THREE.Scene();
  const hands=makeHands(handsScene);
  const grasp=createGraspDisplay(handsScene,hands);
  const handTools=makeHandTools(hands.arms[1].palm,hands.nozzle);
  let basketPieces;
  handsScene.environment=reflection.texture;
  handsScene.environmentIntensity=.35;
  handsScene.add(new THREE.HemisphereLight("#e5eef5","#a79183",1.28));
  const handsLight=new THREE.DirectionalLight("#fff1e3",1.42);
  handsLight.position.set(-1.35,2.0,-.55);
  handsScene.add(handsLight);

  const camera=new THREE.PerspectiveCamera(56,1,.045,horizon+14);
  const handsCamera=new THREE.PerspectiveCamera(56,1,.03,5);
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const rooms=new Map();
  const position=new THREE.Vector3(spawn.x,0,spawn.z);
  const direction=new THREE.Vector3();
  const ray=new THREE.Ray();
  const bounds=new THREE.Box3();
  const hit=new THREE.Vector3();
  const directions=new Set();
  const sprintInputs=new Set();
  const sprinting=()=>directions.size>0 && sprintInputs.size>0;
  let yaw=spawn.yaw;
  let pitch=spawn.pitch;
  let bob=0;
  let gait=0;
  let runWeight=0;
  let lookSwayX=0;
  let lookSwayY=0;
  let focus;
  let state;
  let room;
  let layout;
  let fixtures=[];
  let cells=[];
  let visibleCells=[];
  const fields=new Map();
  const distantFields=new Map();
  let bins;
  let lift;
  let serviceDeck;
  let activeLevel=0;
  let floorY=0;
  let ride;
  const frustum=new THREE.Frustum();
  const projection=new THREE.Matrix4();
  let sunCell;
  let path=[];
  let destination;
  let request=0;
  let animateUntil=0;
  let lastTime=0;
  let lastWidth=0;
  let lastHeight=0;
  let drag;
  let blocked=false;
  let unlockPending=false;
  let requesting=false;
  const mouseAvailable=()=>matchMedia("(any-pointer: fine)").matches;
  let actionAt=-1000;
  let releasedAction;
  let input;
  let gesture;
  let gripSequence;
  let paused=false;
  let shopNear=false;
  let scanTarget;
  let scanLabel;
  let scanX,scanZ;
  let remainingByCell;

  function elevation(point) {
    return fields.get(point.cell)?.elevation(point) ?? point.y;
  }

  function updateFields() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    visibleCells.length=0;
    const {x,z}=position;
    for (const [id,field] of fields) {
      const cell=cells[id];
      if (cell.level!==activeLevel || !remainingByCell[id] || distanceToCell(cell,x,z)>fieldDistance+3) {
        field.dispose();
        fields.delete(id);
      } else field.group.visible=false;
    }
    for (const [id,distant] of distantFields) {
      if (!remainingByCell[id] || Math.abs(cells[id].floorY-camera.position.y)>horizon+6) {
        distant.dispose();
        distantFields.delete(id);
      } else distant.group.visible=false;
    }

    const interactionDistance=Math.max(5.9,2.55+state.reachBonus);
    const nearby=cellsNear(layout,x,z,Math.max(fieldDistance,interactionDistance),activeLevel)
      .sort((a,b)=>distanceToCell(a,x,z)-distanceToCell(b,x,z));
    const drawn=new Set();
    let deferred=false;
    let built=false;
    if (!ride) for (const entry of nearby) {
      const cell=cells[entry.id];
      const visible=frustum.intersectsBox(cell.bounds);
      const inRange=distanceToCell(cell,x,z)<interactionDistance;
      if ((!visible && !inRange) || !remainingByCell[cell.id]) continue;
      let field=fields.get(cell.id);
      if (!field && !built) {
        field=makePileField(room,{...cell,points:layout.pointsIn(cell.id)},state.jobs);
        fields.set(cell.id,field);
        built=true;
      }
      if (!field) {
        deferred=true;
        continue;
      }
      field.update(state.jobs,gripSequence?.isolated ?? gesture);
      field.group.visible=visible;
      if (visible) drawn.add(cell.id);
      if (inRange) visibleCells.push(cell);
    }
    for (const cell of cells) {
      if (drawn.has(cell.id) || !remainingByCell[cell.id] ||
        Math.abs(cell.floorY-camera.position.y)>horizon || !frustum.intersectsBox(cell.bounds)) continue;
      let distant=distantFields.get(cell.id);
      if (!distant) {
        distant=makeDistantPiles(room,cell);
        distantFields.set(cell.id,distant);
      }
      distant.show(remainingByCell[cell.id]);
    }
    const currentCell=cellsNear(layout,x,z,0,activeLevel)[0] ?? nearby[0];
    if (currentCell && sunCell!==currentCell) {
      sunCell=currentCell;
      const base=currentCell.floorY;
      sun.position.set(currentCell.x-4.65,base+9.3,currentCell.z+5.8);
      sun.target.position.set(currentCell.x+.58,base+.30,currentCell.z-1.70);
      renderer.shadowMap.needsUpdate=true;
    }
    return deferred;
  }

  function liftTo(target,home=false) {
    if (!layout || paused || ride || (!home && Math.hypot(position.x-spawn.x,position.z-spawn.z)>1.0)) return;
    target=clamp(target,0,layout.maxLevel);
    if (target===activeLevel && !home) return;
    releaseGrip(true);
    directions.clear();
    sprintInputs.clear();
    path=[];
    destination=undefined;
    focus=undefined;
    scanTarget=undefined;
    scanX=scanZ=undefined;
    position.set(spawn.x,0,spawn.z);
    ride={level:target,from:floorY,to:target*deckSpacing,start:performance.now()};
    schedule(760);
  }

  function advanceLift(now) {
    if (!ride) return;
    const fraction=reducedMotion.matches ? 1 : clamp((now-ride.start)/690,0,1);
    floorY=mix(ride.from,ride.to,THREE.MathUtils.smoothstep(fraction,0,1));
    lift.position.y=floorY;
    if (fraction===1) {
      activeLevel=ride.level;
      fixtures=yardFixtures(activeLevel);
      bins.position.y=floorY;
      serviceDeck.position.y=floorY;
      serviceDeck.visible=activeLevel>0;
      ride=undefined;
      sunCell=undefined;
      onLift(activeLevel);
    }
  }

  function drawScanner() {
    const active=state.scanning && !paused && !ride;
    let nearest=active ? scanTarget : undefined;
    if (!active) {
      scanX=scanZ=undefined;
    } else if (scanX===undefined || Math.hypot(scanX-position.x,scanZ-position.z)>.23) {
      scanX=position.x;
      scanZ=position.z;
      nearest=undefined;
      let best=Infinity;
      for (const {cell,distance} of closestCells(layout,scanX,scanZ,activeLevel)) {
        if (distance>=best) break;
        if (!remainingByCell[cell.id]) continue;
        for (const point of layout.pointsIn(cell.id)) {
          if (!state.jobs[point.type].stock[point.id]) continue;
          const distance=Math.hypot(point.x-scanX,point.z-scanZ);
          if (distance>=best) continue;
          nearest=point;
          best=distance;
        }
      }
      if (scanTarget && state.jobs[scanTarget.type].stock[scanTarget.id]) {
        const distance=Math.hypot(scanTarget.x-scanX,scanTarget.z-scanZ);
        if (distance<best+.30) nearest=scanTarget;
      }
    }
    scanTarget=nearest;
    scanMarker.visible=Boolean(nearest && Math.hypot(nearest.x-position.x,nearest.z-position.z)<fieldDistance);
    if (!nearest) {
      if (scanLabel) onScan(undefined);
      scanLabel=undefined;
      return;
    }
    const height=elevation(nearest)+.035;
    scanMarker.position.set(nearest.x,height,nearest.z);
    const relative=Math.atan2(nearest.x-position.x,position.z-nearest.z)-yaw;
    const angle=Math.atan2(Math.sin(relative),Math.cos(relative));
    const direction=Math.abs(angle)<.24 ? "ahead" : angle>0 ? "right" : "left";
    if (direction!==scanLabel) onScan(direction);
    scanLabel=direction;
  }

  function drawPickupBurst(now) {
    const t=pickupBurst ? (now-pickupBurst.start)/560 : 1;
    for(const [i,mote] of motes.entries()) {
      mote.visible=t<1;
      if (!mote.visible) continue;
      const angle=i*2.39996;
      const spread=.09+t*(.29+(i%4)*.056);
      mote.position.set(
        pickupBurst.x+Math.sin(angle)*spread,
        pickupBurst.y+.07+Math.sin(t*Math.PI)*(.23+(i%4)*.053),
        pickupBurst.z+Math.cos(angle)*spread,
      );
      mote.rotation.set(t*3+i*.24,t*7+i*.4,t*2);
      mote.scale.setScalar((1-t)*(i%3===0?1.4:.86));
    }
  }
  function drawProps(now) {
    const point=focus?.kind==="work" && focus.reachable ? focus : undefined;
    indicator.visible=Boolean(point && state.jobs[point.type].stock[point.id]);
    range.visible=indicator.visible && state.rangeBonus>0;
    if (range.visible) {
      range.position.set(point.x,floorY+.022,point.z);
      range.scale.set(state.gatherRadius,1,state.gatherRadius);
    }
    if (indicator.visible) {
      const [w,,d]=dimensionsOf(point);
      indicator.position.set(point.x,Math.max(.017,point.y+.019),point.z);
      indicator.rotation.y=point.angle;
      indicator.scale.set(Math.max(.09,w*.61),1,Math.max(.09,d*.63));
    }
    for (const prop of Object.values(props)) {
      if (!prop.drop.visible) continue;
      const t=Math.min(1,(now-prop.dropStart)/560);
      const {x:binX,z:binZ,y:binY=0}=prop.bin;
      prop.drop.position.set(mix(binX-.69,binX,t),binY+.75+Math.sin(Math.PI*t)*.51-t*t*.20,mix(binZ+.23,binZ,t));
      prop.drop.rotation.set(t*3.1,t*3.8,t*2.25);
      prop.drop.scale.setScalar(1-t*.24);
      prop.drop.visible=t<1;
    }
    const washing=gesture?.kind==="wash" && gesture.fraction>0 && Number.isInteger(gesture.sampleId);
    for (const [i,dot] of splash.entries()) {
      dot.visible=Boolean(washing);
      if (!washing) continue;
      const target=layout.point(gesture.sampleId);
      const h=dimensionsOf(target)[1];
      const t=(now*.0036+i*.137)%1;
      dot.position.set(target.x+Math.sin(i*6.21)*.48*t,elevation(target)+h*.67+.45*t-.58*t*t,target.z+.19+Math.cos(i*5.1)*.10*t);
      dot.scale.setScalar(1.3-t*.8);
    }
  }

  function drawCollector(now) {
    const {robot,robotDock:dock}=state;
    collector.root.visible=state.robotInstalled;
    if (!state.robotInstalled) return false;
    collector.signal.material.color.set(state.robotEnabled ? "#9ae5bf" : "#f4a858");
    const cargo=robot?.quantity ? robot.pieces : undefined;
    collector.cargo.visible=Boolean(cargo);
    if (cargo && cargo!==collectorCargo) {
      displayCargo(collector.cargo,cargo,.39,.31,3);
      collectorCargo=cargo;
    }
    if (!robot) {
      collector.root.position.set(dock.x,(dock.level ?? 0)*deckSpacing,dock.z);
      collector.root.rotation.y=-Math.PI/2;
      return false;
    }
    const carrying=Boolean(cargo);
    const from=carrying ? robot : dock;
    const to=carrying ? robot.bin : robot;
    const start=carrying ? robot.pickAt : robot.launch;
    const end=carrying ? robot.arrivesAt : robot.reachesAt ?? robot.pickAt;
    const progress=clamp((now-start)/(end-start),0,1);
    collector.root.position.set(mix(from.x,to.x,progress),mix(from.level ?? 0,to.level ?? 0,progress)*deckSpacing,mix(from.z,to.z,progress));
    collector.root.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
    return now<end && !reducedMotion.matches;
  }

  function canWalk(x,z) {
    const {minX,maxX,minZ,maxZ}=layout;
    if (x<minX+.55 || x>maxX-.55 || z<minZ+.55 || z>maxZ-.46) return false;
    const shop=activeLevel===0 && x>3.22 && x<5.05 && z>-3.30 && z<-2.02;
    const close=cellsNear(layout,x,z,.64,activeLevel);
    if (shop || (x>3.78 && x<4.87 && z>.09 && z<3.31)) return false;
    return !close.some(cell=>fields.get(cell.id)?.blocks(x,z,state.jobs));
  }

  function dimensionsOf(point) {
    const prep=state.jobs[point.type].prep[point.id] ?? {};
    return wasteDimensions(point,prep.prepared && compressible(point));
  }

  function aimAt(point) {
    const dx=point.x-position.x;
    const dz=point.z-position.z;
    const targetY=point.kind==="shop" ? 1.24 : point.kind==="bin" ? point.y+.53 : elevation(point)+dimensionsOf(point)[1]*.51;
    yaw=Math.atan2(dx,-dz);
    pitch=Math.atan2(targetY-eyeHeight-floorY-floorHeightAt(position.x,position.z),Math.hypot(dx,dz));
  }

  function move(dt) {
    let dx=0;
    let dz=0;
    const waypoint=path[0];
    if (input || paused || ride) {
      return false;
    }
    if (directions.size) {
      for (const key of directions) {
        dx+=keyDirections[key][0];
        dz+=keyDirections[key][1];
      }
      [dx,dz]=[dx*Math.cos(yaw)-dz*Math.sin(yaw),dx*Math.sin(yaw)+dz*Math.cos(yaw)];
    } else if (waypoint) {
      dx=waypoint.x-position.x;
      dz=waypoint.z-position.z;
    }

    const distance=Math.hypot(dx,dz);
    const beforeX=position.x;
    const beforeZ=position.z;
    if (distance>.029) {
      const length=Math.min(dt*(sprinting() ? runSpeed : walkSpeed),waypoint ? distance : Infinity);
      dx=dx/distance*length;
      dz=dz/distance*length;
      if (canWalk(position.x+dx,position.z)) position.x+=dx;
      if (canWalk(position.x,position.z+dz)) position.z+=dz;
    }

    const walked=Math.hypot(position.x-beforeX,position.z-beforeZ);
    if (waypoint && (distance<=.029 || (walked<.001 && dt>=8))) {
      path.shift();
      if (!path.length && destination) {
        aimAt(destination);
        destination=undefined;
      }
    }
    if (walked>.001) bob+=walked*(sprinting() ? 2.3 : 3.04);
    return walked>.001;
  }

  function findFocus() {
    if (input || paused || ride || (gripSequence?.isolated && gripSequence.end!==undefined &&
      state.jobs[gripSequence.point.type].stock[gripSequence.point.id])) return;
    let next;
    let nearest=Infinity;
    let assistance;
    let closestAssist=Infinity;
    ray.set(camera.position,direction);
    const pickDistance=Math.max(5.5,2.15+state.reachBonus);
    const endX=position.x+direction.x*pickDistance;
    const endZ=position.z+direction.z*pickDistance;
    const targets=[...visibleCells.flatMap(cell=>fields.get(cell.id).candidates(position.x,position.z,endX,endZ)),
      ...fixtures];
    for (const point of targets) {
      if (Math.abs(point.x-position.x)>pickDistance+.5 || Math.abs(point.z-position.z)>pickDistance+.5) continue;
      const job=state.jobs[point.type];
      const work=point.kind==="work";
      if (work && !job.stock[point.id]) continue;
      const [width,height,depth]=work ? dimensionsOf(point) : [0,0,0];
      const sin=Math.abs(Math.sin(point.angle ?? 0));
      const cos=Math.abs(Math.cos(point.angle ?? 0));
      const w=work ? Math.max(.11,(width*cos+depth*sin)*.5) : point.kind==="shop" ? .86 : .44;
      const d=work ? Math.max(.11,(depth*cos+width*sin)*.5) : point.kind==="shop" ? .58 : .42;
      const heightFromFloor=work ? elevation(point) : point.y;
      const base=heightFromFloor-(work ? .055 : 0);
      const top=heightFromFloor+(work ? Math.max(.16,height) : point.kind==="shop" ? 2.13 : .81);
      bounds.min.set(point.x-w,base,point.z-d);
      bounds.max.set(point.x+w,top,point.z+d);
      if (!ray.intersectBox(bounds,hit)) continue;
      const boundDistance=hit.distanceTo(ray.origin);
      const distance=work ? fields.get(point.cell).hitDistance(point.id,ray,pickDistance) : boundDistance;
      const reach=point.reach+(work ? state.reachBonus : 0);
      if (distance<nearest && distance<=pickDistance) {
        nearest=distance;
        next={...point,y:heightFromFloor,reachable:distance<=reach};
      } else if (work && point.loose && boundDistance<closestAssist && boundDistance<=reach) {
        closestAssist=boundDistance;
        assistance={...point,y:heightFromFloor,reachable:true};
      }
    }
    next??=assistance;
    if (next?.id!==focus?.id || next?.reachable!==focus?.reachable) {
      focus=next;
      onFocus(focus);
    } else focus=next;
  }

  function startGrasp(motion,now) {
    if (motion.kind==="wash") return;
    const ids=state.cargo[motion.type];
    const singleDrop=motion.kind==="drop" && ids.length===1 && state.slots===1;
    const point=layout.point(singleDrop ? ids[0] : motion.sampleId);
    if (!point) return;
    const pickup=motion.kind==="pickup";
    gripSequence={
      point,motion,start:now,amount:motion.fraction,base:pickup ? 0 : motion.fraction,
      y:elevation(point),prep:state.jobs[point.type].prep[point.id],
      isolated:!singleDrop ? {type:point.type,sampleId:point.id,isolated:true} : undefined,
    };
  }

  function binGripPose(sequence,carry,depth) {
    const {x,z}=sequence.motion.bin;
    const rotation=camera.quaternion.clone().multiply(carry.rotation);
    return viewPose(camera,x,(sequence.motion.bin.y ?? 0)+.83-depth,z,rotation,sequence.point.scale);
  }

  function drawObjectGrip(now,alpha,carrySway) {
    grasp.item.visible=false;
    const aspect=handsCamera.aspect;
    const smooth=THREE.MathUtils.smoothstep;
    const sequence=gripSequence;
    if (!paused && sequence) {
      const {point,motion}=sequence;
      const {kind,effect}=motion;
      const carry=carryGripPose(point,carrySway,aspect);
      const atBin=kind==="drop";
      const floor=atBin ? carry : floorGripPose(camera,point,sequence.y);
      const released=sequence.end!==undefined;
      const returnTime=sequence.pickup ? 390 : sequence.deposit ? 235 : 185;
      const done=released ? (now-sequence.end)/returnTime : 0;
      if (done>=1 || (released && reducedMotion.matches)) {
        gripSequence=undefined;
      } else {
        const elapsed=now-sequence.start;
        const reach=reachProgress(elapsed,reducedMotion.matches);
        const progress=mix(sequence.amount,motion.fraction,alpha);
        sequence.amount=progress;
        const closing=smooth(elapsed,102,230);
        const grip=atBin || reducedMotion.matches ? 1 : closing;
        const isPickup=kind==="pickup";
        const isPress=effect==="press";
        const work=kind==="work";
        let pose=floor;
        let lock=reach;
        let close=grip;
        let prep=sequence.prep;
        let workPose=work ? {...motion,fraction:mix(sequence.base,progress,grip)} : undefined;

        if (isPickup) {
          const lift=smooth(progress,.11,1)*grip;
          const raised={
            position:floor.position.clone().add(new THREE.Vector3(.034,.225,.13).multiplyScalar(lift)),
            rotation:floor.rotation.clone().multiply(new THREE.Quaternion()
              .setFromAxisAngle(new THREE.Vector3(1,0,0),lift*.43)),
            scale:mix(floor.scale,point.scale,lift*.46),
          };
          pose=raised;
        } else if (atBin) {
          pose=blendGripPose(carry,binGripPose(sequence,carry,-.066),smooth(progress,0,1));
          close=1-.35*smooth(progress,.81,1);
        }
        if (released) {
          const eased=smooth(done,0,1);
          const start=sequence.lastPose ?? pose;
          if (sequence.pickup) {
            const single=state.slots===1 && state.load[point.type]===1;
            const stow=single ? carry : {
              ...carry,position:carry.position.clone().set(0,-.267,-.63),
              rotation:carry.rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),.45)),
            };
            const lift=sequence.workHands ? smooth(done,.26,1) : eased;
            pose=blendGripPose(start,stow,lift);
            close=single ? 1 : 1-smooth(done,.66,1);
            lock=single ? 1 : 1-smooth(done,.78,1);
            prep=sequence.pickup.prep;
            workPose=undefined;
          } else if (sequence.deposit) {
            pose=blendGripPose(start,binGripPose(sequence,carry,.32),done*done);
            lock=1-smooth(done,0,.84);
            close=0;
            prep={prepared:true};
          } else {
            pose=blendGripPose(start,floor,eased);
            lock*=1-eased;
            close*=1-eased;
            prep=state.jobs[point.type].prep[point.id];
            workPose=undefined;
          }
        }
        if (!released) sequence.lastPose=pose;
        const target=grasp.show(point,atBin ? {prepared:true} : prep,workPose,pose);
        const style=sequence.pickup || atBin || !work ? "side" : isPress ? "press" : "part";
        grasp.touch(target,{style,reach:lock,close});
        if (sequence.pickup && sequence.workHands && done<.31) {
          grasp.shiftHands(sequence.workHands,smooth(done,0,.31));
        }
        return true;
      }
    }

    const held=state.activeLoad;
    if (held && state.load[held]===1 && state.slots===1) {
      const point=layout.point(state.cargo[held][0]);
      const target=grasp.show(point,{prepared:true},undefined,carryGripPose(point,carrySway,aspect));
      if (!gesture || gesture.kind==="drop") grasp.touch(target,{style:"side"});
      return true;
    }
    return false;
  }

  function drawHands(now,moving,running,alpha) {
    const loaded=Object.keys(state.load).filter(type=>state.load[type]>0);
    const held=state.activeLoad;
    const divided=state.slots>1 && loaded.length>0 && loaded.length<=state.slots;
    const reduced=reducedMotion.matches;
    const bulk=Boolean(held && state.load[held]>1);
    const handsFree=!held && !gesture;
    const walkingFree=handsFree && moving && !reduced;
    gait=mix(gait,walkingFree ? 1 : 0,reduced ? 1 : alpha*.72);
    runWeight=mix(runWeight,walkingFree && running ? 1 : 0,reduced ? 1 : alpha*.62);
    lookSwayX=mix(lookSwayX,0,alpha*.28);
    lookSwayY=mix(lookSwayY,0,alpha*.28);

    const stride=reduced ? 0 : Math.sin(bob)*gait;
    const displacement=reduced ? 0 : Math.sin(bob*2)*gait;
    const action=gesture?.kind;
    const effect=gesture?.effect;
    const amount=THREE.MathUtils.smoothstep(gesture?.fraction ?? 0,0,1);
    const pulse=clamp((now-actionAt)/390,0,1);
    const settle=reduced ? 0 : Math.sin(pulse*Math.PI)*Math.exp(-pulse*1.35);
    const carrySway=moving && !reduced ? Math.sin(bob)*.012 : 0;
    const wash=action==="wash";
    const press=effect==="press";
    const lift=action==="pickup" || gesture?.axis==="up";
    const lower=action==="drop" || press;
    const turn=effect==="twist";
    const swipe=gesture?.axis==="scrub" ? (gesture.sweep ?? 0)*.068 :
      gesture?.axis==="right" ? amount*.128 : gesture?.axis==="left" ? -amount*.061 : 0;
    const vertical=lift ? amount*.112 : lower ? -amount*.099 : 0;
    // In the first-person view, relaxed arms hang below the shoulders.
    const resting=divided ? -.283 : held ? -.245 :
      action ? -.225 : mix(-.405,-.350,runWeight);
    hands.root.position.y=mix(hands.root.position.y,resting+vertical+displacement*.005+settle*.017+lookSwayY,alpha);
    hands.root.position.x=mix(hands.root.position.x,swipe+lookSwayX,alpha);
    hands.root.position.z=mix(hands.root.position.z,-.59-(action ? .085 : 0)-settle*.023,alpha);
    hands.held.position.y=mix(hands.held.position.y,.028-carrySway*.65-(releasedAction==="pickup" ? settle*.047 : 0),alpha);
    const tipTray=action==="drop" && (bulk || divided) ? amount*.49 : 0;
    hands.held.rotation.x=mix(hands.held.rotation.x,carrySway*4+settle*.14-tipTray,alpha);
    hands.held.rotation.z=mix(hands.held.rotation.z,carrySway*3,alpha);

    for (const [i,rig] of hands.arms.entries()) {
      const {root:arm}=rig;
      const side=i===0 ? -1 : 1;
      const stroke=side*stride;
      const aspect=clamp(handsCamera.aspect,.37,1);
      if (handsFree) {
        arm.position.x=mix(arm.position.x,side*mix(.336,.304,runWeight)*aspect,alpha);
        arm.position.y=mix(arm.position.y,-.027+stroke*mix(.012,.026,runWeight),alpha);
        arm.position.z=mix(arm.position.z,.100-stroke*mix(.068,.103,runWeight),alpha);
        arm.rotation.x=mix(arm.rotation.x,mix(-.31,-.13,runWeight)+stroke*.11,alpha);
        arm.rotation.y=mix(arm.rotation.y,side*.07,alpha);
        arm.rotation.z=mix(arm.rotation.z,side*.17,alpha);
        poseWorkHand(rig,side,{
          curl:mix(.36,.55,runWeight),
          spread:.14,
          brace:.12,
          wristPitch:-.06,
          wristYaw:0,
          palmRoll:side*.23,
        },alpha);
        continue;
      }
      const carrying=Boolean(held);
      const working=Boolean(action);
      const support=wash && i===0;
      const operating=wash && i===1;
      const twoHands=press || action==="drop" || bulk || divided;
      const separation=twoHands ? .185 : wash ? (operating ? .112 : .135) : (i===1 ? .118 : .204);
      const workingY=support ? -.039 : working && i===1 ? .014 : 0;
      const workingZ=working && !twoHands && i===1 ? -.042 : 0;
      arm.position.x=mix(arm.position.x,side*separation*aspect,alpha);
      arm.position.y=mix(arm.position.y,-.031+workingY,alpha);
      arm.position.z=mix(arm.position.z,.056+workingZ,alpha);
      arm.rotation.x=mix(arm.rotation.x,-.06+(lift ? amount*.21 : lower ? -amount*.20 : 0),alpha);
      arm.rotation.y=mix(arm.rotation.y,side*(twoHands ? .51 : .41),alpha);
      arm.rotation.z=mix(arm.rotation.z,side*.11,alpha);

      let curl=carrying ? (twoHands ? .56 : .38) : .10;
      if (action==="pickup") curl=.01+amount*.68;
      else if (action==="drop") curl=.61-amount*.56;
      else if (press) curl=.10+amount*.22;
      else if (wash) curl=operating ? .81 : .38;
      else if (working) curl=i===1 ? .30+amount*.55 : .28+amount*.24;

      poseWorkHand(rig,side,{
        curl,
        spread:working ? (press || action==="pickup" ? 1.11-amount*.46 : .28) : .91,
        brace:press ? .24 : action==="pickup" ? amount*.72 : .73,
        wristPitch:(operating ? -.05 : working ? .23 : .30)+settle*.10-(lower ? .15*amount : 0),
        wristYaw:turn && i===1 ? -amount*.42 : -swipe*.72,
        palmRoll:side*(twoHands ? -.24 : .19)+(turn && i===1 ? -.87*amount : 0),
      },alpha);
      if (operating) gripNozzle(rig,alpha);
    }
    for (const [id,tool] of Object.entries(handTools)) {
      tool.visible=id===state.workTool && !gesture && !held && !gripSequence && !paused && !ride;
    }
    hands.nozzle.visible=wash;
    hands.spray.visible=wash && (gesture.fraction>0 || gesture.sweep!==0);
    if (hands.spray.visible) {
      hands.spray.scale.z=reduced ? .92 : .89+Math.sin(now*.048)*.11;
      hands.spray.rotation.z=reduced ? 0 : Math.sin(now*.032)*.09;
    }
    const holdingPiece=drawObjectGrip(now,alpha,carrySway);
    hands.basket.visible=bulk && !divided && !holdingPiece;
    if (hands.basket.visible && (!gesture || action==="drop")) {
      grasp.holdCarrier(hands.basket,.482,.25);
    }
    if (hands.basket.visible && state.cargo[held]!==basketPieces) {
      basketPieces=state.cargo[held];
      displayCargo(hands.basketContents,basketPieces,.35,.18,3);
    }
    for (const [slots,view] of Object.entries(hands.trays)) {
      view.tray.visible=!holdingPiece && divided && Number(slots)===state.slots;
      if (!view.tray.visible) continue;
      if (!gesture || action==="drop") grasp.holdCarrier(view.tray,view.width+.072,view.depth);
      for (const [type,cargo] of Object.entries(view.cargo)) {
        const index=loaded.indexOf(type);
        cargo.visible=index!==-1;
        if (cargo.visible) cargo.position.x=view.slotX(index);
      }
    }
    for (const [index,arm] of hands.arms.entries()) {
      articulateWorkArm(arm,hands.root.position,index===0 ? -1 : 1,handsCamera.aspect);
    }
  }

  function showPackedWaste(group,point,maxSize) {
    const info=wasteById[point.variant];
    const packed=compressible(point);
    const {height,spread}=pressShape(point.type,packed ? 1 : 0);
    const scale=maxSize/Math.max(...wasteDimensions(point,packed))*point.scale;
    showWaste(group,point.variant,Math.max(...info.size)*scale);
    group.scale.set(scale*spread,scale*height,scale*spread);
  }

  function displayCargo(container,ids,width,depth,columns) {
    container.clear();
    const pieces=ids.slice(-columns*3);
    const rows=Math.ceil(pieces.length/columns);
    for (const [index,id] of pieces.entries()) {
      const point=layout.point(id);
      const item=new THREE.Group();
      const row=Math.floor(index/columns);
      const cells=Math.min(columns,pieces.length-row*columns);
      const x=(index%columns+.5)/cells-.5;
      const z=(row+.5)/rows-.5;
      item.position.set(x*width,Math.abs(x)*.028,z*depth);
      item.rotation.set(.10,index*.91,.20-(index%3)*.17);
      const longest=Math.max(...wasteDimensions(point,compressible(point)));
      showPackedWaste(item,point,Math.min(width/cells*.91,longest*.8));
      container.add(item);
    }
  }

  function render(now) {
    request=0;
    const width=canvas.clientWidth;
    const height=canvas.clientHeight;
    if (!width || !height || !state) return;
    if (width!==lastWidth || height!==lastHeight) {
      lastWidth=width;
      lastHeight=height;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,software ? Math.sqrt(850000/(width*height)) : 1.5));
      renderer.setSize(width,height,false);
      camera.aspect=handsCamera.aspect=width/height;
      camera.updateProjectionMatrix();
      handsCamera.updateProjectionMatrix();
    }
    const dt=Math.max(.01,Math.min(80,now-lastTime));
    const alpha=reducedMotion.matches ? 1 : 1-Math.pow(.68,dt/16.67);
    lastTime=now;
    advanceLift(now);
    const moving=move(dt);
    const running=moving && sprinting();
    const near=activeLevel===0 && !ride && Math.hypot(position.x-shopSpot.x,position.z-shopSpot.z)<2.3;
    if (near!==shopNear) {
      shopNear=near;
      onRange(near);
    }
    const headBob=!reducedMotion.matches && moving ? Math.cos(bob*2)*(running ? .018 : .009) : 0;
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    camera.position.set(position.x,eyeHeight+floorY+floorHeightAt(position.x,position.z)+headBob,position.z);
    camera.lookAt(camera.position.x+direction.x,camera.position.y+direction.y,camera.position.z+direction.z);
    const deferred=updateFields();
    findFocus();
    drawProps(now);
    drawScanner();
    const robotMoving=drawCollector(Date.now());
    drawHands(now,moving,running,alpha);
    drawPickupBurst(now);
    renderer.clear();
    renderer.render(scene,camera);
    renderer.clearDepth();
    renderer.render(handsScene,handsCamera);
    if (!request && (now<animateUntil || deferred || ride || robotMoving || directions.size || path.length)) {
      request=requestAnimationFrame(render);
    }
  }

  function schedule(duration=460) {
    if (reducedMotion.matches) duration=0;
    animateUntil=Math.max(animateUntil,performance.now()+duration);
    if (!request) request=requestAnimationFrame(render);
  }

  function update(next) {
    const changeRoom=!state || state.zone!==next.zone;
    const changeYard=changeRoom || next.layout!==state.layout || next.day!==state.day;
    const now=performance.now();
    if (next.scanning && !state?.scanning) scanLabel=undefined;
    if (changeRoom) {
      if (room) room.visible=false;
      if (!rooms.has(next.zone)) rooms.set(next.zone,makeRoom(scene,next.zone,next.layout));
      room=rooms.get(next.zone);
      room.visible=true;
      renderer.shadowMap.needsUpdate=true;
    }
    if (changeYard) {
      for (const field of fields.values()) field.dispose();
      fields.clear();
      for (const distant of distantFields.values()) distant.dispose();
      distantFields.clear();
      bins?.removeFromParent();
      lift?.removeFromParent();
      serviceDeck?.removeFromParent();
      layout=next.layout;
      activeLevel=0;
      floorY=0;
      ride=undefined;
      bins=new THREE.Group();
      makeBins(bins);
      room.add(bins);
      lift=makeLift(room,layout.maxLevel*deckSpacing+1.7);
      serviceDeck=makeServiceDeck(room,layout);
      serviceDeck.visible=false;
      fixtures=yardFixtures(0);
      cells=layout.cells.map(cell=>({...cell,bounds:new THREE.Box3(
        new THREE.Vector3(cell.minX,cell.floorY-.02,cell.minZ),
        new THREE.Vector3(cell.maxX,cell.floorY+deckSpacing,cell.maxZ))}));
      sunCell=undefined;
      position.set(spawn.x,0,spawn.z);
      yaw=spawn.yaw;
      pitch=spawn.pitch;
      bob=gait=runWeight=lookSwayX=lookSwayY=0;
      path=[];
      destination=undefined;
      scanTarget=undefined;
      scanX=scanZ=undefined;
      remainingByCell=Uint16Array.from(cells,cell=>layout.countCellStock(cell,next.jobs.paper.stock));
      focus=undefined;
      pickupBurst=undefined;
      basketPieces=undefined;
      gripSequence=undefined;
      directions.clear();
      sprintInputs.clear();
      for (const prop of Object.values(props)) prop.drop.visible=false;
    }

    for (const [type,prop] of Object.entries(props)) {
      const drop=next.manualDrop;
      if (!reducedMotion.matches && !changeYard && drop?.type===type && state.manualDrop!==drop) {
        if (gripSequence?.motion.kind==="drop" && gripSequence.point.id===drop.pieces[0]) {
          gripSequence.deposit=true;
          continue;
        }
        displayCargo(prop.form,drop.pieces,.58,.38,4);
        prop.bin=drop;
        prop.drop.visible=true;
        prop.dropStart=now;
      }
    }
    if (!reducedMotion.matches && !changeYard && next.manualPickup && next.manualPickup!==state.manualPickup) {
      pickupBurst={...next.manualPickup,start:now};
    }
    if (!changeYard && next.manualPickup && state.manualPickup!==next.manualPickup &&
      gripSequence?.point.id===next.manualPickup.id) {
      gripSequence.pickup=next.manualPickup;
    }
    for (const type of Object.keys(binSpots)) {
      const ids=next.cargo[type];
      if (!changeYard && ids===state.cargo[type]) continue;
      for (const view of Object.values(hands.trays)) displayCargo(view.previews[type],ids,.143,.18,2);
    }
    state=next;
    schedule(600);
  }

  function look(dx,dy) {
    if (!reducedMotion.matches) {
      lookSwayX=clamp(lookSwayX-dx*.00042,-.034,.034);
      lookSwayY=clamp(lookSwayY+dy*.00029,-.022,.022);
    }
    if (paused) return;
    yaw+=dx*.00345;
    pitch=clamp(pitch-dy*.00345,-1.40,1.26);
    path=[];
    destination=undefined;
    schedule(44);
  }

  function beginGrip(source) {
    if (paused || input || ride || !onGrab()) return false;
    input=source;
    directions.clear();
    path=[];
    destination=undefined;
    return true;
  }

  function releaseGrip(cancel=false) {
    if (!input) return;
    input=undefined;
    onRelease(cancel);
    schedule();
  }

  function bindGrip(element) {
    let point;
    let suppressClick=false;
    element.addEventListener("pointerdown",event=>{
      if (event.button!==0 || !beginGrip("control")) return;
      suppressClick=true;
      point={id:event.pointerId,x:event.clientX,y:event.clientY};
      element.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    element.addEventListener("pointermove",event=>{
      if (point?.id!==event.pointerId || input!=="control") return;
      onDrag(event.clientX-point.x,event.clientY-point.y);
      point.x=event.clientX;
      point.y=event.clientY;
    });
    function finish(event,cancel) {
      if (point?.id!==event.pointerId) return;
      point=undefined;
      if (input==="control") releaseGrip(cancel);
      setTimeout(()=>{suppressClick=false;},450);
    }
    element.addEventListener("pointerup",event=>finish(event,false));
    element.addEventListener("pointercancel",event=>finish(event,true));
    element.addEventListener("lostpointercapture",event=>finish(event,true));
    element.addEventListener("click",event=>{
      if (!suppressClick) return;
      suppressClick=false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
  }

  function lockPointer() {
    if (paused || requesting || document.pointerLockElement) return;
    if (!canvas.requestPointerLock) {
      pointerError();
      return;
    }
    requesting=true;
    try {
      canvas.requestPointerLock()?.catch(pointerError);
    } catch {
      pointerError();
    }
  }

  function pointerError() {
    requesting=false;
    // Browsers can require a fresh click after Escape or a denied request.
    blocked=true;
    onPointerMode(false,true);
  }

  document.addEventListener("pointerlockerror",pointerError);
  document.addEventListener("pointerlockchange",()=>{
    requesting=false;
    const locked=document.pointerLockElement===canvas;
    if (locked && paused) {
      document.exitPointerLock();
      return;
    }
    if (locked) blocked=false;
    if (!locked && input==="lock") releaseGrip(true);
    canvas.classList.toggle("look-locked",locked);
    onPointerMode(locked,blocked);
    if (!locked && unlockPending) {
      unlockPending=false;
      if (!paused && navigator.userActivation?.isActive) lockPointer();
    }
  });
  if (mouseAvailable() && navigator.userActivation?.isActive) lockPointer();
  document.addEventListener("mousemove",event=>{
    if (paused || document.pointerLockElement!==canvas) return;
    if (input) onDrag(event.movementX,event.movementY);
    else look(event.movementX,event.movementY);
  });

  canvas.addEventListener("pointerdown",event=>{
    if (paused || drag || event.button!==0) return;
    if (document.pointerLockElement===canvas) {
      if (!(focus?.kind==="shop" && onUse())) beginGrip("lock");
      return;
    }
    if (event.pointerType==="mouse" && !blocked) {
      lockPointer();
      return;
    }
    const rect=canvas.getBoundingClientRect();
    const nearAim=Math.abs(event.clientX-rect.left-rect.width/2)<Math.min(100,rect.width*.18) &&
      Math.abs(event.clientY-rect.top-rect.height/2)<Math.min(86,rect.height*.26);
    const grabbing=nearAim && beginGrip("canvas");
    canvas.setPointerCapture(event.pointerId);
    drag={x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,id:event.pointerId,moved:false,grabbing};
    canvas.classList.add("look-drag");
  });
  canvas.addEventListener("pointermove",event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if (drag.grabbing && input==="canvas") {
      onDrag(event.clientX-drag.x,event.clientY-drag.y);
    } else if (!drag.grabbing) {
      if (!drag.moved && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<4) return;
      drag.moved=true;
      look(event.clientX-drag.x,event.clientY-drag.y);
    }
    drag.x=event.clientX;
    drag.y=event.clientY;
  });
  canvas.addEventListener("pointerup",event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if (drag.grabbing) {
      if (input==="canvas") releaseGrip();
    } else if (!drag.moved) {
      if (focus?.kind==="shop" && onUse()) return;
      if (event.pointerType==="mouse") lockPointer();
    }
  });
  canvas.addEventListener("lostpointercapture",event=>{
    if (!drag || drag.id!==event.pointerId) return;
    if (drag.grabbing && input==="canvas") releaseGrip(true);
    drag=undefined;
    canvas.classList.remove("look-drag");
  });
  window.addEventListener("pointerup",event=>{
    if (input==="lock" && event.button===0) releaseGrip();
  });

  const observer=new ResizeObserver(()=>schedule(0));
  observer.observe(canvas);
  void visualAssets.then(()=>schedule(0));

  function setDirection(key,pressed) {
    const keys=sprintControls.has(key) ? sprintInputs : keyDirections[key] ? directions : undefined;
    if (!keys) return;
    if (pressed) {
      if (paused) return;
      keys.add(key);
      if (keys===directions) {
        path=[];
        destination=undefined;
      }
    } else keys.delete(key);
    schedule(180);
  }

  window.addEventListener("keydown",event=>{
    if (paused || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code==="PageUp" || event.code==="PageDown" || event.code==="Home") {
      if (!event.repeat) {
        const step=(event.shiftKey ? 10 : 1)*(event.code==="PageDown" ? -1 : 1);
        liftTo(event.code==="Home" ? 0 : activeLevel+step,event.code==="Home");
      }
      event.preventDefault();
      return;
    }
    if (!event.repeat && keyDirections[event.code] && mouseAvailable() && !blocked) lockPointer();
    if (sprintControls.has(event.code)) {
      if (!event.repeat) setDirection(event.code,true);
      return;
    }
    if (event.code==="Escape" && input) {
      releaseGrip(true);
      return;
    }
    if (event.code==="KeyE") {
      if (!event.repeat && ((focus?.kind==="shop" && onUse()) || beginGrip("keyboard"))) event.preventDefault();
      return;
    }
    if (!keyDirections[event.code]) return;
    event.preventDefault();
    if (input==="keyboard" && event.code.startsWith("Arrow")) {
      const [dx,dy]=keyDirections[event.code];
      onDrag(dx*13,dy*13);
      return;
    }
    if (input) return;
    setDirection(event.code,true);
  });
  window.addEventListener("keyup",event=>{
    if (event.code==="KeyE" && input==="keyboard") releaseGrip();
    setDirection(event.code,false);
  });
  window.addEventListener("blur",()=>{
    directions.clear();
    sprintInputs.clear();
    releaseGrip(true);
    schedule(80);
  });

  return {
    update,
    groundChanged(point,removed=false) {
      fields.get(point.cell)?.invalidate(point);
      if (removed) {
        remainingByCell[point.cell]--;
        scanX=scanZ=undefined;
      }
    },
    lockPointer,
    setDirection,
    bindGrip,
    pause(value, managePointer=true) {
      if (paused===value) return;
      paused=value;
      directions.clear();
      sprintInputs.clear();
      path=[];
      destination=undefined;
      if (value) {
        releaseGrip(true);
        gripSequence=undefined;
        if (managePointer && document.pointerLockElement===canvas) {
          unlockPending=true;
          document.exitPointerLock();
        }
      } else if (managePointer && mouseAvailable()) {
        lockPointer();
      }
      schedule(80);
    },
    isNearShop:()=>shopNear,
    setGesture(value,completed=false) {
      const now=performance.now();
      if (value) {
        if (!gesture) {
          gripSequence=undefined;
          startGrasp(value,now);
        }
        if (gripSequence) gripSequence.motion=value;
      } else if (gesture) {
        if (completed) {
          releasedAction=gesture.kind;
          actionAt=now;
        }
        if (gripSequence) {
          gripSequence.end=now;
          if (!reducedMotion.matches && gesture.kind==="work" && gesture.fraction===1 && gripSequence.lastPose) {
            gripSequence.workHands=grasp.captureHands();
          }
        }
      }
      gesture=value;
      schedule(value ? 260 : 440);
    },
    getNearby:()=>focus?.reachable ? focus : undefined,
    getFocus:()=>focus,
    review() {
      releaseGrip(true);
      directions.clear();
      path=[];
      destination=undefined;
      const dx=-.90-position.x;
      const dz=-2.05-position.z;
      yaw=Math.atan2(dx,-dz);
      pitch=-.38;
      schedule(80);
    },
    reset() {
      releaseGrip(true);
      yaw=spawn.yaw;
      pitch=spawn.pitch;
      path=[];
      destination=undefined;
      schedule(0);
    },
    goTo(kind,type,id) {
      if (kind==="shop") return;
      releaseGrip(true);
      let point;
      if (kind==="work") {
        const job=state.jobs[type];
        const requested=layout.point(id);
        if (requested?.type===type && requested.level===activeLevel && job.stock[requested.id]) point=requested;
        else if (job.left) {
          let best=Infinity;
          for (const {cell,distance} of closestCells(layout,position.x,position.z,activeLevel)) {
            if (distance>=best) break;
            if (!layout.countCellStock(cell,job.stock,type)) continue;
            for (const candidate of layout.pointsIn(cell.id)) {
              if (candidate.type!==type || !job.stock[candidate.id]) continue;
              const distance=Math.hypot(candidate.x-position.x,candidate.z-position.z);
              if (distance>=best) continue;
              point=candidate;
              best=distance;
            }
          }
        }
      } else {
        const options=fixtures.filter(item=>item.kind===kind && item.type===type);
        point=options.find(item=>item.id===id) ??
          options.sort((a,b)=>Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z))[0];
      }
      if (!point) return;
      const {standX,standZ}=point;
      path=[];
      if (position.x>3.72 && position.z>3.19) path.push({x:3.49,z:position.z});
      path.push({x:standX,z:standZ});
      destination=point;
      aimAt(point);
      schedule();
    },
  };
}
