'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),skip=new Set(['node_modules','.git']);let files=[];
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(skip.has(entry.name))continue;const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full);else if(full.endsWith('.js'))files.push(full);}}
walk(root);let failed=false;
for(const file of files){const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(result.status!==0){failed=true;console.error(result.stderr||result.stdout);console.error('SYNTAX FAIL:',path.relative(root,file));}}
try{const names=new Set();for(const file of fs.readdirSync(path.join(root,'commands')).filter(x=>x.endsWith('.js'))){const command=require(path.join(root,'commands',file));if(!command.data||typeof command.execute!=='function')throw new Error('Komut arayüzü hatalı: '+file);const data=command.data.toJSON();if(names.has(data.name))throw new Error('Tekrarlanan slash komutu: '+data.name);names.add(data.name);if(data.name.length>32)throw new Error('Komut adı 32 karakteri aşıyor: '+data.name);}for(const required of ['otomod','sicil','istatistik','yardim'])if(!names.has(required))throw new Error('Eksik temel komut: '+required);console.log('OK: '+names.size+' slash komutu yüklendi ve doğrulandı.');}
catch(error){failed=true;console.error('COMMAND CHECK FAIL:',error.stack||error);}
if(failed)process.exit(1);console.log('OK: '+files.length+' JavaScript dosyası sözdizimi kontrolünden geçti.');
