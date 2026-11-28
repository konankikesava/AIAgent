import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {documentView} from '../dist/document-view.mjs';
const exec=promisify(execFile);
export async function snapshot(file){
  const dir=await mkdtemp(join(tmpdir(),'relay-page-'));
  try{
    const page=join(dir,'document.html'),png=join(dir,'desktop.png');
    await writeFile(page,documentView(file));
    // The container has no network or host mounts. The document is generated as inert text.
    const args=['--headless','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run',
      '--hide-scrollbars','--window-size=1000,700','--user-data-dir='+join(dir,'profile'),'--screenshot='+png,pathToFileURL(page).href];
    if(process.env.RELAY_ISOLATED_CONTAINER==='1')args.unshift('--no-sandbox');
    await exec(process.env.CHROMIUM_PATH||'chromium',args,{timeout:30000,maxBuffer:200000});
    return {mime:'image/png',data:(await readFile(png)).toString('base64')};
  }finally{await rm(dir,{force:true,recursive:true})}
}
