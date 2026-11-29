'use strict';
const fs=require('node:fs');const path=require('node:path');
const dir=path.resolve(process.env.DATA_DIR||path.join(process.cwd(),'data'));const file=path.join(dir,'storage.json');
let state={guilds:{}};let queue=Promise.resolve();
fs.mkdirSync(dir,{recursive:true});
if(fs.existsSync(file)){try{const x=JSON.parse(fs.readFileSync(file,'utf8'));if(x&&x.guilds&&typeof x.guilds==='object')state=x;}catch(e){throw new Error('Storage JSON bozuk: '+e.message);}}
function guild(id){return state.guilds[id]??=( {settings:{},cases:[],tickets:{},tempRooms:{}} );}
function get(id,key,fallback=null){const v=guild(id).settings[key];return v===undefined?fallback:v;}
function schedule(){queue=queue.catch(()=>{}).then(async()=>{await fs.promises.mkdir(dir,{recursive:true});const tmp=file+'.tmp';await fs.promises.writeFile(tmp,JSON.stringify(state,null,2),{mode:0o600});await fs.promises.rename(tmp,file);});return queue;}
function set(id,key,value){guild(id).settings[key]=value;return schedule();}
function patch(id,values){Object.assign(guild(id).settings,values);return schedule();}
function addCase(id,entry){const a=guild(id).cases;const row={id:(a.at(-1)?.id||0)+1,createdAt:new Date().toISOString(),...entry};a.push(row);if(a.length>500)a.splice(0,a.length-500);return schedule().then(()=>row);}
function getCases(id){return [...guild(id).cases].reverse();}
function getAll(id){return guild(id);}
async function flush(){await queue;await schedule();}
module.exports={get,set,patch,addCase,getCases,getAll,flush};
