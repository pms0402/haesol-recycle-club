import * as THREE from "./vendor/three.module.min.js";

export function randomFrom(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

export function texture(width,height,paint) {
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  paint(canvas.getContext("2d"),width,height);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

const memory=new Map();
function cached(key,build) {
  if(!memory.has(key)) memory.set(key,build());
  return memory.get(key);
}

export const visualAssets=new Promise(resolve=>{
  const image=new Image();
  image.onload=()=>resolve(image);
  image.onerror=()=>resolve(null);
  image.src=new URL("./assets/cement.webp",import.meta.url);
});

function noisePattern(c,seed,opacity) {
  const grit=document.createElement("canvas");
  grit.width=grit.height=256;
  const g=grit.getContext("2d");
  const image=g.createImageData(256,256);
  const random=randomFrom(seed);
  for(let i=0;i<image.data.length;i+=4) {
    const shade=random()>.46 ? 248 : 48;
    image.data[i]=image.data[i+1]=image.data[i+2]=shade;
    image.data[i+3]=Math.round(random()*opacity);
  }
  g.putImageData(image,0,0);
  return c.createPattern(grit,"repeat");
}

const yardColors=[
  {tile:[173,172,166],joint:"#74736f",line:"#c8993c"},
  {tile:[182,169,155],joint:"#887966",line:"#cc943c"},
  {tile:[165,172,175],joint:"#6e777a",line:"#d1aa4a"},
];

export function pavingTexture(zone) {
  return cached("paving-"+zone,()=>{
    const colors=yardColors[zone];
    const w=2048,h=1536;
    function paint(c,grain) {
      const random=randomFrom(641+zone*203);
      c.fillStyle=colors.joint;
      c.fillRect(0,0,w,h);
      const tilesX=12,tilesY=12;
      const sw=w/tilesX,sh=h/tilesY;
      for(let row=0;row<tilesY;row++) for(let col=0;col<tilesX;col++) {
        const x=col*sw,y=row*sh;
        const base=colors.tile.map(n=>n+(random()-.5)*9);
        const tint=offset=>"rgb("+base.map(n=>Math.round(n+offset)).join(",")+")";
        const slope=c.createLinearGradient(x,y,x+sw,y+sh);
        slope.addColorStop(0,tint(8));
        slope.addColorStop(.52,tint(0));
        slope.addColorStop(1,tint(-10));
        c.fillStyle=slope;
        c.fillRect(x+1,y+1,sw-2,sh-2);
        c.fillStyle=tint(14);
        c.fillRect(x+2,y+2,sw-3,.9);
        c.fillRect(x+2,y+2,.85,sh-3);
        c.fillStyle=tint(-19);
        c.fillRect(x+1,y+sh-2,sw-2,1.6);
        c.fillRect(x+sw-2,y+1,1.3,sh-2);
        for(let k=0;k<7;k++){
          const u=x+3+random()*(sw-6);
          const v=y+3+random()*(sh-6);
          const gradient=c.createRadialGradient(u,v,0,u,v,12+random()*38);
          gradient.addColorStop(0,random()>.6?"rgba(108,95,66,.12)":"rgba(255,255,227,.12)");
          gradient.addColorStop(1,"rgba(255,255,255,0)");
          c.fillStyle=gradient;
          c.fillRect(x+2,y+2,sw-4,sh-4);
        }
      }
      c.fillStyle=noisePattern(c,187,38);
      c.fillRect(0,0,w,h);
      if (grain) {
        c.save();
        c.globalCompositeOperation="multiply";
        c.globalAlpha=.54;
        for(let y=0;y<h;y+=538) for(let x=0;x<w;x+=538) c.drawImage(grain,x,y,538,538);
        c.restore();
      }
      const at=(x,z)=>[(x+6.85)*w/13.7,(z+9.74)*h/14.1];
      const stroke=(x,z,x2,z2)=>{
        c.beginPath();c.moveTo(...at(x,z));c.lineTo(...at(x2,z2));c.stroke();
      };
      const coat=(left,top,right,bottom,color)=>{
        const [x,y]=at(left,top);
        const [x2,y2]=at(right,bottom);
        c.fillStyle=color;
        c.fillRect(x,y,x2-x,y2-y);
      };
      for (let i=0;i<45;i++) {
        const x=random()*w;
        const y=random()*h;
        const radius=14+random()*67;
        c.save();
        c.translate(x,y);
        c.rotate(random()*Math.PI);
        c.scale(1,.22+random()*.44);
        const stain=c.createRadialGradient(0,0,0,0,0,radius);
        stain.addColorStop(0,i%3===0 ? "#473e2f30" : "#564d4925");
        stain.addColorStop(.52,"#61594c14");
        stain.addColorStop(1,"#61594c00");
        c.fillStyle=stain;
        c.fillRect(-radius,-radius,2*radius,2*radius);
        c.restore();
      }
      coat(3.55,.06,5.05,3.45,"#62574326");
      coat(3.24,-3.52,5.10,-1.92,"#6c60492b");
      c.strokeStyle=colors.line;
      c.lineWidth=8;
      stroke(3.55,.06,3.55,3.45);
      stroke(3.55,3.45,5.05,3.45);
      stroke(3.55,.06,5.05,.06);
      stroke(3.24,-3.52,3.24,-1.92);
      stroke(3.24,-1.92,5.10,-1.92);
      for(let n=0;n<6;n++) stroke(3.33+n*.28,-1.92,3.48+n*.28,-1.78);
      c.lineWidth=6;
      c.strokeStyle="#e7d28c";
      c.setLineDash([46,22]);
      stroke(-5.63,-8.72,-5.63,3.84);
      stroke(-5.50,2.83,.85,2.83);
      c.setLineDash([]);
      for (let i=0;i<1330;i++) {
        const x=random()*w,y=random()*h;
        if ((x%(w/12))<2 || (y%(h/12))<2) continue;
        c.fillStyle=i%4===0 ? "#e0d8b66b" : "#5c554325";
        c.fillRect(x,y,1+random()*2.4,1+random()*1.5);
      }
    }
    const map=texture(w,h,c=>paint(c,null));
    void visualAssets.then(grain=>{
      if (!grain) return;
      paint(map.image.getContext("2d"),grain);
      map.needsUpdate=true;
    });
    return map;
  });
}

export function pavingRelief() {
  return cached("paving-relief",()=>{
    const w=768,h=576;
    function paint(c,grain) {
      c.fillStyle="#8c8c8c";
      c.fillRect(0,0,w,h);
      if (grain) {
        c.globalAlpha=.42;
        for (let y=0;y<h;y+=192) for (let x=0;x<w;x+=192) c.drawImage(grain,x,y,192,192);
        c.globalAlpha=1;
      }
      c.fillStyle=noisePattern(c,1923,103);
      c.fillRect(0,0,w,h);
      c.fillStyle="#646464";
      for (let n=0;n<12;n++) {
        c.fillRect(n*w/12,0,1,h);
        c.fillRect(0,n*h/12,w,1);
      }
    }
    const map=texture(w,h,c=>paint(c,null));
    map.colorSpace=THREE.NoColorSpace;
    void visualAssets.then(grain=>{
      if (!grain) return;
      paint(map.image.getContext("2d"),grain);
      map.needsUpdate=true;
    });
    return map;
  });
}

export function yardSky() {
  return cached("yard-sky",()=>{
    const map=texture(1024,512,(c,w,h)=>{
      const gradient=c.createLinearGradient(0,0,0,h);
      gradient.addColorStop(0,"#627f9b");
      gradient.addColorStop(.33,"#91abbd");
      gradient.addColorStop(.49,"#bfc9ca");
      gradient.addColorStop(.58,"#afb3ad");
      gradient.addColorStop(1,"#7c8179");
      c.fillStyle=gradient;
      c.fillRect(0,0,w,h);
      const rand=randomFrom(495);
      for (let i=0;i<36;i++) {
        const x=rand()*w,y=(.32+rand()*.14)*h,r=18+rand()*80;
        for (const edge of [-w,0,w]) {
          c.save();
          c.translate(x+edge,y);
          c.scale(1,.07+rand()*.05);
          const cloud=c.createRadialGradient(0,0,0,0,0,r);
          cloud.addColorStop(0,"#f8f5e347");
          cloud.addColorStop(.5,"#e9eef137");
          cloud.addColorStop(1,"#e9eef100");
          c.fillStyle=cloud;
          c.fillRect(-r,-r,2*r,2*r);
          c.restore();
        }
      }
    });
    map.mapping=THREE.EquirectangularReflectionMapping;
    return map;
  });
}

export function plasterTexture(base,trim) {
  return cached("plaster-"+base+trim,()=>texture(1024,512,(c,w,h)=>{
    const rand=randomFrom(879);
    c.fillStyle=base;
    c.fillRect(0,0,w,h);
    for(let i=0;i<110;i++) {
      const x=rand()*w,y=rand()*h,r=20+rand()*135;
      const gradient=c.createRadialGradient(x,y,0,x,y,r);
      gradient.addColorStop(0,rand()>.5?"rgba(255,240,213,.12)":"rgba(67,82,70,.055)");
      gradient.addColorStop(1,"transparent");
      c.fillStyle=gradient;
      c.fillRect(x-r,y-r,r*2,r*2);
    }
    for (let i=0;i<56;i++) {
      const x=rand()*w,y=rand()*h*.48;
      const streak=c.createLinearGradient(0,y,0,y+120);
      streak.addColorStop(0,"#40463a17");
      streak.addColorStop(1,"#40463a00");
      c.fillStyle=streak;
      c.fillRect(x,y,1+rand()*6,35+rand()*85);
    }
    c.fillStyle=trim;
    c.fillRect(0,h*.68,w,h*.32);
    c.fillStyle="#efe1bf";
    c.fillRect(0,h*.65,w,h*.015);
    c.fillStyle="rgba(38,64,53,.19)";
    c.fillRect(0,h*.694,w,2);
    for(let y=h*.74;y<h;y+=28) c.fillRect(0,y,w,1);
    c.fillStyle=noisePattern(c,337,21);
    c.fillRect(0,0,w,h);
  }));
}

export function kraftTexture(printed=false) {
  return cached("kraft-"+printed,()=>texture(384,256,(c,w,h)=>{
    c.fillStyle="#e9d5ac";
    c.fillRect(0,0,w,h);
    const r=randomFrom(821);
    for(let i=0;i<2400;i++) {
      c.strokeStyle=i%3===0?"rgba(83,48,24,.13)":"rgba(255,247,213,.15)";
      const x=r()*w,y=r()*h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+r()*5+1,y+(r()-.5)*1.3);c.stroke();
    }
    c.strokeStyle="#95774670";
    c.lineWidth=2;
    c.strokeRect(5,5,w-10,h-10);
    if (!printed) return;
    c.fillStyle="#bf9c6b";
    c.fillRect(31,144,81,77);
    c.strokeStyle="#85572d";
    c.lineWidth=3;
    c.strokeRect(36,149,71,67);
    c.textAlign="center";
    c.font="700 14px sans-serif";
    c.fillStyle="#79502f";
    c.fillText("HAESOL",72,181);
    c.font="700 10px sans-serif";
    c.fillText("PARCEL",72,198);
    c.save();
    c.translate(w*.58,h*.17);
    c.rotate(-.055);
    c.fillStyle="#fff5d8";
    c.fillRect(0,0,117,77);
    c.fillStyle="#4d5041";
    c.font="700 12px sans-serif";
    c.textAlign="left";
    c.fillText("配送  04–17",9,18);
    for(let i=0;i<27;i++) {
      const x=9+i*3.55;
      c.fillRect(x,27,(i*11)%5>1 ? 2.6 : 1,25);
    }
    c.fillRect(9,61,45,2);
    c.fillRect(9,66,60,2);
    c.restore();
    c.fillStyle="#856241";
    c.font="700 15px sans-serif";
    c.textAlign="right";
    c.fillText("↑  ↑",w-23,h-27);
  }));
}

export function shadowTexture() {
  return cached("contact",()=>texture(64,64,(c,w,h)=>{
    const shadow=c.createRadialGradient(w/2,h/2,3,w/2,h/2,w/2);
    shadow.addColorStop(0,"rgba(34,32,31,.65)");
    shadow.addColorStop(.36,"rgba(42,39,36,.36)");
    shadow.addColorStop(1,"rgba(60,48,53,0)");
    c.fillStyle=shadow;
    c.fillRect(0,0,w,h);
  }));
}

export function reflectionMap(renderer) {
  const sky=texture(256,128,(c,w,h)=>{
    const ramp=c.createLinearGradient(0,0,0,h);
    ramp.addColorStop(0,"#9ab5c7");
    ramp.addColorStop(.40,"#d9e0e7");
    ramp.addColorStop(.53,"#eee8df");
    ramp.addColorStop(.62,"#acaaa3");
    ramp.addColorStop(1,"#777069");
    c.fillStyle=ramp;
    c.fillRect(0,0,w,h);
    const shine=c.createRadialGradient(92,26,4,92,26,41);
    shine.addColorStop(0,"#ffffff");
    shine.addColorStop(.38,"#fff7ee");
    shine.addColorStop(1,"rgba(255,247,238,0)");
    c.fillStyle=shine;
    c.fillRect(48,0,90,69);
  });
  sky.mapping=THREE.EquirectangularReflectionMapping;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const reflections=pmrem.fromEquirectangular(sky);
  sky.dispose();
  pmrem.dispose();
  return reflections;
}
