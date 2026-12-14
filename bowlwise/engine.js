(function(root){
const AAFCO=[
 ['protein','Protein','g',45,null,1],['fat','Fat','g',13.8,null,1],['la','Linoleic acid','g',2.8,null,1],
 ['ca','Calcium','g',1.25,6.25,.001],['p','Phosphorus','g',1.0,4.0,.001],['k','Potassium','g',1.5,null,.001],
 ['na','Sodium','g',0.2,null,.001],['cl','Chloride','g',0.3,null,.001],['mg','Magnesium','g',0.15,null,.001],
 ['fe','Iron','mg',10,null,1],['cu','Copper','mg',1.83,null,1],['mn','Manganese','mg',1.25,null,1],
 ['zn','Zinc','mg',20,null,1],['i','Iodine','mg',0.25,2.75,1],['se','Selenium','mg',0.08,0.5,.001],
 ['vita','Vitamin A','IU',1250,62500,1],['vitd','Vitamin D','IU',125,750,1],['vite','Vitamin E','IU',12.5,null,1],
 ['b1','Thiamine','mg',0.56,null,1],['b2','Riboflavin','mg',1.3,null,1],['b5','Pantothenic acid','mg',3.0,null,1],
 ['b3','Niacin','mg',3.4,null,1],['b6','Vitamin B6','mg',0.38,null,1],['folate','Folic acid','mg',0.054,null,.001],
 ['b12','Vitamin B12','mg',0.007,null,.001],['choline','Choline','mg',340,null,1],['o3','Omega-3 (EPA+DHA)','g',0.11,null,1]
];
// AAFCO adult maintenance per 1000 kcal ME; last column converts USDA unit per 100 g to the table unit. O3 is the NRC recommended allowance.
const FOODS={
 chicken_thigh:{n:'Chicken thigh',c:'meat',e:'🍗'},chicken_breast:{n:'Chicken breast',c:'meat',e:'🐔'},
 beef_85:{n:'Ground beef 85%',c:'meat',e:'🥩'},turkey_93:{n:'Ground turkey',c:'meat',e:'🦃'},
 pork_loin:{n:'Pork loin',c:'meat',e:'🐖'},salmon:{n:'Salmon',c:'meat',e:'🐟'},sardines:{n:'Sardines',c:'meat',e:'🐠'},
 egg:{n:'Eggs',c:'meat',e:'🥚',unit:[50,'egg','eggs']},
 white_rice:{n:'White rice',c:'carb',e:'🍚',unit:[158,'cup','cups']},brown_rice:{n:'Brown rice',c:'carb',e:'🌾',unit:[202,'cup','cups']},
 sweet_potato:{n:'Sweet potato',c:'carb',e:'🍠',unit:[200,'cup','cups']},potato:{n:'Potato',c:'carb',e:'🥔',unit:[156,'cup','cups']},
 oats:{n:'Oats (dry)',c:'carb',e:'🥣',unit:[81,'cup','cups']},quinoa:{n:'Quinoa',c:'carb',e:'🍲',unit:[185,'cup','cups']},
 carrot:{n:'Carrots',c:'veg',e:'🥕',unit:[156,'cup','cups']},green_beans:{n:'Green beans',c:'veg',e:'🫛',unit:[125,'cup','cups']},
 spinach:{n:'Spinach',c:'veg',e:'🥬',unit:[180,'cup','cups']},broccoli:{n:'Broccoli',c:'veg',e:'🥦',unit:[156,'cup','cups']},
 pumpkin:{n:'Pumpkin',c:'veg',e:'🎃',unit:[245,'cup','cups']},zucchini:{n:'Zucchini',c:'veg',e:'🥒',unit:[180,'cup','cups']},
 peas:{n:'Peas',c:'veg',e:'🟢',unit:[160,'cup','cups']},blueberries:{n:'Blueberries',c:'veg',e:'🫐',unit:[148,'cup','cups']},
 beef_liver:{n:'Beef liver',c:'organ',e:'🫀'},chicken_liver:{n:'Chicken liver',c:'organ',e:'🫀'},
 sunflower_oil:{n:'Sunflower oil',c:'oil',e:'🌻',unit:[4.5,'tsp','tsp']},fish_oil:{n:'Fish oil',c:'oil',e:'💧',unit:[4.5,'tsp','tsp']}
};
const SUPS={
 caco3:{n:'Calcium carbonate or ground eggshell',kind:'g',per:{ca:400},unit:[5,'tsp','tsp'],w:0.3},
 salt:{n:'Iodized salt',kind:'g',per:{na:387,cl:597,i:0.045},unit:[6,'tsp','tsp'],w:2},
 kcl:{n:'Salt substitute (potassium chloride)',kind:'g',per:{k:524,cl:476},unit:[5,'tsp','tsp'],w:0.4},
 vite:{n:'Vitamin E 100 IU softgel',kind:'pill',per:{vite:100},w:0.3},
 vitd:{n:'Vitamin D3 400 IU',kind:'pill',per:{vitd:400},w:0.3},
 zinc:{n:'Zinc 25 mg tablet',kind:'pill',per:{zn:25},w:0.3},
 kelp:{n:'Kelp tablet (150 mcg iodine)',kind:'pill',per:{i:0.15},w:0.3},
 copper:{n:'Copper 2 mg tablet',kind:'pill',per:{cu:2},w:0.3},
 fishoil:{n:'Fish oil 1000 mg softgel',kind:'pill',per:{o3:300,la:20},w:0.3},
 magnesium:{n:'Magnesium 100 mg tablet',kind:'pill',per:{mg:100},w:0.3},
 mn:{n:'Manganese 10 mg tablet',kind:'pill',per:{mn:10},w:0.3},
 choline:{n:'Choline 250 mg capsule',kind:'pill',per:{choline:250},w:0.3},
 bcomplex:{n:'B-complex 50 capsule',kind:'pill',per:{b1:50,b2:50,b3:50,b5:50,b6:50,folate:0.4,b12:0.05,choline:21},w:0.3}
};
function nutr(f,key){ // USDA per 100 g -> table units per 100 g
  if(key==='vite') return (f.vite||0)*1.49;
  if(key==='o3') return (f.epa||0)+(f.dha||0);
  if(key==='folate') return (f.folate||0)/1000;
  if(key==='b12') return (f.b12||0)/1000;
  if(key==='se') return (f.se||0)/1000;
  if(key==='i'||key==='cl') return 0;
  const row=AAFCO.find(r=>r[0]===key); return (f[key]||0)*row[5];
}
function me(f){return 3.5*(f.protein||0)+8.5*(f.fat||0)+3.5*Math.max(0,(f.carb||0)-(f.fiber||0));}
function kcalTarget(kg,activity,neutered){
  const k={low:95,mid:115,high:140}[activity]; return Math.round(k*Math.pow(kg,0.75)*(neutered?0.92:1));
}
function blend(db,ids){const o={};const keys=new Set();ids.forEach(i=>Object.keys(db[i]).forEach(k=>keys.add(k)));keys.forEach(k=>o[k]=ids.reduce((s,i)=>s+(db[i][k]||0),0)/ids.length);return o;}
function solve(db,opt,solver){
  const K=opt.kcal;
  const meats=opt.meats, carbs=opt.carbs, vegs=opt.vegs;
  const organ='beef_liver';
  const groups={M:blend(db,meats),O:db[organ],V:blend(db,vegs),SO:db.sunflower_oil};
  if(carbs.length) groups.C=blend(db,carbs);
  const model={optimize:'cost',opType:'min',constraints:{},variables:{}};
  const C=model.constraints;
  C.kcal={equal:K};
  AAFCO.forEach(([k,,,min,max])=>{C['min_'+k]={min:min*K/1000*1.03}; if(max) C['max_'+k]={max:max*K/1000};});
  C.capo={max:0};C.mino={min:0};C.vegmin={min:0};C.vegmax={max:0};C.meatk={min:0.45*K};C.carbk={max:0.40*K};C.fatk={max:0.55*K};C.caP1={min:0};C.caP2={max:0};
  C.carbdev={equal:0.25*K*(carbs.length?1:0)};C.fo={max:0.06*K};
  const V=model.variables;
  Object.entries(groups).forEach(([g,f])=>{
    const v={cost:0};const e=me(f)/100;v.kcal=e;
    AAFCO.forEach(([k])=>{v['min_'+k]=nutr(f,k)/100; v['max_'+k]=v['min_'+k];});
    v.caP1=(nutr(f,'ca')-nutr(f,'p'))/100; v.caP2=(nutr(f,'ca')-2*nutr(f,'p'))/100;
    const food=g!=='SO'?1:0;
    v.capo=(g==='O'?1:0)-0.08*food; v.mino=(g==='O'?1:0)-0.03*food;
    v.vegmin=(g==='V'?1:0)-0.12*food; v.vegmax=(g==='V'?1:0)-0.30*food;
    if(g==='M'||g==='O') v.meatk=e;
    if(g==='C'){v.carbk=e;v.carbdev=e;}
    v.fatk=(f.fat||0)*8.5/100;
    if(g==='FO') v.fo=e;
    v.cost=(g==='SO')?0.05:0.0005;
    V['F_'+g]=v;
  });
  if(carbs.length){V.dp={carbdev:-1,cost:0.03};V.dn={carbdev:1,cost:0.03};}
  Object.entries(SUPS).forEach(([s,d])=>{
    const v={cost:d.w*(d.kind==='g'?1:1)};
    Object.entries(d.per).forEach(([k,a])=>{const row=AAFCO.find(r=>r[0]===k);v['min_'+k]=a;v['max_'+k]=a;
      if(k==='ca'){v.caP1=a/1000;v.caP2=a/1000;}});
    // supplement per-units in table units (g for minerals in g)
    Object.keys(d.per).forEach(k=>{const row=AAFCO.find(r=>r[0]===k); if(row[2]==='g'){v['min_'+k]/=1000;v['max_'+k]/=1000;}});
    if(s==='caco3'){v.caP1=0.4;v.caP2=0.4;}
    V['S_'+s]=v;
  });
  AAFCO.forEach(([k])=>{V['slack_'+k]={cost:500}; V['slack_'+k]['min_'+k]=AAFCO.find(r=>r[0]===k)[3]*K/1000;C['sl_'+k]={max:1};V['slack_'+k]['sl_'+k]=1;});
  const r=solver.Solve(model);
  if(!r.feasible) return {ok:false};
  const g=n=>r['F_'+n]||0, s=n=>r['S_'+n]||0;
  const items=[];
  const per=(n,ids,grams)=>ids.forEach(i=>items.push({id:i,grams:grams/ids.length,...FOODS[i]}));
  per('M',meats,g('M'));items.push({id:organ,grams:g('O'),...FOODS[organ]});
  if(carbs.length) per('C',carbs,g('C')); per('V',vegs,g('V'));
  if(g('SO')>0.3) items.push({id:'sunflower_oil',grams:g('SO'),...FOODS.sunflower_oil});
  const sups=Object.keys(SUPS).map(k=>({id:k,amt:s(k),...SUPS[k]})).filter(x=>x.amt>1e-4);
  return {ok:true,K,items,sups,organ,raw:r};
}
function roundPlan(plan,days){
  // batch amounts: foods to 5 g, powders to 0.5 g, pills to whole units
  const items=plan.items.map(x=>({...x,batch:x.c==='oil'?Math.max(1,Math.round(x.grams*days)):Math.max(5,Math.round(x.grams*days/5)*5)}));
  const sups=plan.sups.map(x=>{let b=x.kind==='pill'?Math.ceil(x.amt*days-0.05):Math.ceil(x.amt*days*2-0.05)/2; if(x.id==='vitd'&&x.amt*days<0.5) b=0; if(b===0&&x.id!=='vitd') b=x.kind==='pill'?1:0.5; return {...x,batch:b};});
  return {items,sups:sups.filter(x=>x.batch>0),days};
}
function analyze(db,batch,K){
  const d=batch.days, tot={};
  AAFCO.forEach(([k])=>tot[k]=0); let kcal=0,grams=0;
  batch.items.forEach(x=>{const f=db[x.id];const g=x.batch/d;kcal+=me(f)*g/100;grams+=g;AAFCO.forEach(([k])=>tot[k]+=nutr(f,k)*g/100);});
  batch.sups.forEach(x=>{const u=x.batch/d;Object.entries(x.per).forEach(([k,a])=>{const row=AAFCO.find(r=>r[0]===k);tot[k]+=a*u/(row[2]==='g'?1000:1);});});
  const rows=AAFCO.map(([k,name,unit,min,max])=>{const per1000=tot[k]/kcal*1000;return {k,name,unit,min,max,per1000,pct:per1000/min,over:max&&per1000>max};});
  const ca=tot.ca,p=tot.p;
  return {kcal,grams,rows,caP:ca/p,met:rows.filter(r=>r.pct>=0.995&&!r.over).length,total:rows.length,protPct:tot.protein*3.5/kcal,fatPct:tot.fat*8.5/kcal};
}
root.Bowl={AAFCO,FOODS,SUPS,kcalTarget,solve,roundPlan,analyze,me};
})(typeof window!=='undefined'?window:globalThis);
