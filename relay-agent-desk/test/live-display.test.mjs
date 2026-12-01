import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inputArgs,displayAction} from '../runner/live-display.mjs';
test('desktop gestures are bounded and forwarded as arguments',()=>{
  assert.deepEqual(inputArgs({kind:'click',x:1023,y:719}),['mousemove','1023','719','click','1']);
  assert.throws(()=>inputArgs({kind:'click',x:1024,y:0}));
  assert.throws(()=>inputArgs({kind:'key',key:'not-a-key'}));
  assert.equal(inputArgs({kind:'text',text:'--hello'})[3],'--hello');
});
test('a process runner cannot interact with the host display',async()=>{
  if(process.env.RELAY_ISOLATED_CONTAINER!=='1'){
    await assert.rejects(displayAction('desktopFrame',{}),/Docker edition/);
  }
});
