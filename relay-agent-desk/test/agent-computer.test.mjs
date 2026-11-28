import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {executeTask,fileRecord,demo} from '../dist/computer-core.mjs';
import {filesystem} from '../runner/disk.mjs';
import {documentView} from '../dist/document-view.mjs';

test('a model can read one selected file, then write an actual output',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-model-'));
  try{
    const disk=filesystem(dir),source=fileRecord('meeting.txt',demo);
    await disk.put(source);
    let turns=0;
    const model=async messages=>{
      turns++;
      if(turns===1)return JSON.stringify({tool:'read_file',id:source.id});
      assert.match(messages.at(-1).content,/Maya/);
      return JSON.stringify({tool:'write_file',name:'handoff.md',content:'Maya owns the accessibility review.'});
    };
    const args={task:'Who owns the accessibility review?',agentName:'Analyst',sourceIds:[source.id]};
    const out=await executeTask(args,disk,model);
    assert.equal(turns,2);
    assert.equal((await disk.read(out.id)).content,'Maya owns the accessibility review.');
    assert.deepEqual(out.run.steps.map(s=>s.tool),['list_files','read_file','write_file']);
    await assert.rejects(executeTask(args,disk,async()=>JSON.stringify({tool:'read_file',id:crypto.randomUUID()})),/outside/);
  }finally{await rm(dir,{recursive:true,force:true})}
});

test('local agent processes run tasks, persist outputs and separate workspaces',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-http-'));
  const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(r=>probe.close(r));
  const origin='http://127.0.0.1:'+port;
  const server=spawn(process.execPath,['runner/server.mjs','--process'],{env:{...process.env,PORT:String(port),RELAY_DATA:dir}});
  const request=async(agent,op,args={})=>{
    const r=await fetch(origin+'/api/computer',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({agent,op,args})});
    const data=await r.json();if(!r.ok)throw new Error(data.error);return data.result;
  };
  try{
    await once(server.stdout,'data');
    assert.equal((await(await fetch(origin+'/api/capabilities')).json()).runtime,'process');
    const file=await request('analyst','put',{name:'notes.txt',content:demo});
    const out=await request('analyst','run',{task:'Extract action items',sourceIds:[file.id]});
    assert.equal(out.name,'action-items.csv');
    const saved=await request('analyst','read',{id:out.id});
    assert.match(saved.content,/Maya/);assert.match(saved.content,/Ravi/);
    const listed=await request('analyst','list');
    assert.equal(listed.length,2);assert.equal(listed[0].run.steps.at(-1).tool,'write_file');
    assert.deepEqual(await request('finance','list'),[]);
    await assert.rejects(request('finance','read',{id:file.id}));
    await assert.rejects(request('../','list'));
    await assert.rejects(request('analyst','put',{name:'../outside',content:'x'}));
    const handed=await request('finance','put',{name:out.name,content:saved.content});
    const second=await request('finance','run',{task:'Create a brief',sourceIds:[handed.id]});
    assert.match((await request('finance','read',{id:second.id})).content,/Maya/);
  }finally{
    const stopped=once(server,'exit');server.kill();await stopped;
    await rm(dir,{recursive:true,force:true});
  }
});

test('document view escapes source markup and preserves quoted CSV cells',()=>{
  const html=documentView({name:'report.csv',content:'Name,Note\n"A, B","<script>1</script>"'});
  assert.match(html,/<td>A, B<\/td>/);
  assert.match(html,/&lt;script&gt;1/);
  assert.doesNotMatch(html,/<script>/);
});
