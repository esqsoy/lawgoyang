// 출제된 설문을 연도별로 다시 읽되 한 설문에 붙은 판시는 함께 둔다.
function examTabs(){
 const items=[['group','판단별 쓰기'],['years','연도별 기출'],['compare','선행판결 대조'],['pairs','두 사건 비교'],['deposit','공탁금 사건'],['registration','가처분'],['standing','추심명령'],['changes','조문 연혁']];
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
 ${rows.map((r,i)=>`<section class="routeStep"><b>${i+1}. 판단 ${r.targets[d.group].join(' · ')}</b><p>${esc(r.scope)}</p><p class="caption">원문에서 찾기　“${esc(r.needle)}”</p></section>`).join('')}
 ${source(d.no,'부산고등법원 판결 전문',d.serial)}`;
 emphasize();
 const note=$('depositNote');note.value=get('deposit-note');note.oninput=()=>put('deposit-note',note.value);
 $('next').innerHTML=`<button data-group="${esc(d.group)}">이 설문의 여섯 판단 쓰기와 조문 대조</button>`
}

function studyLink(g){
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
 const d=BOOK.studies[key],standing=key==='standing',ref=no=>{const r=d.refs[no];return source(no,'대법원 '+lawDate(r.date)+' '+no,r.serial)};
 $('intro').innerHTML=`<div class="tagline">${esc(groupName(d.group))} · ${material.groups[d.group].points}점</div><h1>${esc(d.title)}</h1><p class="lead">${esc(d.lead)}</p>`;
 $('page').innerHTML=examTabs()+`<p class="caption">${standing?'기출의 사실을 간추렸다. 날짜와 금액은 설문에 따른다.':'먼저 '+ref(d.no)+'의 사실을 읽고, 이어서 아파트 분양에 관한 기출과 대조한다.'}</p>
 <ol class="timeline">${d.timeline.map(([t,s])=>`<li><b>${esc(t)}</b><p>${esc(s)}</p></li>`).join('')}</ol>
 <h2><label for="studyNote">${esc(d.prompt)}</label></h2>
 <textarea id="studyNote" rows="5" placeholder="사실과 그에 따른 판단을 이어서 써 봐."></textarea><small>작성한 내용은 이 브라우저에 저장돼.</small>
 <h2>${standing?'2011년 기출 · 당시 판례로 쓴 답안':'판결 이유와 주문을 풀어 읽기'}</h2>
 <p class="notice">${esc(d.boundary)}</p>
 ${prose(d.judgment,standing?key:d.no)}
 <h2>판결의 어느 부분을 이어 쓸까</h2>${d.chain.map(([no,t,s])=>`<section class="unit"><h3>${esc(t)}</h3>${ref(no)}${d.refs[no].quote?`<blockquote class="source">${esc(d.refs[no].quote)}</blockquote>`:`<p class="caption">원문에서 찾기</p>${d.refs[no].extracts.map(t=>`<p class="source">“${esc(t)}”</p>`).join('')}`}<p class="prose">${esc(s)}</p></section>`).join('')}
 ${d.model.map(([title,...ps])=>`<h2>${esc(title)}</h2><div class="prose">${ps.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`).join('')}
 ${standing?auditAmounts()+button('2021다252977#1','전원합의체 판례문언 연습'):''}
 <h2>답안에서 다시 쓸 문장</h2><p class="caption">${standing?'2025년 판례 변경 이후 · ':''}법리를 정리한 암기 문장</p>
 <p class="standard" id="studyRule">${esc(d.memory[0])}</p>
 <h3>사건을 보고 쓸 부분</h3><p class="prose">${esc(d.memory[1])}</p>
 <h3>내가 쓴 답과 대조하기</h3>
 <div id="studyCopy" class="prose"></div>
 <div class="checklist" id="studyChecks">${d.check.map((t,i)=>`<label class="tick"><input type="checkbox" value="${i}">${esc(t)}</label>`).join('')}</div>
 <h2>조문과 적용 시점</h2><p class="caption">출제연도 말과 2015년 말의 문언을 함께 읽는다. 이 사건에 적용할 법은 시행일과 경과규정에 따라 정한다.</p>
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
 $('next').innerHTML=`<button data-group="${d.group}">${material.groups[d.group].nodes.length}개 판단으로 나누어 쓰기</button><button data-route="${standing?'registration':'standing'}">${standing?'먼저 집행된 가처분':'추심명령과 판례 변경'}</button>`
}
