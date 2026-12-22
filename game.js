import {icon, materials, renderScene} from "./art.js?v=7";
import {createStage} from "./stage3d.js?v=17";
import {closestCells,nearbyPoints,robotDock,yardLayout,yardMap} from "./scatter.js?v=7";
import {wasteById,wasteModes,wasteVolume} from "./waste.js";
import {machines,upgrades,workTools,equipmentGroups,equipmentLevel,equipmentValue,equipmentEffect} from "./equipment.js?v=2";
import {deckSpacing} from "./heap.js?v=3";
import {availableSpace,carriedVolume,loadout,occupiedSlots,selectCartPieces,selectPieces} from "./transport.js?v=2";
import {advancePlant,makePlant,pendingPlant,plantSettings,queueMaterial,retimePlant,robotCapacity,robotTripVolume} from "./industry.js";
import {binSpots} from "./models3d.js?v=15";
import {setupUpdates} from "./updates.js?v=6";
import {combineWorkspaces,extendJobs,makeJobs,makeStageJobs,migrateField,serializeStage} from "./field.js?v=7";

const $ = (id) => document.getElementById(id);
const types = Object.keys(materials);
const legacyRates={paper:14,plastic:12,metal:16};
const entranceAward=5;
const checkpoints=[25,50,75];
const checkpointRates=[.20,.30,.45];
const locations = [
  {area: "해솔아파트", name: "아파트 분리수거장", subtitle: "흩어진 재활용품을 손질하고, 맞는 수거함을 찾아요.", bonus:350},
  {area: "동네 자원 회수", name: "공동 수거 마당", subtitle: "동네 곳곳에서 가져온 재활용품이 쌓였어요.", bonus:650},
  {area: "지역 자원 회수", name: "대형 자원 집하장", subtitle: "장비와 스킬로 더미 전체를 여러 번에 나눠 처리해요.", bonus:1000},
];
const skills={
  sweep:{name:"쓸어 담기",key:"Q",icon:"sweep",seconds:24,description:"다음에 줍는 개수 한도 ×4",lock:"2개를 배출하면 해금"},
  wash:{name:"고압 분사",key:"R",icon:"spray",seconds:18,description:"다음 세척을 한 방향으로 끝내요.",lock:"첫 세척을 마치면 해금"},
};
const format=new Intl.NumberFormat("ko-KR");
const number=value=>format.format(value);
const litresFormat=new Intl.NumberFormat("ko-KR",{maximumFractionDigits:2});
const litres=value=>litresFormat.format(value/1000)+" L";
const stages = {
  paper: [
    {title: "택배 상자 테이프 떼기", action: "위로 당기기", length: 3, tool: "cutter", axis: "up", distance: 113, hint: "테이프를 잡고 위로 길게 당겨요."},
    {title: "택배 상자 납작하게 접기", action: "아래로 밀기", length: 2, tool: "press", axis: "down", distance: 94, hint: "상자를 잡고 아래로 밀어 접어요."},
  ],
  plastic: [
    {title: "페트병 라벨 벗기기", action: "오른쪽으로 당기기", length: 3, tool: "peeler", axis: "right", distance: 113, hint: "라벨 끝을 잡고 오른쪽으로 벗겨요."},
    {title: "페트병 뚜껑 분리하기", action: "왼쪽으로 돌리기", length: 1, axis: "left", distance: 78, hint: "뚜껑을 잡고 왼쪽으로 밀어 돌려요."},
  ],
  metal: [
    {title: "음료수 캔 찌그러뜨리기", action: "아래로 밀기", length: 2, tool: "press", axis: "down", distance: 94, hint: "빈 캔을 잡고 아래로 밀어 눌러요."},
  ],
};

const modeSteps={
  tape:stages.paper[0],
  press:stages.paper[1],
  peel:stages.plastic[0],
  twist:stages.plastic[1],
  open:{title:"페트 용기 뚜껑 열기",action:"뚜껑 들어 올리기",length:1,axis:"up",distance:67,
    hint:"뚜껑을 잡고 위로 들어 올려요."},
};
function stepsFor(point) {
  const kind=wasteById[point.variant];
  return wasteModes[kind.prep].map(effect=>{
    const step=modeSteps[effect];
    return effect==="press" ?
      {...step,effect,title:kind.name+" 납작하게 누르기",hint:"잡고 아래로 밀어 납작하게 눌러요."} :
      {...step,effect};
  });
}

function zone(day) { return Math.min(day - 1, locations.length - 1); }

const saveKey="recycle-club-v7";
const verticalBaseSaveKey="recycle-club-v6";
const previousSaveKey="recycle-club-v5";
const expandedSaveKey="recycle-club-v4";
const legacySaveKey="recycle-club-v1";
function load() {
  const initial={day:1,money:0,sound:false,levels:{},gear:0,totalSorted:0,washCount:0,
    charges:{},cooldowns:{},fieldVersion:7,workTool:"grabber",plant:makePlant(),awaitingBonus:false,
    automationEnabled:true,robotLoad:null,robotPark:null};
  try {
    const data=JSON.parse(localStorage.getItem(saveKey) ?? localStorage.getItem(verticalBaseSaveKey) ?? localStorage.getItem(previousSaveKey) ??
      localStorage.getItem(expandedSaveKey) ?? localStorage.getItem(legacySaveKey));
    if (data?.jobs) {
      const area=zone(data.day);
      const layout=yardMap(area);
      if (data.fieldVersion>=4 && data.fieldVersion<=7) {
        const {stockBits,...saved}=data;
        const migrating=data.fieldVersion<6;
        const savedCount=data.fieldVersion===4 ? layout.legacyCount :
          data.fieldVersion===5 ? layout.previousCount : layout.total;
        const jobs=makeStageJobs(layout,saved.jobs,stockBits,savedCount);
        return {...initial,...saved,fieldVersion:7,jobs,
          robotPark:data.fieldVersion<7 ? null : saved.robotPark,
          robotLoad:data.fieldVersion<7 && saved.robotLoad ?
            {...saved.robotLoad,x:robotDock.x,z:robotDock.z,level:0,bin:{...robotDock,level:0}} : saved.robotLoad,
          awaitingBonus:!migrating && saved.awaitingBonus,
          legacyCompletionDue:Boolean(saved.legacyCompletionDue || (migrating && saved.awaitingBonus))};
      }
      if (data.section!==undefined) return combineWorkspaces({...initial,...data},layout);
      const oldLayout=yardLayout(area);
      const legacy={...initial,fieldVersion:3,jobs:makeJobs(yardLayout(area,0))};
      const saved=data.fieldVersion===3 ? {...legacy,...data} : migrateField(legacy,data,oldLayout);
      saved.legacyCompletionDue=Boolean(saved.awaitingBonus);
      saved.awaitingBonus=false;
      if (saved.zoneRewards) saved.zoneRewards.checkpoint=0;
      extendJobs(saved.jobs,oldLayout,yardLayout(area,0));
      return combineWorkspaces(saved,layout);
    }
  } catch { /* An unreadable save starts a fresh stage. */ }
  return {...initial,jobs:makeStageJobs(yardMap(0))};
}
function save() {
  try { localStorage.setItem(saveKey,serializeStage(state)); } catch { /* Storage may be disabled. */ }
}
const state = load();
if (!workTools[state.workTool]) state.workTool="grabber";
const retiredBootPrices=[32,105,290,620];
const retiredBootLevel=state.levels.boots ?? 0;
state.money+=retiredBootPrices.slice(0,retiredBootLevel).reduce((total,cost)=>total+cost,0);
delete state.levels.boots;
const machine=()=>machines[state.gear];
const nextMachine=()=>machines[state.gear+1];
const toolTier=id=>state.workTool===id ? equipmentValue(state,workTools[id].upgrade) : 0;
const handBatch=()=>(machine().capacity+toolTier("rake"))*(state.charges.sweep ? 4 : 1);
const batchSize=job=>Math.min(job.left,handBatch());
const ready=type=>state.jobs[type].ready;
const saleRate=(type,multiplier=equipmentValue(state,"salePrice"))=>Math.round(materials[type].points*multiplier);
const spaceFor=type=>availableSpace(state,type,handBatch(),machine().capacity);
const volumeLimit=()=>machine().volume*equipmentValue(state,"cart");
const primaryLoad=()=>ready(selected) ? selected : occupiedSlots(state)[0];
const processor=()=>plantSettings(state,machine().capacity);
const gatherRadius=()=>1+Math.log2(machine().capacity)*.19+equipmentValue(state,"range")+toolTier("rake")*.11;
const currentYard=()=>yardMap(zone(state.day));
const currentPlace=()=>locations[zone(state.day)];
const areaDone=type=>state.jobs[type].done;
const preparation=(point)=>state.jobs[point.type].prep[point.id] ?? {};
const pointDirty=(point)=>point.dirty && !preparation(point).washed;
const needsPrep=(point)=>!point.loose && !preparation(point).prepared && wasteModes[wasteById[point.variant].prep].length>0;

function canCarry(point) {
  if (!spaceFor(point.type)) return false;
  if (!occupiedSlots(state).length) return true;
  return carriedVolume(state,currentYard())+wasteVolume(point,true)<=volumeLimit();
}

function cleanupCounts() {
  const layout=currentYard();
  const remaining=point=>Boolean(state.jobs[point.type].stock[point.id]);
  const entrance=layout.entrance.filter(point=>!remaining(point)).length;
  const visible=layout.total-types.reduce((count,type)=>count+state.jobs[type].left,0);
  return {entrance,entranceTotal:layout.entrance.length,visible,total:layout.total};
}
let selected = types.find((type) => state.jobs[type].left || state.jobs[type].ready) ?? "paper";
let completion;
let artTimer;
let toastTimer;
let audioContext;
let fallbackContext;
let stage;
let grip;
let fullscreenTried=false;
let controlsTimer;
let payment;
let robotPlan;
let robotDue=0;
let courierDue=0;
let manualDrop;
let manualPickup;
let scanning=false;
const strokes = {up:[0,-1,"↑"],down:[0,1,"↓"],left:[-1,0,"←"],right:[1,0,"→"],scrub:[1,0,"↔"]};

function announce(message, showOnDesktop=false) {
  clearTimeout(toastTimer);
  $("toast").dataset.guide=showOnDesktop;
  $("toast").textContent = message;
  toastTimer = setTimeout(() => { $("toast").textContent = ""; }, 2400);
}
function sound(effect) {
  if (!state.sound || !window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state === "suspended") void audioContext.resume().catch(() => {});
    if (effect==="tear" || effect==="press" || effect==="rinse") {
      const duration=effect==="rinse" ? .32 : effect==="tear" ? .12 : .09;
      const samples = audioContext.createBuffer(1, Math.round(audioContext.sampleRate * duration), audioContext.sampleRate);
      const data = samples.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const noise = audioContext.createBufferSource();
      const filter = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      filter.type = "lowpass";
      filter.frequency.value=effect==="rinse" ? 3600 : effect==="tear" ? 2200 : 390;
      gain.gain.value = .15;
      noise.buffer = samples;
      noise.connect(filter).connect(gain).connect(audioContext.destination);
      noise.start();
      return;
    }
    const notes = effect === "finish" ? [523,659,784] : effect === "sort" ? [523,698] : [440];
    notes.forEach((frequency,index) => {
      const start = audioContext.currentTime + index * .07;
      const tone = audioContext.createOscillator();
      const gain = audioContext.createGain();
      tone.type = "triangle";
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(.08,start+.012);
      gain.gain.exponentialRampToValueAtTime(.001,start+.13);
      tone.connect(gain).connect(audioContext.destination);
      tone.start(start);
      tone.stop(start+.14);
    });
  } catch { /* The game remains playable without audio. */ }
}

function particles(type, large) {
  const {x,y} = materials[type];
  for (let i = 0; i < (large ? 10 : 5); i++) {
    const dot = document.createElement("span");
    dot.className = "particle";
    dot.style.left = (stage ? 50 : x / 840 * 100) + "%";
    dot.style.top = (stage ? 50 : (y - 43) / 440 * 100) + "%";
    dot.style.setProperty("--dx", (Math.random()-.5) * 90 + "px");
    dot.style.setProperty("--dy", -12 - Math.random()*52 + "px");
    $("effects").append(dot);
    setTimeout(() => dot.remove(), 610);
  }
}

function draw() {
  if (stage) {
    stage.update({zone:zone(state.day),day:state.day,layout:currentYard(),jobs:state.jobs,completion,
      load:loadout(state),activeLoad:primaryLoad(),slots:equipmentValue(state,"dividers"),
      cargo:Object.fromEntries(types.map(type=>[type,state.jobs[type].carried])),
      reachBonus:equipmentValue(state,"reach")+toolTier("grabber"),gatherRadius:gatherRadius(),
      rangeBonus:equipmentValue(state,"range")+toolTier("rake")*.11,workTool:state.workTool,
      robot:state.robotLoad ?? robotPlan,robotDock:state.robotPark ?? robotDock,robotInstalled:equipmentLevel(state,"robot")>0,
      robotEnabled:state.automationEnabled,manualDrop,manualPickup,scanning});
    return;
  }
  renderScene(fallbackContext,zone(state.day),state.jobs,selected,completion);
}

function select(type) {
  if (type === selected) return;
  selected = type;
  completion = undefined;
  render();
}
function processFallback(type=selected,distance=0) {
  const job = state.jobs[type];
  if (!fallbackPieces(type).length) return;
  const step = stages[type][job.phase];
  const faster = step.tool ? equipmentValue(state,step.tool)<1 : false;
  const units = Math.max(1,Math.floor(distance / 30));
  const amount = step.tool === "press" && faster ? step.length : units * (faster ? 2 : 1);
  applyProgress(type,job.progress+amount);
}

function fallbackPieces(type) {
  const job=state.jobs[type];
  const layout=currentYard();
  const limit=spaceFor(type);
  if (!job.left || !limit) return [];
  function* available() {
    let visited=0;
    for (const {cell} of closestCells(layout,robotDock.x,robotDock.z,0,true)) {
      if (!layout.countCellStock(cell,job.stock,type)) continue;
      for (const point of layout.pointsIn(cell.id)) {
        if (point.type===type && job.stock[point.id]) yield point;
      }
      if (++visited===4) return;
    }
  }
  return selectPieces(available(),limit,volumeLimit()-carriedVolume(state,layout),!occupiedSlots(state).length);
}

function takeFromGround(type,pieces,cart=true) {
  if (!pieces.length) return;
  const job=state.jobs[type];
  for (const point of pieces) {
    job.stock[point.id]=0;
    delete job.prep[point.id];
    stage?.groundChanged(point,true);
  }
  job.left-=pieces.length;
  job.revision++;
  if (cart) {
    job.carried=job.carried.concat(pieces.map(point=>point.id));
    job.ready=job.carried.length;
  }
}

function collectDebris(type,id) {
  const job=state.jobs[type];
  const layout=currentYard();
  const point=layout.point(id);
  if (!point || !job.stock[id] || !canCarry(point)) return;
  const before=cleanupCounts();
  const batch=handBatch();
  const radius=gatherRadius();
  const divided=equipmentValue(state,"dividers")>1;
  const nearby=batch>1 ? nearbyPoints(layout,point.x,point.z,radius,point.level).filter(candidate=>
    (divided || candidate.type===type) && candidate.id!==id && state.jobs[candidate.type].stock[candidate.id] && !pointDirty(candidate) &&
    Math.hypot(candidate.x-point.x,candidate.z-point.z)<radius)
    .sort((a,b)=>Math.hypot(a.x-point.x,a.z-point.z)-Math.hypot(b.x-point.x,b.z-point.z)) : [];
  const picked=selectCartPieces(state,layout,[point,...nearby],batch,machine());
  const taken=picked.length;
  if (!taken) return;
  const prep=job.prep[id];
  for (const material of types) takeFromGround(material,picked.filter(piece=>piece.type===material));
  manualPickup={id,prep,x:point.x,y:stage.getNearby()?.y ?? point.y,z:point.z};
  state.charges.sweep=false;
  const after=cleanupCounts();
  if (!rewardCleanup(before,after)) {
    sound("sort");
    announce(taken>1 ? number(taken)+"개를 함께 주웠어요." : "1개를 주웠어요.");
  }
  particles(type,taken>2 || before.entrance!==after.entrance);
  save();
  render();
}

function rewardCleanup(before,after) {
  const entranceCleared=before.entrance<after.entrance && after.entrance===after.entranceTotal;
  if (entranceCleared) {
    state.money+=entranceAward;
    state.zoneRewards.entrance+=entranceAward;
  }
  if (before.visible<after.visible && after.visible===after.total) {
    sound("finish");
    announce(entranceCleared ? "바닥 정리 완료 · 입구 정리 보너스 +"+entranceAward+" P" : "바닥에 남은 쓰레기 0개! 마지막 짐을 배출하고 정산을 마쳐요.");
    return true;
  }
  if (entranceCleared) {
    sound("finish");
    announce("입구 바닥이 깨끗해졌어요. 정리 보너스 +"+entranceAward+" P");
    return true;
  }
  return false;
}

function applyProgress(type,value,id) {
  const job=state.jobs[type];
  const working=stage ? {...job.prep[id]} : job;
  const steps=stage ? stepsFor(currentYard().point(id)) : stages[type];
  const phase=Math.min(working.phase ?? 0,steps.length-1);
  const step=steps[phase];
  working.phase=phase;
  working.progress=Math.min(step.length,value);
  const stepDone=working.progress>=step.length;
  const finished=stepDone && phase===steps.length-1;
  if (stepDone) {
    working.progress=0;
    working.phase=finished ? 0 : phase+1;
  }
  if (stage) {
    if (finished) working.prepared=true;
    job.prep[id]=working;
    job.revision++;
    stage.groundChanged(currentYard().point(id));
    if (finished) {
      collectDebris(type,id);
      return;
    }
  } else if (finished) {
    const before=cleanupCounts();
    takeFromGround(type,fallbackPieces(type));
    rewardCleanup(before,cleanupCounts());
    state.charges.sweep=false;
    completion=type;
    clearTimeout(artTimer);
    artTimer=setTimeout(()=>{completion=undefined;draw();},520);
  }
  sound(step.tool==="press" ? "press" : "tear");
  particles(type,false);
  save();
  render();
}
function allDelivered() {
  return types.every((type) => state.jobs[type].done === state.jobs[type].limit);
}
function plantBusy() {
  return Boolean(state.plant.active || state.plant.waiting.length);
}
function allDone() {
  return allDelivered() && !plantBusy();
}

function settledPercent() {
  const pending=pendingPlant(state.plant);
  const settled=types.reduce((count,type)=>count+areaDone(type)-(pending[type] ?? 0),0);
  return 100*settled/currentYard().total;
}

const checkpointAward=index=>5*Math.round(currentPlace().bonus*checkpointRates[index]/5);

function awardCheckpoints() {
  const record=state.zoneRewards;
  const percent=settledPercent();
  let points=0;
  while (percent>=checkpoints[record.checkpoint]) {
    points+=checkpointAward(record.checkpoint);
    record.checkpoint++;
  }
  record.checkpoints+=points;
  return points;
}

function creditPlant(now) {
  let recycling=0;
  advancePlant(state.plant,now,processor(),(lot,quantity)=>{
    recycling+=quantity*(lot.rate ?? legacyRates[lot.type]);
  });
  const milestone=recycling ? awardCheckpoints() : 0;
  let bonus=0;
  if ((state.awaitingBonus && allDone()) || (state.legacyCompletionDue && !plantBusy())) {
    state.awaitingBonus=false;
    state.legacyCompletionDue=false;
    bonus=currentPlace().bonus;
    state.zoneRewards.completion+=bonus;
  }
  const points=recycling+milestone+bonus;
  if (!points) return false;
  state.zoneRewards.recycling+=recycling;
  state.money+=points;
  payment={points,until:now+2700};
  if (bonus) {
    announce("정산 완료 · 정리 보너스 +"+number(bonus+milestone)+" P");
    sound("finish");
  } else if (milestone) {
    announce(checkpoints[state.zoneRewards.checkpoint-1]+"% 정산 완료 · 보너스 +"+number(milestone)+" P");
    sound("finish");
  } else sound("sort");
  return true;
}

function deposit(type,quantity,now) {
  creditPlant(now);
  state.jobs[type].done+=quantity;
  state.totalSorted+=quantity;
  queueMaterial(state.plant,type,quantity,saleRate(type));
  if (allDelivered()) state.awaitingBonus=true;
  advancePlant(state.plant,now,processor());
}

function canRobotCollect(point) {
  return point.id!==grip?.sampleId && Boolean(state.jobs[point.type].stock[point.id]);
}

function robotWorkTime(point,level) {
  const wash=pointDirty(point) ? [0,3600,2900,2100,750][level] : 0;
  const prep=needsPrep(point) ? [0,2200,1650,800,400][level] : 0;
  const oversized=wasteVolume(point,true)>robotTripVolume(level) ? 1100 : 0;
  return wash+prep+oversized;
}

function travelTime(from,to) {
  return Math.max(650,Math.hypot(from.x-to.x,from.z-to.z,((from.level ?? 0)-(to.level ?? 0))*deckSpacing)*215);
}

function resetAutomation(now) {
  robotDue=now+equipmentValue(state,"robot");
  courierDue=0;
}

function runRobot(now) {
  const load=state.robotLoad;
  if (load) {
    if (now<load.arrivesAt) return false;
    state.robotLoad=null;
    deposit(load.type,load.quantity,now);
    state.robotPark=load.bin;
    return true;
  }
  const level=equipmentLevel(state,"robot");
  if (!level || !state.automationEnabled) return false;
  if (robotPlan) {
    if (now<robotPlan.pickAt) return false;
    const trip=robotPlan;
    robotPlan=undefined;
    const layout=currentYard();
    const pieces=trip.pieces.map(id=>layout.point(id)).filter(canRobotCollect);
    if (!pieces.length) {
      robotDue=now+650;
      return true;
    }
    const before=cleanupCounts();
    state.washCount+=pieces.filter(pointDirty).length;
    takeFromGround(trip.type,pieces,false);
    state.robotLoad={...trip,pickAt:now,arrivesAt:now+travelTime(trip,trip.bin),
      quantity:pieces.length,pieces:pieces.map(piece=>piece.id)};
    rewardCleanup(before,cleanupCounts());
    return true;
  }
  if (now<robotDue || !types.some(type=>state.jobs[type].left)) return false;
  robotDue=now+equipmentValue(state,"robot");
  const layout=currentYard();
  let point;
  let earliest=Infinity;
  const dock=state.robotPark ?? robotDock;
  for (const {cell,distance} of closestCells(layout,dock.x,dock.z,dock.level ?? 0,true)) {
    if (distance*215>=earliest) break;
    if (!layout.countCellStock(cell,state.jobs.paper.stock)) continue;
    for (const candidate of layout.pointsIn(cell.id)) {
      if (!canRobotCollect(candidate)) continue;
      const time=travelTime(candidate,dock)+robotWorkTime(candidate,level);
      if (time>=earliest) continue;
      earliest=time;
      point=candidate;
    }
  }
  if (!point) {
    robotDue=now+650;
    return false;
  }
  const radius=.85+level*.28;
  const nearby=nearbyPoints(layout,point.x,point.z,radius,point.level).filter(candidate=>
    candidate.type===point.type && candidate.id!==point.id && canRobotCollect(candidate) &&
    Math.hypot(candidate.x-point.x,candidate.z-point.z)<radius)
    .sort((a,b)=>robotWorkTime(a,level)-robotWorkTime(b,level));
  const pieces=selectPieces([point,...nearby],robotCapacity(state,machine().capacity),robotTripVolume(level),true);
  const workTime=Math.max(...pieces.map(piece=>robotWorkTime(piece,level)));
  const reachesAt=now+travelTime(point,dock);
  const [binX,binZ]=binSpots[point.type];
  robotPlan={type:point.type,x:point.x,z:point.z,level:point.level,pieces:pieces.map(piece=>piece.id),
    bin:{x:binX-.87,z:binZ,level:point.level},launch:now,reachesAt,pickAt:reachesAt+workTime};
  return true;
}

function runCourier(now) {
  const interval=equipmentValue(state,"courier");
  if (!interval || !state.automationEnabled) return false;
  const type=primaryLoad();
  if (!type) {
    courierDue=0;
    return false;
  }
  if (!courierDue) courierDue=now+interval;
  if (now<courierDue || grip) return false;
  courierDue=now+interval;
  const job=state.jobs[type];
  const quantity=job.ready;
  job.carried=[];
  job.ready=0;
  deposit(type,quantity,now);
  return true;
}

function tickIndustry() {
  const now=Date.now();
  const paid=creditPlant(now);
  const robotMoved=runRobot(now);
  const courierMoved=runCourier(now);
  if (paid || robotMoved || courierMoved) {
    save();
    render();
  } else renderIndustry(now);
}

function sort(type) {
  const job = state.jobs[type];
  if (!job.ready) {
    announce(job.left ? materials[type].item + "을 먼저 손질해요." : "오늘은 이 수거함을 다 채웠어요.");
    return;
  }
  if (stage && !isNear("bin",type)) {
    stage.goTo("bin",type);
    return;
  }
  const quantity=job.ready;
  if (stage) {
    const {x,y,z}=stage.getNearby();
    manualDrop={type,pieces:job.carried,x,y,z};
  }
  job.carried=[];
  job.ready=0;
  deposit(type,quantity,Date.now());
  completion = undefined;
  announce(materials[type].name+" "+number(quantity)+"개 · 처리 대기열에 추가");
  sound("toggle");
  if (!state.jobs[selected].left && !state.jobs[selected].ready) {
    selected = types.find((key) => state.jobs[key].left || state.jobs[key].ready) ?? selected;
  }
  save();
  render();
}

function buy(tool) {
  const upgrade=upgrades[tool];
  const level=equipmentLevel(state,tool);
  const cost=upgrade.costs[level];
  if (cost===undefined || (stage && !$("workshop").open)) return;
  const now=Date.now();
  const credited=creditPlant(now);
  if (state.money<cost) {
    if (credited) { save(); render(); }
    return;
  }
  state.money-=cost;
  state.levels[tool]=level+1;
  if (tool==="lineSpeed") retimePlant(state.plant,now,processor().duration);
  if (tool==="robot") robotDue=now+equipmentValue(state,"robot");
  if (tool==="courier") courierDue=0;
  save();
  render();
  sound("finish");
  announce(upgrade.name+" "+(level+1)+"단계 장착");
}
function buyMachine() {
  const next=nextMachine();
  if (!next || state.money<next.cost || (stage && !$("workshop").open)) return;
  state.money-=next.cost;
  state.gear++;
  save();
  render();
  sound("finish");
  announce(next.name+" 장착! 이제 한 번에 "+number(next.capacity)+"개.");
}
function unlockedSkill(id) {
  return id==="sweep" ? state.totalSorted>=2 : state.washCount>0;
}
function useSkill(id) {
  if (!unlockedSkill(id) || state.charges[id] || Date.now()<(state.cooldowns[id] ?? 0)) return;
  state.charges[id]=true;
  state.cooldowns[id]=Date.now()+skills[id].seconds*1000;
  save();
  render();
  sound("finish");
  announce(skills[id].name+" 준비 완료. "+skills[id].description);
}
function openWorkshop() {
  if (!stage || $("workshop").open || $("recap").open) return false;
  if (!stage.isNearShop()) {
    announce("정비소 가까이에서 열 수 있어요.",true);
    return false;
  }
  stage.pause(true);
  $("workshop").showModal();
  return true;
}

function closeWorkshop() {
  if (!$("workshop").open) return;
  $("workshop").close();
  stage.pause(false);
}

function showControls() {
  const guide=$("controls-guide");
  clearTimeout(controlsTimer);
  if (!state.controlsSeen) {
    state.controlsSeen=true;
    save();
  }
  guide.hidden=!guide.hidden;
}

function enterFullscreen(toggle=false) {
  const scene=$("scene-3d").closest(".stage");
  if (document.fullscreenElement===scene) {
    if (toggle) void document.exitFullscreen().catch(()=>{});
    return;
  }
  if (fullscreenTried && !toggle) return;
  fullscreenTried=true;
  if (typeof scene.requestFullscreen!=="function") return;
  try {
    const request=scene.requestFullscreen();
    if (request?.catch) void request.catch(()=>{});
  } catch { /* The viewport layout also works without browser fullscreen. */ }
}

function renderExit(remaining,finished) {
  const readyToUnload=types.reduce((count,type)=>count+ready(type),state.robotLoad?.quantity ?? 0);
  let status="배출·정산 완료";
  if (remaining) status="바닥에 "+number(remaining)+"개 남음";
  else if (readyToUnload) status="수거함에 넣을 물건 "+number(readyToUnload)+"개";
  else if (!finished) {
    const pending=Object.values(pendingPlant(state.plant)).reduce((count,quantity)=>count+quantity,0);
    status=pending ? "정산 대기 "+number(pending)+"개" : "정산 대기 중";
  }
  for (const id of ["hud-next","next-day"]) {
    $(id).textContent="구역 정산표 →";
    $(id).disabled=!finished;
  }
  $("hud-exit-status").textContent=status;
  $("hud-exit-status").parentElement.dataset.show=remaining===0;
  if (finished && matchMedia("(pointer:fine)").matches) {
    $("hud-next").textContent="Enter · 구역 정산표";
  }
  $("day-message").textContent=status;
}

function openRecap() {
  if (!allDone() || $("recap").open || $("workshop").open) return;
  const row=(label,value,color)=>{
    const group=document.createElement("div");
    const term=document.createElement("dt");
    const amount=document.createElement("dd");
    term.textContent=label;
    amount.textContent=value;
    group.append(term,amount);
    if (color) group.style.setProperty("--material-color",color);
    return group;
  };
  $("recap-location").textContent=currentPlace().name;
  $("recap-materials").replaceChildren(...types.map(type=>row(materials[type].name,number(areaDone(type))+"개",materials[type].color)));
  const {recycling,priorSettled,entrance,checkpoints,completion}=state.zoneRewards;
  const rewards=[row(priorSettled ? "업데이트 후 재활용 정산" : "재활용 정산",number(recycling)+" P")];
  if (entrance) rewards.push(row("입구 정리", "+"+number(entrance)+" P"));
  if (checkpoints) rewards.push(row("진행 보너스", "+"+number(checkpoints)+" P"));
  if (completion) rewards.push(row("구역 완료", "+"+number(completion)+" P"));
  const total=row(priorSettled ? "업데이트 후 정산 합계" : "구역 정산 합계",number(recycling+entrance+checkpoints+completion)+" P");
  total.className="recap-total";
  rewards.push(total);
  $("recap-points").replaceChildren(...rewards);
  stage?.pause(true);
  $("recap").showModal();
}

function renderScanner(clean) {
  const button=$("scan-toggle");
  const finished=clean.visible===clean.total;
  button.disabled=!stage || finished || clean.visible*4<clean.total*3;
  if (button.disabled) scanning=false;
  button.setAttribute("aria-pressed",scanning);
  button.querySelector("small").textContent=finished ? "남은 쓰레기 0개" : button.disabled ? "바닥 75% 정리 시 사용" :
    scanning ? "가까운 물건 탐지 중" : "가까운 물건 표시";
  if (!scanning) $("scan-guide").hidden=true;
}

function toggleScanner() {
  if ($("scan-toggle").disabled || $("recap").open || $("workshop").open) return;
  scanning=!scanning;
  renderScanner(cleanupCounts());
  draw();
}

function isNear(kind,type) {
  const point=stage?.getNearby();
  return point?.kind===kind && point.type===type;
}

function instruction(point) {
  if (!point?.reachable || allDone()) return undefined;
  const {kind,type}=point;
  if (kind==="shop") return undefined;
  const job=state.jobs[type];
  if (kind==="bin") {
    return job.ready ?
      {kind:"drop",axis:"down",distance:74,action:"아래로 내려놓기",hint:"들고 온 물건을 아래로 밀고 놓아요."} : undefined;
  }
  if (!job.stock[point.id]) return undefined;
  if (!canCarry(point)) return undefined;
  if (pointDirty(point)) {
    return state.charges.wash ?
      {kind:"wash",axis:"right",tool:"nozzle",distance:73,action:"고압으로 씻기",hint:"물줄기를 잡고 오른쪽으로 훑어요."} :
      {kind:"wash",axis:"scrub",tool:"nozzle",distance:127,action:"좌우로 문질러 씻기",hint:"잡고 좌우로 왕복해 물때를 씻어요."};
  }
  const prep=preparation(point);
  const steps=stepsFor(point);
  if (point.loose || prep.prepared || !steps.length) {
    return {kind:"pickup",axis:"up",distance:point.loose ? 34 : 61,action:"잡아서 위로 줍기",hint:"물건을 잡고 위로 들어 올려요."};
  }
  return {...steps[Math.min(prep.phase ?? 0,steps.length-1)],kind:"work"};
}

function updateAim() {
  const point=stage?.getFocus();
  const step=grip?.step ?? instruction(point);
  const shop=point?.kind==="shop" && point.reachable;
  const wrongBin=point?.kind==="bin" && point.reachable && !step && occupiedSlots(state).length>0;
  const full=point?.kind==="work" && point.reachable && !step && !canCarry(point);
  const label=grip?.fraction===1 ? "이제 놓기" : shop ? "정비소 열기" : step?.action ??
    (wrongBin ? "맞는 수거함에 넣기" : full ? "운반 공간 부족" : "");
  $("carry-hud").dataset.target=point?.kind==="bin" && point.reachable ? point.type : "";
  $("reticle").dataset.ready=Boolean(step || shop);
  $("reticle").dataset.grabbed=Boolean(grip);
  $("touch-work").textContent=shop ? "정비소 열기" : "잡고 밀기";
  $("aim-prompt").hidden=!label;
  $("aim-label").textContent=label;
  $("aim-key").hidden=!step && !shop;
  $("gesture-meter").hidden=!grip;
  if (shop) $("aim-key").textContent="E";
  else if (step) $("aim-key").textContent=strokes[step.axis][2];
  if (grip) $("gesture-fill").style.width=Math.round(grip.fraction*100)+"%";
}

function startGrip() {
  if (grip) return false;
  const point=stage.getNearby();
  const step=instruction(point);
  if (!step) {
    if (point?.kind==="bin" && occupiedSlots(state).length) {
      announce("이 수거함에 넣을 "+materials[point.type].name+"이 없어요.");
    } else if (point?.kind==="work" && state.jobs[point.type].stock[point.id] && !canCarry(point)) {
      announce("운반 공간이 부족해요. 들고 있는 물건을 먼저 배출해요.");
    }
    return false;
  }
  const {type}=point;
  const prep=point.kind==="work" ? preparation(point) : {};
  const progress=step.kind==="work" ? (prep.progress ?? 0)/step.length : step.kind==="wash" ? prep.washProgress ?? 0 : 0;
  const base=Math.max(0,Math.min(.97,progress));
  const scale=Math.max(.59,Math.min(1.14,$("scene-3d").clientHeight/395));
  const toolAssist=step.kind==="wash" ? (toolTier("sprayer") || 1) : 1;
  const assist=(step.tool ? equipmentValue(state,step.tool) : 1)*toolAssist;
  const bin=point.kind==="bin" ? {x:point.x,y:point.y,z:point.z} : undefined;
  grip={type,bin,sampleId:point.kind==="work" ? point.id : undefined,step,base,fraction:base,reach:step.distance*scale*assist,travel:0,played:false,direction:0,reversed:false};
  showGrip();
  return true;
}

function showGrip() {
  stage.setGesture({type:grip.type,sampleId:grip.sampleId,bin:grip.bin,kind:grip.step.kind,axis:grip.step.axis,effect:grip.step.effect,
    fraction:grip.fraction,sweep:(grip.sweep ?? 0)/grip.reach,value:(grip.step.length ?? 1)*grip.fraction});
  updateAim();
}

function moveGrip(dx,dy) {
  if (!grip) return;
  const [x,y]=strokes[grip.step.axis];
  let distance=x*dx+y*dy;
  if (grip.step.axis==="scrub") {
    if (Math.abs(dx)<1 || Math.abs(dx)<Math.abs(dy)*.68) return;
    const direction=Math.sign(dx);
    if (grip.direction && direction!==grip.direction && grip.travel>18) grip.reversed=true;
    grip.direction=direction;
    grip.sweep=Math.max(-grip.reach,Math.min(grip.reach,(grip.sweep ?? 0)+dx*2.6));
    distance=Math.abs(dx);
  }
  grip.travel=Math.max(0,Math.min(grip.reach+4,grip.travel+distance));
  grip.fraction=Math.min(1,grip.base+Math.max(0,grip.travel-4)/grip.reach);
  if (grip.step.axis==="scrub" && !grip.reversed) grip.fraction=Math.min(Math.max(.48,grip.base),grip.fraction);
  if (grip.fraction>.985) grip.fraction=1;
  if (!grip.played && grip.fraction-grip.base>.13) {
    grip.played=true;
    sound(grip.step.kind==="wash" ? "rinse" : grip.step.tool==="press" ? "press" : "tear");
  }
  showGrip();
}

function endGrip(cancel=false) {
  if (!grip) return;
  const {type,sampleId,step,base,fraction}=grip;
  grip=undefined;
  stage.setGesture(undefined,!cancel && fraction>base);
  updateAim();
  if (cancel || fraction===base) return;
  if (step.kind==="work") {
    applyProgress(type,step.length*fraction,sampleId);
  } else if (step.kind==="wash") {
    const job=state.jobs[type];
    const prep=job.prep[sampleId] ?? (job.prep[sampleId]={});
    prep.washProgress=fraction;
    job.revision++;
    stage?.groundChanged(currentYard().point(sampleId));
    if (fraction===1) {
      prep.washed=true;
      prep.washProgress=0;
      state.washCount++;
      state.charges.wash=false;
      sound("finish");
      particles(type,true);
      announce("세척 완료. 이제 "+materials[type].item+"을 손질해요.");
    }
    save();
    render();
  } else if (fraction===1 && step.kind==="drop") {
    sort(type);
  } else if (fraction===1 && step.kind==="pickup") {
    collectDebris(type,sampleId);
  }
}

function action() {
  if (allDone()) {
    openRecap();
  } else if (stage) {
    const nearby=stage.getNearby();
    const aim=stage.getFocus();
    const step=instruction(nearby);
    const carried=primaryLoad();
    if (aim?.kind==="shop") openWorkshop();
    else if (step) announce(step.hint);
    else if (nearby?.kind==="bin") stage.goTo("work",nearby.type);
    else if (nearby?.kind==="work" && carried) stage.goTo("bin",carried);
    else if (aim) stage.goTo(aim.kind,aim.type);
    else if (carried) stage.goTo("bin",carried);
    else stage.goTo("work",selected);
  } else if (fallbackPieces(selected).length) {
    processFallback();
  } else {
    sort(primaryLoad() ?? selected);
  }
}

const refs = {materials: {}, bins: {}, counts: {}, upgrades: {}, skills:{}, tools:{}};

function equipTool(id) {
  if (!workTools[id] || grip || state.workTool===id) return;
  state.workTool=id;
  save();
  render();
  announce(workTools[id].name+" 장착");
}
for (const [type,item] of Object.entries(materials)) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "material";
  button.dataset.type = type;
  button.style.left = item.x / 840 * 100 + "%";
  button.style.top = item.y / 440 * 100 + "%";
  button.innerHTML = '<span class="object-label">' + item.item + ' <span class="object-count"></span></span>';
  let gesture;
  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, wasSelected: selected === type};
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointercancel", () => { gesture = undefined; });
  button.addEventListener("pointerup", (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const distance = Math.hypot(gesture.x - event.clientX, gesture.y - event.clientY);
    select(type);
    if (gesture.wasSelected || distance >= 12) processFallback(type,distance);
    gesture = undefined;
  });
  button.addEventListener("click", (event) => {
    if (event.detail !== 0) return;
    if (selected === type) processFallback(type);
    else select(type);
  });
  $("materials").append(button);
  refs.materials[type] = button;

  const bin = document.createElement("button");
  bin.type = "button";
  bin.className = "bin";
  bin.dataset.type = type;
  bin.innerHTML = '<span class="bin-icon"></span><span class="bin-text"><strong>' + item.name + ' 수거함</strong><small></small></span>';
  bin.firstElementChild.append(icon("bin",type));
  bin.addEventListener("click", () => {
    if (!stage) sort(type);
    else if (!ready(type)) {
      announce(materials[type].item+"을 챙긴 뒤 가져가요.");
      stage.goTo("work",type);
    } else if (isNear("bin",type)) announce(instruction(stage.getNearby())?.hint ?? "수거함 쪽을 바라봐요.");
    else stage.goTo("bin",type);
  });
  $("bins").append(bin);
  refs.bins[type] = bin;

  const count = document.createElement("div");
  count.className = "count";
  count.innerHTML = '<span><i aria-hidden="true"></i>' + item.name + '</span><strong></strong>';
  count.querySelector("i").style.background = item.color;
  $("counts").append(count);
  refs.counts[type] = count.querySelector("strong");
}
const upgradeFilters=[];
for (const [title,tools] of equipmentGroups) {
  const section=document.createElement("section");
  section.className="upgrade-section";
  const heading=document.createElement("h3");
  heading.textContent=title;
  section.append(heading);
  if (title==="도구 전용") {
    const selector=document.createElement("div");
    selector.className="tool-picker";
    selector.setAttribute("role","group");
    selector.setAttribute("aria-label","사용 도구");
    for (const [id,tool] of Object.entries(workTools)) {
      const button=document.createElement("button");
      button.type="button";
      button.textContent=tool.key+" · "+tool.name;
      button.addEventListener("click",()=>equipTool(id));
      selector.append(button);
      refs.tools[id]=button;
    }
    section.append(selector);
  }
  const filter=document.createElement("button");
  filter.type="button";
  filter.className="upgrade-filter";
  filter.textContent=title;
  filter.setAttribute("aria-pressed",upgradeFilters.length===0);
  section.dataset.selected=upgradeFilters.length===0;
  filter.addEventListener("click",()=>{
    for (const entry of upgradeFilters) {
      entry.filter.setAttribute("aria-pressed",entry.filter===filter);
      entry.section.dataset.selected=entry.filter===filter;
    }
  });
  upgradeFilters.push({filter,section});
  $("upgrade-filters").append(filter);
  for (const tool of tools) {
    const upgrade=upgrades[tool];
    const row=document.createElement("div");
    row.className="upgrade";
    row.innerHTML='<span class="tool-icon" aria-hidden="true"></span>'+
      '<div class="upgrade-copy"><strong></strong><p></p><span class="upgrade-effect"></span></div>'+
      '<span class="upgrade-level"></span><button type="button" class="buy"></button>';
    row.firstElementChild.append(icon(upgrade.icon));
    const button=row.querySelector("button");
    button.addEventListener("click",()=>buy(tool));
    section.append(row);
    refs.upgrades[tool]=button;
  }
  $("upgrades").append(section);
}

for (const [id,skill] of Object.entries(skills)) {
  const button=document.createElement("button");
  button.type="button";
  button.className="skill-button";
  button.innerHTML="<kbd>"+skill.key+"</kbd><strong>"+skill.name+"</strong><small></small>";
  button.setAttribute("aria-label",skill.name);
  button.setAttribute("aria-keyshortcuts",skill.key);
  const picture=icon(skill.icon);
  picture.classList.add("skill-icon");
  button.append(picture);
  button.addEventListener("click",()=>useSkill(id));
  $("skill-list").append(button);
  refs.skills[id]=button;
}

function renderSkills() {
  for (const [id,skill] of Object.entries(skills)) {
    const button=refs.skills[id];
    const unlocked=unlockedSkill(id);
    const seconds=Math.max(0,Math.ceil(((state.cooldowns[id] ?? 0)-Date.now())/1000));
    button.disabled=!unlocked || Boolean(state.charges[id]) || seconds>0;
    button.dataset.charged=Boolean(state.charges[id]);
    button.querySelector("small").textContent=!unlocked ? skill.lock :
      state.charges[id] ? "준비됨 · "+skill.description :
      seconds ? seconds+"초 뒤 다시 사용" : skill.description;
  }
}

function renderLoadout() {
  const hud=$("carry-hud");
  const slots=equipmentValue(state,"dividers");
  const occupied=occupiedSlots(state);
  const showPockets=slots>1 || occupied.length>1;
  hud.hidden=!stage || (!occupied.length && slots===1);
  hud.classList.toggle("carry-slots",showPockets);
  if (hud.hidden) return;
  if (!showPockets) {
    hud.textContent=materials[occupied[0]].name+" "+number(ready(occupied[0]))+"개 · "+volumeLabel();
    return;
  }
  const title=document.createElement("strong");
  title.textContent="운반 칸 "+occupied.length+" / "+slots+" · "+volumeLabel();
  const track=document.createElement("div");
  track.className="carry-pockets";
  for (const type of occupied) {
    const pocket=document.createElement("span");
    pocket.dataset.material=type;
    pocket.style.setProperty("--pocket-color",materials[type].color);
    pocket.textContent=materials[type].name+" "+number(ready(type))+"개";
    track.append(pocket);
  }
  for (let i=occupied.length;i<slots;i++) {
    const empty=document.createElement("span");
    empty.className="empty-pocket";
    empty.textContent="빈 칸";
    track.append(empty);
  }
  hud.replaceChildren(title,track);
}

function volumeLabel() {
  const volume=carriedVolume(state,currentYard());
  if (volume<=volumeLimit()) return litres(volume)+" / "+litres(volumeLimit());
  const count=types.reduce((total,type)=>total+ready(type),0);
  return litres(volume)+(count===1 ? " · 단독 운반" : " · 용량 초과");
}

const robotPerks=["", "세척과 손질 가능", "손질 시간과 수거 범위 개선", "손질 시간 단축", "세척 시간 단축"];

function upgradeEffect(tool,level) {
  const value=upgrades[tool].values[level];
  if (tool==="salePrice") return types.map(type=>materials[type].name+" "+saleRate(type,value)).join(" / ")+" P";
  if (tool==="lineCapacity") return number(Math.max(8,Math.ceil(machine().capacity*1.5))*value)+"개/회";
  if (tool==="range") return (gatherRadius()-equipmentValue(state,"range")+value).toFixed(1)+"m";
  if (tool==="robot" && level) return equipmentEffect(tool,value)+" · "+litres(robotTripVolume(level));
  return equipmentEffect(tool,value);
}

function renderIndustry(now) {
  const {active}=state.plant;
  const line=active ? materials[active.type].name+" "+number(active.quantity)+"개 · "+
    (Math.max(.1,(active.readyAt-now)/1000)).toFixed(1)+"초" : "배출한 재활용품을 기다리는 중";
  const progress=active ? Math.max(0,Math.min(100,(now-active.startedAt)/(active.readyAt-active.startedAt)*100)) : 0;
  $("workshop-line").textContent=active ? "처리 중 · "+line : line;
  $("workshop-line-fill").style.width=progress+"%";
  $("hud-processing").hidden=!active;
  if (active) {
    const waiting=state.plant.waiting.reduce((sum,lot)=>sum+lot.quantity,0);
    $("hud-line").textContent="처리 중 · "+line+(waiting ? " · 대기 "+number(waiting) : "");
    $("hud-line-fill").style.width=progress+"%";
  }
  const queue=Object.entries(pendingPlant(state.plant)).map(([type,quantity])=>materials[type].name+" "+number(quantity)+"개");
  $("workshop-queue").hidden=!queue.length;
  $("workshop-queue").textContent="미정산 · "+queue.join(" / ");
  const paid=Boolean(payment && payment.until>now);
  $("hud-payment").hidden=!paid;
  if (paid) $("hud-payment").textContent="정산 +"+number(payment.points)+" P";
  const robot=equipmentLevel(state,"robot")>0;
  const courier=equipmentLevel(state,"courier")>0;
  const installed=robot || courier;
  const robotStatus=state.robotLoad ? "로봇 운반 중" : robotPlan ? (now<robotPlan.reachesAt ? "로봇 수거 중" : "로봇 손질·적재 중") :
    types.some(type=>state.jobs[type].left) ? "로봇 수거 대기" : "로봇 바닥 수거 완료";
  const courierStatus=courierDue && primaryLoad() ? "자동 배출 "+Math.max(0,Math.ceil((courierDue-now)/1000))+"초" : "자동 배출 대기";
  const status=state.automationEnabled ? [robot && robotStatus,courier && courierStatus].filter(Boolean).join(" · ") :
    state.robotLoad ? "로봇 마지막 짐 운반 중" : "자동화 일시 정지";
  $("hud-automation").hidden=!installed;
  $("hud-automation").textContent=status;
  $("workshop-automation").textContent=installed ? status+" · 게임이 켜져 있을 때 가동" : "장비를 설치하면 수거와 배출을 자동화할 수 있어요.";
  const button=$("automation-switch");
  button.disabled=!installed;
  button.setAttribute("aria-pressed",installed && state.automationEnabled);
  button.textContent=!installed ? "미설치" : state.automationEnabled ? "일시 정지" : "가동 시작";
}

$("automation-switch").addEventListener("click",()=>{
  state.automationEnabled=!state.automationEnabled;
  if (!state.automationEnabled) robotPlan=undefined;
  else resetAutomation(Date.now());
  save();
  render();
});
$("machine-buy").addEventListener("click",buyMachine);
const scanIcon=icon("scanner");
scanIcon.classList.add("skill-icon");
$("scan-toggle").append(scanIcon);
$("scan-toggle").addEventListener("click",toggleScanner);
$("recap").addEventListener("keydown",event=>{
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key==="1") $("recap").close("stay");
});
$("recap").addEventListener("close",()=>stage?.pause(false));
setInterval(renderSkills,700);
window.addEventListener("keydown",event=>{
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || $("recap").open || $("updates").open) return;
  if (event.code==="KeyB" && stage) {
    if ($("workshop").open) closeWorkshop();
    else openWorkshop();
    return;
  }
  const equip=Object.entries(workTools).find(([,tool])=>event.code==="Digit"+tool.key);
  if (equip) {
    equipTool(equip[0]);
    return;
  }
  if ($("workshop").open) return;
  if (event.code==="KeyH" && stage && matchMedia("(pointer:fine)").matches) showControls();
  if (event.code==="KeyG" && stage) enterFullscreen(true);
  if (event.code==="Enter" && stage && allDone() && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    openRecap();
    return;
  }
  if (event.code==="KeyF" && stage) {
    toggleScanner();
    return;
  }
  const id=event.code==="KeyQ" ? "sweep" : event.code==="KeyR" ? "wash" : undefined;
  if (id) useSkill(id);
});

function render() {
  for (const [id,button] of Object.entries(refs.tools)) button.setAttribute("aria-pressed",state.workTool===id);
  const place=currentPlace();
  $("area").textContent = place.area;
  $("location").textContent = place.name;
  $("subtitle").textContent = place.subtitle;
  $("day").textContent="전체 현장";
  $("balance").textContent=number(state.money);
  $("workshop-money").textContent=number(state.money)+" P";
  $("machine-name").textContent=machine().name;
  $("machine-capacity").textContent="한 번에 최대 "+number(machine().capacity)+"개 · 기본 적재 "+litres(machine().volume);
  const next=nextMachine();
  $("machine-buy").textContent=next ? "구매 · "+number(next.cost)+" P" : "최고 등급";
  $("machine-buy").disabled=!next || state.money<next.cost;
  $("machine-buy").setAttribute("aria-label",next ? next.name+" 구매 "+number(next.cost)+" 포인트" : "최고 등급");
  $("machine-preview").textContent=next ? next.name+" · 최대 "+number(next.capacity)+"개 · "+litres(next.volume) : "최대 등급 장비를 장착했어요.";
  $("workshop-capacity").textContent=number(processor().capacity)+"개 / "+equipmentEffect("lineSpeed",processor().duration);
  renderLoadout();
  renderSkills();
  renderIndustry(Date.now());
  $("sound").setAttribute("aria-pressed", state.sound);
  $("sound").setAttribute("aria-label",state.sound ? "소리 끄기" : "소리 켜기");
  const done=types.reduce((count,type)=>count+areaDone(type),0);
  const total=currentYard().total;
  for (const [type,item] of Object.entries(materials)) {
    const job = state.jobs[type];
    const button = refs.materials[type];
    button.hidden = !job.left && !job.ready;
    button.setAttribute("aria-pressed", selected === type);
    button.setAttribute("aria-label",item.item + ", 남은 손질 " + job.left + "개, 배출 대기 " + job.ready + "개");
    button.querySelector(".object-count").textContent = job.left ? "×" + number(job.left) : "✓";
    const bin = refs.bins[type];
    bin.querySelector("small").textContent = job.ready ? "배출 대기 "+number(job.ready)+"개" : "+"+saleRate(type)+" P / 개";
    bin.dataset.ready = Boolean(job.ready);
    refs.counts[type].textContent=number(job.done)+" / "+number(job.limit);
  }
  for (const [tool,upgrade] of Object.entries(upgrades)) {
    const button=refs.upgrades[tool];
    const level=equipmentLevel(state,tool);
    const cost=upgrade.costs[level];
    const current=upgradeEffect(tool,level);
    const next=cost===undefined ? "" : " → "+upgradeEffect(tool,level+1);
    const perk=tool==="robot" ? " · "+robotPerks[Math.min(level+1,upgrade.costs.length)] : "";
    const row=button.closest(".upgrade");
    row.querySelector("p").textContent=upgrade.description;
    row.querySelector("strong").textContent=upgrade.name;
    row.querySelector(".upgrade-effect").textContent=current+next+perk;
    row.querySelector(".upgrade-level").textContent=level+" / "+upgrade.costs.length+"단계";
    button.textContent=cost===undefined ? "최고 등급" : number(cost)+" P";
    button.setAttribute("aria-label",upgrade.name+" 강화"+(cost===undefined ? " 완료" : " "+number(cost)+" 포인트"));
    button.disabled=cost===undefined || state.money<cost;
  }
  $("done").textContent=number(done);
  $("total").textContent="/ "+number(total)+"개";
  $("progress").setAttribute("aria-valuemax",total);
  $("progress").setAttribute("aria-valuenow",done);
  $("progress-fill").style.width = (done / total * 100) + "%";
  const finished=allDone();
  $("hud-location").textContent=place.name;
  $("hud-section").textContent=$("day").textContent;
  const clean=cleanupCounts();
  renderScanner(clean);
  $("hud-area").dataset.clean=clean.visible===clean.total;
  $("hud-cleanup").textContent=clean.visible===clean.total ? "구역 바닥 정리 완료" :
    "바닥 정리 "+number(clean.visible)+" / "+number(clean.total)+"개";
  const percent=clean.total ? clean.visible/clean.total*100 : 100;
  $("field-percent").textContent=Number(percent.toFixed(4))+"%";
  $("hud-cleanup-fill").style.width=percent+"%";
  $("hud-review").hidden=clean.visible!==clean.total;
  $("hud-entrance").textContent=clean.entrance===clean.entranceTotal ? "✓ 입구 정리 완료" :
    "입구 바닥 "+number(clean.entrance)+" / "+number(clean.entranceTotal);
  $("hud-count").textContent="배출 "+number(done)+" / "+number(total)+"개";
  $("hud-fill").style.width=(done/total*100)+"%";
  const checkpoint=state.zoneRewards.checkpoint;
  $("hud-checkpoint").hidden=checkpoint>=checkpoints.length;
  if (!$("hud-checkpoint").hidden) $("hud-checkpoint").textContent=checkpoints[checkpoint]+"% 정산 보상 +"+number(checkpointAward(checkpoint))+" P";
  $("hud-gear").textContent=machine().name+" · 최대 "+number(machine().capacity)+"개/회";
  renderExit(clean.total-clean.visible,finished);
  renderAction(finished);
  draw();
}

function renderAction(finished=allDone()) {
  const nearby=stage?.getNearby();
  const aim=stage?.getFocus();
  const candidate=nearby?.type ?? aim?.type;
  const carried=primaryLoad();
  const type=materials[candidate] ? candidate : carried ?? selected;
  const item=materials[type];
  const job=state.jobs[type];
  const step=stages[type][job.phase];
  const gesture=instruction(nearby);
  let title=step.title;
  let hint=step.hint+(job.progress ? " " + Math.round(job.progress/step.length*100) + "%" : "");
  let button=step.action;
  if (finished) {
    title="구역 정리 완료!";
    hint="정산표에서 재질별 배출량을 확인할 수 있어요.";
    button="정산표 열기";
  } else if (allDelivered()) {
    title="재활용 처리 중";
    hint="마지막 묶음이 정산되면 정산표가 열려요.";
    button="정산 대기";
  } else if (!stage && !fallbackPieces(selected).length) {
    const loadType=carried ?? selected;
    title=materials[loadType].item+" 배출하기";
    hint=materials[loadType].name+" 수거함에 "+ready(loadType)+"개를 넣을 수 있어요.";
    button="수거함에 넣기";
  } else if (aim?.kind==="shop") {
    title="정비소";
    hint="정비소 가까이에서 열 수 있어요.";
    button="정비소 열기";
  } else if (stage && !nearby) {
    const binNext=aim ? aim.kind==="bin" : Boolean(carried);
    title=aim ? (binNext ? item.name+" 수거함으로 가기" : item.item+"에 다가가기") :
      carried ? item.item+" 옮기기" : "더미 가까이 가기";
    hint="가까이 가서 화면 가운데에 놓고 작업해요.";
    button=binNext ? "수거함까지 이동" : "더미 앞으로 이동";
  } else if (nearby?.kind==="bin") {
    title=item.name+" 수거함";
    hint=gesture?.hint ?? "더미에서 손질한 물건을 챙겨요.";
    button=gesture?.action ?? "더미 앞으로 이동";
  } else if (gesture?.kind==="pickup") {
    title="바닥에서 "+item.item+" 줍기";
    hint=gesture.hint;
    button=gesture.action;
  } else if (gesture?.kind==="wash") {
    title="오염된 "+item.item+" 세척";
    hint=gesture.hint;
    button=gesture.action;
  } else if (nearby?.kind==="work" && !job.left) {
    title=ready(type) ? item.item+" 옮기기" : "이쪽 작업은 끝!";
    hint=ready(type) ? item.name+" 수거함까지 가져가요." : "다른 더미에 가까이 가요.";
    button=ready(type) ? "수거함까지 이동" : "다른 물건으로 이동";
  }
  if (gesture?.kind==="work" && batchSize(job)>1) hint+=" 이번 묶음 "+number(batchSize(job))+"개.";
  if ($("task-icon").dataset.type!==type) {
    $("task-icon").replaceChildren(icon("material",type));
    $("task-icon").dataset.type=type;
  }
  $("task-title").textContent=title;
  $("task-hint").textContent=hint;
  $("process").textContent=gesture ? strokes[gesture.axis][2]+" "+button : button+" →";
  $("process").disabled=!finished && allDelivered();
  $("process").classList.toggle("grab-button",Boolean(gesture));
  updateAim();
}

$("process").addEventListener("click", () => action());
$("next-day").addEventListener("click",openRecap);
$("sound").addEventListener("click", () => {
  state.sound = !state.sound;
  save();
  render();
  if (state.sound) sound("toggle");
});

function startStage() {
  const canvas = $("scene-3d");
  try {
    stage = createStage(canvas, {
      onFocus(aim) {
        updateAim();
        if (aim?.kind==="work" && aim.reachable && selected!==aim.type) select(aim.type);
        else renderAction();
      },
      onGrab:startGrip,
      onDrag:moveGrip,
      onRelease:endGrip,
      onUse:openWorkshop,
      onLift(level) { announce("작업 높이 "+(level+1)+"층"); },
      onScan(direction) {
        $("scan-guide").hidden=!direction;
        if (!direction) return;
        const directions={ahead:["↑","앞"],left:["←","왼쪽"],right:["→","오른쪽"]};
        const [arrow,label]=directions[direction];
        $("scan-direction").textContent=arrow;
        $("scan-bearing").textContent=label;
      },
      onRange(near) {
        $("hud-shop").dataset.near=near;
        $("hud-shop").setAttribute("aria-label",near ? "정비소 열기" : "정비소 안내");
      },
      onPointerMode(locked,blocked) {
        if (locked && !state.controlsSeen) {
          state.controlsSeen=true;
          controlsTimer=setTimeout(()=>{$("controls-guide").hidden=true;},20000);
          save();
        }
        $("pointer-resume").hidden=locked;
        $("pointer-resume").textContent=blocked ? "클릭해서 시점 다시 고정" : "클릭해서 시점 고정";
        $("view-mouse").textContent=locked ? "시점 고정 중" : "마우스 시점";
        $("view-mouse").setAttribute("aria-pressed",locked);
        $("view-mouse").disabled=locked;
        $("view-hint").textContent=locked ? "WASD 이동 · Shift 달리기 · 마우스를 누른 채 작업 · Esc 해제" :
          blocked ? "WASD 이동 · Shift 달리기 · 드래그 시점 · 클릭으로 고정 재시도" : "WASD 이동 · Shift 달리기 · 화면 클릭으로 시점 고정";
      },
    });
  } catch (error) {
    console.warn("3D scene unavailable",error);
  }
  if (stage) {
    document.body.classList.add("immersive");
    canvas.hidden=false;
    $("scene").hidden=true;
    $("materials").hidden=true;
    $("view-tools").hidden=false;
    $("view-hint").hidden=false;
    $("move-pad").hidden=false;
    $("reticle").hidden=false;
    $("touch-work").hidden=false;
    $("touch-hint").hidden=false;
    $("game-hud").hidden=false;
    $("pointer-resume").hidden=document.pointerLockElement===canvas;
    if (matchMedia("(pointer:fine)").matches && !state.controlsSeen) {
      $("controls-guide").hidden=false;
    }
    $("hud-controls").prepend(document.querySelector(".wallet"),$("sound"));
    $("hud-controls").append($("updates-open"));
    $("hud-controls").append($("view-tools"));
    $("workshop-stock").append(document.querySelector(".card.shop"));
    $("shop-close").hidden=false;
    $("upgrade-filters").hidden=false;
    $("hud-skills").prepend($("skill-list"));
    canvas.closest(".stage").append($("toast"));
    canvas.closest(".stage").classList.add("is-3d");
    canvas.addEventListener("pointerup",()=>enterFullscreen(),{once:true});
    $("hud-full").addEventListener("click",()=>enterFullscreen(true));
    $("hud-shop").addEventListener("click",openWorkshop);
    $("shop-close").addEventListener("click",closeWorkshop);
    $("shop-return").addEventListener("click",closeWorkshop);
    $("workshop").addEventListener("close",()=>stage.pause(false));
    $("hud-next").addEventListener("click",openRecap);
    $("hud-review").addEventListener("click",()=>stage.review());
    $("view-mouse").addEventListener("click",() => stage.lockPointer());
    $("pointer-resume").addEventListener("click",()=>stage.lockPointer());
    $("view-reset").addEventListener("click",() => stage.reset());
    $("view-reset").addEventListener("pointerup",event=>{
      if (event.pointerType==="touch") stage.reset();
    });
    stage.bindGrip($("touch-work"));
    $("touch-work").addEventListener("click",()=>{
      if (stage.getNearby()?.kind==="shop") openWorkshop();
    });
    stage.bindGrip($("process"));
    for (const button of $("move-pad").querySelectorAll("button")) {
      const key=button.dataset.move;
      button.addEventListener("pointerdown",event=>{
        if (event.button!==0) return;
        button.setPointerCapture(event.pointerId);
        stage.setDirection(key,true);
      });
      button.addEventListener("lostpointercapture",()=>stage.setDirection(key,false));
    }
    return;
  }
  fallbackContext = $("scene").getContext("2d");
  fallbackContext.scale(2,2);
}

function newZoneRewards(percent=0) {
  return {checkpoint:checkpoints.filter(checkpoint=>percent>=checkpoint).length,
    recycling:0,priorSettled:percent>0,checkpoints:0,entrance:0,completion:0};
}

state.zoneRewards={...newZoneRewards(settledPercent()),...state.zoneRewards};
startStage();
setupUpdates({
  canOpen:()=>!$("workshop").open && !$("recap").open,
  onOpen:()=>stage?.pause(true),
  onClose:restorePointer=>stage?.pause(false,restorePointer),
});
resetAutomation(Date.now());
tickIndustry();
save();
render();
setInterval(tickIndustry,220);
document.addEventListener("visibilitychange",()=>{if (!document.hidden) tickIndustry();});
void document.fonts.ready.then(() => draw());
