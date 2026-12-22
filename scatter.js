import {modelScale,wasteByType,wasteDimensions} from "./waste.js";
import {packCell} from "./heap.js?v=1";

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
let lastMap;

export function yardMap(zone) {
  if (lastMap?.zone===zone) return lastMap;
  const count=yardSections(zone);
  const columns=Math.ceil(Math.sqrt(count));
  const rows=Math.ceil(count/columns);
  const points=[];
  const byType=Object.fromEntries(materials.map(type=>[type,[]]));
  const legacyCount=yardTotals[zone];
  let nextExtra=legacyCount;
  const cells=Array.from({length:columns*rows},(_,id)=>{
    const x=id%columns*tileWidth;
    const z=-Math.floor(id/columns)*tileDepth;
    const offset=id<count ? Math.floor(legacyCount/count)*id+Math.min(id,legacyCount%count) : nextExtra;
    const original=id<count ? yardLayout(zone,id).points : [];
    const random=randomFrom(28731+zone*733+id*503);
    const placed=original.map(point=>({...point,id:offset+point.id,cell:id}));
    const added=original.length ? (zone===0 ? 600 : 400) : 1350;
    for (let extra=0;extra<added;extra++) {
      const type=materials[Math.floor(random()*materials.length)];
      const variants=wasteByType[type];
      const variant=variants[Math.floor(random()*variants.length)].id;
      const size=.46+random()*.48;
      placed.push({id:nextExtra++,cell:id,kind:"work",type,variant,
        scale:modelScale(variant,size),loose:size<.57,dirty:type!=="paper" && random()<.07,
        angle:random()*6.2832,reach:2.12});
    }
    packCell(placed,random,id===0);
    for (const point of placed) {
      point.x+=x;
      point.z+=z;
      point.standX+=x;
      point.standZ+=z;
      points[point.id]=point;
      byType[point.type].push(point);
    }
    return {id,x,z,offset,points:placed,minX:x-6.8,maxX:x+6.8,minZ:z-9.8,maxZ:z+4.4};
  });
  const entrance=cells[0].points.filter(point=>point.z>=1.65 && point.x<.2);
  lastMap={zone,points,byType,entrance,cells,legacyCount,minX:-6.8,maxX:(columns-1)*tileWidth+6.8,
    minZ:-(rows-1)*tileDepth-9.8,maxZ:4.4};
  return lastMap;
}

export function distanceToCell(cell,x,z) {
  return Math.hypot(Math.max(cell.minX-x,0,x-cell.maxX),Math.max(cell.minZ-z,0,z-cell.maxZ));
}

export function nearbyPoints(layout,x,z,radius) {
  return layout.cells.filter(cell=>distanceToCell(cell,x,z)<radius).flatMap(cell=>cell.points);
}
