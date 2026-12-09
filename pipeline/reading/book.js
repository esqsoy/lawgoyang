'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {cards,opinions,articles,apps,sources,citations}=BOOK, all=Object.values(cards);
const starter=['2000다62476#1','91다37553#마','2012다73158#1','92다4796#1','2023다240299#1'];
const chapters=['소멸시효','보증과 구상','법정지상권','시효이익의 포기','판례의 변경'];
for(const [no,label] of [['2000다11102','가압류와 확정판결'],['2006다68940','거래와 채무승인'],['2011다76105','판결 뒤의 보증'],['86다카1569','연장된 시효기간']]){
 if(opinions[no]){starter.push(all.find(c=>c.case.no===no).id);chapters.push(label)}
}
const roles=['사실관계','주장','쟁점','조문','법리','적용','주문','보론'];
const colors=[['#e7f1f9','#235978'],['#f4ebfc','#754489'],['#fff3d4','#8c5912'],['#fbe6da','#943f21'],['#e0f2e9','#136352'],['#eaeafa','#49498d'],['#fae4e7','#8e3045'],['#e9ecef','#485767']];
const exams={법:'법무사',원:'법원행정고시',입:'입법고시',변:'변호사시험',리:'변리사'};
const prefix='lawgoyang-reading-v1-',memory=new Map();
let mode='read',id=starter[0],timer,selected=new Set(),task='rule',queue=[],position=-1,storeOK=true;
function say(s){$('toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function get(k){try{return memory.get(k)??localStorage.getItem(prefix+k)??''}catch{return memory.get(k)||''}}
function put(k,v){memory.set(k,v);try{localStorage.setItem(prefix+k,v)}catch{storeOK=false;say('브라우저에서 저장을 막았어. 창을 닫기 전에 답안을 복사해 줘.')}}
const groupCards=c=>opinions[c.case.no]?[c,...all.filter(x=>x.case.no===c.case.no&&x!==c)]:[c];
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
 '2003다33004':['매수인 명의의 같은 땅',['매도인 · 1996. 9. 11.','이전등기 말소청구권을 가처분으로 보전'],['공사대금 채권자 · 1998. 5. 27.','공사대금을 받으려고 가압류']],
 '2004다56554':['기출 · 압류된 것은 월세',['을 → 갑','월세를 낼 사람은 을, 받을 사람은 갑'],['병 → 을에게 추심','갑의 채권자 병이 석 달 치 월세를 압류']],
 '87다카98':['기출 · 계약이 끝난 뒤의 두 의무',['을 → 갑','커피숍을 비워 인도한다'],['갑 → 을','공제하고 남은 보증금을 돌려준다']],
 '98다8554':['계약 종료와 폐점',['볼링장 · 실제 판결','계약이 끝난 뒤에도 영업했다'],['커피숍 · 기출','계약이 끝나기 전에 폐점했다']],
 '99다66564':['수급인 · 창호공사를 마친 피고',['도급인 · 지분 ¼','일을 맡기고 대금을 약속했다'],['원고 · 지분 ½','동의하지 않았지만 지분 가치가 올랐다']],
 '2006다33357':['실제 사건 · 근로자의 체불임금',['근로자 대표','회사의 버스를 대물변제로 받았다'],['근로복지공단','체당금을 지급하고 양도계약의 취소를 구했다']],
 '98다40459':['서로 다른 두 해제',['계약 해제','매도인의 의사표시가 계약을 없앴는가'],['허가구역 지정 해제','공법상 제한이 사라진 뒤 계약은 어떻게 되는가']],
 '2008다65617':['분양계약과 임대차',['분양회사와 수분양자','분양계약 해제로 소유권에 어떤 영향이 있는가'],['수분양자와 임차인','임대할 권한과 대항요건이 있었는가']],
 'standing':['갑이 을에게 받을 부품 대금 7,000만 원',['병 · 압류와 추심명령','2,500만 원에 관해 직접 추심할 권한'],['정 · 가압류','4,500만 원에 대한 보전처분']],
 '2000나4135':['공탁금 3,210만 원',['회수 · 원고가 도로 찾을 권리','공탁 유효 판결 확정으로 소멸'],['출급 · 피고가 받을 권리','다른 채권자에게 돈이 지급되어 상실']],
 '91다37553':['보증인 한 사람과 신용보증기금',['실제로 갚은 돈','얼마가 남았는가'],['기금이 면제한 돈','누구에게 효력이 미치는가']],
 '2012다73158':['피고가 경매로 취득한 건물',['제1 토지 · 80㎡','근저당권 실행으로 토지 매각'],['제2 토지 · 11㎡','건물만 강제경매로 매각']]
 }[n];if(!data)return '';
 return `<div class="diagram"><b>${data[0]}</b><div class="fork">${data.slice(1).map(([t,s])=>`<div><strong>${t}</strong><span>${s}</span></div>`).join('')}</div></div>`
}
function prose(rows,n,extra=[]){
 const labels=roles.filter(k=>extra.includes(k)||rows.some(r=>r[0]===k));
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
  s+=`<section class="unit"><h3>${esc(e.role)}</h3>${source(e.source,lawDate(e.date)+' '+e.source,e.serial)}<blockquote class="source">${mark(e.source_text)}</blockquote><small>이 판결에서 이어 쓴 대목 · ${esc(e.link)}</small><blockquote class="source">${mark(e.target_text)}</blockquote>${e.observation?`<p>${esc(e.observation)}</p>`:''}</section>`
 }
 if(s)s='<h2>앞선 판결과 문언 대조</h2><p>두 판결에서 같은 표현을 표시했어. 앞뒤에 붙은 조건도 함께 읽어 봐.</p>'+s;
 if(c.same_rule.length)s+='<h3>같은 법리를 찾아볼 판결</h3><p class="caption">카드에서 따로 대조한 목록이야. 판결문이 직접 인용한 목록과는 다를 수 있어.</p><div class="related">'+c.same_rule.map(ref=>{
 const n=ref.split('[')[0],peers=all.filter(t=>number(t)===n&&(!ref.includes('[')||ref===n+'['+t.id.split('#')[1]+']'));
 return peers.length===1?button(peers[0].id,ref):source(n,ref)
 }).join(' ')+'</div>';
 return s
}
function examsFor(c){
 const ax=apps.filter(a=>a.card===c.id);
 let s=c.id==='2021다252977#1'?studyLink(BOOK.studies.standing.group):'';
 s+=ax.length?'<h2>기출에서 어디까지 쓸 수 있을까</h2><p class="caption">한 판결도 판단마다 쓰임이 달라. 같은 배점에 묶인 판단은 함께 읽어 봐.</p>':'';
 for(const g of new Set(ax.map(a=>a.group))){
 s+=`<h3>${esc(groupName(g))}</h3>`;
 for(const a of ax.filter(a=>a.group===g)){
 const year=g.split('-')[1];
 s+=`<div class="unit"><strong>${esc(a.label)}</strong><p><span class="pill">${a.status}${a.separate?' · 다른 대목':''}${a.period>year?' · 후행판결 대조':a.period===year?' · 같은 해 선고':''}</span>${esc(a.reason)}</p></div>`
 }}
 if(c.asked.length)s+='<h2>다시 출제된 장면</h2><p class="caption">기존 카드에서 대조한 설문별 차이야. 같은 쟁점도 설문마다 따로 실었어.</p>'+c.asked.map(a=>`<div class="unit"><h3>${esc(examName(a))}</h3><p>${esc(a.diff)}</p></div>`).join('');
 return s
}
function readPage(c){
 const n=number(c),o=opinions[n];
 const rows=o?o.paragraphs:[...c.facts.map(t=>['사실관계',t]),['법리',c.rule],['적용',c.result]];
 let html=prose(rows,n);
 if(o){
 html+='<h2>판결을 읽는 각주</h2><ol class="notes">'+o.notes.map((s,i)=>`<li id="note-${i}">${esc(s)}${n==='2000다62476'&&i===2?' '+source('2002스54','결정문','67865'):n==='2000다11102'&&i===3?' '+source('2011다10044','후속 판결문','149988'):''} <a href="#ref-${i}" aria-label="본문 각주 ${i+1}로 돌아가기">본문</a></li>`).join('')+'</ol>';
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
 for(const ref of new Set(bundle.flatMap(t=>t.same_rule.map(k=>k.split('[')[0])).filter(k=>BOOK.traces[k]))){
 const m=BOOK.traces[ref].mentions;
 html+=`<section class="unit"><h3>${esc(ref)} · 전문 확인 전</h3><p>사건번호를 확인한 곳이야. 판결 이유 전체와 법리가 일치하는지는 아직 확인하지 못했어.</p><div class="related">${m.map(r=>source(r.no,r.no+' '+r.location,r.serial)).join(' ')}</div></section>`;
 }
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
 <div class="recallControls"><label for="draft" id="taskname"></label><button class="minor" id="fresh"></button></div><textarea id="draft" rows="7" spellcheck="false" placeholder="이곳에 직접 써 보세요."></textarea>
 <div class="row"><small id="saved">이 브라우저에 자동 저장돼. 기기 간 기록 이동 시 작성 내용도 포함돼.</small><button class="primary" id="compare">${writing?'판결과 대조':'원문과 대조'}</button></div><div id="answer"></div>`;
 let ix=0,fresh=false;
 function load(i,manual){

 ix=i;task=mode+'-'+tasks[i].key;
 const firstKey='draft-'+c.id+'-'+task, prior=Number(get('last-'+c.id+'-'+task));
 const retryKey='blank-'+c.id+'-'+task;
 fresh=manual??(!!get(retryKey)||(!!prior&&Date.now()-prior>=86400000));
 const key=fresh?retryKey:firstKey;
 $('fresh').textContent=fresh?'기존 답안으로':'백지에서 다시 쓰기';
 $('fresh').onclick=()=>load(ix,!fresh);
 $('saved').textContent=fresh?'기존 답을 가렸어. 새 답은 따로 저장돼.':'이 브라우저에 저장돼. 기록을 옮길 때 작성한 글도 포함돼.';
 document.querySelectorAll('#tasks button').forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',String(i===j))});
 $('taskname').textContent=options[i]+(tasks[i].hint?' · '+tasks[i].hint:'')+(retryTasks(c).includes(task)?' · 다시 쓰기':'');$('draft').value=get(key);$('answer').innerHTML='';
 $('draft').oninput=()=>{put(key,$('draft').value);$('saved').textContent=storeOK?'이 기기에 저장했어. 기록 파일에 작성 내용도 포함돼.':'창을 닫기 전에 답안을 복사해 줘.';$('answer').innerHTML=''};
 }
 if(!writing)$('tasks').onclick=e=>{if(e.target.matches('button'))load(+e.target.dataset.index)};
 load(Math.max(0,tasks.findIndex(t=>retryTasks(c).includes(mode+'-'+t.key))));
 $('compare').onclick=()=>{
 const text=$('draft').value.trim();if(!text){say('먼저 기억나는 내용을 적어 봐.');$('draft').focus();return}
 const target=targets[ix],key='last-'+c.id+'-'+task,at=Date.now(),prior=Number(get(key));
 const earlier=get('draft-'+c.id+'-'+task);
 const attemptName=fresh?'백지 재작성':'기본 작성';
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
 put('attempt-log-'+c.id+'-'+task+'-'+at,attemptName+' · '+(writing?'작성':(prior&&at-prior>=86400000?'하루 이상 경과 · ':'')+(text.normalize('NFC').replace(/\s/g,'')===target.normalize('NFC').replace(/\s/g,'')?'문언 일치':'문언 차이')));progress();
 const criteria=writing?(o?.check||['쟁점을 빠뜨리지 않았는가?','근거와 예외를 정확히 썼는가?','이 사건의 사실을 요건에 대입했는가?','결론과 그 범위를 밝혔는가?']):[tasks[ix].pivot||'주체와 요건, 예외와 효과가 달라지지 않았는가?'];
 if(fresh&&earlier)diff+='<h3>기존에 쓴 글</h3><p class="standard compareBefore">'+esc(earlier)+'</p>';
 $('answer').innerHTML=diff+warning(c)+`<h3>스스로 확인하기</h3><div class="checklist">${criteria.map(t=>`<label class="tick"><input type="checkbox">${esc(t)}</label>`).join('')}</div>${prior?'<p class="caption">'+(at-prior>=86400000?'하루 이상 지난 뒤 재대조 · ':'직전 대조 · ')+esc(new Date(prior).toLocaleString('ko-KR'))+'</p>':''}<div class="choice"><button id="retry">다시 쓰기에 담기</button><button id="done">검토 마침</button></div><p id="verdict" role="status"></p>`;
 const recordKey='checks-'+c.id+'-'+task;
 const savedChecks=get(recordKey);
 const checks=[...$('answer').querySelectorAll('.checklist input')];
 const code=fingerprint(text+'|'+criteria.join('|'));
 checks.forEach((box,j)=>{
   box.checked=savedChecks.startsWith(code+':')&&savedChecks.split(':')[1]?.[j]==='1';
   box.onchange=()=>put(recordKey,code+':'+checks.map(b=>b.checked?'1':'0').join(''));
 });
 if(fresh){
   const keep=document.createElement('button');keep.className='minor';keep.textContent='이번 답을 보관하고 새 백지 열기';
   keep.onclick=()=>{
    const stored='draft-'+c.id+'-'+task;
    if(get(stored))put('archive-'+c.id+'-'+task+'-'+at,get(stored));
    if(storeOK)put(stored,text);
    if(!storeOK)return;
    put('blank-'+c.id+'-'+task,'');load(ix,true);$('draft').focus()
   };
   $('answer').append(keep)
 }
 for(const name of ['retry','done'])$(name).onclick=()=>{
 const pending=new Set(retryTasks(c));if(name==='retry')pending.add(task);else pending.delete(task);
 put('review-'+c.id,JSON.stringify([...pending]));
 put('history-'+c.id+'-'+task+'-'+at,name);progress();$('verdict').textContent=name==='retry'?'다시 쓰기에 담았어.':'이번 검토를 마쳤어.'};
 $('answer').scrollIntoView({block:'start'});
 }
}
const material=BOOK.questions;
const groups=Object.keys(material.groups).sort((a,b)=>a.split('-')[1].localeCompare(b.split('-')[1])||a.localeCompare(b,'ko',{numeric:true}));
let chosen='',examView='group';
const views=['reasoning','cycle2','census','followup','pilot','quarters','notebook','group','years','compare','pairs','deposit','changes',...Object.keys(BOOK.studies)];
function openGroup(g,remember=true){
 if(!Object.hasOwn(material.groups,g))return;
 chosen=g;startView('group',false);
 if(remember&&hash()!=='group/'+g)location.hash='group/'+encodeURIComponent(g)
}
function isGroup(k){return k.startsWith('group/')&&Object.hasOwn(material.groups,k.slice(6))}
function startView(view,remember=true){
 if(!views.includes(view))return;
 $('library').close();mode='exam';examView=view;
 if(remember&&location.hash!=='#'+view)location.hash=view;
 render();window.scrollTo(0,0)
}
function afterNote(r){
 const note=material.after.find(n=>n.no===r.no&&n.needle===r.needle);
 return note?`<p class="notice"><b>2015년 이후 대조</b> ${esc(note.text)}</p>`:'';
}
function references(g,node){
 const y=g.split('-')[1],list=material.cases.filter(r=>r.targets[g]?.includes(node.key));
 const readings=list.map(r=>{
  const year=r.date.slice(0,4);
  const edges=material.citations.filter(x=>x.later===r.no&&x.needle===r.needle);
  return `<section class="routeStep">${source(r.no,lawDate(r.date)+' '+r.no,r.serial)} <small>${year<y?'이전 연도 선고':year===y?'같은 해 선고 · 시험일 대조 필요':'후행판결 · 사후 대조'}</small><p>${esc(r.scope)}</p>${afterNote(r)}<p class="caption">원문에서 찾기　“${esc(r.needle)}”</p>${edges.map(e=>{const t=material.cases.find(x=>x.no===e.earlier);return `<p><b>${esc(e.role)}</b> · ${source(t.no,t.no,t.serial)}　${esc(e.note)}</p>`}).join('')}</section>`
 }).join('');
 const lower=material.lower.filter(r=>r.targets[g]?.includes(node.key));
 if(lower.length)return readings+lower.map(r=> '<div class="routeStep"><b>하급심 대조</b> · '+source(r.no,r.court+' '+r.no,r.serial)+'<p>'+esc(r.scope)+'</p><p class="caption">대법원 판결과 별도로 대조한 자료야. 실제 출제 경위는 확인되지 않았어.</p><button class="inline" data-route="deposit">사건의 전말과 기출 답안</button></div>').join('');
 return readings||`<p class="caption">판결 근거 미연결 · ${esc(node.need||'근거 확인 필요')}. 아래 조문과 사안의 사실을 따로 확인해.</p>`
}
function historicalLaw(code,y){
 const versions=material.laws[code],a=versions[y],b=versions['2015'];
 const print=(v,when)=>`<h3>${esc(v.name)} ${esc(v.label)} · ${when}</h3><a class="caption" target="_blank" rel="noopener" href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${v.mst}&amp;efYd=${v.ef}">${lawDate(v.ef)} 시행본</a><p class="law">${esc(v.text)}</p>`;
 const change=BOOK.changes.find(x=>x.code===code&&x.year===y);
 if(!change)return print(a,y==='2015'?'2015년 말':y+'년 말 · 2015년 말과 문언 동일');
 const later=code==='율0'?'<p>이후 <a target="_blank" rel="noopener" href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=208701">2019년 6월 1일 시행령</a>에서 다시 연 12%로 낮췄다. 그 전에 제1심 변론이 종결된 사건은 부칙의 경과규정을 먼저 본다.</p>':'';
 const earlier=a?print(a,y+'년 말'):'<p><a target="_blank" rel="noopener" href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=91422#J172:0">구 부동산등기법 제172조 제2항</a> · 2009년 7월 31일 시행본</p>';
 return `<section class="changeNote"><h3>${esc(change.kind)} · ${esc(b.name)} ${esc(b.label)}</h3><p>${esc(change.change)}</p><p>${esc(change.effect)}</p><a href="${esc(change.url)}" target="_blank" rel="noopener">${a?'개정 근거와 부칙':'등기예규 제1061호 원문'}</a>${later}</section>`+earlier+print(b,a?'2015년 말 · 문언 차이':'2015년 말 · 비교용')
}
function exerciseGroup(c){
 if(examView==='reasoning'){reasoningPage();return}
 if(examView==='cycle2'){cyclePage();return}
 if(examView==='census'){censusPage();return}
 if(examView==='followup'){followupPage();return}
 if(examView==='pilot'){pilotPage();return}
 if(examView==='quarters'){quarterPage();return}
 if(examView==='notebook'){notebookPage();return}
 if(Object.hasOwn(BOOK.studies,examView)){studyPage(examView);return}
 if(examView==='changes'){changePage();return}
 if(examView==='deposit'){depositPage();return}
 if(examView==='pairs'){pairPage();return}
 if(examView==='years'){yearPage();return}
 if(examView==='compare'){citationPage();return}
 const g=chosen||apps.find(a=>a.card===c.id)?.group||get('last-group')||groups[0];
 if(!Object.hasOwn(material.groups,g)){chosen=groups[0];exerciseGroup(c);return}
 put('last-group',g);
 const group=material.groups[g],year=g.split('-')[1],questions=group.nodes;
 const rows=apps.filter(a=>a.group===g);
 const laws=[...new Set(questions.flatMap(n=>n.laws))];
 $('intro').innerHTML=`<div class="tagline">${esc(groupName(g))} · ${group.points}점</div><h1>${esc(group.title)}</h1><p class="lead">이 배점에 묶인 판단 ${questions.length}개를 순서대로 써 봐. 함께 물은 이유와 원문 근거는 작성한 뒤 대조할 수 있어.</p>`;
 $('page').innerHTML=examTabs()+`<div class="row"><select id="groups" aria-label="기출 배점 묶음">${groups.map(x=>`<option value="${esc(x)}" ${g===x?'selected':''}>${esc(groupName(x))} · ${material.groups[x].points}점</option>`).join('')}</select></div>
 <p class="caption examNote">설문을 분석해 나눈 판단 순서야. 공식 세부 배점이나 전체 문제 지문은 포함하지 않았어. 중간 판단은 뒤의 질문을 풀기 위한 전제야.</p>
 ${studyLink(g)}<div id="paper">${questions.map((a,i)=>`<div class="unit"><label for="q${i}"><b>${i+1}. ${esc(a.label)}</b></label>
 <p class="caption">${a.middle?'중간 판단　':''}${a.parents.length?'먼저 볼 판단 '+a.parents.map(k=>questions.findIndex(q=>q.key===k)+1).join(', '):''}</p>
 <textarea id="q${i}" rows="3" placeholder="누구의 어떤 권리가 문제일까?"></textarea><div id="model${i}"></div></div>`).join('')}</div>
 <div class="row"><small>작성한 내용은 이 브라우저에 저장돼.</small><button class="primary" id="examCheck">판단별 근거 대조</button></div><div id="appendix"></div>`;
 $('groups').onchange=()=>openGroup($('groups').value);
 questions.forEach((a,i)=>{const el=$('q'+i),key='exam-'+g+'-'+a.key;el.value=get(key);el.oninput=()=>{put(key,el.value);put('grade-'+g+'-'+a.key,'');const status=$('grade'+i);if(status)status.value=''}});
 $('examCheck').onclick=()=>{
 questions.forEach((a,i)=>{
 const names=a.laws.map(code=>{const v=material.laws[code][year];return v?v.name+' '+v.label:'등기예규 제1061호 2. 나.'}).join(' · ');
 $('model'+i).innerHTML=`<small>${esc(names)}</small>`+references(g,a)+rows.filter(x=>x.key===a.key).map(x=>`<div class="standard"><span class="pill">${x.status}${x.separate?' · 다른 대목':''}${x.period>year?' · 후행판결':x.period===year?' · 같은 해 선고':''}</span>${esc(x.reason)}<div class="related">${button(x.card,x.card.replace('#',' 판시 ')+' 읽기')}</div></div>`).join('')
 });
 questions.forEach((a,i)=>{
  const k='grade-'+g+'-'+a.key;
  $('model'+i).insertAdjacentHTML('beforeend',`<label class="grade">내 검토 <select id="grade${i}"><option value="">아직 표시 안 함</option><option value="again">다시 볼 판단</option><option value="read">근거 대조 마침</option></select></label>`);
  const status=$('grade'+i);status.value=get(k);status.onchange=()=>put(k,status.value)
 });
 const related=material.relations.filter(e=>e.source===g||e.target===g);
 $('appendix').innerHTML=`<h2>한 배점에 묶인 이유</h2><p>${esc(group.structure)}</p><small>편집 과정에서 세운 가설이야.</small>`+
 related.map(e=>{const target=e.source===g?e.target:e.source;return `<div class="unit"><b>${esc(e.kind)}</b> · ${esc(e.reason)}<p><button class="inline" data-group="${esc(target)}">${esc(groupName(target))}</button></p></div>`}).join('')+
 '<h2>조문을 대조할 때</h2><p class="caption">출제연도 말과 2015년 말의 수록 문언을 비교했어. 당시 적용법은 사건 발생일과 시행일, 부칙에 따라 달라질 수 있어. 문언이 같아도 해석은 달라질 수 있어.</p>'+laws.map(code=>historicalLaw(code,year)).join('');
 $('paper').scrollIntoView({block:'start'})
 };
 const pos=groups.indexOf(g);
 $('next').innerHTML=[pos-1,pos+1].filter(i=>groups[i]).map(i=>`<button data-group="${esc(groups[i])}">${i<pos?'이전 묶음':'다음 묶음'} · ${esc(groupName(groups[i]))}</button>`).join('');
}
/* ROUTES */
let sequence=starter.slice();
function render(){
 const c=cards[id],n=number(c),o=opinions[n];
 document.title=(mode==='exam'?BOOK.studies[examView]?.title||{reasoning:'추론 강도와 판결 이유',cycle2:'판단과 채점 다시 보기',census:'보유 판결 전수 대조',followup:'후속 판결 대조',pilot:'첫 가림 진단',quarters:'분기별 판결',notebook:'기출 암기장',group:'판단별 쓰기',years:'연도별 기출',compare:'선행판결 대조',pairs:'두 사건 비교',deposit:BOOK.deposit.title,changes:'조문 연혁'}[examView]:title(c))+' · 법학고양';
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
 id=key;mode='read';chosen='';examView='group';put('last',id);
 if(location.hash!=='#'+encodeURIComponent(id))location.hash=encodeURIComponent(id);
 render();window.scrollTo(0,0);$('main').focus({preventScroll:true})
}
function hash(){try{return decodeURIComponent(location.hash.slice(1))}catch{return ''}}
window.addEventListener('hashchange',()=>{const k=hash()||starter[0];if(restoreSection(k))return;if(isGroup(k)){if(mode!=='exam'||examView!=='group'||chosen!==k.slice(6))openGroup(k.slice(6),false);return}if(views.includes(k)){if(mode!=='exam'||examView!==k)startView(k,false);return}if((k!==id||mode==='exam')&&Object.hasOwn(cards,k)){id=k;mode='read';render();window.scrollTo(0,0)}});
document.querySelector('.brand').onclick=e=>{e.preventDefault();sequence=starter.slice();navigate(starter[0])};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.paper!==undefined){
  const row=paperList[Number(b.dataset.paper)];if(!row)return;
  if(!['all','court',row.a.exam].includes(track))track='court';
  put('track',track);put('question-'+track,row.key);startView('years');return
 }
 if(b.dataset.examView){startView(b.dataset.examView);return}
 if(b.dataset.route){startView(b.dataset.route);return}
 if(b.dataset.group){openGroup(b.dataset.group);return}
 if(b.dataset.card){
 if(b.closest('#hits')){sequence=queue.slice();$('library').close()}
 else if(b.closest('#chapters'))sequence=starter.slice();
 navigate(b.dataset.card)
 }else if(b.dataset.list)browse(b.dataset.list);
 else if(b.dataset.mode){
   if(b.dataset.mode==='exam'){startView(examView);return}
   if(views.includes(hash())||isGroup(hash()))history.replaceState(null,'','#'+encodeURIComponent(id));
   mode=b.dataset.mode;render()
 }
});
$('page').addEventListener('change',e=>{
 if(e.target.id==='examRoute'){startView(e.target.value);return}
 if(!e.target.closest('#layers'))return;
 if(e.target.id==='every'){
 selected=new Set(e.target.checked?roles:[]);document.querySelectorAll('#layers input').forEach(b=>b.checked=e.target.checked)
 }else if(e.target.checked)selected.add(e.target.value);else selected.delete(e.target.value);
 put('roles',JSON.stringify([...selected]));emphasize()
});
try{selected=new Set(JSON.parse(get('roles')||'[]').filter(r=>roles.includes(r)))}catch{}
const first=Object.hasOwn(cards,hash())?hash():get('last');if(Object.hasOwn(cards,first))id=first;
if(restoreSection(hash())){}else if(isGroup(hash()))openGroup(hash().slice(6),false);else if(views.includes(hash()))startView(hash(),false);else render();
