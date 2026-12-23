const fs=require('fs'),path=require('path');
function walk(d){let o=[];for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())o=o.concat(walk(p));else if(/\.(tsx?|jsx?)$/.test(e.name))o.push(p)}return o}
const used=new Set();
for(const f of walk('src')){
  const s=fs.readFileSync(f,'utf8');
  for(const m of s.matchAll(/icon(?:=|:\s*)["']([a-z0-9-]+:[a-z0-9-]+)["']/g)) used.add(m[1]);
  for(const m of s.matchAll(/["']((?:solar|mingcute|eva|carbon|material-symbols|ri|mdi|tabler|icon-park-outline|hugeicons|line-md|lucide|ph|fluent|fa6-solid|fa6-regular|fa6-brands):[a-z0-9-]+)["']/g)) used.add(m[1]);
}
const sets=fs.readFileSync('src/components/iconify/icon-sets.ts','utf8');
const names=[...sets.matchAll(/["']([a-z0-9-]+:[a-z0-9-]+)["']\s*:\s*\{/g)].map(m=>m[1]);
console.log('total registered', names.length, 'used unique', used.size, 'used & registered', [...used].filter(x=>names.includes(x)).length);
console.log('used not registered:', [...used].filter(x=>!names.includes(x)).slice(0,20));
console.log('sample used:', [...used].slice(0,15));
