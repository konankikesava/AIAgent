const Computer = (() => {
  const jobs = new Map();
  const workers = new Map();
  const cache = new Map();
  const listing = new Map();
  const jobState = new Map();
  let requestSerial = 0;
  let backend = {runtime:'browser'};
  const initial = (async () => {
    if (!['localhost','127.0.0.1'].includes(location.hostname)) return;
    try {
      const r=await fetch('/api/capabilities',{cache:'no-store'});
      if(r.ok && r.headers.get('content-type')?.includes('application/json')){
        const info=await r.json();if(['linux','process'].includes(info.runtime))backend=info;
      }
    } catch { /* A static localhost preview uses the browser worker. */ }
  })();
  const mode = () => backend.runtime==='linux'?'Linux container':backend.runtime==='process'?'Local process':'Browser worker';
  const message = e => e?.message||String(e);
  function workerFor(agent){
    if(workers.has(agent))return workers.get(agent);
    const w=new Worker('computer-worker.mjs',{type:'module',name:'relay-'+agent});
    workers.set(agent,w);
    w.onmessage=async({data})=>{
      if(data.model){
        let session;
        try{
          if(!state.model||!globalThis.LanguageModel)throw new Error('Enable a supported on-device model first.');
          session=await LanguageModel.create({initialPrompts:data.messages.slice(0,-1)});
          const value=await session.prompt(data.messages.at(-1).content);
          w.postMessage({modelReply:data.model,value});
        }catch(e){w.postMessage({modelReply:data.model,error:message(e)})}
        finally{session?.destroy()}
        return;
      }
      const job=jobs.get(data.id);if(!job)return;
      if(data.step){job.progress?.(data.step);return}
      jobs.delete(data.id);data.error?job.reject(new Error(data.error)):job.resolve(data.result);
    };
    w.onerror=()=>{
      for(const [id,job] of jobs)if(job.agent===agent){jobs.delete(id);job.reject(new Error('The computer worker stopped. Reopen the Computer tab and retry.'))}
      w.terminate();workers.delete(agent);
    };
    return w;
  }
  async function rpc(agent,op,args={},progress){
    await initial;
    if(backend.runtime!=='browser'){
      const r=await fetch('/api/computer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({agent,op,args})});
      const data=await r.json();if(!r.ok)throw new Error(data.error||'The local computer is unavailable.');return data.result;
    }
    const id=++requestSerial;
    const w=workerFor(agent);
    return new Promise((resolve,reject)=>{jobs.set(id,{agent,resolve,reject,progress});w.postMessage({id,agent,op,args})});
  }
  const sample='Monday project review\nDecision: Release the onboarding changes on Friday.\nAction: Maya to finish the accessibility review by Wednesday.\nAction: Ravi to prepare the rollout checklist by Thursday.\nRisk: Two translations still need review.';
  function renderComputer(){
    if(tab!=='computer')return;
    const agent=selected,files=cache.get(agent.id)||[], job=jobState.get(agent.id);
    const recent=files.find(f=>f.run);
    const steps=job?.steps||recent?.run.steps||[];
    const label=job?.pending?'Running':job?.error?'Needs attention':recent?'Completed':'Ready';
    $('computer').innerHTML='<div class="machinehead"><div><span class="eyebrow">AGENT COMPUTER</span><h2>'+esc(agent.name)+'’s workspace</h2></div><span class="machinemode">'+ico('chip')+esc(mode())+'</span></div>'+
      '<form id="taskForm" class="taskForm"><label for="taskGoal">Give this agent a task</label><input id="taskGoal" required maxlength="5000" placeholder="Create an action checklist from my notes"><details><summary>Paste source notes</summary><textarea id="taskSource" maxlength="30000" placeholder="Paste notes or a message for the agent to work on"></textarea></details><div class="machineactions"><button type="submit" class="primary" '+(job?.pending?'disabled':'')+'>Run task '+ico('arrow')+'</button><button type="button" class="secondary" data-machine="sample" '+(job?.pending?'disabled':'')+'>Run sample task</button></div></form>'+
      '<section class="panel"><div class="machinehead"><h3>Files <span class="tag">'+files.length+'</span></h3><button class="secondary" data-machine="upload">'+ico('clip')+' Add file</button></div>'+
      (files.length?files.map(f=>'<button class="filerow" data-openfile="'+esc(f.id)+'">'+ico('book')+'<span>'+esc(f.name)+'</span><small>'+esc(f.run?'Output':'Input')+' · '+esc(f.bytes)+' B</small></button>').join(''):'<p>'+(listing.has(agent.id)?'Loading files…':'Add a text file, paste notes above, or run the sample to create your first output.')+'</p>')+'</section>'+
      '<section class="panel"><div class="machinehead"><h3>Latest run</h3><span class="tag">'+label+'</span></div>'+
      (job?.task||recent?'<p>'+esc(job?.task||recent.run.task)+'</p>':'<p>Completed tool calls will appear here.</p>')+
      (job?.error?'<p role="alert" class="issue">'+esc(job.error)+'</p>':'')+
      '<ol class="tooltrace">'+steps.map(s=>'<li><code>'+esc(s.tool)+'</code> '+esc(s.detail)+'</li>').join('')+'</ol></section>';
    const draft=machineDrafts.get(agent.id)||{};
    $('taskGoal').value=draft.goal||'';$('taskSource').value=draft.source||'';
    $('taskSource').parentElement.open=!!draft.expanded;
    $('taskGoal').oninput=$('taskSource').oninput=()=>remember(agent.id);
    $('taskSource').parentElement.ontoggle=()=>{if(selected.id===agent.id&&tab==='computer')remember(agent.id)};
    $('taskForm').onsubmit=e=>{e.preventDefault();start(agent,$('taskGoal').value,$('taskSource').value)};
  }
  const machineDrafts=new Map();
  function remember(id){if($('taskGoal'))machineDrafts.set(id,{goal:$('taskGoal').value,source:$('taskSource').value,expanded:$('taskSource').parentElement.open})}
  async function refresh(agent){
    if(listing.has(agent.id))return listing.get(agent.id);
    const p=rpc(agent.id,'list').then(files=>cache.set(agent.id,files)).catch(e=>{
      jobState.set(agent.id,{error:message(e),steps:[]});
    }).finally(()=>{listing.delete(agent.id);if(selected.id===agent.id)renderComputer()});
    listing.set(agent.id,p);return p;
  }
  function show(){
    renderComputer();if(!cache.has(selected.id)&&!listing.has(selected.id))refresh(selected);
  }
  async function start(agent,task,source='',opts={}){
    if(!task.trim()||jobState.get(agent.id)?.pending)return;
    if(tab==='computer'&&agent.id===selected.id)remember(agent.id);
    const job={task,pending:true,steps:[]};jobState.set(agent.id,job);
    if(!opts.chatLogged)log(agent.id,'user',task);
    if(selected.id===agent.id)renderComputer();
    try{
      let sourceIds=opts.ids||[];
      if(source.trim()){
        const f=await rpc(agent.id,'put',{name:opts.filename||'source-notes.txt',content:source});
        sourceIds=[...sourceIds,f.id];
      }
      const result=await rpc(agent.id,'run',{task,sourceIds,agentName:agent.name,instructions:agent.desc,model:state.model},step=>{
        job.steps.push(step);if(selected.id===agent.id)renderComputer();
      });
      job.steps=result.run.steps;
      log(agent.id,'agent','Created '+result.name+'. '+result.run.steps.length+' tool calls completed.',{output:result.id});
      machineDrafts.delete(agent.id);
      return result;
    }catch(e){job.error=message(e);log(agent.id,'agent','Task stopped. '+job.error)}
    finally{job.pending=false;await refresh(agent);if(selected.id===agent.id){render();if(tab==='chat')end()}}
  }
  async function open(id){
    const agent=selected;
    try{
      const file=await rpc(agent.id,'read',{id});
      if(selected.id!==agent.id)return;
      modal(file.name,'<p>'+esc(file.run?'Agent output':'Source file')+' · '+esc(mode())+'</p><pre class="filepreview">'+esc(file.content)+'</pre><div class="actions"><button id="downloadResult" class="primary">Download</button><button id="inspectResult" class="secondary">Open in agent browser</button><button id="transferResult" class="secondary">Hand to another agent</button></div>');
      $('downloadResult').onclick=()=>{const url=URL.createObjectURL(new Blob([file.content],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)};
      $('inspectResult').onclick=async()=>{
        modal('Agent browser','<p role="status">Opening '+esc(file.name)+'…</p>');
        try{
          if(backend.runtime==='linux'){
            const shot=await rpc(agent.id,'snapshot',{id});
            if(!$('modal').open)return;
            $('mbody').innerHTML='<p>Chromium on '+esc(agent.name)+'’s Linux computer</p><img alt="Chromium screenshot of the agent file" style="max-width:100%" src="data:image/png;base64,'+shot.data+'">';
          }else{
            const {documentView}=await import('./document-view.mjs');
            if(!$('modal').open)return;
            $('mbody').innerHTML='<p>'+esc(file.name)+' · Browser document view</p><iframe id="agentPage" title="Agent document" sandbox="" style="width:100%;height:45vh;border:1px solid #d7dfd2;border-radius:8px"></iframe>';
            $('agentPage').srcdoc=documentView(file);
          }
        }catch(e){$('mbody').textContent=message(e)}
      };
      $('transferResult').onclick=()=>form('Hand off a file','<label>Receiving agent<select name="agent">'+state.agents.filter(a=>a.id!==agent.id).map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')+'</select></label><label>Task<input name="task" value="Create a brief from this file" required maxlength="5000"></label>','Send and run',async v=>{
        const target=state.agents.find(a=>a.id===v.agent);
        if(jobState.get(target.id)?.pending){toast('The receiving agent is busy. Try again after its run.');return}
        closeModal();selectAgent(target.id);setComputerTab();
        await start(target,v.task,file.content,{filename:file.name});
      });
    }catch(e){toast(message(e))}
  }
  function setComputerTab(){tab='computer';render();$('flow').scrollTop=0}
  function bind(){
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.openfile){open(b.dataset.openfile);return}
      if(b.dataset.machine==='sample')start(selected,'Create an action checklist from sample meeting notes',sample,{filename:'sample-meeting.txt'});
      if(b.dataset.machine==='upload'){const input=$('computerUpload');input.dataset.agent=selected.id;input.click()}
    });
    $('computerUpload').onchange=async e=>{
      const id=e.target.dataset.agent,file=e.target.files[0];e.target.value='';
      if(!file)return;
      try{if(file.size>96000)throw new Error('Choose a text file under 96 KB.');
        await rpc(id,'put',{name:file.name,content:await file.text()});await refresh(state.agents.find(a=>a.id===id));toast('File added to the agent’s computer');
      }catch(e){toast(message(e))}
    };
  }
  return {show,bind,start,open,setComputerTab,rpc,mode};
})();
