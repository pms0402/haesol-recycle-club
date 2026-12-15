const definitions={
  paper:[
    ["parcel","택배 상자","box","tape",[1.30,.83,1.04],"#c89b64","#e5c17e","HAESOL"],
    ["folded-board","접은 골판지","folded","pick",[1.33,.20,.88],"#b38a58","#ead299",""],
    ["snack-box","과자 상자","box","press",[.80,.98,.38],"#e7a24e","#ffdd93","바삭"],
    ["paper-bag","종이봉투","bag","press",[.93,1.27,.54],"#bd9465","#4f7965","시장"],
    ["newspaper","신문지 묶음","print","pick",[1.09,.23,.72],"#dedace","#434941","해솔일보"],
    ["egg-tray","종이 달걀판","eggs","press",[1.24,.32,.72],"#a99e91","#e2d7bb",""],
    ["magazine","잡지","print","pick",[.78,.12,1.04],"#53828e","#f5c978","산책"],
    ["paper-roll","휴지심","roll","pick",[.51,.87,.51],"#b9885c","#e0bc88",""],
    ["paper-fill","종이 완충재","crumple","pick",[.83,.53,.65],"#e8dec1","#b3a281",""],
  ],
  plastic:[
    ["water","생수 페트병","water","bottle",[.56,1.17,.56],"#aed8cc","#328b7b","샘물"],
    ["family-bottle","대용량 페트병","family","bottle",[.79,1.40,.79],"#c0dded","#4b78a7","맑은결"],
    ["soda-bottle","탄산 페트병","soda","bottle",[.60,1.27,.60],"#a8c582","#719538","라임"],
    ["juice-bottle","주스 페트병","juice","bottle",[.67,.94,.64],"#eac590","#ce7a40","모과"],
    ["flat-bottle","납작한 페트병","flat","bottle",[.76,1.05,.39],"#a9ceda","#618ba5","가벼운물"],
    ["fruit-pack","투명 과일팩","clamshell","container",[1.08,.44,.82],"#bdd9ce","#87a96d","딸기"],
    ["pet-cup","투명 페트컵","cup","container",[.68,.81,.68],"#d0e4df","#608d85","얼음"],
    ["salad-bowl","샐러드 페트 용기","bowl","container",[1.04,.63,1.04],"#bccdc3","#76945b","그린"],
    ["sauce-bottle","소스 페트병","sauce","bottle",[.44,1.16,.44],"#d3d8a4","#c59743","드레싱"],
  ],
  metal:[
    ["soda-can","탄산 캔","can","press",[.55,.76,.55],"#cd7351","#f5c984","톡"],
    ["energy-can","슬림 에너지 캔","can","press",[.44,1.07,.44],"#536c87","#dcde75","번쩍"],
    ["coffee-can","커피 캔","can","press",[.49,.64,.49],"#744d41","#f1c182","커피"],
    ["juice-can","큰 주스 캔","can","press",[.72,.97,.72],"#dc9f43","#fff0a6","감귤"],
    ["tuna-can","참치 캔","tin","press",[.84,.29,.84],"#4b8b9c","#ead597","참치"],
    ["bean-tin","콩 통조림","ribbed","press",[.67,.84,.67],"#9c5963","#f3d2b4","콩"],
    ["square-tin","사각 통조림","square","press",[.89,.54,.64],"#79a080","#f5dfa8","통조림"],
    ["flat-can","납작한 캔","crushed","pick",[.69,.24,.55],"#9973a0","#f0c5d3","보라"],
    ["dented-can","찌그러진 캔","dented","press",[.65,.69,.63],"#768c54","#f6dd9e","매실"],
  ],
};

export const wasteByType=Object.fromEntries(Object.entries(definitions).map(([type,entries])=>[type,
  entries.map(([id,name,form,prep,size,color,accent,mark])=>({id,name,type,form,prep,size,color,accent,mark}))
]));
export const wasteById=Object.fromEntries(Object.values(wasteByType).flat().map(entry=>[entry.id,entry]));

const longestSide={
  parcel:.50,"folded-board":.47,"snack-box":.26,"paper-bag":.40,newspaper:.35,"egg-tray":.30,
  magazine:.30,"paper-roll":.10,"paper-fill":.17,
  water:.28,"family-bottle":.36,"soda-bottle":.30,"juice-bottle":.25,"flat-bottle":.29,
  "fruit-pack":.24,"pet-cup":.16,"salad-bowl":.23,"sauce-bottle":.24,
  "soda-can":.125,"energy-can":.16,"coffee-can":.10,"juice-can":.16,"tuna-can":.11,
  "bean-tin":.12,"square-tin":.12,"flat-can":.12,"dented-can":.12,
};

export const wasteModes={
  tape:["tape","press"],
  press:["press"],
  bottle:["peel","twist"],
  container:["open"],
  pick:[],
};
export const gestureLength={tape:3,press:2,peel:3,twist:1,open:1};

export function modelScale(variant,variation) {
  return longestSide[variant]/Math.max(...wasteById[variant].size)*(.72+(variation-.19)*.82);
}

export function pressShape(type,progress) {
  const height=1-(type==="metal" ? .71 : .52)*progress;
  return {height,spread:1+(1-height)*.20};
}

export function wasteDimensions(point,pressed=false) {
  const [width,height,depth]=wasteById[point.variant].size;
  const shape=pressShape(point.type,pressed ? 1 : 0);
  return [width*shape.spread,height*shape.height,depth*shape.spread].map(length=>length*point.scale);
}

export function compressible(point) {
  return !point.loose && wasteModes[wasteById[point.variant].prep].includes("press");
}

export function wasteVolume(point,prepared=false) {
  const [width,height,depth]=wasteDimensions(point,prepared && compressible(point));
  return Math.max(1,Math.round(width*height*depth*1_000_000));
}
