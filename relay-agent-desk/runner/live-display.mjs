import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
export const width=1024,height=720;
const keys=new Set(['Return','Escape','BackSpace','Tab','Up','Down','Left','Right']);
export function inputArgs(event={}){
  if(event.kind==='click' && Number.isInteger(event.x) && Number.isInteger(event.y) &&
     event.x>=0 && event.x<width && event.y>=0 && event.y<height){
    return ['mousemove',String(event.x),String(event.y),'click','1'];
  }
  if(event.kind==='text' && typeof event.text==='string' && event.text.length>0 && event.text.length<=2000 && !event.text.includes('\0')){
    return ['type','--clearmodifiers','--',event.text];
  }
  if(event.kind==='key' && keys.has(event.key))return ['key','--clearmodifiers',event.key];
  throw new Error('Unsupported desktop input.');
}
export async function displayAction(op,args){
  if(process.env.RELAY_ISOLATED_CONTAINER!=='1')throw new Error('Live display requires the Docker edition.');
  const env={...process.env,DISPLAY:':99'};
  if(op==='desktopInput'){
    await exec('xdotool',inputArgs(args),{env,timeout:8000});
    return {ok:true};
  }
  if(op!=='desktopFrame')throw new Error('Unsupported desktop operation.');
  const {stdout}=await exec('import',['-display',':99','-window','root','-quality','62','jpeg:-'],{env,encoding:'buffer',timeout:8000,maxBuffer:3000000});
  return {width,height,data:stdout.toString('base64')};
}
