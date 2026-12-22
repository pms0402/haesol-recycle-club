import {makePlant,pendingPlant} from "./industry.js";
import {robotDock} from "./scatter.js?v=6";

export function makeJobs(layout) {
  return Object.fromEntries(Object.entries(layout.byType).map(([type,points])=>[type,{
    limit:points.length,left:points.length,ready:0,done:0,phase:0,progress:0,revision:0,
    stock:Object.fromEntries(points.map(point=>[point.id,1])),carried:[],prep:{},
  }]));
}

export function extendJobs(jobs,oldLayout,layout) {
  for (const point of layout.points.slice(oldLayout.points.length)) {
    const job=jobs[point.type];
    job.stock[point.id]=1;
    job.limit++;
    job.left++;
  }
}

export function makeStageJobs(layout, savedJobs, stockBits, savedCount=layout.total) {
  // Stage IDs index one ground inventory shared by the material jobs.
  const stock=new Uint8Array(layout.total);
  stock.fill(1);
  if (stockBits!==undefined) {
    const binary=atob(stockBits);
    if (binary.length!==Math.ceil(savedCount/8)) throw new Error("Invalid yard save");
    for (let id=0;id<savedCount;id++) stock[id]=(binary.charCodeAt(id>>3)>>(id&7))&1;
  }
  const left=stockBits===undefined ? layout.limits : layout.stockCounts(stock);
  return Object.fromEntries(Object.entries(layout.limits).map(([type,limit])=>[type,{
    ready:0,done:0,phase:0,progress:0,revision:0,carried:[],prep:{},...savedJobs?.[type],
    limit,left:left[type],stock,
  }]));
}

export function serializeStage(state) {
  const stock=state.jobs.paper.stock;
  const bits=new Uint8Array(Math.ceil(stock.length/8));
  for (let id=0;id<stock.length;id++) bits[id>>3]|=stock[id]<<(id&7);
  const jobs=Object.fromEntries(Object.entries(state.jobs).map(([type,{stock,...job}])=>[type,job]));
  let binary="";
  for (let offset=0;offset<bits.length;offset+=8192) {
    binary+=String.fromCharCode(...bits.subarray(offset,offset+8192));
  }
  return JSON.stringify({...state,jobs,stockBits:btoa(binary)});
}

export function combineWorkspaces(saved,layout) {
  const {section=0,areaDeposited={},...progress}=saved;
  const jobs=makeStageJobs(layout);
  const cell=layout.cells[section];
  const stock=jobs.paper.stock;
  // Cleared workspaces keep their original positions but start empty.
  stock.fill(0,0,cell.offset);
  for (const point of layout.pointsIn(cell.id)) {
    if (point.id<layout.legacyCount) stock[point.id]=Number(Boolean(saved.jobs[point.type].stock[point.id-cell.offset]));
  }
  const left=layout.stockCounts(stock);
  for (const [type,job] of Object.entries(jobs)) {
    const old=saved.jobs[type];
    job.done=(areaDeposited[type] ?? 0)+old.done;
    job.left=left[type];
    job.carried=old.carried.map(id=>id+cell.offset);
    job.ready=job.carried.length;
    job.prep=Object.fromEntries(Object.entries(old.prep).map(([id,prep])=>[Number(id)+cell.offset,prep]));
    job.phase=old.phase;
    job.progress=old.progress;
  }
  const oldLoad=saved.robotLoad;
  const robotLoad=oldLoad && {...oldLoad,x:oldLoad.x+cell.x,z:oldLoad.z+cell.z,
    bin:{x:oldLoad.bin.x+cell.x,z:oldLoad.bin.z+cell.z},
    pieces:oldLoad.pieces.map(id=>id+cell.offset)};
  const robotPark={x:robotDock.x+cell.x,z:robotDock.z+cell.z};
  return {...progress,fieldVersion:6,jobs,robotLoad,robotPark,awaitingBonus:false,
    legacyCompletionDue:Boolean(progress.legacyCompletionDue || progress.awaitingBonus)};
}

export function migrateField(initial,saved,layout) {
  const jobs=makeJobs(layout);
  const plant=makePlant();
  const legacyPlant=saved.plant ?? makePlant();
  const oldPending=pendingPlant(legacyPlant);
  const pending={};
  let robotLoad=null;

  for (const [type,job] of Object.entries(jobs)) {
    const old=saved.jobs[type];
    if (!old) continue;
    const oldRobot=saved.robotLoad?.type===type ? saved.robotLoad : undefined;
    const oldHeld=saved.fieldVersion>=2 ? old.ready : saved.carrying===type ? Math.min(old.ready,saved.held ?? 1) : 0;
    const worked=(old.done ?? 0)+(oldHeld ?? 0)+(oldRobot?.quantity ?? 0);
    const points=layout.byType[type];
    const picked=new Set(old.picked ?? []);
    const guessed=worked>0 ? Math.min(points.length,Math.max(1,Math.round(worked/Math.max(1,old.limit)*points.length))) : 0;
    const gone=old.stock ? points.filter(point=>!old.stock[point.id]) :
      picked.size ? points.filter(point=>picked.has(point.id)) : points.slice(0,guessed);

    for (const point of gone) delete job.stock[point.id];
    job.left-=gone.length;
    for (const [id,prep] of Object.entries(old.prep ?? {})) if (job.stock[id]) job.prep[id]=prep;
    if (!old.prep && job.stock[old.sampleId]) {
      job.prep[old.sampleId]={phase:old.phase ?? 0,progress:old.progress ?? 0,washed:Boolean(old.washed),
        washProgress:old.washProgress ?? 0};
    }

    const reserve=quantity=>quantity>0 && gone.length ?
      Math.min(gone.length,Math.max(1,Math.round(quantity/Math.max(1,worked)*gone.length))) : 0;
    if (oldRobot) {
      const index=gone.findIndex(point=>point.id===oldRobot.id);
      if (index>=0) gone.unshift(...gone.splice(index,1));
      const count=reserve(oldRobot.quantity);
      if (count) {
        const taken=gone.splice(0,count);
        const point=taken[0];
        robotLoad={...oldRobot,id:point.id,x:point.x,z:point.z,
          quantity:count,pieces:taken.map(item=>item.id)};
      }
    }
    if (old.cargo) gone.sort((a,b)=>Number(b.variant===old.cargo)-Number(a.variant===old.cargo));
    job.carried=gone.splice(0,reserve(oldHeld)).map(point=>point.id);
    job.ready=job.carried.length;
    job.done=gone.length;
    pending[type]=oldPending[type] && job.done ? Math.min(job.done,
      Math.max(1,Math.round(oldPending[type]/Math.max(1,old.done)*job.done))) : 0;
  }

  const fitLot=lot=>{
    if (!lot) return null;
    const quantity=Math.min(lot.quantity,pending[lot.type] ?? 0);
    if (!quantity) return null;
    pending[lot.type]-=quantity;
    return {...lot,quantity};
  };
  plant.active=fitLot(legacyPlant.active);
  plant.waiting=legacyPlant.waiting.map(fitLot).filter(Boolean);
  const levels={...saved.levels};
  if (!saved.levels && saved.owned?.cutter) Object.assign(levels,{cutter:3,peeler:3});
  if (!saved.levels && saved.owned?.press) levels.press=3;
  if (!saved.levels && saved.owned?.cart) levels.cart=2;
  const totalSorted=saved.totalSorted ?? Object.values(jobs).reduce((total,job)=>total+job.done,0);
  return {...initial,...saved,fieldVersion:initial.fieldVersion,jobs,plant,robotLoad,levels,totalSorted};
}
