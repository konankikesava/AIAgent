import http from 'node:http';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {join,extname,resolve} from 'node:path';
import {executeTask,fileRecord,metadata} from '../dist/computer-core.mjs';
const web=fileURLToPath(new URL('../dist/',import.meta.url));
const port=Number(process.env.PORT||4317);
const modelName=process.env.OLLAMA_MODEL;
const instance=process.env.RELAY_INSTANCE||'personal';
if(!/^[a-z0-9-]{1,32}$/.test(instance))throw new Error('Invalid RELAY_INSTANCE');
const running=new Map();
const processMode=process.argv.includes('--process');
const dataRoot=resolve(process.env.RELAY_DATA||join(homedir(),'.relay-computers'));
const diskScript=fileURLToPath(new URL('./disk.mjs',import.meta.url));
function invoke(binary,args,payload='',env=process.env){
  return new Promise((resolve,reject)=>{
    const child=spawn(binary,args,{env,stdio:['pipe','pipe','pipe'],timeout:45000});
    let out='',err='';
    child.stdout.on('data',b=>{out+=b;if(out.length>12000000)child.kill()});
    child.stderr.on('data',b=>{err=(err+b).slice(-1500)});
    child.stdin.on('error',()=>{});
    child.on('error',e=>reject(new Error(binary+' is unavailable: '+e.message)));
    child.on('close',code=>code===0?resolve(out.trim()):reject(new Error(err||'Computer process failed.')));
    child.stdin.end(payload);
  });
}
const docker=(args,payload)=>invoke('docker',args,payload);
async function ensureComputer(agent){
  const volume='relay-'+instance+'-'+agent+'-files';
  const name='relay-'+instance+'-'+agent+'-desktop3';
  if(!running.has(name)){
    const operation=(async()=>{
      const existing=await docker(['ps','-a','--filter','name=^/'+name+'$','--format','{{.Names}}']);
      if(existing===name){await docker(['start',name]);return}
      await docker(['run','-d','--name',name,'--label','relay.instance='+instance,
        '--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges',
        '--memory','640m','--cpus','0.5','--pids-limit','256','--tmpfs','/tmp:size=128m',
        '--mount','type=volume,source='+volume+',target=/work','relay-computer:local']);
    })();
    running.set(name,operation);
    operation.finally(()=>running.delete(name)).catch(()=>{});
  }
  await running.get(name);
  return name;
}
async function computerDisk(agent){
  let call;
  if(processMode){
    const root=join(dataRoot,agent);
    call=async req=>JSON.parse(await invoke(process.execPath,[diskScript],JSON.stringify(req),{...process.env,RELAY_DISK:root}));
  }else{
    const name=await ensureComputer(agent);
    call=async req=>JSON.parse(await docker(['exec','-i',name,'node','/opt/relay/runner/disk.mjs'],JSON.stringify(req)));
  }
  return {list:()=>call({op:'list'}),read:id=>call({op:'read',id}),snapshot:id=>call({op:'snapshot',id}),display:(op,args)=>call({op,args}),put:record=>call({op:'put',record})};
}
async function ollama(messages){
  let response;
  try{
    response=await fetch(new URL('/api/chat',process.env.OLLAMA_HOST||'http://127.0.0.1:11434'),{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:modelName,stream:false,format:'json',messages}),
      signal:AbortSignal.timeout(120000)
    });
  }catch{throw new Error('Could not reach Ollama. Check OLLAMA_HOST and restart the local server.')}
  if(!response.ok)throw new Error('Ollama returned '+response.status+'. Check the installed model and OLLAMA_MODEL.');
  return (await response.json()).message.content;
}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'};
const validAgent=/^[a-z0-9][a-z0-9-]{0,48}$/;
const active=new Set();
async function body(req){
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>160000)throw new Error('Request too large.')}
  return JSON.parse(raw);
}
http.createServer(async(req,res)=>{
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value))};
  try{
    const host=req.headers.host;
    if(!['localhost:'+port,'127.0.0.1:'+port].includes(host)){json(403,{error:'Use the loopback URL.'});return}
    const path=new URL(req.url,'http://'+host).pathname;
    if(path==='/api/capabilities'){json(200,{runtime:processMode?'process':'linux',model:modelName||null});return}
    if(path==='/api/computer'){
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json'){json(403,{error:'Use the local workspace UI.'});return}
      const {agent,op,args={}}=await body(req);
      if(!validAgent.test(agent)||!['list','read','put','run','snapshot','desktopInput','desktopFrame'].includes(op)){json(400,{error:'Invalid computer request'});return}
      if(op==='run'&&active.has(agent)){json(409,{error:'This agent is already running a task.'});return}
      if(op==='run')active.add(agent);
      try{
        const disk=await computerDisk(agent);
        let result;
        if(op==='list')result=await disk.list();
        else if(op==='read')result=await disk.read(args.id);
        else if(['desktopFrame','desktopInput'].includes(op)){if(processMode)throw new Error('Start the Docker edition to use the Linux display.');result=await disk.display(op,args)}
        else if(op==='snapshot')result=await disk.snapshot(args.id);
        else if(op==='put'){const file=fileRecord(args.name,args.content);await disk.put(file);result=metadata(file)}
        else result=await executeTask(args,disk,modelName?ollama:null);
        json(200,{result});
      }finally{if(op==='run')active.delete(agent)}
      return;
    }
    const name=path==='/'?'index.html':path.slice(1);
    if(req.method!=='GET'||!/^[-a-zA-Z0-9.]+$/.test(name)||!mime[extname(name)]){json(404,{error:'Unknown path'});return}
    const bytes=await readFile(join(web,name));
    res.writeHead(200,{'Content-Type':mime[extname(name)],'X-Content-Type-Options':'nosniff'});res.end(bytes);
  }catch(err){json(err.code==='ENOENT'?404:400,{error:err.message})}
}).listen(port,'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+port));
