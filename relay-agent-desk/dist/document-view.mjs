const escape=s=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
function csvRows(text){
  const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
    else if(c===','&&!quoted){row.push(cell);cell=''}
    else if(c==='\n'&&!quoted){row.push(cell);rows.push(row);row=[];cell=''}
    else cell+=c;
  }
  if(cell||row.length){row.push(cell);rows.push(row)}
  return rows;
}
export function documentView(file){
  let body;
  if(file.name.toLowerCase().endsWith('.csv')){
    body='<table>'+csvRows(file.content).slice(0,200).map((r,i)=>'<tr>'+r.map(c=>i?'<td>'+escape(c)+'</td>':'<th>'+escape(c)+'</th>').join('')+'</tr>').join('')+'</table>';
  }else{
    body=file.content.split(/\r?\n/).map(s=>s.startsWith('## ')?'<h3>'+escape(s.slice(3))+'</h3>':s.startsWith('# ')?'<h2>'+escape(s.slice(2))+'</h2>':'<div>'+escape(s)+'</div>').join('');
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+escape(file.name)+'</title><style>*{box-sizing:border-box}body{font:15px/1.55 system-ui,sans-serif;color:#243629;margin:0;padding:24px;background:#f7f8f3}article{margin:auto;max-width:940px;background:white;padding:24px;border:1px solid #d6decf;border-radius:12px;overflow:auto}h1{font-size:20px;margin:0 0 20px}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:10px;border:1px solid #dde3da}th{background:#eef3e9}div{white-space:pre-wrap;overflow-wrap:anywhere;min-height:.6em}</style></head><body><article><h1>'+escape(file.name)+'</h1>'+body+'</article></body></html>';
}
