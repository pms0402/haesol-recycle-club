import * as THREE from "./vendor/three.module.min.js";
import {kraftTexture,randomFrom,texture} from "./visuals3d.js?v=5";
import {gestureLength,wasteById,wasteModes} from "./waste.js";

const recipes=new Map();
const materials=new Map();

function material(color,roughness=.68,metalness=0) {
  const key=[color,roughness,metalness].join("/");
  if (!materials.has(key)) materials.set(key,new THREE.MeshStandardMaterial({color,roughness,metalness}));
  return materials.get(key);
}

const item=(geometry,material,at,tag="body",rotation=[0,0,0])=>({geometry,material,at,tag,rotation});
const block=(x,y,z,w,h,d,mat,tag)=>item(new THREE.BoxGeometry(w,h,d),mat,[x,y,z],tag);
const cylinder=(x,y,z,top,bottom,height,mat,tag,segments=12,open=false)=>
  item(new THREE.CylinderGeometry(top,bottom,height,segments,1,open),mat,[x,y,z],tag);
function ovalRing(x,y,z,major,minor,mat,tag) {
  const ring=new THREE.TorusGeometry(major,minor,5,15);
  ring.rotateX(-Math.PI/2);
  return item(ring,mat,[x,y,z],tag);
}

function labelMaterial(entry,style="wrap") {
  const key=entry.id+"-"+style;
  if (materials.has(key)) return materials.get(key);
  const wrap=style==="wrap";
  const map=texture(wrap ? 512 : 256,wrap ? 220 : 192,(c,w,h)=>{
    const random=randomFrom(Array.from(entry.id).reduce((seed,letter)=>seed*33+letter.charCodeAt(0),5381));
    const fade=c.createLinearGradient(0,0,w*.52,h);
    fade.addColorStop(0,entry.color);
    fade.addColorStop(.69,entry.color);
    fade.addColorStop(1,entry.accent);
    c.fillStyle=fade;
    c.fillRect(0,0,w,h);
    const repeat=wrap ? [w*.25,w*.75] : [w*.5];
    for(const x of repeat) {
      c.strokeStyle=entry.accent;
      c.lineWidth=4;
      c.beginPath();c.moveTo(x-w*.23,h*.16);c.lineTo(x+w*.23,h*.16);c.stroke();
      if (style==="news") {
        c.fillStyle="#efede1";c.fillRect(0,0,w,h);
        c.fillStyle="#484d46";c.textAlign="center";c.font='800 29px "Noto Sans CJK KR",sans-serif';
        c.fillText(entry.mark,x,47);
        for(let row=0;row<9;row++) for(let col=0;col<3;col++) {
          const length=48+(row*7+col*11)%18;
          c.fillRect(19+col*78,70+row*10,length,1.4);
        }
      } else if (style==="parcel") {
        c.fillStyle="#f1e5ce";c.fillRect(79,43,132,86);
        c.fillStyle="#5e5542";c.textAlign="left";c.font="800 13px system-ui,sans-serif";
        c.fillText("HAESOL  ·  04–17",87,61);
        for(let n=0;n<22;n++) c.fillRect(88+n*5.0,73,n%3===0 ? 3 : 1,29);
        c.fillRect(88,111,61,2);c.fillRect(88,117,41,2);
      } else {
        c.save();
        c.translate(x,h*.48);
        c.rotate(-.12);
        c.fillStyle=entry.accent;
        c.beginPath();
        c.roundRect(-w*.193,-h*.22,w*.386,h*.44,h*.09);
        c.fill();
        c.strokeStyle="#fff9da90";
        c.lineWidth=1.6;
        c.stroke();
        c.restore();
        c.fillStyle="#253633";
        c.textAlign="center";
        c.font='900 '+(entry.mark.length>3 ? 29 : 42)+'px "Noto Sans CJK KR",sans-serif';
        c.fillText(entry.mark,x,h*.55);
        c.font="700 10px system-ui,sans-serif";
        c.fillText(entry.type==="metal" ? "RECYCLE  /  METAL" : entry.type==="plastic" ? "PET  ·  1" : "PAPER  ♻",x,h*.83);
        const barx=x+w*.15;
        for (let n=0;n<12;n++) c.fillRect(barx+n*1.65,h*.873,n%3===0 ? 1.15 : .57,h*.059);
        c.fillStyle="#fff6cf89";
        c.fillRect(x-w*.18,h*.19,w*.13,h*.015);
        c.strokeStyle="#fff7ca";
        c.lineWidth=2;
        for(const [dx,dy] of [[-67,-21],[75,16],[54,-50]]) {
          c.beginPath();c.arc(x+dx,h*.52+dy,5,0,Math.PI*2);c.stroke();
        }
      }
    }
    for (let i=0;i<190;i++) {
      const x=random()*w,y=random()*h;
      c.strokeStyle=i%3===0 ? "#fffce835" : "#382b2329";
      c.lineWidth=i%6===0 ? 1.35 : .65;
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(x+1+random()*8,y+(random()-.5)*4);
      c.stroke();
    }
    if (wrap) {
      c.fillStyle="#fffce3a0";
      c.fillRect(0,1,w,1.25);
      c.fillStyle="#45403569";
      c.fillRect(0,h-2,w,1.4);
    }
  });
  const metallic=entry.type==="metal";
  const mat=new THREE.MeshStandardMaterial({map,roughness:metallic ? .37 : .67,metalness:metallic ? .28 : 0});
  materials.set(key,mat);
  return mat;
}

function curvedPaper(w,h,d) {
  const geo=new THREE.BoxGeometry(w,h,d,5,1,5);
  const pos=geo.attributes.position;
  for(let index=0;index<pos.count;index++) {
    const x=pos.getX(index),z=pos.getZ(index);
    pos.setY(index,pos.getY(index)+.12*Math.sin(x*5)*Math.cos(z*5)+.13*(x+.23)**2);
  }
  geo.computeVertexNormals();
  return geo;
}

function paper(entry) {
  const [w,h,d]=entry.size;
  const shell=material(entry.color,.88);
  const fiber=new THREE.MeshStandardMaterial({color:entry.color,map:kraftTexture(),roughness:.9});
  const accent=material(entry.accent,.79);
  switch(entry.form) {
    case "box": {
      const body=block(0,h/2,0,w,h,d,[fiber,fiber,fiber,fiber,labelMaterial(entry,entry.prep==="tape" ? "parcel" : "badge"),fiber]);
      if (entry.prep!=="tape") return [body,block(0,h*.926,d*.506,w*.86,.031,.012,accent)];
      const seam=material("#8a6b44",.92);
      const tape=material(entry.accent,.57);
      return [body,
        block(0,h+.002,0,w*.014,.004,d*.98,seam),
        block(0,h+.009,0,w*.112,.011,d*1.015,tape,"label"),
        block(0,h*.96,d*.504,w*.112,h*.058,.012,tape,"label")];
    }
    case "folded":
      return [.0,.064,.125].map((y,i)=>item(curvedPaper(w*(1-i*.105),.056,d*(1-i*.12)),fiber,
        [(i-1)*.065,y+.041,(i-1)*.034],"body",[0,(i-1)*.13,0]));
    case "bag": {
      const body=block(0,h*.35,0,w,h*.7,d,[fiber,fiber,fiber,fiber,labelMaterial(entry,"badge"),fiber]);
      const handles=[-d*.34,d*.34].map(z=>{
        const path=new THREE.CatmullRomCurve3([
          new THREE.Vector3(-w*.22,h*.64,z),new THREE.Vector3(-w*.20,h*.90,z),
          new THREE.Vector3(0,h*.99,z),new THREE.Vector3(w*.20,h*.90,z),new THREE.Vector3(w*.22,h*.64,z),
        ]);
        return item(new THREE.TubeGeometry(path,7,.024,6,false),accent,[0,0,0]);
      });
      return [body,block(0,h*.628,0,w*.94,h*.07,d*1.008,accent),...handles];
    }
    case "print": {
      const top=entry.id==="newspaper" ? labelMaterial(entry,"news") : labelMaterial(entry,"badge");
      const layers=[block(0,h*.38,0,w,h*.76,d,material("#e0d6bb"))];
      layers.push(block(0,h*.88,0,w*.997,h*.23,d*.997,[shell,shell,top,shell,shell,shell]));
      if (entry.id==="newspaper") layers.push(block(.03,h*.52,-.014,w*.92,h*.14,d*1.01,material("#807971")));
      return layers;
    }
    case "eggs": {
      const parts=[block(0,h*.31,0,w,h*.22,d,shell)];
      for (const x of [-w*.32,0,w*.32]) for(const z of [-d*.24,d*.24]) {
        parts.push(cylinder(x,h*.31,z,d*.15,d*.092,h*.58,shell,"body",6));
        parts.push(cylinder(x,h*.58,z,d*.112,d*.120,h*.052,material("#6a635a"),"body",8));
      }
      return parts;
    }
    case "roll":
      return [cylinder(0,h/2,0,w*.49,w*.50,h,fiber,"body",13,true),
        cylinder(0,h*.50,0,w*.41,w*.411,h*.98,material("#6d593f"),"body",13,true),
        ovalRing(0,h,0,w*.453,w*.047,accent),ovalRing(0,.012,0,w*.453,w*.047,accent)];
    case "crumple": {
      const shape=new THREE.DodecahedronGeometry(.62,0);
      shape.scale(w*.94,h*.84,d*.98);
      return [item(shape,accent,[0,h*.48,0],"body",[.31,.27,.27])];
    }
    default:
      return [block(0,h/2,0,w,h,d,shell)];
  }
}

const bottleProfiles={
  water:[[0,.015],[.38,.02],[.48,.08],[.47,.22],[.49,.29],[.47,.34],[.49,.56],[.46,.66],[.34,.77],[.22,.87],[.19,.92],[0,.92]],
  family:[[0,.02],[.45,.022],[.5,.09],[.46,.20],[.49,.25],[.47,.36],[.50,.45],[.46,.56],[.50,.62],[.46,.70],[.35,.81],[.19,.89],[.15,.94],[0,.94]],
  soda:[[0,.025],[.41,.03],[.49,.085],[.45,.22],[.38,.38],[.48,.51],[.50,.65],[.45,.74],[.24,.86],[.17,.92],[0,.92]],
  juice:[[0,.018],[.46,.022],[.50,.10],[.5,.63],[.46,.73],[.36,.83],[.275,.87],[.266,.93],[0,.93]],
  flat:[[0,.015],[.34,.057],[.46,.11],[.38,.25],[.5,.42],[.42,.49],[.50,.60],[.43,.68],[.28,.81],[.13,.91],[0,.93]],
  sauce:[[0,.028],[.39,.032],[.49,.17],[.44,.57],[.39,.70],[.22,.80],[.185,.91],[.17,.97],[0,.98]],
};

function plastic(entry) {
  const [w,h,d]=entry.size;
  const body=new THREE.MeshPhysicalMaterial({color:entry.color,roughness:.31,clearcoat:.72,clearcoatRoughness:.19});
  const cap=material(entry.accent,.53);
  const bottle=bottleProfiles[entry.form];
  if (bottle) {
    const radius=entry.form==="juice" ? .272 : .183;
    const geometry=new THREE.LatheGeometry(bottle.map(([x,y])=>new THREE.Vector2(x*w,y*h)),entry.form==="juice" ? 8 : 14);
    geometry.scale(1,1,d/w);
    const height=entry.form==="family" ? .30 : .235;
    const widest=entry.form==="sauce" ? .463 : .507;
    const sleeve=new THREE.CylinderGeometry(w*widest,w*widest,h*height,16,1,true);
    sleeve.scale(1,1,d/w);
    return [item(geometry,body,[0,0,0]),
      cylinder(0,h*.949,0,w*radius*.94,w*radius,h*.098,cap,"cap"),
      item(sleeve,labelMaterial(entry),[0,h*.477,0],"label")];
  }
  const rim=material(entry.color,.43);
  if (entry.form==="clamshell") {
    const parts=[block(0,h*.11,0,w,h*.22,d,body),
      block(0,h*.26,-d*.464,w,h*.29,d*.075,rim),block(0,h*.26,d*.464,w,h*.29,d*.075,rim),
      block(-w*.463,h*.26,0,w*.08,h*.29,d,rim),block(w*.463,h*.26,0,w*.08,h*.29,d,rim),
      block(0,h*.84,0,w*.82,h*.13,d*.79,body,"cap"),block(0,h*.55,0,w*1.03,h*.09,d*1.035,rim,"cap"),
      block(0,h*.925,0,w*.37,h*.032,d*.44,[rim,rim,labelMaterial(entry,"badge"),rim,rim,rim],"cap")];
    return parts;
  }
  if (entry.form==="cup") {
    return [cylinder(0,h*.426,0,w*.495,w*.305,h*.848,body,"body",16,true),
      cylinder(0,h*.02,0,w*.315,w*.30,h*.044,rim,"body",16),
      ovalRing(0,h*.86,0,w*.491,w*.028,cap,"cap"),
      cylinder(0,h*.886,0,w*.455,w*.48,h*.05,cap,"cap",16)];
  }
  return [cylinder(0,h*.36,0,w*.497,w*.32,h*.71,body,"body",16),
    ovalRing(0,h*.72,0,w*.478,w*.033,rim,"cap"),
    cylinder(0,h*.81,0,w*.39,w*.49,h*.17,body,"cap",16),
    cylinder(0,h*.91,0,w*.13,w*.18,h*.04,cap,"cap",12)];
}

function metal(entry) {
  const [w,h,d]=entry.size;
  const sleeve=labelMaterial(entry);
  const rim=material("#dae0db",.27,.76);
  const enamel=material(entry.color,.37,.22);
  const dark=material("#83918c",.34,.45);
  if(entry.form==="square") {
    return [block(0,h*.45,0,w,h*.86,d,[enamel,enamel,rim,rim,labelMaterial(entry,"badge"),enamel]),
      block(0,h*.902,0,w*1.019,h*.069,d*1.017,rim),
      block(0,h*.945,0,w*.90,h*.025,d*.87,dark),
      ovalRing(-w*.12,h*.974,d*.08,w*.08,w*.018,rim)];
  }
  if(entry.form==="crushed") {
    const shape=curvedPaper(w,h*.48,d);
    return [item(shape,sleeve,[0,h*.44,0],"body",[0,-.04,.08]),
      ovalRing(w*.23,h*.58,-d*.20,w*.166,w*.025,rim)];
  }
  const body=new THREE.CylinderGeometry(w*.493,w*.5,h*.85,16,entry.form==="dented" ? 5 : 1,true);
  if (entry.form==="dented") {
    const vertices=body.attributes.position;
    for(let i=0;i<vertices.count;i++) {
      const y=vertices.getY(i)/h;
      const x=vertices.getX(i),z=vertices.getZ(i);
      const bend=1-.34*Math.exp(-((y-.02)**2)*39)*Math.max(0,x/w+.51);
      vertices.setXYZ(i,x*bend + .14*w*Math.sin(y*7),vertices.getY(i),z*bend);
    }
    body.computeVertexNormals();
  }
  const elliptical=entry.form==="dented" ? d/w : 1;
  body.scale(1,1,elliptical);
  const parts=[item(body,sleeve,[0,h*.482,0]),
    cylinder(0,h*.071,0,w*.501,w*.485,h*.065,rim),
    cylinder(0,h*.924,0,w*.479,w*.503,h*.075,rim),
    cylinder(0,h*.965,0,w*.426,w*.426,h*.022,dark),
    ovalRing(w*.045,h*.995,w*.065,w*.094,w*.019,rim),
    cylinder(-w*.021,h*.988,w*.02,w*.025,w*.030,h*.018,rim,"body",10)];
  if(entry.form==="ribbed") {
    for(let i=0;i<3;i++) parts.push(ovalRing(0,h*(.25+i*.19),0,w*.489,w*.013,rim));
  }
  return parts;
}

export function wasteRecipe(id) {
  if (!recipes.has(id)) {
    const info=wasteById[id];
    recipes.set(id,info.type==="paper" ? paper(info) : info.type==="plastic" ? plastic(info) : metal(info));
  }
  return recipes.get(id);
}

export function wasteProgress(point,prep={},motion) {
  const modes=wasteModes[wasteById[point.variant].prep];
  const phase=prep.phase ?? 0;
  const work=mode=>{
    const index=modes.indexOf(mode);
    if (index<0 || point.loose) return 0;
    if (prep.prepared || index<phase) return 1;
    if (motion?.kind==="work" && motion.effect===mode) return motion.fraction;
    return index===phase ? THREE.MathUtils.clamp((prep.progress ?? 0)/gestureLength[mode],0,1) : 0;
  };
  return {pull:Math.max(work("peel"),work("tape")),turn:Math.max(work("open"),work("twist")),
    press:work("press"),effect:motion?.effect};
}

export function poseWaste(group,id,{pull,turn,effect}) {
  const [width,height]=wasteById[id].size;
  wasteRecipe(id).forEach((part,index)=>{
    const mesh=group.children[index];
    const label=part.tag==="label";
    const cap=part.tag==="cap";
    mesh.position.set(part.at[0]+(label ? width*.44*pull : 0),
      part.at[1]+(label ? height*.23*pull : cap ? height*.57*turn : 0),part.at[2]);
    mesh.rotation.y=part.rotation[1]+(cap ? turn*Math.PI*2 : 0);
    const pulling=effect==="tape" || effect==="peel";
    const turning=effect==="twist" || effect==="open";
    mesh.scale.setScalar(label ? 1-pull*(pulling ? .48 : 1) : 1);
    mesh.visible=!(cap && turn>.96 && !turning);
  });
}

export function showWaste(group,id,maxSize) {
  group.clear();
  if (!id) return;
  const info=wasteById[id];
  for (const part of wasteRecipe(id)) {
    const mesh=new THREE.Mesh(part.geometry,part.material);
    mesh.position.set(...part.at);
    mesh.rotation.set(...part.rotation);
    group.add(mesh);
  }
  group.scale.setScalar(maxSize/Math.max(...info.size));
}
