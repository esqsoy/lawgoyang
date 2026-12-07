'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {cards,opinions,articles,apps,sources,citations}=BOOK, all=Object.values(cards);
const starter=['2000다62476#1','91다37553#마','2012다73158#1','92다4796#1','2023다240299#1'];
const chapters=['소멸시효','보증과 구상','법정지상권','시효이익의 포기','판례의 변경'];
const roles=['사실관계','주장','쟁점','조문','법리','적용','주문'];
const colors=[['#e7f1f9','#235978'],['#f4ebfc','#754489'],['#fff3d4','#8c5912'],['#fbe6da','#943f21'],['#e0f2e9','#136352'],['#eaeafa','#49498d'],['#fae4e7','#8e3045']];
const exams={법:'법무사',원:'법원행정고시',입:'입법고시',변:'변호사시험',리:'변리사'};
const prefix='lawgoyang-reading-v1-',memory=new Map();
let mode='read',id=starter[0],timer,selected=new Set(),task='rule',queue=[],position=-1,storeOK=true;
function say(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function get(k){try{return memory.get(k)??localStorage.getItem(prefix+k)??''}catch{return memory.get(k)||''}}
function put(k,v){memory.set(k,v);try{localStorage.setItem(prefix+k,v)}catch{storeOK=false;say('브라우저에서 저장을 막았어. 창을 닫기 전에 답안을 복사해 줘.')}}
const groupCards=c=>c.case.no==='2012다73158'?[c,...all.filter(x=>x.case.no===c.case.no&&x!==c)]:[c];
const fingerprint=s=>{let h=2166136261;for(const x of s)h=Math.imul(h^x.codePointAt(0),16777619);return (h>>>0).toString(36)};
const retryTasks=c=>{try{const a=JSON.parse(get('review-'+c.id)||'[]');return Array.isArray(a)?a:[]}catch{return []}};
const number=c=>c.case.no, date=s=>s.replaceAll('-','. ')+'.', lawDate=s=>s.slice(0,4)+'. '+s.slice(4,6)+'. '+s.slice(6)+'.';
const source=(n,txt,serial=sources[n])=>serial?`<a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=${encodeURIComponent(serial)}" target="_blank" rel="noopener">${esc(txt)}</a>`:esc(txt)+' · 원문 미확보';
const button=(key,label)=>`<button data-card="${esc(key)}">${esc(label)}</button>`;
const title=c=>opinions[number(c)]?.title||c.rule_parts[0].part;
const chapter=c=>starter.includes(c.id)?chapters[starter.indexOf(c.id)]:c.slots[0]?.[0]||'판결 읽기';
const groupName=g=>{const [ex,y,s,q,part]=g.split('-');return `${y}년 ${ex} ${s} 제${q}문 ${part==='전체'?'전체':'('+part+')'}`};
const examName=a=>`${a.year}년 ${exams[a.exam]} ${a.subject} 제${a.q}문 ${a.sub?'('+a.sub+')':''}`;
const listed=all.filter(c=>c.slots.some(s=>s[0]==='소멸시효항변'));
const filters={'대표 판결':c=>starter.includes(c.id),'전체 카드':()=>true,'소멸시효 항변':c=>listed.includes(c),'보증 관련 문언':c=>c.rule.includes('보증'),'법정지상권':c=>c.slots.some(s=>s[0].includes('법정지상권')),'원문 직접 인용':c=>citations.some(e=>e.card===c.id),'판례 변경':c=>!c.status.current||c.id==='2023다240299#1','기출 판단 대조':c=>apps.some(a=>a.card===c.id),'책갈피':c=>get('mark-'+c.id)==='1','다시 쓰기':c=>retryTasks(c).length>0,'검토가 남은 카드':c=>!!c.open.length||c.confidence!=='확실'};
for(const label of new Set(all.flatMap(c=>c.slots.map(s=>s[0]))))if(!['소멸시효항변','건물철거-법정지상권항변'].includes(label))filters[label]=c=>c.slots.some(s=>s[0]===label);
const normalize=s=>s.normalize('NFC').toLowerCase().replace(/\s/g,'');
const searchText=new Map(all.map(c=>[c.id,normalize([c.id,c.rule,c.cue,...c.facts,...c.articles,...c.asked.map(examName),...apps.filter(a=>a.card===c.id).map(a=>groupName(a.group)+a.label),...c.rule_parts.map(p=>p.quote),title(c)].join(' '))]));
function results(){
 const term=normalize($('query').value),f=$('filter').value;
 const collection=f==='대표 판결'?starter.map(k=>cards[k]):all;
 const matches=collection.filter(c=>filters[f](c)&&searchText.get(c.id).includes(term));
 queue=matches.map(c=>c.id);$('count').textContent=matches.length+'장';
 $('hits').innerHTML=matches.map(c=>button(c.id,c.rule_parts[0].part).replace('>','><small>'+esc(c.id.replace('#',' · 판시 '))+'　'+esc(chapter(c))+(get('mark-'+c.id)==='1'?' · 책갈피':'')+'</small>')).join('')||'<p>해당하는 카드가 없어. 다른 범위나 검색어를 골라 봐.</p>';
 $('library').scrollTop=0
}
function browse(f='전체 카드'){$('filter').value=f;$('query').value='';results();$('library').showModal();$('query').focus()}
$('filter').innerHTML=Object.keys(filters).map(f=>`<option>${esc(f)}</option>`).join('');
$('contents').onclick=$('browse').onclick=()=>browse();$('close').onclick=()=>$('library').close();$('query').oninput=$('filter').onchange=results;
function progress(){
 $('save').setAttribute('aria-pressed',String(get('mark-'+id)==='1'));
 const n=all.filter(c=>get('attempt-'+c.id)).length;
 $('progress').innerHTML=`<b>작성한 카드 ${n} / ${all.length}</b><br><button data-list="책갈피">책갈피 ${all.filter(filters['책갈피']).length}</button>　<button data-list="다시 쓰기">다시 쓰기 ${all.filter(filters['다시 쓰기']).length}</button>`;
}
$('save').onclick=()=>{const on=get('mark-'+id)!=='1';put('mark-'+id,on?'1':'0');progress();say(on?'책갈피에 담았어.':'책갈피를 뺐어.')};
function font(){document.documentElement.style.setProperty('--size',['1.16rem','1.32rem','1.5rem'][+get('font')||0]||'1.16rem')}
$('font').onclick=()=>{put('font',String(((+get('font')||0)+1)%3));font()};font();
function diagram(n){
 const data={
 '2000다62476':['아내와 세 자녀가 물려받은 두 채무',['망인이 빌린 돈','상속인들이 주채무자'],['다른 세 사람이 빌린 돈','상속인들은 연대보증인']],
 '91다37553':['보증인 한 사람과 신용보증기금',['실제로 갚은 돈','얼마가 남았는가'],['기금이 면제한 돈','누구에게 효력이 미치는가']],
 '2012다73158':['피고가 경매로 취득한 건물',['제1 토지 · 80㎡','근저당권 실행으로 토지 매각'],['제2 토지 · 11㎡','건물만 강제경매로 매각']]
 }[n];if(!data)return '';
 return `<div class="diagram"><b>${data[0]}</b><div class="fork">${data.slice(1).map(([t,s])=>`<div><strong>${t}</strong><span>${s}</span></div>`).join('')}</div></div>`
}
function prose(rows,n){
 const labels=roles.filter(k=>rows.some(r=>r[0]===k));
 const style=k=>`--tone:${colors[roles.indexOf(k)][0]};--stripe:${colors[roles.indexOf(k)][1]}`;
 const notes=opinions[n]?.noteAt||[];
 const first=rows.findIndex(r=>r[0]!=='사실관계');
 return `<fieldset id="layers" aria-label="본문에서 강조할 부분"><label><input type="checkbox" id="every">전체</label>${labels.map(k=>`<label style="${style(k)}"><input type="checkbox" value="${k}" ${selected.has(k)?'checked':''}>${k}</label>`).join('')}</fieldset>`+
 rows.map(([k,s],i)=>`${i===first?diagram(n):''}<div class="prose"><p data-role="${k}" style="${style(k)}">${esc(s)}${notes.map((at,j)=>at===i?`<sup id="ref-${j}"><a href="#note-${j}" aria-label="각주 ${j+1}">${j+1}</a></sup>`:'').join('')}</p></div>`).join('')
}
function emphasize(){
 const opts=[...document.querySelectorAll('#layers input:not(#every)')];if(!opts.length)return;
 const on=opts.filter(o=>o.checked);$('every').checked=on.length===opts.length;$('every').indeterminate=on.length>0&&on.length<opts.length;
 opts.forEach(o=>o.parentNode.classList.toggle('checked',o.checked));
 document.querySelectorAll('[data-role]').forEach(p=>p.classList.toggle('active',selected.has(p.dataset.role)))
}
function warning(c){
 const d=c.status;let s='';
 if(!d.current){const later=cards[d.overruled_by];s=`<div class="notice"><strong>판례 변경 · 당시 판단</strong><p>${esc(d.scope)}</p><h3>${source(number(later),date(later.case.date)+' '+number(later))}의 문장</h3><p>${esc(later.rule)}</p><div class="related">${button(later.id,'변경 판결 읽기')}</div></div>`}
 if(c.confidence!=='확실')s+='<div class="notice">추가 확인이 필요한 카드야. 원문과 검토 기록을 먼저 확인해 줘.</div>';
 return s
}
function article(label){
 const a=articles[label];return `<section class="unit"><h3>${esc(label)} · ${esc(a.title)}</h3><a class="caption" target="_blank" rel="noopener" href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${a.mst}&amp;efYd=${a.ef}">${lawDate(a.ef)} 시행본</a><p class="law">${esc(a.text)}</p></section>`
}
function discharge(o){
 const d=o?.discharge;if(!d)return '';
 return '<h2>면제의 효력 · 답안에 쓸 문장</h2><div class="standard">'+esc(d.answer)+'</div><p>'+esc(d.pivot)+'</p><h3>판결 이유의 원문</h3>'+d.quotes.map(([,q,t])=>'<blockquote class="source">'+esc(q).replace(esc(t),'<mark>'+esc(t)+'</mark>')+'</blockquote>').join('')
}
function standard(c){
 return `<h2>${c.status.current?'답안에 쓸 문장':'당시 판례의 문장'} </h2>${number(c)==='91다37553'?'<p>판시 마 · 구상권의 시효에 한정한 문장이야. 앞서 읽은 면제의 효과와 구별해.</p>':''}<div class="standard">${esc(c.rule)}</div><p class="caption">카드 ${esc(c.id)} · 답안용으로 다듬은 문장</p>`
}
function precedents(c){
 let s='';
 for(const e of citations.filter(x=>x.card===c.id)){
  const mark=t=>esc(t).replace(esc(e.shared),'<mark>'+esc(e.shared)+'</mark>');
  s+=`<section class="unit"><h3>${esc(e.role)}</h3>${source(e.source,lawDate(e.date)+' '+e.source,e.serial)}<blockquote class="source">${mark(e.source_text)}</blockquote><small>이 판결에서 이어 쓴 대목 · ${esc(e.link)}</small><blockquote class="source">${mark(e.target_text)}</blockquote></section>`
 }
 if(s)s='<h2>앞선 판결에서 가져온 말</h2><p>두 판결에서 같은 표현을 표시했어. 앞뒤에 붙은 조건도 함께 읽어 봐.</p>'+s;
 if(c.same_rule.length)s+='<h3>같은 법리를 찾아볼 판결</h3><p class="caption">카드에서 따로 대조한 목록이야. 판결문이 직접 인용한 목록과는 다를 수 있어.</p><div class="related">'+c.same_rule.map(ref=>{
 const n=ref.split('[')[0],peers=all.filter(t=>number(t)===n&&(!ref.includes('[')||ref===n+'['+t.id.split('#')[1]+']'));
 return peers.length===1?button(peers[0].id,ref):source(n,ref)
 }).join(' ')+'</div>';
 return s
}
function examsFor(c){
 const ax=apps.filter(a=>a.card===c.id);
 let s=ax.length?'<h2>기출에서 어디까지 쓸 수 있을까</h2><p class="caption">같은 문장이 등장해도 판단마다 쓰임이 달라. 같은 배점에 묶인 판단은 함께 읽어 봐.</p>':'';
 for(const g of new Set(ax.map(a=>a.group))){
 s+=`<h3>${esc(groupName(g))}</h3>`;
 for(const a of ax.filter(a=>a.group===g)){
 const year=g.split('-')[1];
 s+=`<div class="unit"><strong>${esc(a.label)}</strong><p><span class="pill">${a.status}${a.period>year?' · 후행판결 대조':a.period===year?' · 같은 해 선고':''}</span>${esc(a.reason)}</p></div>`
 }}
 if(c.asked.length)s+='<h2>다시 출제된 장면</h2><p class="caption">기존 카드에서 대조한 설문별 차이야. 같은 쟁점도 설문마다 따로 실었어.</p>'+c.asked.map(a=>`<div class="unit"><h3>${esc(examName(a))}</h3><p>${esc(a.diff)}</p></div>`).join('');
 return s
}
function readPage(c){
 const n=number(c),o=opinions[n];
 const rows=o?o.paragraphs:[...c.facts.map(t=>['사실관계',t]),['법리',c.rule],['적용',c.result]];
 let html=prose(rows,n);
 if(o){
 html+='<h2>판결을 읽는 각주</h2><ol class="notes">'+o.notes.map((s,i)=>`<li id="note-${i}">${esc(s)}${n==='2000다62476'&&i===2?' '+source('2002스54','결정문','67865'):''} <a href="#ref-${i}" aria-label="본문 각주 ${i+1}로 돌아가기">본문</a></li>`).join('')+'</ol>';
 html+='<h2>날짜별로 다시 보기</h2><ul class="timeline">'+o.timeline.map(([d,t])=>`<li><b>${esc(d)}</b>${esc(t)}</li>`).join('')+'</ul>';
 }
 if(c.not_decided)html+=`<p class="notice">판단하지 않은 부분 · ${esc(c.not_decided)}</p>`;
 const bundle=groupCards(c);
 html+=discharge(o)+bundle.map(standard).join('')+(o&&!o.discharge?`<p>${esc(o.pivot)}</p>`:'');
 html+='<h2>판결 이유의 원문</h2>'+bundle.flatMap(t=>t.rule_parts).map(p=>`<h3>${esc(p.part)}</h3><blockquote class="source">${esc(p.quote)}</blockquote>`).join('');
 html+=bundle.map(precedents).join('');
 const changed=all.filter(t=>t.status.overruled_by===c.id);
 if(changed.length)html+='<h2>변경 전 판결과 대조하기</h2>'+changed.map(t=>`<div class="unit">${source(number(t),number(t))}<blockquote class="source">${esc(t.rule)}</blockquote><p>${esc(t.status.scope)}</p></div>`).join('');
 html+=bundle.map(examsFor).join('');
 if(bundle.some(t=>t.slots.length))html+='<h2>소송에서 판단할 자리</h2>'+bundle.flatMap(t=>t.slots).map(([f,e,s])=>`<div class="unit"><b>${esc(f)}</b><p>${esc(e)}</p><small>이 사건에서의 처리 · ${esc(s)}</small></div>`).join('');
 html+='<h2>함께 읽을 조문</h2><p class="caption">아래는 각 조문에 표시된 시행일의 문언이야. 사건 당시 적용법은 판결 이유와 해당 부칙을 기준으로 확인해.</p>'+[...new Set(bundle.flatMap(t=>t.articles))].map(article).join('');
 if(c.open.length)html+='<h3>검토가 남은 근거</h3>'+c.open.map(t=>`<p>${esc(t).replace('same_rule','관련 판결')}</p>`).join('');
 return html
}
function practice(c){
 const o=opinions[number(c)],writing=mode==='write',bundle=groupCards(c);
 const tasks=writing?[{name:'사건 답안',key:'answer'}]:[
 ...(o?.discharge?[{name:'면제의 효력',target:o.discharge.answer,key:'discharge',pivot:o.discharge.pivot},
 ...o.discharge.quotes.map(([,quote],j)=>({name:'면제 원문 '+(j+1),target:quote,key:'quote-'+fingerprint(quote)}))]:[]),
 ...bundle.map(t=>({name:o?.discharge?'구상권의 시효':!t.status.current?'변경 전 문언':bundle.length===1?'답안 문장':'답안 문장 · 판시 '+t.id.split('#')[1],target:t.rule,key:t.id+'-rule',pivot:o?.memoryPivot?.[t.id]})),
 ...bundle.flatMap(t=>t.rule_parts).map((p,i)=>({name:'판결 원문 '+(i+1),target:p.quote,key:'quote-'+fingerprint(p.quote),hint:p.part})),
 ...[...new Set(bundle.flatMap(t=>t.articles))].map(a=>({name:a,target:articles[a].text,key:'law-'+a+'-'+articles[a].ef,hint:articles[a].title+' · '+lawDate(articles[a].ef)+' 시행본'}))];
 const options=tasks.map(t=>t.name);
 const facts=o?o.paragraphs.filter(([k])=>['사실관계','주장','쟁점'].includes(k)).map(x=>x[1]).concat(o.writingFacts||[]):c.facts;
 const question=writing?(o?.prompt||'이 사건의 결정적인 사실과 적용 법리를 밝혀 판단 이유와 결론을 쓰시오.'):'선택한 문장을 처음부터 끝까지 써 봐.';
 const targets=tasks.map(t=>t.target);
 $('page').innerHTML=`<h2>${esc(question)}</h2>${writing?'<div class="prose">'+facts.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'<div id="tasks" class="choice">'+options.map((a,i)=>'<button data-index="'+i+'">'+esc(a)+'</button>').join('')+'</div>'}
 <label for="draft" id="taskname"></label><textarea id="draft" rows="7" spellcheck="false" placeholder="이곳에 직접 써 보세요."></textarea>
 <div class="row"><small id="saved">이 브라우저에 자동 저장돼. 기기 간 기록 이동 시 작성 내용도 포함돼.</small><button class="primary" id="compare">${writing?'판결과 대조':'원문과 대조'}</button></div><div id="answer"></div>`;
 let ix=0;
 function load(i){
 ix=i;task=mode+'-'+tasks[i].key;const key='draft-'+c.id+'-'+task;
 document.querySelectorAll('#tasks button').forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',String(i===j))});
 $('taskname').textContent=options[i]+(tasks[i].hint?' · '+tasks[i].hint:'')+(retryTasks(c).includes(task)?' · 다시 쓰기':'');$('draft').value=get(key);$('answer').innerHTML='';
 $('draft').oninput=()=>{put(key,$('draft').value);$('saved').textContent=storeOK?'이 기기에 저장했어. 기록 파일에 작성 내용도 포함돼.':'창을 닫기 전에 답안을 복사해 줘.';$('answer').innerHTML=''};
 }
 if(!writing)$('tasks').onclick=e=>{if(e.target.matches('button'))load(+e.target.dataset.index)};
 load(Math.max(0,tasks.findIndex(t=>retryTasks(c).includes(mode+'-'+t.key))));
 $('compare').onclick=()=>{
 const text=$('draft').value.trim();if(!text){say('먼저 기억나는 내용을 적어 봐.');$('draft').focus();return}
 const target=targets[ix],key='last-'+c.id+'-'+task,at=Date.now(),prior=Number(get(key));
 let diff='';
 if(!writing){
 const tidy=t=>t.normalize('NFC').replace(/\s+/g,'');
 const exact=tidy(text)===tidy(target);
 let k=0,cut=0;while(k<tidy(target).length&&tidy(text)[k]===tidy(target)[k])k++;
 while(cut<target.length&&tidy(target.slice(0,cut)).length<k)cut++;
 diff=`<h2>${exact?'띄어쓰기를 제외하고 일치해.':'처음 달라진 곳을 확인해 봐.'}</h2><p class="standard answer">${esc(target.slice(0,cut))}${exact?'':'<mark>'+esc(target.slice(cut,cut+12)||'〔문장 끝〕')+'</mark>'}${esc(target.slice(exact?cut:cut+12))}</p><p class="caption">문자만 대조했어. 표현 차이가 법적 의미까지 바꾸는지는 따로 살펴봐.</p>`
 }else{
 diff='<h2>판결 이유와 대조하기</h2><div class="prose">'+(o?o.paragraphs.filter(([k])=>['조문','법리','적용','주문'].includes(k)).map(([k,t])=>`<p><span class="pill">${k}</span>${esc(t)}</p>`).join(''):'<p>'+esc(c.result)+'</p>')+'</div>'+discharge(o)+bundle.map(standard).join('')
 }
 put('attempt-'+c.id,String(at));put(key,String(at));
 put('attempt-log-'+c.id+'-'+task+'-'+at,writing?'작성':(prior&&at-prior>=86400000?'하루 이상 경과 · ':'')+(text.normalize('NFC').replace(/\s/g,'')===target.normalize('NFC').replace(/\s/g,'')?'문언 일치':'문언 차이'));progress();
 const criteria=writing?(o?.check||['쟁점을 빠뜨리지 않았는가?','근거와 예외를 정확히 썼는가?','이 사건의 사실을 요건에 대입했는가?','결론과 그 범위를 밝혔는가?']):[tasks[ix].pivot||'주체와 요건, 예외와 효과가 달라지지 않았는가?'];
 $('answer').innerHTML=diff+warning(c)+`<h3>스스로 확인하기</h3><div class="checklist">${criteria.map(t=>`<label class="tick"><input type="checkbox">${esc(t)}</label>`).join('')}</div>${prior?'<p class="caption">'+(at-prior>=86400000?'하루 이상 지난 뒤 재대조 · ':'직전 대조 · ')+esc(new Date(prior).toLocaleString('ko-KR'))+'</p>':''}<div class="choice"><button id="retry">다시 쓰기에 담기</button><button id="done">검토 마침</button></div><p id="verdict" role="status"></p>`;
 for(const name of ['retry','done'])$(name).onclick=()=>{
 const pending=new Set(retryTasks(c));if(name==='retry')pending.add(task);else pending.delete(task);
 put('review-'+c.id,JSON.stringify([...pending]));
 put('history-'+c.id+'-'+task+'-'+at,name);progress();$('verdict').textContent=name==='retry'?'다시 쓰기에 담았어.':'이번 검토를 마쳤어.'};
 $('answer').scrollIntoView({block:'start'});
 }
}
const groups=[...new Set(apps.map(a=>a.group))].sort((a,b)=>a.split('-')[1].localeCompare(b.split('-')[1])||a.localeCompare(b,'ko'));
let chosen='';
function exerciseGroup(c){
 const g=chosen||apps.find(a=>a.card===c.id)?.group||groups[0];
 const rows=apps.filter(a=>a.group===g).sort((a,b)=>parseInt(a.label)-parseInt(b.label));
 const questions=[...new Map(rows.map(a=>[a.key,a])).values()];
 $('intro').innerHTML='<div class="tagline">기출에서 다시 만난 판결</div><h1>어떤 근거를 쓸까</h1><p class="lead">한 배점 안에서 함께 물은 판단 중 카드와 대조한 부분이야. 각 판단에 필요한 근거와 한계를 한 줄씩 적어 봐.</p>';
 $('page').innerHTML=`<div class="row"><select id="groups" aria-label="기출 배점 묶음">${groups.map(x=>`<option value="${esc(x)}" ${g===x?'selected':''}>${esc(groupName(x))}</option>`).join('')}</select></div><p class="caption examNote">설문 전체나 공식 채점표가 아닌 판단 연습이야. 앞 번호는 원장에 기록한 판단 순서야.</p><div id="paper">${questions.map((a,i)=>`<div class="unit"><label for="q${i}"><b>${esc(a.label)}</b></label><textarea id="q${i}" rows="3" placeholder="누구의 어떤 권리가 문제일까?"></textarea><div id="model${i}"></div></div>`).join('')}</div><div class="row"><small>작성한 내용은 이 브라우저에 저장돼.</small><button class="primary" id="examCheck">판단별 근거 대조</button></div>`;
 $('groups').onchange=()=>{chosen=$('groups').value;exerciseGroup(c)};
 questions.forEach((a,i)=>{const el=$('q'+i),key='exam-'+a.group+'-'+a.key;el.value=get(key);el.oninput=()=>put(key,el.value)});
 $('examCheck').onclick=()=>{
 questions.forEach((a,i)=>{
 $('model'+i).innerHTML=rows.filter(x=>x.key===a.key).map(x=>`<div class="standard"><span class="pill">${x.status}${x.period>g.split('-')[1]?' · 후행판결':x.period===g.split('-')[1]?' · 같은 해 선고':''}</span>${esc(x.reason)}<div class="related">${button(x.card,x.card.split('#')[0]+' 판결 읽기')}</div></div>`).join('')
 });
 $('paper').scrollIntoView({block:'start'})
 };
 const pos=groups.indexOf(g);
 $('next').innerHTML=[pos-1,pos+1].filter(i=>groups[i]).map(i=>`<button data-group="${esc(groups[i])}">${i<pos?'이전 묶음':'다음 묶음'} · ${esc(groupName(groups[i]))}</button>`).join('');
}
let sequence=starter.slice();
function render(){
 const c=cards[id],n=number(c),o=opinions[n];
 document.title=title(c)+' · 법학고양';
 $('chapters').innerHTML=starter.map((key,i)=>`<button data-card="${key}" class="${id===key?'on':''}"><strong>${chapters[i]}</strong><span>${esc(number(cards[key]))}</span></button>`).join('');
 $('intro').innerHTML=`<div class="tagline"><span>${esc(c.case.court)} ${date(c.case.date)} ${esc(n)}${c.case.en_banc?' 전원합의체':''}</span>${source(n,'판결 전문')}</div><h1>${esc(mode==='read'?title(c):chapter(c))}</h1><p class="lead">${esc(mode==='read'?(o?.lead||c.cue):mode==='write'?'판결의 사실관계를 읽고, 쟁점에 대한 판단을 직접 써 봐.':c.cue)}</p>${mode==='read'?warning(c):!c.status.current?'<p class="notice">변경 전 판례를 당시 기준으로 재현하는 연습이야. 대조할 때 변경된 법리도 함께 확인해.</p>':c.confidence!=='확실'?'<p class="notice">추가 확인이 필요한 카드야.</p>':''}`;
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('on',mode===b.dataset.mode);b.setAttribute('aria-pressed',String(mode===b.dataset.mode))});
 if(mode==='exam'){exerciseGroup(c);return}
 if(mode==='read'){$('page').innerHTML=readPage(c);emphasize()}else practice(c);
 const siblings=all.filter(t=>number(t)===n&&t.id!==id);
 position=sequence.indexOf(id);
 const next=position>=0?sequence[position+1]:null,previous=position>0?sequence[position-1]:null;
 $('next').innerHTML=(previous?button(previous,'이전 판시'):'<button data-list="전체 카드">판례 찾기</button>')+
 (next?button(next,'다음 · '+number(cards[next])):'<button data-list="소멸시효 항변">소멸시효 목록</button>');
 if(siblings.length&&mode==='read'&&!o)$('page').insertAdjacentHTML('beforeend','<h3>같은 사건의 다른 판시</h3><div class="related">'+siblings.map(t=>button(t.id,t.rule_parts[0].part)).join('')+'</div>');
 progress()
}
function navigate(key){
 if(!Object.hasOwn(cards,key))return;
 id=key;mode='read';chosen='';put('last',id);
 if(location.hash!=='#'+encodeURIComponent(id))location.hash=encodeURIComponent(id);
 render();window.scrollTo(0,0);$('main').focus({preventScroll:true})
}
function hash(){try{return decodeURIComponent(location.hash.slice(1))}catch{return ''}}
window.addEventListener('hashchange',()=>{const k=hash()||starter[0];if(k!==id&&Object.hasOwn(cards,k)){id=k;mode='read';render();window.scrollTo(0,0)}});
document.querySelector('.brand').onclick=e=>{e.preventDefault();sequence=starter.slice();navigate(starter[0])};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.group){chosen=b.dataset.group;exerciseGroup(cards[id]);window.scrollTo(0,0);return}
 if(b.dataset.card){
 if(b.closest('#hits')){sequence=queue.slice();$('library').close()}
 else if(b.closest('#chapters'))sequence=starter.slice();
 navigate(b.dataset.card)
 }else if(b.dataset.list)browse(b.dataset.list);
 else if(b.dataset.mode){mode=b.dataset.mode;render()}
});
$('page').addEventListener('change',e=>{
 if(!e.target.closest('#layers'))return;
 if(e.target.id==='every'){
 selected=new Set(e.target.checked?roles:[]);document.querySelectorAll('#layers input').forEach(b=>b.checked=e.target.checked)
 }else if(e.target.checked)selected.add(e.target.value);else selected.delete(e.target.value);
 put('roles',JSON.stringify([...selected]));emphasize()
});
try{selected=new Set(JSON.parse(get('roles')||'[]').filter(r=>roles.includes(r)))}catch{}
const first=Object.hasOwn(cards,hash())?hash():get('last');if(Object.hasOwn(cards,first))id=first;
render();
