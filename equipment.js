export const machines=[
  ["맨손",1,8,0],["휴대용 집게",2,12,12],["넓은 집게",3,18,46],["수거 통",4,24,95],
  ["대형 수거 통",5,32,190],["집게 카트",7,45,285],["보조 수거기",9,60,390],
  ["소형 수거기",11,75,510],["소형 굴착 집게",14,90,630],
  ["동력 집게",17,110,780],["중형 선별기",20,130,930],
  ["산업용 선별기",24,150,1100],["대형 선별기",28,175,1280],
  ["고속 선별기",32,200,1500],["자동 선별기",36,235,1720],
].map(([name,capacity,litres,cost])=>({name,capacity,volume:litres*1000,cost}));

export const workTools={
  grabber:{name:"집게",key:"1",upgrade:"grabberReach"},
  rake:{name:"갈퀴",key:"2",upgrade:"rakeHeads"},
  sprayer:{name:"분사기",key:"3",upgrade:"sprayerPump"},
};

export const upgrades={
  grabberReach:{name:"집게 연장대",icon:"reach",description:"집게를 들었을 때 추가되는 손 닿는 거리",values:[.45,.78,1.13,1.58,2.05],costs:[35,120,310,670],format:"metres"},
  rakeHeads:{name:"갈퀴 날",icon:"rake",description:"갈퀴로 한 번에 더 주울 수 있는 개수",values:[2,3,5,7,10],costs:[42,145,390,850],format:"pieces"},
  sprayerPump:{name:"분사기 펌프",icon:"spray",description:"분사기로 세척할 때 필요한 움직임",values:[.72,.60,.49,.38,.27],costs:[32,108,290,610],format:"percent"},
  cutter:{name:"상자 커터",icon:"cutter",description:"테이프를 잡아당기는 거리",values:[1,.82,.66,.49,.34],costs:[18,72,210,495],format:"percent"},
  peeler:{name:"라벨 칼날",icon:"cutter",description:"페트병 라벨을 당기는 거리",values:[1,.83,.65,.48,.33],costs:[18,68,200,475],format:"percent"},
  press:{name:"압축 손잡이",icon:"press",description:"상자와 캔을 누르는 거리",values:[1,.84,.68,.50,.35],costs:[24,90,245,550],format:"percent"},
  nozzle:{name:"세척 노즐",icon:"spray",description:"세척에 필요한 왕복 거리",values:[1,.81,.64,.48,.32],costs:[26,95,260,575],format:"percent"},
  cart:{name:"운반 카트",icon:"cart",description:"한 칸의 운반 개수와 전체 적재 부피",values:[1,2,3,4,6],costs:[38,140,380,830],format:"multiplier"},
  dividers:{name:"분리 칸막이",icon:"dividers",description:"따로 담아 함께 운반할 수 있는 재질 수",values:[1,2,3],costs:[72,200],format:"slots"},
  reach:{name:"연장 팔",icon:"reach",description:"물건에 손이 닿는 거리 추가",values:[0,.45,.95,1.55,2.25],costs:[28,92,270,610],format:"metres"},
  range:{name:"광역 집게",icon:"range",description:"주변의 깨끗한 물건을 손질해 함께 수거하는 반경",values:[0,.65,1.35,2.25,3.40],costs:[49,155,420,850],format:"metres"},
  robot:{name:"수거 로봇",icon:"robot",description:"쓰레기를 세척·손질해 수거함까지 운반",values:[0,11500,8200,6100,4300],costs:[175,440,850,1520],format:"automation"},
  courier:{name:"자동 배출기",icon:"courier",description:"들고 있는 한 칸을 해당 수거함에 자동 투입",values:[0,16000,11000,7200,4600],costs:[118,325,650,1150],format:"automation"},
  lineSpeed:{name:"처리 속도",icon:"timer",description:"한 차례의 재활용 처리 시간",values:[4500,3500,2550,1775,1125],costs:[34,115,330,690],format:"seconds"},
  lineCapacity:{name:"처리 설비",icon:"conveyor",description:"한 차례에 처리하는 양",values:[1,2,3,5,8],costs:[56,165,415,820],format:"multiplier"},
  salePrice:{name:"정산 단가",icon:"coin",description:"업그레이드 후 배출하는 물건의 개당 값",values:[1,1.5,2,3,4,5],costs:[28,110,320,900,2250]},
};
export const equipmentGroups=[
  ["도구 전용",["grabberReach","rakeHeads","sprayerPump"]],
  ["수거·운반",["reach","range","cart","dividers"]],
  ["손질",["cutter","peeler","press","nozzle"]],
  ["자동화",["robot","courier"]],
  ["재활용 처리",["salePrice","lineSpeed","lineCapacity"]],
];
export const equipmentLevel=(state,id)=>Math.min(upgrades[id].costs.length,state.levels[id] ?? 0);
export const equipmentValue=(state,id)=>upgrades[id].values[equipmentLevel(state,id)];
const seconds=value=>(value/1000).toLocaleString("ko-KR",{maximumFractionDigits:2})+"초";
export const equipmentEffect=(id,value)=>{
  const format=upgrades[id].format;
  if (format==="pieces") return "+"+value+"개";
  if (format==="slots") return value+"칸";
  if (format==="metres") return "+"+value.toLocaleString("ko-KR")+"m";
  if (format==="automation") return value ? seconds(value)+"마다" : "미설치";
  if (format==="seconds") return seconds(value);
  if (format==="multiplier") return value+"배";
  return Math.round(value*100)+"%";
};
