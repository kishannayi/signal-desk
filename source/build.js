const fs=require('fs');const r=f=>fs.readFileSync(__dirname+'/'+f,'utf8'),sub=(s,k,v)=>s.replace(k,()=>v);
let h=r('page.html');h=sub(h,'/*LWC*/',r('lightweight-charts.standalone.production.js').replace(/<\/script/g,'<\\/script'));h=sub(h,'/*ENGINE*/',r('engine.js'));h=sub(h,'/*PACK*/',r('pack.json'));h=sub(h,'/*APP*/',r('app.js'));
fs.writeFileSync(__dirname+'/../index.html',h);console.log((h.length/1e6).toFixed(2)+' MB');
