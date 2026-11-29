'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'marvex-test-'));
 try{
  process.env.DATA_DIR=dir;
  const storagePath=require.resolve('../services/storage');
  delete require.cache[storagePath];
  let storage=require('../services/storage');
  await storage.set('guild-test','enabled',true);
  assert.equal(storage.get('guild-test','enabled'),true,'Ayar yazılıp okunmalı');
  const first=await storage.addCase('guild-test',{type:'WARN',targetId:'user-1',moderatorId:'staff-1',reason:'test'});
  const second=await storage.addCase('guild-test',{type:'BAN',targetId:'user-1',moderatorId:'staff-1',reason:'test'});
  assert.equal(first.id,1,'İlk vaka numarası 1 olmalı');
  assert.equal(second.id,2,'Vaka numaraları artmalı');
  assert.equal(storage.getCases('guild-test',{targetId:'user-1'}).length,2,'Filtreli vaka listesi çalışmalı');
  assert.equal(await storage.deleteCase('guild-test',1,'WARN'),true,'Doğru vaka silinmeli');
  assert.equal(await storage.deleteCase('guild-test',1,'WARN'),false,'Silinen vaka tekrar silinmemeli');
  await storage.flush();
  delete require.cache[storagePath];
  storage=require('../services/storage');
  assert.equal(storage.get('guild-test','enabled'),true,'Veri yeniden başlatmada korunmalı');
  assert.equal(storage.getCases('guild-test').length,1,'Vaka verisi yeniden başlatmada korunmalı');
  const {needed}=require('../events/xp');
  assert.ok(needed(1)>needed(0)&&needed(5)>needed(4),'Seviye XP gereksinimi artmalı');
  console.log('OK: storage kalıcılık, vaka kayıtları, silme ve XP eşik testleri geçti.');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exit(1);});
