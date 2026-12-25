// Joins everything into one self-contained web page.  node build.mjs [out.html]
import fs from 'node:fs'; import path from 'node:path'; const here=path.dirname(new URL(import.meta.url).pathname.replace(/%20/g,' '));
const files=['geo','gl','tex','shaders','sky','engine','story','nav','voices','music','people','props','game'].filter(f=>fs.existsSync(path.join(here,'src',f+'.js')));
let js='"use strict";\n'; for(const f of files){ let s=fs.readFileSync(path.join(here,'src',f+'.js'),'utf8'), head=''; const names=[];
  s=s.replace(/^import\s+(?:\{([^}]*)\}|\*\s+as\s+(\w+))\s+from\s+'\.\/(\w+)\.js';?\s*$/gm,(_,a,star,m)=>{ head+=star?`const ${star}=$${m};`:`const {${a.replace(/(\w+)\s+as\s+(\w+)/g,'$1:$2')}}=$${m};`; return ''; });
  s=s.replace(/^export\s+(async\s+function|function|const|let|class)\s+(\w+)/gm,(_,k,n)=>{ names.push(n); return `${k} ${n}`; });
  s=s.replace(/^const\s+(\w+)=NOISE, (\w+)=PATTERN;/m,(m,a,b)=>{ names.push(b); return m; });
  js+=`const $${f}=(()=>{${head}\n${s}\nreturn {${[...new Set(names)].join(',')}};})();\n`; }
const b=f=>fs.readFileSync(path.join(here,'baked',f)).toString('base64'), light=JSON.parse(fs.readFileSync(path.join(here,'baked','light.json')));
const stars=fs.existsSync(path.join(here,'baked','stars.json'))?JSON.parse(fs.readFileSync(path.join(here,'baked','stars.json'))):[];
const data=`const LIGHT_DATA={light:${JSON.stringify(light)},img:[${[0,1,2,3,4,5,6].map(i=>`"${b(`light${i}.avif`)}"`).join(',')}],air:"${b('air.avif')}",stars:${JSON.stringify(stars)}};\n`;
let html=fs.readFileSync(path.join(here,'src','page.html'),'utf8'); const css=fs.existsSync(path.join(here,'src','page.css'))?fs.readFileSync(path.join(here,'src','page.css'),'utf8'):'';
html=html.replace('/*CSS*/',()=>css).replace('/*DATA*/',()=>data).replace('/*JS*/',()=>js); const out=process.argv[2]||path.join(here,'..','The Lamplighter.html'); fs.writeFileSync(out,html); console.log(path.basename(out),(html.length/1048576).toFixed(2)+' MB');
