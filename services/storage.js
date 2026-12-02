'use strict';
const fs=require('node:fs');const path=require('node:path');
const dir=path.resolve(process.env.DATA_DIR||path.join(process.cwd(),'data'));const file=path.join(dir,'storage.json');
let state={version:2,guilds:{}};let queue=Promise.resolve();fs.mkdirSync(dir,{recursive:true,mode:0o700});
if(fs.existsSync(file)){try{const parsed=JSON.parse(fs.readFileSync(file,'utf8'));if(parsed&&parsed.guilds&&typeof parsed.guilds==='object')state={version:2,...parsed};else throw new Error('Beklenen guilds alanı bulunamadı.');}catch(error){throw new Error('MARVEX veri dosyası okunamadı: '+error.message);}}
function guild(id){return state.guilds[id]??=({settings:{},cases:[],tickets:{},tempRooms:{}});}
function get(id,key,fallback=null){const value=guild(id).settings[key];return value===undefined?fallback:value;}
function getAll(id){return guild(id);}
function schedule(){queue=queue.catch(()=>{}).then(async()=>{await fs.promises.mkdir(dir,{recursive:true,mode:0o700});const tmp=file+'.'+process.pid+'.tmp';await fs.promises.writeFile(tmp,JSON.stringify(state,null,2),{mode:0o600});await fs.promises.rename(tmp,file);});return queue;}
function set(id,key,value){guild(id).settings[key]=value;return schedule();}
function patch(id,values){Object.assign(guild(id).settings,values);return schedule();}
function addCase(id,entry){const data=guild(id),next=data.cases.reduce((max,row)=>Math.max(max,Number(row.id)||0),0)+1;const row={...entry,id:next,createdAt:new Date().toISOString()};data.cases.push(row);if(data.cases.length>2000)data.cases.splice(0,data.cases.length-2000);return schedule().then(()=>row);}
function getCases(id,filter={}){return guild(id).cases.filter(row=>Object.entries(filter).every(([key,value])=>row[key]===value)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));}
async function deleteCase(id,caseId,type){const data=guild(id),index=data.cases.findIndex(row=>row.id===Number(caseId)&&(!type||row.type===type));if(index<0)return false;data.cases.splice(index,1);await schedule();return true;}
async function updateCase(id,caseId,patch){const row=guild(id).cases.find(item=>item.id===Number(caseId));if(!row)return null;Object.assign(row,patch);await schedule();return row;}
async function flush(){await queue;await schedule();}
module.exports={get,set,patch,addCase,getCases,getAll,deleteCase,updateCase,flush};
