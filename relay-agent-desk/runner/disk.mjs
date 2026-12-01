// Invoked inside one agent's Linux container. Only its own /work volume is mounted.
import {mkdir,readFile,writeFile,rename,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {displayAction} from './live-display.mjs';
import {snapshot} from './snapshot.mjs';
import {checkName,metadata} from '../dist/computer-core.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
export function filesystem(root) {
  function dir(id){if(!uuid.test(id))throw new Error('Invalid file ID');return join(root,id)}
  async function read(id){
    const base=dir(id);
    const meta=JSON.parse(await readFile(join(base,'.record.json'),'utf8'));
    checkName(meta.name);
    return {...meta,content:await readFile(join(base,meta.name),'utf8')};
  }
  return {
    read,
    async list(){
      await mkdir(root,{recursive:true});
      const rows=[];
      for(const id of await readdir(root)){
        if(uuid.test(id))rows.push(JSON.parse(await readFile(join(dir(id),'.record.json'),'utf8')));
      }
      return rows.sort((a,b)=>b.at.localeCompare(a.at));
    },
    async put(record){
      checkName(record.name);
      const final=dir(record.id);
      await mkdir(root,{recursive:true});
      const staging=join(root,'.pending-'+crypto.randomUUID());
      await mkdir(staging);
      try{
        await writeFile(join(staging,record.name),record.content);
        await writeFile(join(staging,'.record.json'),JSON.stringify(metadata(record)));
        await rename(staging,final);
      }finally{await rm(staging,{recursive:true,force:true})}
      return metadata(record);
    }
  };
}
if(process.argv[1]?.endsWith('/disk.mjs')){
  try{
    let raw='';for await(const chunk of process.stdin){raw+=chunk;if(raw.length>650000)throw new Error('Input too large')}
    const req=JSON.parse(raw),disk=filesystem(process.env.RELAY_DISK||'/work');
    let result;
    if(req.op==='list')result=await disk.list();
    else if(req.op==='read')result=await disk.read(req.id);
    else if(['desktopFrame','desktopInput'].includes(req.op))result=await displayAction(req.op,req.args);
    else if(req.op==='snapshot')result=await snapshot(await disk.read(req.id));
    else if(req.op==='put')result=await disk.put(req.record);
    else throw new Error('Unsupported disk operation');
    console.log(JSON.stringify(result));
  }catch(error){console.error(error.message);process.exitCode=1}
}
