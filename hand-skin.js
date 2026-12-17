import * as THREE from "./vendor/three.module.min.js";

const samples=6;
const firstThumbRow=3;
const middleThumbRow=4;
const lastThumbRow=5;
const palm=[
  [.095,.009,-.036,.032,.022],
  [.071,.007,-.028,.031,.020],
  [.040,.004,-.013,.033,.019],
  [.015,.001,-.002,.038,.017],
  [-.010,0,.001,.043,.016],
  [-.027,-.002,.001,.041,.014],
];
const blend=THREE.MathUtils.lerp;
const smooth=THREE.MathUtils.smoothstep;
const clamp=THREE.MathUtils.clamp;

export function handSurface(side,digits,thumb,material) {
  const points=[];
  const positions=[];
  const colors=[];
  const uvs=[];
  const indices=[];
  const weights=[];
  const bones=[];

  function vertex(x,y,z,first,second=first,weight=0,tone=0) {
    const index=points.length;
    points.push([x,y,z]);
    positions.push(side*x,y,z);
    uvs.push(x*6+.5,z*4+.53);
    colors.push(.92+tone*.09,.88+tone*.07,.86+tone*.078);
    bones.push(first,second,0,0);
    weights.push(1-weight,weight,0,0);
    return index;
  }
  function face(a,b,c,reverse=false) {
    if (a===b || b===c || c===a) return;
    if (reverse===(side===1)) indices.push(a,c,b);
    else indices.push(a,b,c);
  }
  function quad(a,b,c,d,reverse=false) {
    face(a,b,d,reverse);
    face(b,c,d,reverse);
  }
  function connect(from,to) {
    for (let i=0;i<from.length;i++) {
      const next=(i+1)%from.length;
      quad(from[i],to[i],to[next],from[next]);
    }
  }

  const columns=digits.length*samples;
  const rows=palm.map(([z,x,y,width,height],row)=>{
    const top=[];
    const bottom=[];
    const ended=smooth(z,.036,.089);
    for (let column=0;column<=columns;column++) {
      const lateral=column/columns*2-1;
      const skinHeight=height*Math.sqrt(1-lateral*lateral*.78);
      const ridge=row>2 ? Math.max(0,Math.cos(lateral*Math.PI*4))*.0011 : 0;
      const thumbWeight=row>=firstThumbRow && row<=lastThumbRow ?
        Math.max(0,1-column/5)*(row===middleThumbRow ? .31 : .14) : 0;
      const weight=thumbWeight || ended;
      const second=thumbWeight ? thumb.index : 0;
      top.push(vertex(x+lateral*width,y+skinHeight+ridge,z,1,second,weight,.30));
      bottom.push(vertex(x+lateral*width,y-skinHeight,z,1,second,weight,-.19));
    }
    return {top,bottom,
      left:row===middleThumbRow ? undefined : vertex(x-width-.002,y,z,1,thumb.index,.14),
      right:vertex(x+width+.002,y,z,1,0,ended)};
  });

  // Shared socket edges form webbing between the fingers and close the end of the palm.
  const boundaries=[-.041,-.020,-.0005,.018,.036];
  const front={top:[],bottom:[]};
  const sockets=[];
  for (const [index,digit] of digits.entries()) {
    const top=[];
    const bottom=[];
    for (let i=0;i<=samples;i++) {
      const edge=i===0 || i===samples;
      if (i===0 && index>0) {
        top.push(front.top.at(-1));
        bottom.push(front.bottom.at(-1));
        continue;
      }
      const t=i/samples;
      const arch=Math.sin(t*Math.PI);
      const neighbor=digits[i===0 ? index-1 : index+1];
      const z=edge && neighbor ? (digit.z+neighbor.z)/2+.006 : digit.z+.004*(1-arch);
      const x=blend(boundaries[index],boundaries[index+1],t);
      const a=vertex(x,digit.y+digit.depth*arch,z,1,digit.index,.33*arch,.36*arch);
      top.push(a);
      bottom.push(edge ? a : vertex(x,digit.y-digit.depth*arch,z,1,digit.index,.33*arch));
    }
    front.top.push(...top.slice(index===0 ? 0 : 1));
    front.bottom.push(...bottom.slice(index===0 ? 0 : 1));
    sockets.push([...top.reverse(),...bottom.slice(1,-1)]);
  }
  front.left=front.top[0];
  front.right=front.top.at(-1);
  rows.push(front);

  for (let i=0;i<rows.length-1;i++) {
    const a=rows[i];
    const b=rows[i+1];
    for (let column=0;column<columns;column++) {
      quad(a.top[column],a.top[column+1],b.top[column+1],b.top[column]);
      quad(a.bottom[column],a.bottom[column+1],b.bottom[column+1],b.bottom[column],true);
    }
    quad(a.top[columns],a.right,b.right,b.top[columns]);
    quad(a.right,a.bottom[columns],b.bottom[columns],b.right);
    if (i<firstThumbRow || i>=lastThumbRow) {
      quad(a.top[0],a.left,b.left,b.top[0],true);
      quad(a.left,a.bottom[0],b.bottom[0],b.left,true);
    }
  }

  // Blend across each joint so a bent finger keeps the same skin surface.
  function alongDigit(digit,s) {
    if (s<.009) return [1,digit.index,smooth(s,-.003,.009)];
    let offset=0;
    for (let i=0;i<digit.lengths.length-1;i++) {
      offset+=digit.lengths[i];
      const first=digit.index+i;
      if (s<offset+.006) return [first,first+1,smooth(s,offset-.006,offset+.006)];
    }
    return [digit.index+digit.lengths.length-1];
  }

  function finger(digit,socket,yaw=0) {
    const count=socket.length;
    let from=socket;
    let joints=0;
    const length=digit.lengths.reduce((sum,value)=>sum+value,0);
    const stations=[yaw ? .018 : .007];
    for (const joint of digit.lengths.slice(0,-1)) {
      joints+=joint;
      stations.push(joints-.007,joints,joints+.007);
    }
    stations.push(length-.008,length-.003,length+.0006);
    for (const [index,s] of stations.entries()) {
      const progress=s/length;
      const taper=(1-progress*.21)*Math.sqrt(1-.991*smooth(progress,.88,1.017));
      const webOffset=yaw ? (1-smooth(s,.018,.033))*.0055 : 0;
      const ring=[];
      const [first,second=first,weight=0]=alongDigit(digit,s);
      for (let i=0;i<count;i++) {
        const angle=i/count*Math.PI*2;
        const x=Math.cos(angle)*digit.width*taper;
        const y=Math.sin(angle)*digit.depth*taper;
        const dorsal=Math.max(0,Math.sin(angle));
        const nail=smooth(progress,.73,.86)*(1-smooth(progress,.964,1))*smooth(dorsal,.57,.96);
        ring.push(vertex(
          digit.x+x*Math.cos(yaw)-s*Math.sin(yaw)-webOffset,
          digit.y+y,
          digit.z-x*Math.sin(yaw)-s*Math.cos(yaw),
          first,second,weight,dorsal*.18+nail*.74,
        ));
      }
      if (index===0 && yaw!==0) {
        let distance=Infinity;
        for (let i=0;i<count;i++) {
          const score=socket.reduce((sum,id,j)=>{
            const a=points[id],b=points[ring[(j+i)%count]];
            return sum+(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
          },0);
          if (score<distance) {
            distance=score;
            from=socket.map((_,j)=>socket[(j-i+count)%count]);
          }
        }
      }
      connect(from,ring);
      from=ring;
    }
    const tip=vertex(digit.x-(length+.001)*Math.sin(yaw),digit.y,digit.z-(length+.001)*Math.cos(yaw),
      digit.index+digit.lengths.length-1);
    from.forEach((id,i)=>face(id,tip,from[(i+1)%count]));
  }

  digits.forEach((digit,index)=>finger(digit,sockets[index]));
  const near=rows[firstThumbRow],middle=rows[middleThumbRow],far=rows[lastThumbRow];
  finger(thumb,[far.top[0],middle.top[0],near.top[0],near.left,near.bottom[0],middle.bottom[0],far.bottom[0],far.left],
    thumb.restYaw);

  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute("skinIndex",new THREE.Uint16BufferAttribute(bones,4));
  geometry.setAttribute("skinWeight",new THREE.Float32BufferAttribute(weights,4));
  geometry.computeVertexNormals();
  const mesh=new THREE.SkinnedMesh(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}
