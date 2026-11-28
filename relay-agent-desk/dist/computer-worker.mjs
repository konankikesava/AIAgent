import {executeTask,fileRecord,metadata} from './computer-core.mjs';
const db = new Promise((resolve,reject)=>{
  const req=indexedDB.open('relay-agent-computers',1);
  req.onupgradeneeded=()=>{
    const files=req.result.createObjectStore('files',{keyPath:['agent','id']});
    files.createIndex('byAgent','agent');
  };
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
async function transact(mode,operation){
  const tx=(await db).transaction('files',mode);
  const request=operation(tx.objectStore('files'));
  return new Promise((resolve,reject)=>{
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=tx.onerror=()=>reject(tx.error||new Error('Device storage is unavailable.'));
  });
}
const callbacks=new Map();
function model(messages){const id=crypto.randomUUID();postMessage({model:id,messages});return new Promise((resolve,reject)=>callbacks.set(id,{resolve,reject}))}
self.onmessage=async({data})=>{
  if(data.modelReply){const cb=callbacks.get(data.modelReply);if(cb){callbacks.delete(data.modelReply);data.error?cb.reject(new Error(data.error)):cb.resolve(data.value)}return}
  const {agent,op,args,id}=data;
  const disk={
    list:async()=> (await transact('readonly',s=>s.index('byAgent').getAll(agent))).map(metadata).sort((a,b)=>b.at.localeCompare(a.at)),
    read:async key=>{const value=await transact('readonly',s=>s.get([agent,key]));if(!value)throw new Error('File not found in this workspace.');return value},
    put:record=>transact('readwrite',s=>s.add({...record,agent}))
  };
  try{
    let result;
    if(op==='list')result=await disk.list();
    else if(op==='read')result=await disk.read(args.id);
    else if(op==='put'){const file=fileRecord(args.name,args.content);await disk.put(file);result=metadata(file)}
    else if(op==='run')result=await executeTask(args,disk,args.model?model:null,step=>postMessage({id,step}));
    else throw new Error('Unknown file operation.');
    postMessage({id,result});
  }catch(error){postMessage({id,error:error.message})}
};
