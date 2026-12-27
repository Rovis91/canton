const { creerPartie, COMMANDES_NEUTRES: N } = await import('./src/partie/partie.ts'); const { XIGUAN } = await import('./src/partie/xiguan.ts'); const { DIFFICULTES:{B} } = await import('./src/partie/difficulte.ts')
const Q=Math.PI/12
for (const [ou, depart, pieces] of [['terre',{ x: 39.67, z: 66.97, pieds: 0 }, [[40.52, 67.62, -6*Q],[38.82,67.62,6*Q]]],['sacs',{ x: 45, z: 23.2, pieds: 0.85 }, [[45.86, 23.2, 6*Q]]]])
for (const lacet of [0,1,2,3].map((k)=>k*Math.PI/2)) {
 const loin=(e)=>Math.hypot(e.x-depart.x,e.z-depart.z); const entree=XIGUAN.entrees.reduce((a,e,i,t)=>loin(e)<loin(t[a])?i:a,0)
 const p=await creerPartie({decor:XIGUAN,difficulte:{...B,vagues:[{goules:1,brutes:0,entrees:[entree],cadence:1}]},kits:3,depart}); const j=(n,c={})=>{for(let i=0;i<n;i++){p.avancer({...N,...c}); if(p.etat.evenements.some(e=>e.type==='frappe'))fr++; if(p.etat.evenements.some(e=>e.type==='coup'))return i}return null}; let fr=0
 j(30); for(const [x,z,l] of pieces) j(1,{apercu:{lacet:l,ou:{x,z}},poser:true}); j(40,{ecourter:true}); let n=0; while(!fr&&n++<60*40) j(1); const f0=n; j(60); fr=0; j(40,{avant:1,lacet}); const {x,z}=p.etat.joueur; const c=j(60*20)
 console.log(ou,(lacet/Math.PI*180)|0,'premiere frappe',(f0/60).toFixed(0),'s; va',x.toFixed(1),z.toFixed(1),'goule',p.etat.ennemis[0]?.x.toFixed(1),p.etat.ennemis[0]?.z.toFixed(1),'coup apres',c===null?null:(c/60).toFixed(1),'frappes depuis',fr); p.liberer() }
