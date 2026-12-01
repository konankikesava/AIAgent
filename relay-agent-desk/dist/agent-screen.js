const AgentScreen = (() => {
  const tools = {
    mail:['Mail','✉','Mail drafts'],phone:['Phone','▦','Contact book'],payment:['Payment','▰','Payment records'],
    apps:['Apps','▦'],instructions:['Instructions','≡'],memory:['Memory','◇'],messaging:['Messaging','◌'],
    files:['Files','▱'],tasks:['Tasks','✓'],note:['Text editor','✎'],home:['Home','⌂'],computer:['Computers','▣']
  };
  let entered=null, windowName='', liveEpoch=0, lastFrame=null;
  function profile(agent){
    state.desktops??={};
    return state.desktops[agent.id]??={instructions:'',memory:'',pins:['mail','phone','payment'],contacts:[],ledger:[],mail:{},messaging:{}};
  }
  function context(agent){
    const p=profile(agent);
    return [agent.desc,p.instructions&&'Additional instructions: '+p.instructions,p.memory&&'Saved memory: '+p.memory].filter(Boolean).join('\n');
  }
  function icon(key){
    return '<span aria-hidden="true" class="os-icon os-'+key+'">'+tools[key][1]+'</span>';
  }
  function button(action,label,cls='os-btn'){
    return '<button type="button" class="'+cls+'" data-screen="'+action+'">'+label+'</button>';
  }
  function landscape(){
    return '<div class="wallpaper" aria-hidden="true"><i class="light-orb"></i><i class="ridge r-back"></i><i class="ridge r-mid"></i><i class="ridge r-front"></i><i class="pixel-star one"></i><i class="pixel-star two"></i></div>';
  }
  function desktopIcons(mini){
    return '<div class="desk-icons">'+[['files','File System'],['home','Home']].map(([id,name])=>mini?'<span>'+icon(id)+'<small>'+name+'</small></span>':button(id,icon(id)+'<small>'+name+'</small>','desk-icon')).join('')+'</div>';
  }
  function dock(mini){
    return '<div class="os-dock">'+['files','tasks','note'].map(id=>mini?'<span>'+icon(id)+'</span>':button(id,icon(id)+'<span>'+tools[id][0]+'</span>','dock-item')).join('')+'</div>';
  }
  function fileRows(files,loading){
    return '<div class="os-section-title"><h3>Files</h3><button type="button" data-machine="upload">＋ Add file</button></div>'+
      (files.length?files.map(f=>'<button class="os-file" data-openfile="'+esc(f.id)+'">'+icon('files')+'<span>'+esc(f.name)+'</span><small>'+esc(f.run?'Output':'Input')+' · '+esc(f.bytes)+' B</small></button>').join(''):'<p class="os-empty">'+(loading?'Loading files…':'Files you add or create with this agent appear here.')+'</p>');
  }
  function landing(agent,files,loading){
    const p=profile(agent);
    return '<div class="computer-home"><div class="home-heading"><div><span class="home-kicker">PERSONAL COMPUTER</span><h1>'+esc(agent.name)+'’s computer</h1></div><span class="runtime-dot">'+esc(Computer.mode())+'</span></div><div class="home-columns"><div class="home-left">'+
      '<button class="preview-screen" data-screen="enter" aria-label="Enter desktop">'+landscape()+desktopIcons(true)+dock(true)+'<span class="enter-pill">Enter desktop <b>›</b></span></button>'+
      button('computer',icon('computer')+'View cloud and local computer','runtime-switch')+
      '<div class="pinned-apps">'+p.pins.map(id=>button(id,icon(id)+'<span>'+tools[id][0]+'</span>','pinned')).join('')+'</div></div><div class="home-right">'+
      '<div class="os-section-title"><h3>Configuration</h3></div><div class="config-list">'+['apps','instructions','memory','messaging'].map(id=>button(id,icon(id)+'<span>'+tools[id][0]+'</span><span class="config-value">'+(id==='apps'?p.pins.length+' pinned':id==='memory'&&p.memory?'Saved':id==='instructions'&&p.instructions?'Custom':'')+'</span><b>›</b>','config-row')).join('')+'</div>'+
      '<div class="home-files">'+fileRows(files,loading)+'</div>'+button('tasks','Open task runner ↗','task-shortcut')+'</div></div></div>';
  }
  function bindEditor(agent){
    const editor=$('deskText');if(!editor)return;
    const p=profile(agent);
    editor.value=p.editor||'';$('deskFilename').value=p.filename||'untitled.txt';
    editor.oninput=()=>{p.editor=editor.value;save()};
    $('deskFilename').oninput=()=>{p.filename=$('deskFilename').value;save()};
    $('deskEditor').onsubmit=async e=>{
      e.preventDefault();
      const btn=e.target.querySelector('button');btn.disabled=true;
      try{await Computer.rpc(agent.id,'put',{name:$('deskFilename').value,content:editor.value});await Computer.refresh(agent);toast('File saved to '+agent.name+'’s computer')}catch(error){toast(error.message)}finally{btn.disabled=false}
    };
  }
  function desktop(agent,files,taskHtml){
    const page=windowName;
    const windows={files:fileRows(files,false), home:'<h3>Home</h3><div class="desk-home-apps">'+['files','tasks','note',...profile(agent).pins].filter((s,i,a)=>a.indexOf(s)===i).map(id=>button(id,icon(id)+'<span>'+tools[id][0]+'</span>','home-icon')).join('')+'</div>',
      tasks:taskHtml,note:'<form id="deskEditor" class="formgrid"><label>Filename<input required id="deskFilename" maxlength="96"></label><label>Contents<textarea id="deskText" rows="8" maxlength="30000"></textarea></label><button class="primary">Save file</button></form>'};
    return '<div class="desktop-shell"><div class="desktop-bar">'+button('exit','‹ Computer','exit-desk')+'<strong>'+esc(agent.name)+'’s desktop</strong><span>'+esc(Computer.mode())+'</span></div><div class="desktop-canvas">'+landscape()+desktopIcons(false)+
      (page&&windows[page]?'<div class="desk-window"><div class="window-bar">'+icon(page)+'<strong>'+tools[page][0]+'</strong>'+button('close-window','×','close-window')+'</div><div class="window-body">'+windows[page]+'</div></div>':'')+
      dock(false)+'</div></div>';
  }
  function paint(agent,files,loading,taskHtml){
    if(entered!==agent.id){entered=null;windowName='';return landing(agent,files,loading)}
    if(windowName==='linux')return '<div class="desktop-shell"><div class="desktop-bar">'+button('exit','‹ Computer','exit-desk')+'<strong>'+esc(agent.name)+'’s Linux desktop</strong></div><p id="liveStatus" role="status">Connecting to the container display…</p><img id="liveDisplay" tabindex="0" alt="Interactive Linux display" draggable="false"><div class="live-controls"><input id="liveText" placeholder="Type into focused window"><button data-screen="type-live">Type</button><button data-screen="enter-live">Enter ↵</button></div></div>';
    return desktop(agent,files,taskHtml);
  }
  function navigate(action){
    liveEpoch++;
    if(action==='exit'){entered=null;windowName=''}
    else{entered=selected.id;windowName=action==='enter'?(Computer.mode()==='Linux container'?'linux':''):action==='close-window'?'':action}
    render();$('flow').scrollTop=0;
  }
  function configText(id){
    const a=selected,p=profile(a),name=tools[id][0];
    const hint=id==='instructions'?'How should this agent work?':'What should this agent remember?';
    form(name+' · '+a.name,'<label>'+hint+'<textarea name="value" maxlength="4000">'+esc(p[id])+'</textarea></label><p>Included in this agent’s language-model requests. Saved in this browser profile.</p>','Save '+name.toLowerCase(),v=>{p[id]=v.value.trim();save();closeModal();render();toast(name+' saved')});
  }
  function apps(){
    const a=selected,p=profile(a);
    modal('Apps · '+a.name,'<p>Choose the shortcuts on this computer.</p><form id="pinnedForm" class="formgrid">'+['mail','phone','payment','tasks','note','messaging'].map(id=>'<label class="pin-choice"><input type="checkbox" name="pin" value="'+id+'" '+(p.pins.includes(id)?'checked':'')+'>'+icon(id)+tools[id][0]+'</label>').join('')+'<button class="primary">Save apps</button></form>');
    $('pinnedForm').onsubmit=e=>{e.preventDefault();p.pins=new FormData(e.target).getAll('pin');save();closeModal();render();toast('App shortcuts saved')};
  }
  function draft(id){
    const a=selected,p=profile(a),isMail=id==='mail',d=p[id];
    modal((isMail?'Mail':'Messaging')+' · '+a.name,'<form id="channelForm" class="formgrid">'+
      (isMail?'<label>To<input type="email" name="to" required placeholder="name@example.com" value="'+esc(d.to)+'"></label><label>Subject<input name="subject" maxlength="160" value="'+esc(d.subject)+'"></label>':
      '<label>Channel<select name="channel"><option>WhatsApp</option><option '+(d.channel==='SMS'?'selected':'')+'>SMS</option></select></label><label>Phone with country code<input name="to" required type="tel" placeholder="+91…" value="'+esc(d.to)+'"></label>')+
      '<label>Message<textarea name="body" maxlength="5000" rows="6">'+esc(d.body)+'</textarea></label><p>Drafts stay with this agent. Review and send in your messaging app.</p><div class="actions"><button type="button" id="saveDraft" class="secondary">Save draft</button><button class="primary">Open '+(isMail?'mail app':'messaging app')+'</button></div></form>');
    const f=$('channelForm');
    const keep=()=>{p[id]=Object.fromEntries(new FormData(f));save();return p[id]};
    $('saveDraft').onclick=()=>{keep();closeModal();toast('Draft saved for '+a.name)};
    f.onsubmit=e=>{e.preventDefault();const v=keep(),to=v.to.trim(),number=to.replace(/[^0-9+]/g,'');
      if(!isMail&&!/^\+?\d{5,15}$/.test(number)){toast('Enter a phone number with country code');return}
      if(isMail){location.href='mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent(v.subject)+'&body='+encodeURIComponent(v.body)}
      else if(v.channel==='SMS'){location.href='sms:'+number+'?body='+encodeURIComponent(v.body)}
      else window.open('https://wa.me/'+number.replace(/^\+/,'')+'?text='+encodeURIComponent(v.body),'_blank','noopener,noreferrer');
    };
  }
  function phone(){
    const a=selected,p=profile(a);
    modal('Phone · '+a.name,'<p>Save contacts for this agent. Tap a number to open your device dialer.</p>'+
      p.contacts.map(c=>'<div class="contact-line"><strong>'+esc(c.name)+'</strong><a href="tel:'+esc(c.number)+'">'+esc(c.number)+'</a></div>').join('')+
      '<form class="formgrid" id="newNumber"><label>Contact name<input name="name" required maxlength="70"></label><label>Phone number<input type="tel" name="number" required maxlength="24" placeholder="+91…"></label><button class="primary">Save contact</button></form>');
    $('newNumber').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim(),number=f.get('number').replace(/[ ()-]/g,'');if(!name||!/^\+?\d{5,15}$/.test(number)){toast('Enter a name and valid phone number');return}p.contacts.push({name,number});save();phone()};
  }
  function payments(){
    const a=selected,p=profile(a);
    modal('Payment records · '+a.name,'<p>Track amounts recorded for this agent. Adding an entry only updates its ledger.</p>'+
      '<strong>Total recorded · '+esc(rupees(p.ledger.reduce((s,x)=>s+x.paise,0)/100))+'</strong>'+
      p.ledger.slice().reverse().map(x=>'<div class="contact-line"><span>'+esc(x.description)+'</span><strong>'+esc(rupees(x.paise/100))+'</strong></div>').join('')+
      '<form class="formgrid" id="addPayment"><label>Description<input name="label" maxlength="100" required></label><label>Amount in INR<input type="number" name="amount" min=".01" max="99999999" step=".01" required></label><button class="primary">Record amount</button></form>');
    $('addPayment').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),label=f.get('label').trim();if(!label)return;p.ledger.push({description:label,paise:Math.round(Number(f.get('amount'))*100),at:stamp()});save();payments()};
  }
  function computers(){
    const linux=Computer.mode()==='Linux container',remote=!['localhost','127.0.0.1'].includes(location.hostname);
    modal('Cloud and local computers','<div class="panel"><h3>Current computer</h3><p>'+esc(selected.name)+' · '+esc(Computer.mode())+'</p><button class="primary" id="enterCurrent">Enter desktop</button></div><div class="panel"><h3>'+ (linux?'Browser workspace':'Local Linux desktop')+'</h3><p>'+(linux?'The hosted edition keeps separate files in your browser.':'Run the Docker edition on your own computer for an interactive Linux screen and a persistent disk per agent.')+'</p><div class="actions">'+(!linux?'<a class="secondary" target="_blank" rel="noopener" href="https://github.com/konankikesava/AIAgent/tree/relay-agent-computers/relay-agent-desk">Local setup guide ↗</a>':'')+(remote?'<a class="secondary" target="_blank" rel="noopener" href="http://127.0.0.1:4317/">Open local runner ↗</a>':'')+'</div>'+(remote?'<p>The local link opens a runner already started on this device.</p>':'')+'</div>');
    $('enterCurrent').onclick=()=>{closeModal();navigate('enter')};
  }
  function handle(action){
    if(['enter','exit','files','home','note','tasks','close-window'].includes(action)){navigate(action);return}
    if(action==='instructions'||action==='memory')configText(action);
    if(action==='apps')apps();
    if(action==='computer')computers();
    if(action==='phone')phone();
    if(action==='payment')payments();
    if(action==='mail'||action==='messaging')draft(action);
  }
  function bind(){
    document.addEventListener('click',e=>{const b=e.target.closest('[data-screen]');if(b)handle(b.dataset.screen)});
  }
  function activate(agent){
    bindEditor(agent);
    const img=$('liveDisplay');if(!img)return;
    const epoch=++liveEpoch;
    const current=()=>epoch===liveEpoch&&selected.id===agent.id&&img.isConnected&&tab==='computer';
    const call=(op,args)=>Computer.rpc(agent.id,op,args);
    const frame=async()=>{
      if(!current())return;
      try{
        const data=await call('desktopFrame',{});if(!current())return;
        img.src='data:image/jpeg;base64,'+data.data;lastFrame={width:data.width,height:data.height};
        $('liveStatus').textContent='Live · tap to click, double-tap to open';
        setTimeout(frame,900);
      }catch(e){if(current())$('liveStatus').textContent=e.message+' Exit and reopen the desktop to retry.'}
    };
    let pending=Promise.resolve();
    const input=args=>{pending=pending.then(async()=>{if(current())await call('desktopInput',args)}).catch(e=>{if(current())toast(e.message)})};
    img.onclick=e=>{if(!lastFrame)return;const r=img.getBoundingClientRect();const x=Math.max(0,Math.min(lastFrame.width-1,Math.floor((e.clientX-r.left)*lastFrame.width/r.width))),y=Math.max(0,Math.min(lastFrame.height-1,Math.floor((e.clientY-r.top)*lastFrame.height/r.height)));input({kind:'click',x,y});img.focus()};
    img.onkeydown=e=>{const keys={Enter:'Return',Backspace:'BackSpace',Tab:'Tab',Escape:'Escape',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right'};if(keys[e.key]){e.preventDefault();input({kind:'key',key:keys[e.key]})}else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();input({kind:'text',text:e.key})}};
    $('computer').querySelector('[data-screen="type-live"]').onclick=()=>{const f=$('liveText');if(f.value){input({kind:'text',text:f.value});f.value=''}};
    $('computer').querySelector('[data-screen="enter-live"]').onclick=()=>input({kind:'key',key:'Return'});
    frame();
  }
  return {paint,activate,bind,context,profile};
})();
