'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),skip=new Set(['node_modules','.git']);let files=[];
function walk(d){for(const x of fs.readdirSync(d,{withFileTypes:true})){if(skip.has(x.name))continue;const p=path.join(d,x.name);if(x.isDirectory())walk(p);else if(p.endsWith('.js'))files.push(p);}}
walk(root);let bad=false;for(const f of files){const r=spawnSync(process.execPath,['--check',f],{encoding:'utf8'});if(r.status!==0){bad=true;console.error(r.stderr||r.stdout);console.error('FAIL',path.relative(root,f));}}
if(bad)process.exit(1);console.log('OK: '+files.length+' JavaScript dosyası kontrol edildi.');
