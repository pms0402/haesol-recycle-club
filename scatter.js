import {modelScale,wasteByType,wasteDimensions} from "./waste.js";
import {deckSpacing,packCell} from "./heap.js?v=3";

const materials=["paper","plastic","metal"];
const marks=[
  [-2.48,.77,"paper"],[-.96,1.09,"metal"],[.30,.77,"plastic"],[1.79,.99,"paper"],
  [-3.66,.03,"metal"],[-1.45,.03,"plastic"],[.76,-.22,"metal"],[2.81,-.46,"plastic"],
  [-3.12,-1.06,"plastic"],[-.52,-1.11,"paper"],[1.29,-1.52,"paper"],[2.94,-1.33,"metal"],
  [-4.40,-2.22,"paper"],[-2.63,-2.32,"metal"],[-.77,-2.48,"plastic"],[1.71,-2.88,"metal"],
  [-3.60,-3.45,"plastic"],[-1.81,-3.63,"paper"],[.34,-3.64,"metal"],[2.67,-4.06,"paper"],
  [-4.42,-4.63,"metal"],[-2.09,-4.78,"plastic"],[-.52,-5.12,"paper"],[1.18,-5.14,"plastic"],
  [2.84,-5.88,"metal"],[-3.19,-5.87,"paper"],[-1.31,-6.44,"metal"],[.86,-6.44,"paper"],
  [3.63,-6.14,"plastic"],[-4.35,-6.79,"plastic"],
];
const starter=[
  [-2.54,2.02,"paper"],[-1.91,2.20,"plastic"],[-2.97,2.47,"metal"],[-1.60,1.63,"paper"],
  [-3.22,1.75,"plastic"],[-2.09,1.43,"metal"],
];
const fields=new Map();
export const yardTotals=[5000,20000,60000];

export function yardSections(zone) {
  return Math.ceil(yardTotals[zone]/1050);
}

function randomFrom(seed) {
  return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;};
}

function spreadOverflow(points,start) {
  const floor=points.slice(start).filter(point=>point.stack!==undefined && point.stack!==point.id);
  for (const point of floor) {
    const base=points[point.stack];
    const layer=point.id-point.stack;
    const angle=base.angle+layer*2.39996;
    const distance=.16+layer*.052;
    point.x=Math.max(-5.15,Math.min(3.65,base.x+Math.cos(angle)*distance));
    point.z=Math.max(-8.25,Math.min(3.19,base.z+Math.sin(angle)*distance));
    if (point.x>3.06 && point.z>-3.53 && point.z<-1.85) point.x=3.06;
    point.y=.018;
    point.standX=point.x;
    point.standZ=Math.min(3.54,point.z+(point.loose ? .73 : 1.04));
    delete point.stack;
  }
}

export function yardLayout(zone,section) {
  const key=zone+"/"+(section ?? "legacy");
  const variation=section ?? 0;
  if(fields.has(key)) return fields.get(key);
  const random=randomFrom(5122+zone*517+variation*1279);
  const points=[];
  const varietyCount=Object.fromEntries(materials.map(type=>[type,0]));
  function add(type,x,y,z,size,{loose=false,angle=random()*6.28,tilt=0}={}) {
    const id=points.length;
    const variants=wasteByType[type];
    const variant=variants[(varietyCount[type]++ + zone*2+variation*3)%variants.length];
    if (x>3.1 && z>-3.53 && z<-1.85) x=2.75+(x-3.1)*.36;
    if (x<-4.86 && Math.abs(z-2.23)<.42) x=-4.60+(x+4.86)*.24;
    const scale=modelScale(variant.id,size);
    const standX=Math.min(5.1,Math.max(-5.2,x));
    const standZ=Math.min(3.54,z+(loose ? .73 : 1.04));
    const point={id,kind:"work",type,variant:variant.id,x,y,z,scale,angle,tilt,standX,standZ,reach:loose ? 2.05 : 2.14,
      loose,shade:.70+.30*random(),dirty:type!=="paper" && (id===1 || (id*31+zone*7)%19===(loose ? 5 : 3))};
    points.push(point);
    return point;
  }
  marks.forEach(([x,z,type],id)=>add(type,x,.035+(id%3)*.018,z,id===0 ? .77 : .64+(id*7)%9*.022,
    {angle:id===0 ? -.21 : ((id*41)%29-14)*.19}));
  starter.forEach(([x,z,type],index)=>add(type,x,.025,z,.27+(index%3)*.035,{loose:true,tilt:(index%3-1)*.48}));

  const hills=[[-3.36,-1.36,1.38,1.72,.82],[-.81,-2.48,1.36,1.29,1.06],[2.35,-2.9,1.30,1.55,1.15],
    [-3.67,-4.70,1.48,1.65,1.05],[.86,-5.62,1.61,1.58,1.26],[2.67,-7.46,1.66,1.52,1.38],
    [-2.26,-7.25,1.94,1.62,1.43]];
  for (const [cx,cz,rx,rz,height] of hills) {
    const stride=cz<-5 ? .60 : .53;
    for(let z=-rz;z<rz;z+=stride) for(let x=-rx;x<rx;x+=stride) {
      const dome=1-(x/rx)**2-(z/rz)**2;
      if (dome<.07 || random()<.18) continue;
      let layer=.008;
      const stack=points.length;
      for(let row=.021;row<height*dome+zone*.08;) {
        const scale=.30+random()*.30;
        const type=materials[Math.floor(random()*3)];
        const offsetX=(random()-.5)*.26;
        const offsetZ=(random()-.5)*.26;
        const point=add(type,cx+x*.57+offsetX*.28,layer,cz+z*.57+offsetZ*.28,scale,
          {loose:scale<.45,tilt:(random()-.5)*.22});
        point.stack=stack;
        layer+=wasteDimensions(point)[1]*.86;
        row+=scale*.74;
      }
    }
  }
  const essentials=points.slice(0,marks.length+starter.length);
  for (let i=0;i<184+zone*34;i++) {
    const x=-4.93+random()*8.58;
    const z=-7.86+random()*10.84;
    if (essentials.some(point=>Math.hypot(point.x-x,point.z-z)<.34)) continue;
    const type=materials[Math.floor(random()*3)];
    add(type,x,.018,z,.19+random()*.17,{loose:true,tilt:(random()-.5)*.86});
  }
  if (section!==undefined) {
    const total=yardTotals[zone];
    const subdivisions=yardSections(zone);
    const count=Math.floor(total/subdivisions)+Number(section<total%subdivisions);
    points.length=Math.min(points.length,count);
    const overflow=points.length;
    while (points.length<count) {
      const x=-4.93+random()*8.58;
      const z=-7.86+random()*10.84;
      if (essentials.some(point=>Math.hypot(point.x-x,point.z-z)<.27)) continue;
      const clustered=z<-1.35 && random()<.45;
      if (!clustered) {
        const type=materials[Math.floor(random()*3)];
        add(type,x,.018,z,.19+random()*.17,{loose:true,tilt:(random()-.5)*.86});
        continue;
      }
      const stack=points.length;
      let height=.008;
      const stackSize=2+Math.floor(random()*3);
      for (let layer=0;layer<stackSize && points.length<count;layer++) {
        const type=materials[Math.floor(random()*3)];
        const size=.27+random()*.27;
        const point=add(type,x+(random()-.5)*.06,height,z+(random()-.5)*.06,size,
          {loose:size<.43,tilt:(random()-.5)*.24});
        point.stack=stack;
        height+=wasteDimensions(point)[1]*.86;
      }
    }
    spreadOverflow(points,overflow);
  }
  const byType=Object.fromEntries(materials.map(type=>[type,points.filter(point=>point.type===type)]));
  const layout={points,byType,entrance:points.filter(point=>point.loose && point.z>=1.32 && point.x<.2)};
  if (fields.size>=8) {
    fields.delete(fields.keys().next().value);
  }
  fields.set(key,layout);
  return layout;
}

export const robotDock={x:3.40,z:3.61};
export const shopSpot={id:"shop",kind:"shop",type:"shop",x:4.14,z:-2.65,y:0,standX:4.07,standZ:-1.48,reach:2.1};

const tileWidth=13.6;
const tileDepth=14.2;
const mapColumns=32;
const mapRows=32;
const stackColumns=6;
const stackRows=4;
const bayWidth=6.8;
const bayDepth=7.1;
const southEdge=4.4;
const itemTotal=1_000_000;
const detailCacheLimit=24;
let lastMap;

function extraPiece(id,type,random) {
  const variants=wasteByType[type];
  const variant=variants[Math.floor(random()*variants.length)].id;
  const size=.46+random()*.48;
  return {id,kind:"work",type,variant,scale:modelScale(variant,size),loose:size<.57,
    dirty:type!=="paper" && random()<.07,angle:random()*6.2832,reach:2.12};
}

function cellExtras(cell,zone,visit) {
  const random=randomFrom(28731+zone*733+cell.id*503);
  for (let i=0;i<cell.extraCount;i++) {
    const type=cell.preserve ? materials[Math.floor(random()*materials.length)] : materials[(i+cell.id+zone)%materials.length];
    visit(extraPiece(cell.extraOffset+i,type,random));
  }
  return random;
}

export function yardMap(zone) {
  if (lastMap?.zone===zone) return lastMap;
  const legacyCount=yardTotals[zone];
  const legacySections=yardSections(zone);
  const oldColumns=Math.ceil(Math.sqrt(legacySections));
  const oldRows=Math.ceil(legacySections/oldColumns);
  const oldCellCount=oldRows*oldColumns;
  const cells=[];
  const grid=new Array(mapColumns*mapRows);
  const typeCodes=new Uint8Array(itemTotal);
  const cellIds=new Uint16Array(itemTotal);
  const limits=Object.fromEntries(materials.map(type=>[type,0]));
  const cache=new Map();

  function addCell(column,row,offset,originalCount,extraOffset,extraCount,preserve) {
    const id=cells.length;
    const x=column*tileWidth;
    const z=-row*tileDepth;
    const cell={id,column,row,x,z,offset,originalCount,extraOffset,extraCount,preserve,count:originalCount+extraCount,
      minX:x-6.8,maxX:x+6.8,minZ:z-9.8,maxZ:z+4.4};
    cells.push(cell);
    grid[row*mapColumns+column]=cell;
    cellIds.fill(id,offset,offset+originalCount);
    cellIds.fill(id,extraOffset,extraOffset+extraCount);
    return cell;
  }

  function setType(id,type) {
    typeCodes[id]=materials.indexOf(type);
    limits[type]++;
  }

  let nextId=legacyCount;
  let baseOffset=0;
  // Keep the IDs and positions of every piece in existing saves.
  for (let id=0;id<oldCellCount;id++) {
    const original=id<legacySections ? yardLayout(zone,id).points : [];
    const extraCount=original.length ? (zone===0 ? 600 : 400) : 1350;
    const cell=addCell(id%oldColumns,Math.floor(id/oldColumns),baseOffset,original.length,nextId,extraCount,true);
    for (const point of original) setType(cell.offset+point.id,point.type);
    cellExtras(cell,zone,point=>setType(point.id,point.type));
    baseOffset+=original.length;
    nextId+=extraCount;
  }
  const previousCount=nextId;
  const newCellCount=grid.length-oldCellCount;
  const perCell=Math.floor((itemTotal-previousCount)/newCellCount);
  const remainder=(itemTotal-previousCount)%newCellCount;
  let added=0;
  for (let row=0;row<mapRows;row++) {
    for (let column=0;column<mapColumns;column++) {
      if (grid[row*mapColumns+column]) continue;
      const count=perCell+Number(added++<remainder);
      const cell=addCell(column,row,nextId,0,nextId,count,false);
      for (let i=0;i<count;i++) setType(nextId+i,materials[(i+cell.id+zone)%materials.length]);
      nextId+=count;
    }
  }

  // Keep logical IDs and material types, but stack their regions in a compact yard.
  const stackOrder=Array.from({length:stackColumns*stackRows},(_,slot)=>{
    const column=slot%stackColumns,row=Math.floor(slot/stackColumns);
    const profile=1+.27*Math.sin(column*1.17+row*.68)+.18*Math.cos(row*1.81-column*.41);
    return {column,row,profile};
  });
  const profileTotal=stackOrder.reduce((sum,stack)=>sum+stack.profile,0);
  let tiersLeft=cells.length;
  for (const stack of stackOrder) {
    stack.levels=Math.floor(cells.length*stack.profile/profileTotal);
    tiersLeft-=stack.levels;
  }
  for (let i=0;i<tiersLeft;i++) stackOrder[i].levels++;
  const maxLevel=Math.max(...stackOrder.map(stack=>stack.levels))-1;
  const levelGrids=Array.from({length:maxLevel+1},()=>new Array(stackOrder.length));
  let region=0;
  for (let level=0;level<=maxLevel;level++) {
    for (const [slot,stack] of stackOrder.entries()) {
      if (level>=stack.levels) continue;
      const x=stack.column*bayWidth;
      const z=2.2-stack.row*bayDepth;
      const floorY=level*deckSpacing;
      const cell=cells[region++];
      Object.assign(cell,{column:stack.column,row:stack.row,level,floorY,x,z,
        minX:x-bayWidth*.5,maxX:x+bayWidth*.5,minZ:z-4.9,maxZ:z+2.2});
      levelGrids[level][slot]=cell;
    }
  }

  function pointsIn(id) {
    const cached=cache.get(id);
    if (cached) {
      cache.delete(id);
      cache.set(id,cached);
      return cached;
    }
    const cell=cells[id];
    const points=cell.originalCount ? yardLayout(zone,id).points.map(point=>({...point,id:cell.offset+point.id})) : [];
    const random=cellExtras(cell,zone,point=>points.push(point));
    packCell(points,random,cell);
    for (const point of points) {
      point.cell=id;
      point.level=cell.level;
      point.x+=cell.x;
      point.y+=cell.floorY;
      point.top+=cell.floorY;
      point.z+=cell.z;
      point.standX+=cell.x;
      point.standZ+=cell.z;
    }
    if (cache.size===detailCacheLimit) cache.delete(cache.keys().next().value);
    cache.set(id,points);
    return points;
  }

  function point(id) {
    if (!Number.isInteger(id) || id<0 || id>=itemTotal) return undefined;
    const cell=cells[cellIds[id]];
    const index=id<legacyCount ? id-cell.offset : cell.originalCount+id-cell.extraOffset;
    return pointsIn(cell.id)[index];
  }

  function countCellStock(cell,stock,type) {
    let count=0;
    const code=type===undefined ? -1 : materials.indexOf(type);
    for (let id=cell.offset;id<cell.offset+cell.originalCount;id++) {
      if (code<0 || typeCodes[id]===code) count+=stock[id];
    }
    for (let id=cell.extraOffset;id<cell.extraOffset+cell.extraCount;id++) {
      if (code<0 || typeCodes[id]===code) count+=stock[id];
    }
    return count;
  }

  function stockCounts(stock) {
    const counts=[0,0,0];
    for (let id=0;id<itemTotal;id++) counts[typeCodes[id]]+=stock[id];
    return Object.fromEntries(materials.map((type,i)=>[type,counts[i]]));
  }

  const entrance=pointsIn(0).filter(point=>point.z>=1.65 && point.x<.2);
  lastMap={zone,total:itemTotal,limits,entrance,cells,levelGrids,maxLevel,stackOrder,
    legacyCount,previousCount,pointsIn,point,countCellStock,stockCounts,
    minX:-bayWidth*.5,maxX:(stackColumns-.5)*bayWidth,minZ:southEdge-stackRows*bayDepth,maxZ:southEdge};
  return lastMap;
}

export function distanceToCell(cell,x,z) {
  return Math.hypot(Math.max(cell.minX-x,0,x-cell.maxX),Math.max(cell.minZ-z,0,z-cell.maxZ));
}

export function cellsNear(layout,x,z,radius,level=0) {
  const cells=[];
  const tier=layout.levelGrids[level];
  if (!tier) return cells;
  const fromX=Math.max(0,Math.floor((x-radius+bayWidth*.5)/bayWidth));
  const toX=Math.min(stackColumns-1,Math.floor((x+radius+bayWidth*.5)/bayWidth));
  const fromZ=Math.max(0,Math.floor((southEdge-z-radius)/bayDepth));
  const toZ=Math.min(stackRows-1,Math.floor((southEdge-z+radius)/bayDepth));
  for (let row=fromZ;row<=toZ;row++) {
    for (let column=fromX;column<=toX;column++) {
      const cell=tier[row*stackColumns+column];
      if (cell) cells.push(cell);
    }
  }
  return cells;
}

export function nearbyPoints(layout,x,z,radius,level=0) {
  return cellsNear(layout,x,z,radius,level).filter(cell=>distanceToCell(cell,x,z)<radius)
    .flatMap(cell=>layout.pointsIn(cell.id));
}

export function* closestCells(layout,x,z,level=0,allLevels=false) {
  const cells=allLevels ? layout.cells : layout.levelGrids[level].filter(Boolean);
  const ordered=cells.map(cell=>({cell,
    distance:Math.hypot(distanceToCell(cell,x,z),Math.abs(cell.level-level)*deckSpacing)}));
  ordered.sort((a,b)=>a.distance-b.distance);
  yield* ordered;
}
