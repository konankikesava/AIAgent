const agentsSeed=[
 ['chief','Chief of Staff','Workspace coordination','See what your team is working on and hand off tasks.','sage',0],
 ['li','LinkedIn Inbox','Professional messages','Organize professional conversations and prepare replies.','blue',1],
 ['ig','Instagram Inbox','Social messages','Turn social messages into a concise inbox digest.','pink',2],
 ['birth','Birthday Reminder','Personal assistant','Keep track of birthdays and draft a thoughtful wish.','orange',3],
 ['fit','Fitness Coach','Movement & routines','Log a walk and review your activity.','mint',4],
 ['fin','Work Finances','Expenses & spending','Track your work expenses and review spending totals.','purple',5],
 ['analyst','Business Analyst','Research & insights','Collect observations and organize your business notes.','gold',6],
 ['marketing','Performance Marketer','Campaign planning','Keep campaign ideas, briefs and next steps together.','lavender',7],
 ['wa','WhatsApp Assistant','Chats & follow-ups','Collect follow-ups and prepare personal replies.','teal',8]
].map(([id,name,role,desc,color,shape])=>({id,name,role,desc,color,shape}));
const colors={sage:'#47745b',blue:'#4e84ad',pink:'#c66b91',orange:'#ce7145',mint:'#518b76',purple:'#8970a3',gold:'#bc9541',lavender:'#867db0',teal:'#488d93'};
const robots=[
 ['00011000','00111100','01111110','11111111','11011011','11111111','01111110','01100110'],
 ['00100100','00111100','01111110','11111111','11011011','01111110','00111100','01100110'],
 ['01000010','01100110','01111110','11111111','10111101','11111111','01111110','00100100'],
 ['00011000','00010000','01111110','11111111','11011011','11111111','01111110','01100110'],
 ['00000000','01000010','01111110','11111111','10111101','01111110','00111100','01100110'],
 ['00011000','00111100','01111110','11111111','10111101','01111110','01111110','11000011'],
 ['00010000','00111000','01111110','11111111','11011011','01111110','00111100','00100100'],
 ['01000010','00111100','01111110','11111111','11011011','11111111','01000010','11000011'],
 ['00111100','01111110','11111111','10111101','11111111','01111110','00111100','01100110']
];
const paths={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',chat:'<path d="M20 14a3 3 0 0 1-3 3H9l-5 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',sliders:'<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',settings:'<path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h5l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3z"/><circle cx="11.5" cy="12" r="3"/>',panels:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',clip:'<path d="m8 14 7-7a3 3 0 0 1 4 4L9 21a5 5 0 0 1-7-7L13 3a3.7 3.7 0 1 1 5 5l-9 9a1.5 1.5 0 0 1-2-2l8-8"/>',up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',cake:'<path d="M3 20h18M5 20V11h14v9M5 14q2 3 4 0 3 3 6 0 2 3 4 0M8 11V7m4 4V6m4 5V7m-8-3v-.5M12 3v-.5M16 4v-.5"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',pen:'<path d="m4 20 1-5L16 4l4 4L9 19zM13 7l4 4"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',branch:'<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10m1-4q8 0 10-4"/>',book:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18"/>',chip:'<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>'};
function ico(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[k]||'')+'</svg>'}
function bot(agent,size=28){const pattern=robots[agent.shape%robots.length];let rect='';pattern.forEach((row,y)=>[...row].forEach((bit,x)=>{if(bit==='1')rect+='<rect x="'+x+'" y="'+y+'" width="1" height="1"/>'}));return '<svg class="bot" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="-1 -1 10 10" fill="'+colors[agent.color]+'" shape-rendering="crispEdges">'+rect+'</svg>'}
