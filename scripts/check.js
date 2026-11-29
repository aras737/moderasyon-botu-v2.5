'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),skip=new Set(['node_modules','.git']);let files=[];
function walk(d){for(const x of fs.readdirSync(d,{withFileTypes:true})){if(skip.has(x.name))continue;const p=path.join(d,x.name);if(x.isDirectory())walk(p);else if(p.endsWith('.js'))files.push(p);}}
walk(root);let failed=false;
for(const f of files){const r=spawnSync(process.execPath,['--check',f],{encoding:'utf8'});if(r.status!==0){failed=true;console.error(r.stderr||r.stdout);console.error('SYNTAX FAIL:',path.relative(root,f));}}
try{const names=new Set();for(const f of fs.readdirSync(path.join(root,'commands')).filter(x=>x.endsWith('.js'))){const command=require(path.join(root,'commands',f));if(!command.data||typeof command.execute!=='function')throw Error('Komut arayüzü hatalı: '+f);const json=command.data.toJSON();if(names.has(json.name))throw Error('Tekrarlanan slash komutu: '+json.name);names.add(json.name);}console.log('OK: '+names.size+' slash komutu yüklenip doğrulandı.');}catch(e){failed=true;console.error('COMMAND FAIL:',e.stack||e);}
if(failed)process.exit(1);console.log('OK: '+files.length+' JavaScript dosyası sözdizimi kontrolünden geçti.');
