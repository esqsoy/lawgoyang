// 출제된 설문을 연도별로 다시 읽되 한 설문에 붙은 판시는 함께 둔다.
function examTabs(){
 const items=[['notebook','기출 암기장'],['group','판단별 쓰기'],['years','연도별 기출'],['quarters','분기별 판결'],['pilot','첫 측정'],['followup','후속 측정'],['census','전수 대조'],['cycle2','두 번째 전수 대조'],['reasoning','판결 이유 보충'],['compare','선행판결 대조'],['pairs','두 사건 비교'],['deposit','공탁금 사건'],['benefit','창호공사'],['shop','커피숍 ① 폐점'],['rent','커피숍 ② 차임 압류'],['delay','커피숍 ③ 지체'],['tenant','아파트 임차인'],['registration','가처분'],['permit','토지 매매'],['wages','체불임금'],['standing','추심명령'],['changes','조문 연혁']];
 return '<nav class="choice routes" aria-label="기출과 판결 대조 방식">'+items.map(([k,t])=>
 `<button class="${k===examView?'on':''}" aria-pressed="${k===examView}" data-exam-view="${k}">${t}</button>`).join('')+
 '</nav><label class="compactRoute">읽을 내용<select id="examRoute">'+items.map(([k,t])=>`<option value="${k}" ${k===examView?'selected':''}>${t}</option>`).join('')+'</select></label>'
}
const byPaper=new Map();
for(const c of all)for(const a of c.asked){
 const key=JSON.stringify([a.year,a.exam,a.subject,String(a.q),String(a.sub||'')]);
 if(!byPaper.has(key))byPaper.set(key,{key,a,items:[]});
 byPaper.get(key).items.push({a,c});
}
const paperList=Array.from(byPaper.values()).sort((a,b)=>a.a.year-b.a.year||examName(a.a).localeCompare(examName(b.a),'ko',{numeric:true}));
const tracks=[['court','법행 · 법무사'],['원','법원행정고시'],['법','법무사'],['all','전체 시험']];
let track=tracks.some(x=>x[0]===get('track'))?get('track'):'court';
const chronological=citations.slice().sort((a,b)=>cards[a.card].case.date.localeCompare(cards[b.card].case.date)||a.card.localeCompare(b.card,'ko'));
function routeMenu(list,selected,description,act,prev='앞 설문',next='다음 설문'){
 const pos=Math.max(0,list.findIndex(item=>item.key===selected));
 $('routeList').innerHTML=list.map((r,i)=>`<option value="${i}">${esc(description(r))}</option>`).join('');
 $('routeList').selectedIndex=pos;
 $('routeList').onchange=e=>act(list[e.target.selectedIndex].key);
 $('next').innerHTML=[pos-1,pos+1].filter(i=>list[i]).map(i=>`<button class="minor" data-step="${i}">${i<pos?prev:next}</button>`).join('');
 for(const b of $('next').querySelectorAll('[data-step]'))b.onclick=()=>{act(list[Number(b.dataset.step)].key);$('modes').scrollIntoView()};
 return {pos,row:list[pos]}
}
function yearPage(){
 const list=paperList.filter(t=>track==='all'||(track==='court'?['법','원'].includes(t.a.exam):t.a.exam===track));
 const state='question-'+track;
 $('intro').innerHTML='<div class="tagline">기출에서 다시 만난 판결</div><h1>같은 쟁점, 달라진 사실</h1><p class="lead">한 설문에 필요한 판결을 함께 읽어 봐. 다른 해에 다시 등장하면 그해의 사실에 맞춰 한 번 더 판단해.</p>';
 $('page').innerHTML=examTabs()+`<div class="routeSelect"><select aria-label="시험 선택" id="track">${tracks.map(([k,t])=>`<option value="${k}" ${track===k?'selected':''}>${t}</option>`).join('')}</select><select id="routeList" aria-label="출제 연도와 설문"></select></div><div id="routeText"></div>`;
 $('track').onchange=e=>{track=e.target.value;put('track',track);yearPage()};
 const {pos,row}=routeMenu(list,get(state),r=>examName(r.a),k=>{put(state,k);yearPage()});
 const done=list.filter(t=>get('checked-'+t.key)==='1').length;
 const count=row.items.length;
 $('routeText').innerHTML=`<p class="caption">${pos+1} / ${list.length} 설문　·　검토한 설문 ${done}개</p>
 <h2>${esc(examName(row.a))}</h2>
 <p class="caption">기존 카드에 기록한 설문과 판결의 차이야. 연결된 판시 ${count}개를 읽어도 이 설문은 한 번으로 세어. 수록된 설문만 표시해.</p>`+
 row.items.map(({a,c})=>{
  const y=Number(c.case.date.slice(0,4));
  const later=y>a.year?'출제 뒤 선고 · 사후 대조':y===a.year?'같은 해 선고 · 선후 확인 필요':'출제연도 이전 선고';
  return `<section class="routeStep"><p class="caption">${source(number(c),date(c.case.date)+' '+number(c))} · ${later}</p>
  <h3>${esc(c.rule_parts[0].part)}</h3><p>${esc(a.diff)}</p>
  ${warning(c)}<div class="standard">${esc(c.rule)}</div><button class="inline" data-card="${esc(c.id)}">${esc(c.id.replace('#',' 판시 '))} 읽기</button></section>`
 }).join('')+
 `<h3><label for="positionMemo">이 설문에서 결론을 가른 사실은 무엇이었나?</label></h3>
 <textarea id="positionMemo" rows="3" placeholder="주체, 시점, 요건 중 달라진 대목을 적어 봐."></textarea>
 <div class="row"><small>설문별로 이 기기에 저장돼.</small><button class="minor" id="checked"></button></div>`;
 const memo=$('positionMemo');memo.value=get('memo-'+row.key);memo.oninput=()=>put('memo-'+row.key,memo.value);
 const btn=$('checked'),k='checked-'+row.key;
 const label=()=>{btn.textContent=get(k)==='1'?'검토 표시 취소':'검토 마침';btn.setAttribute('aria-pressed',String(get(k)==='1'))};
 label();btn.onclick=()=>{put(k,get(k)==='1'?'0':'1');label();$('routeText').querySelector('.caption').textContent=(pos+1)+' / '+list.length+' 설문　·　검토한 설문 '+list.filter(t=>get('checked-'+t.key)==='1').length+'개'};
}
function citationPage(){
 const list=chronological.map(e=>({...e,key:e.card+'|'+e.source+'|'+fingerprint(e.target_text)}));
 $('intro').innerHTML='<div class="tagline">판례의 계보</div><h1>어떤 말을 이어 썼을까</h1><p class="lead">앞선 판결과 뒤의 판결에서 같은 표현을 표시했어. 그 앞뒤에 붙은 요건과 두 사건의 결론을 함께 읽어 봐.</p>';
 $('page').innerHTML=examTabs()+'<div class="routeSelect"><select id="routeList" aria-label="후행판결과 쟁점"></select></div><div id="routeText"></div>';
 const {pos,row:e}=routeMenu(list,get('citation'),r=>cards[r.card].case.date.slice(0,4)+'년 · '+r.target+' · '+r.role,k=>{put('citation',k);citationPage()},'앞 대조','다음 대조');
 const c=cards[e.card],mark=t=>esc(t).replace(esc(e.shared),'<mark>'+esc(e.shared)+'</mark>');
 $('routeText').innerHTML=`<p class="caption">${pos+1} / ${list.length} 대조　·　선고 순서로 읽기</p>
 <h2>${esc(e.role)}</h2>
 <h3>먼저 나온 판결</h3>${source(e.source,lawDate(e.date)+' '+e.source,e.serial)}
 <blockquote class="source">${mark(e.source_text)}</blockquote>
 <h3>뒤에 나온 판결</h3>${source(e.target,date(c.case.date)+' '+e.target)}
 <blockquote class="source">${mark(e.target_text)}</blockquote>
 ${warning(c)}<h3>이 사건에서 살필 점</h3><p>${esc(e.observation||c.cue)}</p><div class="standard">${esc(c.result)}</div>
 <div class="related">${button(e.card,'사건 전체 읽기')}</div><small>직접 인용한 문언을 사후에 대조했어. 같은 표현을 인용해도 법리를 변경하거나 적용을 배제할 수 있어.</small>`;
}

function pairPage(){
 const list=BOOK.pairs.map(x=>({...x,key:x.first+'|'+x.second}));
 const ref=(key)=>source(number(cards[key]),date(cards[key].case.date)+' '+number(cards[key]));
 $('intro').innerHTML='<div class="tagline">두 사건의 경계</div><h1>어디서 판단이 갈렸을까</h1><p class="lead">실제 사건을 하나씩 읽고, 두 판결에 공통된 법리와 서로 바꿔 쓸 수 없는 사실을 가려 봐.</p>';
 $('page').innerHTML=examTabs()+'<div class="routeSelect"><select id="routeList" aria-label="비교할 판결"></select></div><div id="routeText"></div>';
 const {pos,row}=routeMenu(list,get('pair'),r=>r.title,key=>{put('pair',key);pairPage()},'앞 비교','다음 비교');
 const memoKey='pair-note-'+row.key;
 $('routeText').innerHTML=`<small>${pos+1} / ${list.length} 비교</small><h2>${esc(row.title)}</h2>
 <section class="unit">${ref(row.first)}<p class="prose">${esc(row.firstFact)}</p></section>
 <section class="unit">${ref(row.second)}<p class="prose">${esc(row.secondFact)}</p></section>
 <h3><label for="pairNote">${esc(row.question)}</label></h3>
 <textarea rows="4" id="pairNote" placeholder="각 사건에서 결론을 좌우한 사실을 구별해 봐."></textarea>
 <div class="row"><small>두 사건의 비교 기록은 이 기기에 저장돼.</small><button class="primary" id="pairCompare">판단 이유 확인</button></div>
 <div id="pairAnswer"></div>`;
 const note=$('pairNote');note.value=get(memoKey);note.oninput=()=>put(memoKey,note.value);
 $('pairCompare').onclick=()=>{
 $('pairAnswer').innerHTML=`<h2>함께 기억할 법리</h2><p class="standard">${esc(row.common)}</p>`+
 [[row.first,row.firstReason],[row.second,row.secondReason]].map(([key,reason])=>`<section class="unit"><b>${ref(key)}</b><p class="prose">${esc(reason)}</p>${warning(cards[key])}<div class="related">${button(key,'판결 읽기 · '+number(cards[key]))}</div></section>`).join('')+`<h2>바꿔 쓸 수 없는 부분</h2><p class="prose">${esc(row.boundary)}</p>`;
 $('pairAnswer').scrollIntoView({block:'start'})
 };
}

function depositPage(){
 const d=BOOK.deposit,rows=material.lower;
 $('intro').innerHTML=`<div class="tagline">하급심 읽기　·　${source(d.no,d.court+' '+lawDate(d.date)+' '+d.no,d.serial)}</div><h1>${esc(d.title)}</h1><p class="lead">${esc(d.lead)}</p>`;
 $('page').innerHTML=examTabs()+`<p class="caption">${esc(d.intro)}</p>
 <ol class="timeline">${d.timeline.map(([when,fact])=>`<li><b>${esc(when)}</b><p>${esc(fact)}</p></li>`).join('')}</ol>
 <h2><label for="depositNote">다시 공탁하라는 항변</label></h2><p class="prose">${esc(d.prompt)}</p>
 <textarea id="depositNote" rows="5" placeholder="이 사건에서 두 사람이 각각 잃은 권리를 먼저 적어 봐."></textarea><small>이 메모는 이 브라우저에 저장돼.</small>
 <h2>판결 이유와 주문</h2><p class="caption">사실과 판단을 따라 읽도록 문장을 다듬었어. 조문은 요지이고, 원문은 아래의 판단별 쓰기에서 확인할 수 있어.</p>
 ${prose(d.judgment,d.no)}
 <h2>2007년 법무사 민법 제1문</h2><p>${esc(rows[0].difference)} 공탁 유효를 인정한 판결이 확정된 뒤 다른 채권자가 공탁금을 받아 간 순서는 같다.</p>
 <p class="notice">${esc(rows[0].appeal)}</p>
 <h3>설문에 맞춰 쓴 답안</h3><div class="prose">${d.model.map(t=>`<p>${esc(t)}</p>`).join('')}</div>
 <p class="caption">${esc(d.caution)}</p><h2>판결 이유에서 확인할 대목</h2>
 ${rows.map((r,i)=>`<section class="routeStep"><b>${i+1}. 판단 ${r.targets[d.group].join(' · ')}</b><p>${esc(r.scope)}</p>${afterNote(r)}<p class="caption">원문에서 찾기　“${esc(r.needle)}”</p></section>`).join('')}
 ${source(d.no,'부산고등법원 판결 전문',d.serial)}`;
 emphasize();
 const note=$('depositNote');note.value=get('deposit-note');note.oninput=()=>put('deposit-note',note.value);
 $('next').innerHTML=`<button data-group="${esc(d.group)}">이 설문의 여섯 판단 쓰기와 조문 대조</button>`
}

function studyLink(g){
 if(g===BOOK.deposit.group)return `<div class="related"><button data-route="deposit">사건 읽기 · ${esc(BOOK.deposit.title)}</button></div>`;
 const entry=Object.entries(BOOK.studies).find(([,v])=>v.group===g);
 return entry?`<div class="related"><button data-route="${entry[0]}">사건 읽기 · ${esc(entry[1].title)}</button></div>`:''
}
function changePage(){
 const list=BOOK.changes.map(d=>({...d,key:d.year+'-'+d.code}));
 const name=d=>{const law=material.laws[d.code],v=law[d.year]||law['2015'];return d.year+'년 · '+(d.code==='등94'?'가처분 후 등기 말소':d.code==='율0'?'소송촉진법상 이율':v.name+' '+v.label)+' · '+d.kind};
 $('intro').innerHTML=`<div class="tagline">기출과 법령 연혁</div><h1>그날의 법을 찾아 읽기</h1><p class="lead">출제연도 말과 2015년 말의 법령을 비교했어. 사건에 적용할 법은 행위일과 시행일, 부칙까지 보고 정해. 2015년 말은 비교 기준일이야.</p>`;
 $('page').innerHTML=examTabs()+'<div class="routeSelect"><select id="routeList" aria-label="연도별 조문 차이"></select></div><div id="routeText"></div>';
 const {pos,row}=routeMenu(list,get('change'),name,key=>{put('change',key);changePage()},'앞 조문','다음 조문');
 $('routeText').innerHTML=`<small>${pos+1} / ${list.length} 대조</small>
 ${historicalLaw(row.code,row.year)}<h2>이 조문을 쓰는 기출</h2>`+
 row.groups.map(g=>`<div class="unit"><p class="caption">${esc(groupName(g))}</p><p>${esc(material.groups[g].title)}</p><button class="inline" data-group="${esc(g)}">판단별로 쓰기</button>${studyLink(g)}</div>`).join('')
}
function auditAmounts(){
 const days=(a,b)=>1+(Date.parse(b)-Date.parse(a))/86400000;
 const start='2010-04-16',before=days(start,'2010-06-30'),full=days(start,'2011-05-31');
 const offset=20000000+20000000*2*6/100,net=70000000-offset,held=25000000;
 const fmt=n=>n.toLocaleString('ko-KR')+'원';
 const line=(p,d)=>`<p>${fmt(p)} × 연 6% × ${d}일 ÷ 365일<br><b>${fmt(Math.floor(p*6*d/36500))}</b></p>`;
 return `<h2>같은 원금에서 갈리는 두 주문</h2><div class="diagram" id="sums"><b>7,000만 원 − 2,240만 원 = 4,760만 원</b>
 <p>상계 뒤의 대금채권은 같다. 가압류만으로 채권이 줄어들지는 않는다.</p>
 <div class="fork"><div><strong>종전 판례 · 일부 추심 전제</strong><span>인용 원금 ${fmt(net-held)}</span></div>
 <div><strong>변경된 원고적격 법리</strong><span>인용 원금 ${fmt(net)}</span></div></div></div>
 <h3>선고일까지의 부대금 검산</h3><p>각 구간에서 원 미만은 버렸다. 선고 다음 날부터는 완제일이 주어져야 금액을 계산할 수 있다.</p>
 <section class="unit"><b>종전 주문 · 두 부분을 더한다</b>${line(net-held,full)}${line(held,before)}
 <p>추심 대상인 2,500만 원도 압류 전에 생긴 이자는 남는다. 2015년 선례와 <a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=613037" target="_blank" rel="noopener">수원고법 2021나13130</a>의 계산을 참고해 송달 다음 날부터의 부대채권을 분리했다.</p></section>
 <section class="unit"><b>변경된 판단 · 전액의 같은 기간</b>${line(net,full)}<p>인도일 당일을 제외한 계산은 <a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=119869" target="_blank" rel="noopener">서울고법 94나9568</a>의 대금이자 계산과 대조했다.</p></section>`
}
function studyPage(key){
 const d=BOOK.studies[key],next={tenant:'registration',registration:'permit',permit:'wages',wages:'benefit',benefit:'shop',shop:'rent',rent:'delay',delay:'standing',standing:'tenant'}[key],standing=key==='standing',ref=no=>{const r=d.refs[no];return source(no,'대법원 '+lawDate(r.date)+' '+no,r.serial)};
 $('intro').innerHTML=`<div class="tagline">${esc(groupName(d.group))} · ${material.groups[d.group].points}점</div><h1>${esc(d.title)}</h1><p class="lead">${esc(d.lead)}</p>`;
 $('page').innerHTML=examTabs()+`<p class="caption">${standing?'기출의 사실을 간추렸다. 날짜와 금액은 설문에 따른다.':'먼저 '+ref(d.no)+'의 사실을 읽고, 이어서 기출과 대조한다.'}</p>
 <ol class="timeline">${d.timeline.map(([t,s])=>`<li><b>${esc(t)}</b><p>${esc(s)}</p></li>`).join('')}</ol>
 <h2><label for="studyNote">${esc(d.prompt)}</label></h2>
 <textarea id="studyNote" rows="5" placeholder="사실과 그에 따른 판단을 이어서 써 봐."></textarea><small>작성한 내용은 이 브라우저에 저장돼.</small>
 <h2>${standing?'2011년 기출 · 당시 판례로 쓴 답안':'판결 이유와 주문을 풀어 읽기'}</h2>
 <p class="notice">${esc(d.boundary)}</p>
 ${prose(d.judgment,standing?key:d.no,d.model.some(([, ...ps])=>ps.some(p=>p.some(([role])=>role==='보론')))?['보론']:[])}
 <h2>판결의 어느 부분을 이어 쓸까</h2>${d.chain.map(([no,t,s])=>`<section class="unit"><h3>${esc(t)}</h3>${ref(no)}${d.refs[no].date.slice(0,4)>d.group.split('-')[1]?'<small> · 후행판결로 대조</small>':d.refs[no].date.slice(0,4)===d.group.split('-')[1]?'<small> · 같은 해 선고</small>':''}${d.refs[no].quote?`<blockquote class="source">${esc(d.refs[no].quote)}</blockquote>`:`<p class="caption">원문에서 찾기</p>${d.refs[no].extracts.map(t=>`<p class="source">“${esc(t)}”</p>`).join('')}`}<p class="prose">${esc(s)}</p></section>`).join('')}
 ${modelAnswer(d,key,ref)}
 ${standing?auditAmounts()+button('2021다252977#1','전원합의체 판례문언 연습'):''}
 <h2>답안에서 다시 쓸 문장</h2><p class="caption">${standing?'2025년 판례 변경 이후 · ':''}법리를 정리한 암기 문장</p>
 <p class="standard" id="studyRule">${esc(d.memory[0])}</p>${(d.rules||[]).map(t=>`<p class="standard">${esc(t)}</p>`).join('')}
 <h3>사건을 보고 쓸 부분</h3><p class="prose">${esc(d.memory[1])}</p>
 <h3>내가 쓴 답과 대조하기</h3>
 <div id="studyCopy" class="prose"></div>
 <div class="checklist" id="studyChecks">${d.check.map((t,i)=>`<label class="tick"><input type="checkbox" value="${i}">${esc(t)}</label>`).join('')}</div>
 ${eventLaws(d)}<h2>조문과 적용 시점</h2><p class="caption">출제연도 말과 2015년 말의 문언을 함께 읽는다. 이 사건에 적용할 법은 시행일과 경과규정에 따라 정한다.</p>
 ${d.laws.map(c=>historicalLaw(c,d.group.split('-')[1])).join('')}`;
 emphasize();
 const el=$('studyNote');el.value=get('study-'+key);const checks=[...$('studyChecks').querySelectorAll('input')];
 const copy=()=>{$('studyCopy').textContent=el.value||'위의 작성란에 답을 쓰면 여기에도 보여.'};
 copy();
 for(const c of checks){
  const k='study-check-'+key+'-'+fingerprint(d.check[c.value]);
  c.checked=get(k)==='1';c.onchange=()=>put(k,c.checked?'1':'0')
 }
 el.oninput=()=>{put('study-'+key,el.value);copy();for(const c of checks)if(c.checked){c.checked=false;c.onchange()}};
 $('next').innerHTML=`<button data-group="${d.group}">${material.groups[d.group].nodes.length}개 판단으로 나누어 쓰기</button><button data-route="${next}">다음 사건 · ${esc(BOOK.studies[next].title)}</button>`
}

function eventLaws(d){
 if(!d.events)return '';
 const bundles=new Map();
 for(const v of d.events){
  if(!bundles.has(v.day))bundles.set(v.day,[]);
  bundles.get(v.day).push(v)
 }
 return '<h2>사건 당시 시행본</h2><p class="caption">각 날짜에 시행 중이던 조문을 출제연도 말과 대조했다. 실제 적용에는 부칙과 경과규정도 살펴야 한다. 문언이 같으면 아래에 한 번만 싣는다.</p>'+
 [...bundles].map(([day,list])=>`<section class="unit event"><h3>${day.length===6?day.slice(0,4)+'년 '+Number(day.slice(4))+'월':lawDate(day)}　${esc(list[0].why)}</h3>${list.map(v=>`<p>${v.why!==list[0].why?esc(v.why)+'<br>':''}<a href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${v.mst}&amp;efYd=${v.ef}" target="_blank" rel="noopener">${esc(v.name)} ${v.number==='0'?'본문':'제'+esc(v.number)+'조'}</a><br><small>${lawDate(v.ef)} 시행 · ${v.same?'문언 동일':'출제연도 말과 다름'}</small></p>${v.same?'':'<p class="law">'+esc(v.text)+'</p>'}`).join('')}</section>`).join('')
}
const notebook={query:'',filter:'',year:'',exam:''};
function notebookPage(){
 const norm=t=>t.normalize('NFC').replace(/\s/g,'').toLowerCase();
 const rows=groups.map(g=>{
  const d=material.groups[g],[exam,year]=g.split('-'),size=d.nodes.length;
  let written=0,read=0,again=0;
  for(const n of d.nodes){
   if(get('exam-'+g+'-'+n.key).trim())written++;
   const a=get('grade-'+g+'-'+n.key);
   if(a==='read')read++;if(a==='again')again++
  }
  const names=d.nodes.flatMap(n=>[n.label,...n.laws.map(c=>{const l=material.laws[c][year];return l?l.name+l.label:'등기예규 제1061호'})]);
  const refs=[...material.cases,...material.lower].filter(r=>r.targets[g]).map(r=>r.no);
  return {g,d,exam,year,size,written,read,again,text:norm([groupName(g),d.title,d.structure,...names,...refs].join('|'))}
 });
 const sum=k=>rows.reduce((s,r)=>s+r[k],0);
 $('intro').innerHTML=`<div class="tagline">민법　·　2006–2015</div><h1>기출 암기장</h1><p class="lead">${rows.length}개 설문에 담긴 판단 ${sum('size')}개 중 ${sum('written')}개를 썼어. 근거를 대조한 판단은 ${sum('read')}개, 다시 볼 판단은 ${sum('again')}개야.</p>`;
 const opts=k=>[...new Set(rows.map(r=>r[k]))].map(v=>`<option>${esc(v)}</option>`).join('');
 $('page').innerHTML=examTabs()+`<div class="bookTools"><input type="search" id="bookQuery" placeholder="쟁점, 조문, 사건번호로 찾기" aria-label="기출 검색"><select id="bookYear" aria-label="출제 연도"><option value="">모든 연도</option>${opts('year')}</select><select id="bookExam" aria-label="시험 종류"><option value="">모든 시험</option>${opts('exam')}</select><select id="bookFilter" aria-label="검토 상태"><option value="">전체 설문</option><option value="new">미작성</option><option value="started">작성 중</option><option value="written">모두 작성</option><option value="again">다시 볼 판단이 있는 설문</option><option value="read">모든 근거 대조 마침</option></select></div><p class="caption">직접 쓴 답과 검토 표시는 이 브라우저에만 남아. 답을 고치면 해당 판단의 검토 표시가 풀려.</p><div id="bookTotal" role="status"></div><div id="bookRows"></div>`;
 $('next').innerHTML='';
 function refresh(){
  const q=notebook,words=q.query.trim().split(/\s+/).map(norm);
  const keep=rows.filter(r=>(!q.year||r.year===q.year)&&(!q.exam||r.exam===q.exam)&&words.every(w=>r.text.includes(w))&&(!q.filter||{new:!r.written,started:r.written>0&&r.written<r.size,written:r.written===r.size,again:r.again>0,read:r.read===r.size}[q.filter]));
  $('bookTotal').textContent=keep.length?'설문 '+keep.length+'개':'조건에 맞는 설문이 없어. 검색어나 범위를 바꿔 봐.';
  $('bookRows').innerHTML=keep.map(r=>`<section class="unit"><small>${esc(groupName(r.g))} · ${r.d.points}점</small><button class="bookOpen" data-group="${esc(r.g)}">${esc(r.d.title)}</button><p class="caption">${esc(r.d.structure)}</p><small>작성 ${r.written}/${r.size}　대조 ${r.read}/${r.size}${r.again?'　다시 보기 '+r.again:''}</small>${studyLink(r.g)}</section>`).join('')
 }
 for(const [id,k] of Object.entries({bookQuery:'query',bookYear:'year',bookExam:'exam',bookFilter:'filter'})){
  const el=$(id);el.value=notebook[k];el.oninput=()=>{notebook[k]=el.value;refresh()}
 }
 refresh()
}

function quarterPage(){
 const list=BOOK.quarters,rows=list.flatMap(q=>q.items);
 const count=f=>rows.filter(f).length;
 $('intro').innerHTML=`<div class="tagline">2016년부터 2026년 12월 8일까지</div><h1>앞선 판결로 어디까지 설명할 수 있을까</h1><p class="lead">기존 카드에 담긴 대법원 판결 ${count(r=>r.kind.includes('판결'))}건과 결정 ${count(r=>r.kind.includes('결정'))}건을 시간순으로 다시 읽는다. 먼저 2016년 세 사건에서 선례의 어떤 사실이 달라졌는지 살펴보자.</p>`;
 $('page').innerHTML=examTabs()+'<div class="routeSelect"><select id="routeList" aria-label="선고 분기"></select></div><div id="routeText"></div>';
 const label=q=>q.key.slice(0,4)+'년 '+q.key.slice(-1)+'분기'+(q===list.at(-1)?' (진행 중)':'')+' · '+(q.items.length?q.items.length+'건':'수록 없음');
 const links=refs=>refs.map(n=>source(n,n)).join(' · ');
 function show(key){
  const {row}=routeMenu(list,key,label,show,'앞 분기','다음 분기');
  put('quarter',row.key);
  if(hash().startsWith('quarters/')&&hash()!=='quarters/'+row.key)history.replaceState(null,'','#quarters/'+row.key);
  $('routeText').innerHTML=(row.items.length?row.items.map(r=>{
   const d=r.note,extra=d?d.refs.filter(n=>!r.old.includes(n)&&!r.new.includes(n)):[];
   return `<section class="unit"><h2>${esc(d?.title||r.name)}</h2>${source(r.no,'대법원 '+lawDate(r.date)+' '+r.no+' '+r.kind,r.serial)}
   ${d?`<h3>앞서 알 수 있던 것</h3><p class="prose">${esc(d.prior)}</p>`:''}
   ${r.old.length?'<p>2015년 말까지 선고된 판결<br>'+links(r.old)+'</p>':''}
   ${extra.length?'<p>원문을 따로 찾아 대조한 선례<br>'+links(extra)+'</p>':''}
   ${r.new.length?'<p>2016년부터 직전 분기까지 추가된 판결<br>'+links(r.new)+'</p>':''}
   ${!r.old.length&&!r.new.length?'<p class="caption">12월 8일 조사 자료 중 앞선 분기까지의 사건번호가 본문에서 확인되지 않았다.</p>':''}
   ${d?`<h3><label for="q-${r.serial}">${esc(d.question)}</label></h3><textarea id="q-${r.serial}" rows="4" placeholder="결론을 가르는 사실과 그 이유"></textarea><small>이 브라우저에만 저장돼.</small><h3>대법원의 판단과 주문</h3><p class="prose">${esc(d.decision)}</p><p class="standard">${esc(d.limits)}</p>
   <label class="grade">내 답과 대조<select id="review-${r.serial}"><option value="">검토 전</option><option value="again">결론부터 다시 보기</option><option value="decision">결론만 일치</option><option value="reason">이유까지 일치</option></select></label>`:''}
   ${d?.supplement?`<aside class="notice supplement"><b>조사 뒤에 확인한 선례</b> · ${links([d.supplement.no])}<p>${esc(d.supplement.note)}</p></aside>`:''}
   ${button(r.card,'이 사건의 판례문언 읽기')}</section>`
  }).join(''):'<p>이 분기에 선고된 판결이 현재 카드에 없어. 다음 분기로 넘어가면 돼.</p>')+
  `<p class="caption">2026년 12월 8일 조사에 쓴 원문 468건을 기준으로 센 결과야. 이후 확인한 판결은 아래 수치에서 제외했어. 2015년 말까지 선고된 판결이 등장한 사건은 ${count(r=>r.old.length)}건이고, 직전 분기까지 넓히면 총 ${count(r=>r.old.length||r.new.length)}건이야. 별도로 찾은 선례는 이 수치에서 뺐어. 번호만으로는 판례를 따랐는지 알 수 없어. ${count(r=>r.note)}건은 이유와 주문까지 대조했어. 독립 평가와 기준 도달 시점은 아직 측정하지 않았어.</p>`;
  const year=row.key.slice(0,4);
  $('routeText').insertAdjacentHTML('beforeend','<div id="yearReview"></div>');
  const tally=()=>{$('yearReview').innerHTML=yearReview(year)};
  tally();
  for(const r of row.items)if(r.note){
   const el=$('q-'+r.serial),k='quarter-note-'+r.no,review=$('review-'+r.serial),g='quarter-grade-'+r.no;
   el.value=get(k);review.value=get(g);review.disabled=!el.value.trim();
   review.onchange=()=>{put(g,review.value);tally()};
   el.oninput=()=>{put(k,el.value);review.disabled=!el.value.trim();if(review.value){review.value='';review.onchange()}}
  }
 }
 show(get('quarter')||'2016Q3')
}

function modelAnswer(d,key,ref){
 const notes=[];
 function sentence([role,t,no,note]){
  const [tone,stripe]=colors[roles.indexOf(role)];
  let marker='';
  if(no){
   const i=notes.length+1;
   marker=`<sup id="${key}-ref-${i}"><a href="#${key}-note-${i}" aria-label="근거 각주 ${i}">${i}</a></sup>`;
   notes.push(`<li id="${key}-note-${i}">${esc(note)} ${ref(no)} <a href="#${key}-ref-${i}" aria-label="근거 각주 ${i}에서 돌아가기">본문</a></li>`)
  }
  return `<span data-role="${role}" style="--tone:${tone};--stripe:${stripe}">${esc(t)}</span>${marker}`
 }
 const answer=d.model.map(([title,...ps])=>`<h2>${esc(title)}</h2><div class="prose annotated">${ps.map(p=>`<p>${p.map(sentence).join(' ')}</p>`).join('')}</div>`).join('');
 return '<p class="caption">위에서 체크한 항목은 답안에도 같은 색으로 표시돼. 조문은 문맥에 맞게 풀어 썼어. 정확한 문언은 아래 시행본에서 확인해.</p>'+answer+'<h3>답안의 근거</h3><ol class="notes">'+notes.join('')+'</ol>'
}

function yearReview(year){
 const papers=paperList.filter(r=>String(r.a.year)===year&&['법','원'].includes(r.a.exam));
 const reviewed=papers.filter(r=>get('checked-'+r.key)==='1').length;
 const qs=BOOK.quarters.filter(q=>q.key.startsWith(year));
 const lines=qs.map(q=>{
  const done=q.items.filter(r=>get('quarter-grade-'+r.no)).length;
  const result=q.items.filter(r=>['decision','reason'].includes(get('quarter-grade-'+r.no))).length;
  const reason=q.items.filter(r=>get('quarter-grade-'+r.no)==='reason').length;
  return `<li><a href="#quarters/${q.key}">${q.key.slice(-1)}분기</a>　${q.items.length?'대조 '+done+'/'+q.items.length+' · 결론 일치 '+result+' · 이유까지 '+reason:'수록 없음'}</li>`
 });
 return `<h2>${year}년 복습 기록</h2><p class="caption">이 브라우저에서 직접 대조한 기록이야. 결론이 맞은 건수에는 이유까지 맞은 사건도 들어가. 별도 평가에는 합산하지 않아.</p><ol class="notes yearTally">${lines.join('')}</ol>
 <h3>같은 해의 법행·법무사 기출</h3>
 <p class="caption">${papers.length?'기존 카드에 연결된 '+papers.length+'개 설문 중 '+reviewed+'개를 검토했어. 그해의 전 문항을 조사한 수치는 아니야.':'기존 카드에 연결된 설문이 없어.'}</p>${papers.map(r=>`<button class="inline" data-paper="${paperList.indexOf(r)}">${esc(examName(r.a))}${get('checked-'+r.key)==='1'?' · 검토함':''}</button>`).join('')}`
}
function restoreSection(k){
 const m=/^([a-z]+)-(?:note|ref)-[1-9]\d*$/.exec(k);
 if(m&&Object.hasOwn(BOOK.studies,m[1])){
  if(!$(k))startView(m[1],false);
  $(k)?.scrollIntoView();return true
 }
 if(k.startsWith('quarters/')&&BOOK.quarters.some(q=>q.key===k.slice(9))){
  put('quarter',k.slice(9));startView('quarters',false);return true
 }
 return false
}

function pilotPage(){
 const {closed:a,library:b}=BOOK.pilot;
 const qs=BOOK.quarters.filter(q=>a.quarters[q.key]);
 const cases=qs.flatMap(q=>q.items);
 const score=(x,k)=>x.total[k]+'/'+x.total.cases;
 $('intro').innerHTML=`<div class="tagline">첫 가림 진단　·　2016–2017년 수록 사건</div><h1>주문은 맞았는데<br>이유도 같았을까?</h1><p class="lead">두 답안 모두 상고 결과 8건을 맞혔다. 결론을 뒷받침한 이유까지 모두 맞힌 사건은 문제만 읽었을 때 4건, 선행판례를 검색할 수 있을 때 6건이었다.</p>`;
 $('page').innerHTML=examTabs()+`<section id="pilotResults"><div class="diagram"><b>이유까지 맞힌 사건</b><div class="fork">${[[a,'문제만'],[b,'판례 검색 허용']].map(([x,t])=>`<div><strong>${t}</strong><b>${score(x,'reason')}</b><span>결론 ${score(x,'result')} · 주문 ${score(x,'order')}</span></div>`).join('')}</div></div>
 <p>판단 22개 중 두 답안 모두 21개의 결론을 맞혔다. 결론과 이유를 함께 맞힌 판단은 각각 ${a.total.why}개와 ${b.total.why}개였다. 한 사건에서 한 요소라도 빠지면 그 사건은 완전 일치에서 빠진다.</p>
 <h2>자료를 보지 않아도 알고 있던 사건</h2>
 <p>서로 대화를 공유하지 않은 두 응시자가 같은 여덟 사건을 한 번씩 풀었다. 사건번호와 대법원의 판단을 가리고 원심 판단은 제시했다. 한쪽만 2015년 말까지 선고된 판결 350건을 검색할 수 있었다.</p>
 <p>어느 한쪽이라도 기억한다고 신고한 네 사건을 빼면 이유까지 맞힌 사건은 문제만 본 쪽 ${a.common.reason}/${a.common.n}, 검색을 허용한 쪽 ${b.common.reason}/${b.common.n}였다. 두 응시자의 차이와 자료의 효과를 분리하기에는 표본이 작다.</p>
 <h2>어디서 점수가 갈렸나</h2>
 <p>두 채점자는 각자 사전 기준에 따라 판단했다. 그 뒤 두 사람이 모두 인정한 항목만 세기로 했다. 첫 채점은 각각 ${a.initial.reason}건과 ${b.initial.reason}건, 두 번째 채점은 ${a.cross.reason}건과 ${b.cross.reason}건이었지만 인정한 항목이 달랐다.</p>
 ${cases.filter(r=>a.missed[r.no]||b.missed[r.no]).map(r=>`<section class="unit"><h3>${esc(r.note.title)}</h3>${source(r.no,r.no,r.serial)}
 ${a.missed[r.no]===b.missed[r.no]?'<p>두 답안 모두　'+esc(a.missed[r.no])+'</p>':[[a,'문제만'],[b,'검색 허용']].map(([x,label])=>`<p><b>${label}</b>　${esc(x.missed[r.no]||'모든 근거를 충족했다.')}</p>`).join('')}</section>`).join('')}
 <h2>처음 모두 맞힌 분기</h2>
 <p>두 쪽 모두 2016년 4분기에 처음으로 이유까지 전부 맞혔다. 한 건뿐이었고 양쪽이 모두 기억한 사건이다. 검색을 허용한 쪽은 이듬해 1분기까지 이어졌고 2분기에는 놓친 근거가 있었다.</p>
 <p class="caption">각 분기의 수록 사건 중 이유까지 일치한 건수다. 분기를 누르면 실제 판결과 대조할 수 있다.</p>
 ${qs.map(q=>{const u=a.quarters[q.key],v=b.quarters[q.key];return `<p class="pilotPeriod"><a href="#quarters/${q.key}">${q.key.slice(0,4)}년 ${q.key.slice(-1)}분기</a>　${u.cases?'문제만 '+u.reason+'/'+u.cases+'　검색 '+v.reason+'/'+v.cases:'수록 없음 · 미측정'}</p>`}).join('')}
 <p class="notice">기존 카드에서 고른 문제로 시행한 내부 진단이다. 출제자는 판결을 읽고 사실을 추렸다. 응시자의 사전 기억을 배제할 수 없다. 법행·법무사 시험 성적과 독립 예측의 최초 달성 기록에는 넣지 않는다.</p></section>`;
 $('next').innerHTML='<button data-route="followup">오답을 보완한 뒤의 측정</button><button data-route="quarters">분기별 판결 읽기</button>'
}

function followupPage(){
 const {info,main,less,single,withoutR}=BOOK.followup;
 const labels={완성:'시효가 완성됐는지 썼는가',시점:'누구를 기준으로 언제부터 세었는가',관계:'효력이 누구에게 미치는가',유추:'조문을 넓혀 적용할 이유가 있는가'};
 const practice={완성:'기간을 계산한 뒤 어느 권리가 남는지 한 문장 더 쓴다.',시점:'행위일과 그 행위를 알게 된 날을 나눈다. 누구의 인식을 기준으로 삼는지도 적는다.',관계:'두 사람 사이에 생긴 효과를 먼저 정한 뒤 다른 사람에게 미치는 근거를 찾는다.',유추:'조문이 직접 정한 범위를 밝힌다. 범위 밖이라면 두 사안에서 같은 이익을 보호할 필요가 있는지 설명한다.'};
 const states={'00':'양쪽 모두 놓침','01':'보완한 쪽만 충족','10':'기본 쪽만 충족','11':'양쪽 모두 충족'};
 const rounds=['정순','역순'];
 const count=(r,s)=>Object.values(r.states).filter(x=>x===s).length;
 const describe=r=>r.base.n?`${r.base.missed}건 → ${r.lesson.missed}건`:'평가할 사건 없음';
 const delta=main.map(r=>r.base.missed-r.lesson.missed);
 const verdict=delta.every(n=>n>0)?'두 번 모두 누락이 줄었다.':delta.every(n=>n<0)?'두 번 모두 누락이 늘었다.':delta.every(n=>!n)?'두 번 모두 누락 수가 같았다.':'핵심 근거 누락은 정순에서 같았고 역순에서 한 건 줄었다. 두 번 모두 줄어들지는 않았다.';
 const entries=BOOK.quarters.flatMap(q=>q.items.map(x=>({...x,period:q.key})));
 $('intro').innerHTML=`<div class="tagline">후속 측정　·　2018–2023년 중 8건</div><h1>한 번 놓친 판단을<br>다음 사건에서는 썼을까?</h1><p class="lead">${verdict} 첫 측정에서 놓친 네 가지를 골라 다른 판결 두 건씩으로 확인했다.</p>`;
 $('page').innerHTML=examTabs()+`<section id="followupResults">
 <div class="diagram"><b>놓친 핵심 근거 · 8건 중</b><div class="fork">${main.map((r,i)=>`<div><strong>${rounds[i]}</strong><b>${describe(r)}</b><span>기본 → 보완</span></div>`).join('')}</div></div>
 <p>네 응시자 모두 같은 선행판례 350건을 검색했다. 각 순서에서 한쪽에만 지난 오답 네 개를 고쳐 쓴 자료를 주었다. 사건마다 미리 정한 판단 한 가지의 결론과 근거를 함께 써야 통과한다.</p>
 <p class="caption">두 번의 비교에 같은 8건을 썼다. 두 채점자가 모두 인정한 부분만 셌다. 응시자도 달라서 자료만의 효과는 분리할 수 없다.</p>
 <h2>차이가 났던 단 한 사건</h2>
 <p>채권자가 갚으라고 독촉한 뒤 6개월 안에 채무자가 일부를 갚았다. 역순의 기본 답안은 법에 적힌 후속 조치 목록에 채무 승인이 없다는 이유로 독촉 시점의 시효중단을 부정했다. 보완 답안은 채무자가 스스로 빚을 인정했는데 다시 소송까지 요구할 이유가 없다고 보았다.</p>
 <p>대법원도 이 점을 들어 민법 제174조를 유추 적용했다. <a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=237075" target="_blank" rel="noopener">2020다46663 판결</a>에서 확인할 수 있다. 정순에서는 두 답안 모두 이 근거를 썼다.</p>
 <h2>서로 다른 곳에서 틀렸을까?</h2>
 ${main.map((r,i)=>`<p><b>${rounds[i]}</b>　보완한 쪽만 맞힌 사건 ${count(r,'01')}건, 기본 쪽만 맞힌 사건 ${count(r,'10')}건. 양쪽이 모두 놓친 사건은 ${count(r,'00')}건이다.</p>`).join('')}
 ${Object.entries(labels).map(([kind,title])=>`<h2>${title}</h2><p class="standard">${practice[kind]}</p>${Object.entries(info).filter(([,x])=>x.kind===kind).map(([k,x])=>{
  const c=entries.find(v=>v.no===x.no);
  return `<section class="unit followCase"><h3>${esc(c.note.title)}</h3><p class="caption">${source(c.no,c.no,c.serial)}　<a href="#quarters/${c.period}">해당 분기 읽기</a>${x.known?' · 사전 기억 신고':''}</p><p>${esc(x.test)}</p><p class="caption">${main.map((r,i)=>rounds[i]+'　'+states[r.states[k]]).join('<br>')}</p></section>`
 }).join('')}`).join('')}
 <h2>주문부터 이유까지 모두 맞힌 사건</h2>
 <p>한 사건에서 세 가지 판단과 근거, 상고 결과까지 모두 맞아야 한 건으로 세었다. 위에서는 놓친 수를, 여기서는 맞힌 수를 비교한다.</p>
 ${main.map((r,i)=>`<section class="unit"><h3>${rounds[i]}　기본 → 보완</h3><p>주문 ${r.base.order} → ${r.lesson.order}건<br>세 판단과 주문 ${r.base.result} → ${r.lesson.result}건<br>근거까지 모두 ${r.base.full} → ${r.lesson.full}건</p><small>각 판단과 근거를 한 쌍씩 세면 24개 중 ${r.base.reasons} → ${r.lesson.reasons}개</small></section>`).join('')}
 <h2>출제와 채점도 다시 살폈다</h2>
 <p>영업양도 사건은 판결이 먼저인 경우와 영업양도가 먼저인 경우를 모두 물었다. 어느 쪽이 실제 사건인지 가려낼 정보가 부족했는데도 하나의 주문을 요구했다. 네 답안 모두 주문 점수를 잃었다. 정순의 두 답안이 양도 후 소송의 상대효를 충분히 설명했는지에 대해서도 채점자가 갈렸다.</p>
 <p>원점수는 그대로 두고 이 사건을 뺀 7건을 다시 계산했다. 핵심 근거 누락은 ${withoutR.map((r,i)=>rounds[i]+' '+describe(r)).join(', ')}이다. 주문과 이유까지 맞힌 건수는 ${withoutR.map((r,i)=>rounds[i]+' '+r.base.full+'건 → '+r.lesson.full+'건').join(', ')}이다.</p>
 <p>세무사 보수 사건에서는 시효 완성 여부를 맞히고도 누구에게 유리한지 거꾸로 읽었다. 세무사가 피고이자 보수채권자였다. 원심이 보수를 일부 배척한 대목은 세무사에게 불리하다. <a href="https://www.law.go.kr/LSW/precInfoP.do?precSeq=230885" target="_blank" rel="noopener">2021다311111 판결</a>의 주문과 대조했다.</p>
 <h2>다른 기준으로도 확인하기</h2>
 <p>채점자별 핵심 근거 누락 수를 따로 보았다. 같은 순서에서 기본과 보완을 비교한다.</p>
 ${single.map((s,i)=>`<p>채점자 ${i+1}<br>${s.map((r,j)=>rounds[j]+'　'+describe(r)).join('<br>')}</p>`).join('')}
 <p>${less[0].base.n===8?'구체적 사실과 결론을 미리 기억한다고 신고한 사건은 없었다.':'누군가 미리 기억한다고 신고한 사건을 제외하면 '+less[0].base.n+'건이 남는다. '+less.map((r,i)=>rounds[i]+' '+describe(r)).join(', ')+'.'} 신고하지 않은 사전 지식은 남을 수 있다.</p>
 <h2>다음 답안에 남길 두 문장</h2>
 <p class="standard">시효가 완성되지 않았다. 따라서 보수채권자인 피고가 패소한 부분을 파기해야 한다.</p>
 <p>주문을 쓰기 전 권리자와 패소자를 대조한다. 피고라는 지위만 보고 채무자로 단정하지 않는다.</p>
 <p class="standard">최고를 받은 채무자가 6개월 안에 채무를 승인한 경우에는 민법 제174조를 유추 적용하여 최고 시에 시효가 중단된 것으로 본다.</p>
 <p>목록에 없는 조치라도 같은 취지로 다룰 수 있는 이유를 붙인다. 여기서는 채무자가 이미 빚을 인정해 다시 재판을 요구할 필요가 없다는 점이다.</p>
 <p class="notice">판결을 읽은 출제자가 이전 오류를 재검사할 사건을 골랐다. 원심 판단과 쟁점도 제공했다. 전체 판례의 예측 정확도나 시험 성적으로 환산할 수 없다.</p></section>`;
 $('next').innerHTML='<button data-route="census">118건 전체 대조</button><button data-route="pilot">첫 측정 다시 읽기</button>'
}

// 같은 사건의 같은 판단을 짝지어 센다. 순서 두 번을 독립 사건 수로 더하지 않는다.
function censusPairs(rows,kind='reason'){
 const values=x=>kind==='single'?[x]:kind==='order'?[x[0]]:kind==='full'?[x.includes('-')?'-':x==='11111'?'1':'0']:kind==='judgment'?[x[1],x[3]]:[x[2],x[4]];
 return [0,2].map(i=>{
  const r={n:0,base:0,lesson:0,gain:0,loss:0};
  for(const {scores:s} of rows){
   const a=values(s[i]),b=values(s[i+1]);
   a.forEach((v,j)=>{
    if(v==='-')return;
    r.n++;r.base+=v==='0';r.lesson+=b[j]==='0';
    r.gain+=v+b[j]==='01';r.loss+=v+b[j]==='10'
   })
  }
  return r
 })
}
function censusPage(){
 const {rows,judges}=BOOK.census;
 const post=rows.filter(r=>r.date>='2018'),primary=censusPairs(post);
 const decisions=censusPairs(post,'judgment');
 const rounds=['첫 순서','역순'],diff=primary.map(r=>r.base-r.lesson);
 const result=diff.every(x=>x>0)?'두 번 모두 누락이 줄었다.':diff.every(x=>x<0)?'두 번 모두 누락이 늘었다.':diff.every(x=>!x)?'두 번 모두 누락 수가 같았다.':'두 번의 비교에서 같은 방향의 변화는 확인되지 않았다.';
 const arrow=r=>r.base+' → '+r.lesson;
 const pair=a=>a.map((v,i)=>rounds[i]+' '+arrow(v)).join(' · ');
 const recurring=post.flatMap(r=>[2,4].filter(j=>!r.disputed[j/2-1]&&r.scores.every(s=>s[j]==='0')).map(j=>({r,j})));
 const repeat=pattern=>post.reduce((n,r)=>n+[2,4].filter(j=>r.scores.map(x=>x[j]).join('')===pattern).length,0);
 const subgroup=(label,set)=>`<p><b>${label} ${set.length}건</b><br>${pair(censusPairs(set))}</p>`;
 const other=(label,kind)=>{const a=censusPairs(post,kind);return `<p><b>${label} · ${a[0].n}개 중</b><br>${pair(a)}</p>`};
 $('intro').innerHTML=`<div class="tagline">전수 대조　·　2016–2026년 118건</div><h1>오답을 고쳐 읽으면<br>다음 판결도 더 잘 쓸까?</h1><p class="lead">${result} 보완 자료를 만든 시기 이후의 107건에서 판단 두 개씩, 총 214개를 비교했다. 역순에서는 차이가 한 개에 그쳤다.</p>`;
 $('page').innerHTML=examTabs()+`<section id="censusResults">
 <div class="diagram"><b>결론이나 근거를 놓친 판단 · 214개 중</b><div class="fork">${primary.map((r,i)=>`<div><strong>${rounds[i]}</strong><b>${arrow(r)}</b><span>기본 → 보완</span></div>`).join('')}</div></div>
 <p>2015년 말까지의 선행판례 350건을 양쪽에 똑같이 주었다. 한쪽만 첫 진단의 오답 네 개를 고쳐 쓴 글을 더 읽었다. 시효 완성, 판단의 기준 시점, 효력이 미치는 사람, 유추 적용의 이유를 다룬 글이다. 선고 연도와 사건의 사실관계를 주고 주문과 이유를 쓰게 했다. 다른 두 응시자에게는 순서를 뒤집어 같은 일을 맡겼다.</p>
 <h2>새로 맞힌 만큼, 새로 놓친 것도 본다</h2>
 ${primary.map((r,i)=>`<p>${rounds[i]}에서는 보완한 쪽만 맞힌 판단이 <b>${r.gain}개</b>, 기본 쪽만 맞힌 판단이 <b>${r.loss}개</b>였다. 두 쪽 모두 놓친 판단은 ${r.base-r.gain}개였다.</p>`).join('')}
 <p class="standard">두 번 다 보완한 쪽만 맞힌 판단은 ${repeat('0101')}개, 두 번 다 기본 쪽만 맞힌 판단은 ${repeat('1010')}개였다. 네 답안 모두에서 놓친 판단은 ${repeat('0000')}개다.</p>
 <p>두 차례 모두 보완한 쪽만 충족한 항목은 다음 세 가지다. 서로 다른 사건의 판단이므로 같은 보완 문장이 세 차례 효과를 냈다고 볼 수는 없다.</p>
 ${post.flatMap(r=>[2,4].filter(j=>r.scores.map(x=>x[j]).join('')==='0101').map(j=>`<p>${source(r.no,r.no,r.serial)}<br>${esc(r.focus[j/2-1])}</p>`)).join('')}
 <h2>결론과 주문을 따로 보면</h2><p class="caption">아래 수치는 모두 놓친 개수다. 왼쪽은 기본, 오른쪽은 보완이다.</p>
 ${other('판단의 결론만','judgment')}
 <p><b>결론은 맞고 근거만 놓친 판단 · 214개 중</b><br>${pair(primary.map((r,i)=>({base:r.base-decisions[i].base,lesson:r.lesson-decisions[i].lesson})))}</p>
 ${other('주문과 그 범위','order')}${other('주문·두 판단·두 근거 중 하나라도 누락','full')}
 <p>영업양도 사건은 지문만으로 두 사실의 선후를 확정할 수 없다. 양쪽의 법리 판단은 채점하되 주문과 전체 일치에서는 제외했다.</p>
 <h2>이전 여덟 건을 빼도 같은가?</h2>
 ${subgroup('앞서 다룬',post.filter(r=>r.prior))}${subgroup('그 밖의',post.filter(r=>!r.prior))}
 ${subgroup('출발기인 2016–2017년',rows.filter(r=>r.date<'2018'))}${subgroup('출발기를 포함한 전체',rows)}
 <p>앞선 여덟 건을 빼면 역순의 차이가 사라진다. 후속 107건에서 관찰한 감소가 새 사건에 안정적으로 이어졌다고 말하기는 어렵다.</p>
 <p class="caption">앞선 여덟 건도 이번에는 사건마다 두 판단을 평가했다. 한 판단만 골라 본 <a href="#followup">지난 측정</a>과 점수를 직접 비교할 수 없다. 출발기에는 보완 자료의 바탕이 된 사건이 포함돼 있다.</p>
 <h2>두 채점자의 눈이 달랐을 때</h2>
 <p>답안마다 어느 조건인지 가리고 순서를 섞었다. 두 채점자가 모두 결론과 근거를 인정해야 통과시켰다. 한 사람씩 따로 집계하면 다음과 같다.</p>
 ${judges.map((a,i)=>`<p>채점자 ${i+1} · 214개 중 누락<br>${pair(a)}</p>`).join('')}
 ${post.some(r=>r.known)?subgroup('미리 기억한다고 신고한 사건을 뺀',post.filter(r=>!r.known)):'<p>후속 사건 중 사실과 결론을 미리 기억한다고 신고한 건은 없었다.</p>'}
 <p>역순에서는 어느 채점자의 기준을 쓰는지에 따라 차이의 방향까지 바뀐다. 2024다310980의 역순 보완 답안은 채점용 사본을 만든 뒤 한 차례 고쳐졌다. 모든 집계에는 두 사람이 실제로 채점한 첫 답안을 썼다.</p>
 <p class="notice">법학고양이 확보한 대법원 원문 중 2016년 이후 자료를 기준으로 했다. 카드 79건과 카드로 만들지 않은 39건을 포함한다. 출제자는 원문을 읽었고 응시자도 판결을 이미 알 수 있다. 응시자 차이도 있어 보완 자료의 인과효과나 실제 시험 성적을 뜻하지 않는다.</p>
 <h2>다음에는 어디부터 고칠까?</h2>
 <p>네 답안 모두 놓친 ${repeat('0000')}개 중 두 채점자가 모든 답안의 결론과 근거에 같은 판정을 내린 항목은 ${recurring.length}개다. 먼저 지문에 필요한 사실이 갖춰졌는지 확인하고, 답안에서 빠진 부분을 원문과 대조할 수 있다.</p>
 <details id="repeatList" class="censusPeriod"><summary>이견 없이 네 번 놓친 판단 ${recurring.length}개</summary>${recurring.map(({r,j})=>`<p>${source(r.no,r.no,r.serial)}<br>${esc(r.focus[j/2-1])}<br><span class="caption">${r.scores.every(s=>s[j-1]==='1')?'네 답안 모두 결론은 맞고 근거가 부족했다.':r.scores.every(s=>s[j-1]==='0')?'네 답안 모두 결론부터 다시 살펴야 한다.':'결론이 빠진 답안과 근거가 부족한 답안이 섞여 있다.'}</span></p>`).join('')}</details>
 <h2>선고 순서로 다시 보기</h2><p>각 분기에 놓친 판단 수를 표시했다. 분기를 펼치면 사건별 결과와 국가법령정보센터 원문을 볼 수 있다. 자료가 없는 분기는 건너뛰었다.</p>
 <div id="censusPeriods"></div></section>`;
 const periods=new Map();
 for(const r of rows){
  const period=r.date.slice(0,4)+'년 '+Math.ceil(+r.date.slice(4,6)/3)+'분기';
  if(!periods.has(period))periods.set(period,[]);
  periods.get(period).push(r)
 }
 const detail=x=>['주문','첫 판단','둘째 판단'].map((t,i)=>!i?x[0]==='-'?'주문 유보':x[0]==='1'?'주문 일치':'주문 불일치':t+(x[2*i]==='1'?' 충족':x[2*i-1]==='1'?' 근거 누락':' 결론 불충족')).join(' · ');
 $('censusPeriods').innerHTML=Array.from(periods,([q,set])=>`<details class="censusPeriod"><summary>${q}　${set.length}건<span>${pair(censusPairs(set))}</span></summary>${set.map(r=>`<section class="censusCase"><h3>${esc(r.title)}</h3><p class="caption">${source(r.no,r.no,r.serial)} · ${r.date.slice(0,4)}. ${+r.date.slice(4,6)}. ${+r.date.slice(6)}. · ${r.card?'수록':'원문 대조'}${r.prior?' · 앞서 다룬 사건':''}</p><p>첫 판단　${esc(r.focus[0])}<br>둘째 판단　${esc(r.focus[1])}</p>${rounds.map((t,i)=>`<p><b>${t}</b><br>기본　${detail(r.scores[2*i])}<br>보완　${detail(r.scores[2*i+1])}</p>`).join('')}</section>`).join('')}</details>`).join('');
 $('next').innerHTML='<button data-route="cycle2">판단 49개를 다시 검수한 결과</button><button data-route="followup">후속 여덟 사건 다시 읽기</button><button data-route="quarters">분기별 판결 읽기</button>'
}

// 한 판단의 근거가 인정된 경우에만 통과한다. 재검수한 사건과 나머지 사건을 구분한다.
function cycleData(){
 const {outcome,audit,judges}=BOOK.cycle2;
 const rows=BOOK.census.rows.map(r=>({...r,old:r.scores,...outcome[r.no]}));
 const post=rows.filter(r=>r.date>='2018'),index=new Map(rows.map(r=>[r.no,r]));
 const selected=new Map(audit.map(a=>[a.no+'-'+a.item,a]));
 const touched=new Set(audit.map(a=>a.no));
 const cells=post.flatMap(r=>[1,2].map(i=>({r,i,a:selected.get(r.no+'-'+i)})));
 const items=list=>censusPairs(list.map(({r,i})=>({scores:r.scores.map(s=>s[2*i])})), 'single');
 return {rows,post,index,judges,audit,cells,items,outside:post.filter(r=>!touched.has(r.no))}
}
function cyclePage(){
 const {rows,post,index,judges,audit,cells,items,outside}=cycleData();
 const main=censusPairs(post),old=censusPairs(post.map(r=>({scores:r.old})));
 const targeted=cells.filter(c=>c.a),unchanged=cells.filter(c=>!c.a);
 const accepted=audit.reduce((n,a)=>n+(a.accepted||0),0);
 const names=['첫 순서','역순'];
 const arrow=v=>v.base+' → '+v.lesson;
 const pair=arr=>arr.map((r,i)=>names[i]+' '+arrow(r)).join(' · ');
 const line=(title,arr)=>`<p><b>${title}</b><br>${pair(arr)}</p>`;
 const direction=a=>a.every(r=>r.base>r.lesson)?'두 번 모두 누락이 줄었다.':a.every(r=>r.base<r.lesson)?'두 번 모두 누락이 늘었다.':a.every(r=>r.base===r.lesson)?'두 번 모두 누락 수가 같았다.':'두 번의 결과가 같은 방향으로 움직이지 않았다.';
 const state=(s,i)=>s[2*i]==='1'?'충족':s[2*i-1]==='1'?'근거 부족':'결론 미충족';
 const repeated=targeted.filter(({r,i})=>r.scores.every(s=>s[2*i]==='0'));
 const priority=repeated.filter(({r,i})=>!r.disputed[i-1]);
 const fixed=targeted.filter(({r,i})=>r.scores.every(s=>s[2*i]==='1'));
 const heading={지문:'사실이나 물음이 빠진 경우',기준:'채점 조건을 고친 경우',답안:'답안의 판단이나 근거가 부족한 경우'};
 const detail=a=>{
  const r=index.get(a.no);
  return `<article class="censusCase"><h3>${esc(r.focus[a.item-1])}</h3>
  <p class="caption">${source(a.no,a.no,r.serial)} · ${r.date.slice(0,4)}. ${+r.date.slice(4,6)}. ${+r.date.slice(6)}.</p>
  <p>${esc(a.note)}</p>
  ${a.accepted!==null?`<p class="standard">종전 답안 4개 중 ${a.accepted}개를 다시 인정했다.</p>`:''}
  <p class="caption">${names.map((t,i)=>t+'　'+state(r.scores[2*i],a.item)+' → '+state(r.scores[2*i+1],a.item)).join('<br>')}</p></article>`
 };
 $('intro').innerHTML=`<div class="tagline">두 번째 전수 대조　·　118건</div><h1>네 답안이 모두 놓쳤다면<br>무엇을 고쳐야 할까?</h1><p class="lead">지난번에 두 채점자가 일치해 오답으로 본 판단 49개를 판결문과 다시 대조했다. 18개는 문제에, 13개는 채점 기준에, 18개는 답안에 주된 원인이 있었다.</p>`;
 $('page').innerHTML=examTabs()+`<section id="cycleResults">
 <h2>같은 답안을 다시 읽었더니</h2>
 <p>채점 기준을 고친 13개 판단에는 종전 답안이 네 개씩 있다. 문장을 한 글자도 바꾸지 않고 새 기준으로 채점하자 <b>52개 중 ${accepted}개</b>를 두 검수자가 모두 인정했다. 채점자도 바뀌었으므로 기준 변경만의 효과로 볼 수는 없다.</p>
 <p>${source('2018다22008','이행권고결정 사건',index.get('2018다22008').serial)}에서는 네 답안이 모두 인정됐다. 시효 만료가 다시 임박해 재소할 필요가 있다는 설명이면 충분했다. 소송 횟수를 제한하는 규정이 없다는 말까지 요구했던 게 문제였다.</p>
 <p>${source('2017다276679','입찰담합 사건',index.get('2017다276679').serial)}에서는 시효기간을 쓰라는 조건을 없애도 네 답안 모두 통과하지 못했다. 차수별 계약일만 지목하고, 그때 각각의 공사대금이 구체적으로 확정됐는지 살펴야 하는 이유를 충분히 설명하지 못했다.</p>
 <h2>118건을 처음부터 다시 풀었다</h2>
 <p>모든 응시자에게 고친 지문과 선행판례 350건, 지난번의 보완 문단을 주었다. 한쪽에만 답안을 다 쓴 뒤 읽을 질문 네 가지를 더 주었다. 네 응시자는 각자 따로 답했다.</p>
 <section class="standard"><b>답안을 다시 읽을 때</b><ol><li>누가 어떤 자격으로 행사한 권리인가?</li><li>그 판단을 뒷받침하는 사실이 기록에 있는가?</li><li>어느 청구가 언제부터 언제까지 남는가?</li><li>원심에서 진 사람과 불복 범위가 주문에 맞는가?</li></ol></section>
 <div class="diagram"><b>후속 107건에서 놓친 판단 · 214개 중</b><div class="fork">${main.map((r,i)=>`<div><strong>${names[i]}</strong><b>${arrow(r)}</b><span>기존 → 점검 추가</span></div>`).join('')}</div></div>
 <p>${direction(main)} 결론과 근거를 모두 써야 한 판단을 충족한다. 두 검수자가 모두 인정한 답만 통과시켰다.</p>
 ${main.map((r,i)=>`<p>${names[i]}에서는 추가 점검을 한 쪽만 맞힌 판단이 ${r.gain}개, 기존 쪽만 맞힌 판단이 ${r.loss}개였다.</p>`).join('')}
 <p class="standard">첫 순서에서는 8개 줄었지만 역순에서는 4개 늘었다. 두 채점자가 각자 매긴 점수에서도 방향이 같았다. 추가 점검의 효과가 반복해서 나타났다고 보기는 어렵다.</p>
 <h2>고친 문제 밖에서도 통했을까?</h2>
 <p>49개 판단이 들어 있는 43건을 통째로 빼면 64건이 남는다. 이 사건들에서는 ${direction(censusPairs(outside))}</p>
 <p class="caption">아래는 모두 놓친 개수다. 왼쪽은 기존 자료, 오른쪽은 점검 질문을 추가한 조건이다.</p>
 ${line('검수 대상이 없던 64건 · 128개',censusPairs(outside))}
 ${line('다시 검수한 판단 49개',items(targeted))}
 ${line('나머지 판단 165개',items(unchanged))}
 ${line('출발기 11건까지 포함한 전체 236개',censusPairs(rows))}
 <p>다시 검수한 49개 중 새 답안 네 개가 모두 맞힌 판단은 ${fixed.length}개다. 네 개 모두 여전히 놓친 판단은 ${repeated.length}개다. 처음부터 전부 놓친 항목을 모았으므로 이 수치만으로 점검법의 효과를 평가할 수 없다.</p>
 ${priority.length?`<details class="censusPeriod" id="cyclePriority"><summary>두 번의 전수 대조에서 여덟 답안이 모두 놓친 판단 ${priority.length}개<span>두 번 모두 채점자가 일치한 항목</span></summary><p>각 항목의 첫 검수에서 지적한 원인과 다시 읽을 판결이다. 처음에 고친 부분이 여전히 문제인지는 다음 검수에서 확인한다.</p>${priority.map(({r,i,a})=>`<p>${source(r.no,r.no,r.serial)} · 첫 진단은 ${a.kind}<br>${esc(r.focus[i-1])}</p>`).join('')}</details>`:''}
 <h2>한 물음을 고치고 다른 답을 놓쳤다</h2>
 <p>지난번 네 답안이 모두 맞힌 판단 97개 중 83개는 이번에도 모두 맞혔다. 반대로 네 답안 전부가 놓친 판단이 하나 있었다.</p>
 <p>${source('2019다203811','명의신탁 사건',index.get('2019다203811').serial)}에서 수탁자가 배당금을 실제로 받았는지 구별하도록 지문을 고쳤다. 새 답안들은 매수인이 매도인에게 소유권이전을 요구할 권리를 잃었다고 썼다. 하지만 등기가 무효여서 소유권이 매도인에게 남아 있다가 경매로 이전의무를 이행할 수 없게 된 경위를 충분히 설명하지 않았다.</p>
 <p>한 사건의 두 판단은 이렇게 엇갈릴 수 있다. 지문을 고친 탓인지 응시자나 채점자가 달라진 영향인지는 이번 결과만으로 구별할 수 없다.</p>
 <h2>두 결론 사이에 빠진 이유</h2>
 <p>임대차계약서를 세 번 쓴 사건에서 지난 답안은 상계와 공제를 구별했다. 그래도 보증금에서 밀린 차임을 뺄 수 있는 이유가 부족했다. 판결문에 따라 그 사이를 채우면 다음과 같다.</p>
 <section class="cycleOpinion">
 <p class="caption">판결 이유를 바탕으로 다시 쓴 문장</p>
 ${prose([
 ['사실관계','임대인과 임차인은 세 차례에 걸쳐 계약서를 썼다. 첫 두 계약에서 밀린 차임의 시효는 임대차가 계속되는 동안 완성됐다. 원심은 상계를 허용하지 않고 보증금에서 공제할 수 있는지는 살피지 않았다.'],
 ['조문','민법 제495조　'+articles['민법 제495조'].text],
 ['법리','임대인이 보증금을 돌려줄 의무는 원칙적으로 임대차가 끝나야 이행기가 된다.'],
 ['적용','이 사건에서는 그 전에 차임채권의 소멸시효가 완성됐다. 임대인이 미리 기한의 이익을 포기했다는 등의 특별한 사정도 드러나지 않았다. 따라서 시효가 끝나기 전에 두 채권을 상계할 수 있는 상태였다고 보기 어렵다.'],
 ['쟁점','그렇다면 보증금을 돌려줄 때에도 밀린 차임을 빼지 못하는가.'],
 ['사실관계','임대인은 밀린 차임을 당장 충당하지 않고 보증금을 다음 계약으로 넘겼다. 임차인도 목적물을 돌려주거나 보증금을 돌려받지 않은 채 계약을 이어 온 것으로 보인다. 종전의 밀린 차임은 보증금에서 공제하지 않기로 합의했다고 볼 자료도 부족하다.'],
 ['법리','임대인이 보증금으로 정산하리라 믿었고 임차인도 이를 묵시적으로 받아들였다면 그 신뢰를 보호할 필요가 있다. 이런 경우에는 민법 제495조를 유추 적용하여 시효가 완성된 연체차임도 보증금에서 공제할 수 있다.'],
 ['적용','이 사건에서도 당사자들이 마지막에 보증금으로 정산할 것을 전제로 계약을 이어 왔다고 볼 여지가 있다. 따라서 원심은 임차인이 목적물을 실제로 돌려줄 때 종전 차임을 공제할 수 있는지도 판단했어야 한다.'],
 ['주문','원심판결 중 임대인이 패소한 19,473,020원과 그 지연손해금 부분을 파기해 수원지방법원에 환송한다. 나머지 상고는 기각한다.']
 ],'cycle2-opinion')}</section>
 <p class="caption">조문은 <a target="_blank" rel="noopener" href="https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=${articles['민법 제495조'].mst}&amp;efYd=${articles['민법 제495조'].ef}">민법 ${lawDate(articles['민법 제495조'].ef)} 시행본</a>의 문언이다. 두 판결의 해석은 각 선고 당시를 기준으로 읽는다.</p>
 <p class="caption">① ${source('2016다211309','2016년 선행판결',index.get('2016다211309').serial)}은 상계와 공제의 근거를 나눴다.<br>② ${source('2024다302217','2025년 후속판결',index.get('2024다302217').serial)}은 계약서를 새로 쓴 경우를 다뤘다. 해당 금액을 모두 공제하라고 확정한 단계는 아니다.</p>
 <h2>검수 기록 49개</h2>
 <p>판결마다 무엇을 고쳤는지와 새 답안의 결과를 함께 읽는다. 사건번호를 누르면 국가법령정보센터의 판결문이 열린다.</p>
 <div id="cycleAudit">${Object.entries(heading).map(([kind,title])=>{
  const part=targeted.filter(c=>c.a.kind===kind);
  return `<details class="censusPeriod"><summary>${title} · ${part.length}개<span>${pair(items(part))}</span></summary>${part.map(c=>detail(c.a)).join('')}</details>`
 }).join('')}</div>
 <h2>무엇을 세느냐에 따른 차이</h2>
 ${line('결론만 본 경우 · 214개',censusPairs(post,'judgment'))}
 ${line('주문을 놓친 사건 · 106건',censusPairs(post,'order'))}
 ${line('주문·판단·근거 중 하나라도 빠진 사건 · 106건',censusPairs(post,'full'))}
 <p>영업양도 사건은 선후관계를 확정할 수 없어 지난번과 같이 주문과 전체 일치의 분모에서 뺐다.</p>
 ${judges.map((j,i)=>line('채점자 '+(i+1)+' · 214개',j)).join('')}
 ${post.some(r=>r.known)?line('미리 기억한다고 신고한 사건을 제외한 '+post.filter(r=>!r.known).length+'건',censusPairs(post.filter(r=>!r.known))):'<p>네 응시자 모두 지문을 읽기 전에 구체적 사실과 결론을 함께 기억한 사건이 없다고 신고했다. 사전 지식의 영향을 배제할 수는 없다.</p>'}
 <h2>지난 측정과 나란히 읽기</h2>
 ${line('지난번 · 선행판례 → 첫 보완 문단 추가',old)}
 ${line('이번 · 첫 보완 문단 → 점검 질문 추가',main)}
 <p class="notice">지난번과 응시자, 순서, 지문 17건과 채점 기준 13개가 달라졌다. 두 실험의 점수 차이에는 이 변화가 섞여 있다. 같은 사건을 반복해 살핀 결과이므로 처음 접한 사건의 예측 성적으로 쓰지 않는다.</p>
 <h2>선고일순으로 대조하기</h2>
 <p>첫 순서와 역순에서 각각 기존 자료와 점검 질문을 추가한 결과를 비교한다. 각 판단은 결론과 근거, 주문은 파기 범위까지 본다.</p>
 <div id="cycleCases">${[...new Set(rows.map(r=>r.date.slice(0,4)))].map(y=>{
  const part=rows.filter(r=>r.date.startsWith(y));
  const describe=s=>[1,2].map(i=>state(s,i)).join(' · ')+' · '+(s[0]==='-'?'주문 유보':s[0]==='1'?'주문 일치':'주문 불일치');
  return `<details class="censusPeriod"><summary>${y}년 · ${part.length}건<span>${pair(censusPairs(part))}</span></summary>${part.map(r=>`<article class="censusCase"><h3>${esc(r.title)}</h3><p>${source(r.no,r.no,r.serial)} · ${+r.date.slice(4,6)}월 ${+r.date.slice(6)}일</p><p>첫 판단　${esc(r.focus[0])}<br>둘째 판단　${esc(r.focus[1])}</p>${names.map((t,i)=>`<p><b>${t}</b><br>기존　${describe(r.scores[i*2])}<br>추가　${describe(r.scores[i*2+1])}</p>`).join('')}</article>`).join('')}</details>`
 }).join('')}</div></section>`;
 emphasize();
 $('next').innerHTML='<button data-route="reasoning">빠진 이유를 한 문장으로</button><button data-route="census">첫 전수 대조 다시 읽기</button><button data-route="quarters">분기별 판결 읽기</button>'
}

// 같은 판단끼리 비교한다. 두 번째 전수 대조에서 회귀한 항목은 반복 누락에 넣지 않는다.
function reasoningData(){
 const {outcome,repair,judges,lengths}=BOOK.reasoning;
 const rows=BOOK.census.rows.map(r=>({...r,...outcome[r.no]}));
 const post=rows.filter(r=>r.date>='2018');
 const titles=new Map(repair.map(a=>[a.no+'-'+a.item,a]));
 const cells=post.flatMap(r=>[1,2].map(i=>({r,i,a:titles.get(r.no+'-'+i)})));
 const target=cells.filter(c=>c.a?.repeat),rest=cells.filter(c=>!c.a?.repeat);
 const hits=list=>censusPairs(list.map(({r,i})=>({scores:r.scores.map(s=>s[2*i])})),'single');
 return {rows,post,judges,lengths,cells,target,rest,hits}
}
function reasoningPage(){
 const {rows,post,judges,lengths,cells,target,rest,hits}=reasoningData();
 const names=['첫 순서','역순'],main=hits(target),other=hits(rest);
 const arrow=v=>(v.n-v.base)+' → '+(v.n-v.lesson);
 const compare=arr=>arr.map((r,i)=>names[i]+' '+arrow(r)).join(' · ');
 const line=(title,arr)=>`<p><b>${title}</b><br>${compare(arr)}</p>`;
 const verdict=main.every(v=>v.gain>v.loss)?'두 번 모두 더 많은 판단을 맞혔다.':main.every(v=>v.gain<v.loss)?'두 번 모두 맞힌 판단이 줄었다.':main.every(v=>v.gain===v.loss)?'두 번 모두 맞힌 수가 같았다.':'첫 순서에서는 맞힌 수가 줄었고, 역순에서는 늘었다.';
 const state=(s,i)=>s[2*i]==='1'?'충족':s[2*i-1]==='1'?'근거 부족':'결론 미충족';
 const entry=({r,i,a})=>`<section class="reasonCase">
 <p class="caption">${source(a.no,a.no,r.serial)}　${r.date.slice(0,4)}. ${+r.date.slice(4,6)}. ${+r.date.slice(6)}.</p>
 <h3>${esc(r.focus[i-1])}</h3>
 ${a.repeat?`<p class="caption">이전 여덟 답안 중 결론을 맞힌 답안 ${a.pastHits}개</p>`:''}
 <p>${esc(a.fact)}</p>
 <p class="standard">${esc(a.line)}</p>
 <p class="caption">${esc(a.limit)}</p>
 <p class="caption">${names.map((n,j)=>n+'　'+state(r.scores[2*j],i)+' → '+state(r.scores[2*j+1],i)).join('<br>')}</p></section>`;
 const transition=pattern=>target.filter(({r,i})=>r.scores.map(x=>x[2*i]).join('')===pattern).length;
 const regression=cells.find(c=>c.a&&!c.a.repeat);
 $('intro').innerHTML=`<div class="tagline">세 번째 전수 대조　·　118건</div><h1>강도를 높이면<br>이유까지 맞힐까?</h1><p class="lead">앞서 여덟 답안이 모두 놓친 판단 18개를 다시 물었다. 같은 자료로 추론 강도를 한 단계 높였을 때 ${verdict}</p>`;
 $('page').innerHTML=examTabs()+`<section id="reasonResults">
 <div class="diagram"><b>결론과 이유를 모두 맞힌 판단 · 18개 중</b><div class="fork">${main.map((r,i)=>`<div><strong>${names[i]}</strong><b>${arrow(r)}</b><span>높음 → 한 단계 높임</span></div>`).join('')}</div></div>
 <p>이번에는 <b>맞힌 수</b>를 센다. 선행판례 350건과 첫 보완 문단을 똑같이 제공했다. 두 번째 실험의 추가 점검 질문은 양쪽 모두 빼고 지문과 채점 기준은 유지했다.</p>
 ${main.map((r,i)=>`<p>${names[i]}에서 강도를 높인 쪽만 맞힌 판단은 ${r.gain}개, 기존 쪽만 맞힌 판단은 ${r.loss}개였다.</p>`).join('')}
 <p class="standard">두 순서에서 모두 강도를 높인 쪽만 맞힌 판단은 ${transition('0101')}개다. 네 답안 모두 놓친 판단은 ${transition('0000')}개다.</p>
 <p>반복 누락 18개 중 두 순서에서 공통으로 상향 조건만 맞힌 판단은 없었다. 지금은 일괄 상향보다 남은 13개에서 빠진 결론이나 근거를 원문에서 직접 확인하는 편이 더 유용하다.</p>
 <h2>결론을 놓쳤을까, 이유를 놓쳤을까?</h2>
 <p>같은 오답으로 기록됐어도 앞선 여덟 답안에서 어디까지 썼는지는 달랐다. 다음은 채점 도중에 추가한 분석이다. 숫자는 이번에 결론과 이유를 함께 맞힌 판단의 수다.</p>
 ${line('결론은 여덟 번 모두 맞힌 5개',hits(target.filter(c=>c.a.pastHits===8)))}
 ${line('결론부터 여덟 번 모두 놓친 8개',hits(target.filter(c=>c.a.pastHits===0)))}
 ${line('답안마다 달랐던 5개',hits(target.filter(c=>c.a.pastHits>0&&c.a.pastHits<8)))}
 <h2>다른 판단도 함께 확인했다</h2>
 ${line('나머지 판단 196개',other)}
 ${line('후속 107건의 판단 214개',hits(cells))}
 ${line('출발기까지 포함한 118건의 판단 236개',censusPairs(rows))}
 ${line('후속 주문과 범위 · 106건',censusPairs(post,'order'))}
 ${line('주문과 두 판단의 근거까지 전부 일치 · 106건',censusPairs(post,'full'))}
 <p class="caption">영업양도 사건은 지문으로 선후를 확정하기 어려워 주문과 전체 일치의 분모에서만 제외했다. 같은 사건을 두 번 풀었으므로 결과를 더하지 않는다.</p>
 <p>후속 전체에서 이유까지 갖춘 판단은 두 차례 모두 늘었다. 반면 주문만 따로 보면 두 번 모두 줄었다. 강도를 높여 쓴 답안이라도 누가 어느 범위에서 불복했는지는 현행 방식으로 다시 대조할 필요가 있다.</p>
 <h2>더 따져 본 끝에 결론이 달라진 사건</h2>
 <p>${source('2024스876','재산분할 사건',rows.find(r=>r.no==='2024스876').serial)}에서 원심은 개인회생 때 제출된 재산목록에 적힌 기계 가액을 받아들였다. 강도를 높인 두 답안 모두 그 자료만으로 당시 시가를 확정하기 어렵다며 다시 심리해야 한다고 썼다.</p>
 <p>대법원은 기록을 검토한 뒤 원심의 평가와 청구인 몫 40%를 유지하고 두 재항고를 모두 기각했다. 짧은 지문만으로는 자료가 실제로 불충분했는지 확인할 수 없다. 자료의 신빙성을 의심할 여지와 원심의 잘못이 입증된 경우를 구별해야 한다.</p>
 <p class="caption">이 사건의 점수는 그대로 두었다. 다음 검수에서는 대법원이 어떤 결정을 했는지 기억하는 문제와, 제시된 사실만으로 그 결정을 도출할 수 있는 문제를 구분한다.</p>
 <h2>판결 이유를 한 문장씩 보충하면</h2>
 <p>반복해서 놓친 18개 판단은 판결 17건에 들어 있다. 지문에 주어진 사실에 이어, 판결문을 바탕으로 다시 쓴 문장을 색으로 표시했다. 그 아래에는 지문에서 알 수 없는 내용이나 적용할 때 주의할 점을 붙였다. 응시자는 이 글을 받지 않았다.</p>
 <div id="reasonNotes">${target.map(entry).join('')}</div>
 <h2>한 번 맞혔다가 놓친 판단</h2>
 <p>다음 판단은 첫 전수 대조에서 네 답안이 모두 맞혔고 두 번째에는 모두 놓쳤다. 같은 사건의 배당금 문제를 고치면서 매수인의 손해에 관한 설명이 어떻게 달라졌는지 따로 본다. 위 18개에는 넣지 않았다.</p>
 ${entry(regression)}
 <h2>채점자가 달라도 같은가?</h2>
 ${judges.map((v,i)=>line('채점자 '+(i+1)+' · 반복 누락 18개',v.target)+line('채점자 '+(i+1)+' · 후속 전체 214개',v.post)).join('')}
 <p>두 사람이 모두 인정한 답만 본점수에 넣었다. 각 순서에서 평균 답안 길이는 ${lengths[0]}자와 ${lengths[1]}자, ${lengths[2]}자와 ${lengths[3]}자였다. 같은 분량을 권했지만 실제 길이와 검색 방식은 달랐다.</p>
 ${post.some(r=>r.known)?line('미리 기억한 사건을 뺀 후속 '+post.filter(r=>!r.known).length+'건',censusPairs(post.filter(r=>!r.known))):'<p>구체적 사실과 결론을 미리 기억한다고 신고한 후속 사건은 없었다.</p>'}
 <p class="notice">강도별로 다른 응시자가 풀어 개인차가 섞여 있다. 이미 여러 차례 본 판결을 다시 비교한 결과라서 독립적인 예측 정확도나 실제 시험 성적으로 볼 수 없다.</p>
 <h2>118건의 판단을 선고일순으로</h2>
 <p>각 줄에서 첫 판단, 둘째 판단, 주문 순으로 결과를 읽는다.</p>
 <div id="reasonCases">${[...new Set(rows.map(r=>r.date.slice(0,4)))].map(y=>{
  const part=rows.filter(r=>r.date.startsWith(y));
  const detail=s=>[state(s,1),state(s,2),s[0]==='-'?'주문 유보':s[0]==='1'?'주문 일치':'주문 불일치'].join(' · ');
  return `<details class="censusPeriod"><summary>${y}년 · ${part.length}건<span>${compare(censusPairs(part))}</span></summary>${part.map(r=>`<article class="censusCase"><h3>${esc(r.title)}</h3><p>${source(r.no,r.no,r.serial)} · ${+r.date.slice(4,6)}월 ${+r.date.slice(6)}일</p><p>첫 판단　${esc(r.focus[0])}<br>둘째 판단　${esc(r.focus[1])}</p>${names.map((t,i)=>`<p><b>${t}</b><br>높음　${detail(r.scores[i*2])}<br>상향　${detail(r.scores[i*2+1])}</p>`).join('')}</article>`).join('')}</details>`
 }).join('')}</div></section>`;
 $('next').innerHTML='<button data-route="cycle2">두 번째 전수 대조</button><button data-route="quarters">분기별 판결</button>'
}
