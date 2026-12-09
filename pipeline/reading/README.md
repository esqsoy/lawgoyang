# 판결 읽기를 고치고 다시 확인하는 법

저장소 루트에서 작업한다. 완성된 index.html은 손으로 고치지 않는다. 브라우저에서 단독으로 열 수 있고, 보존판으로 가는 링크는 같은 폴더의 기존 교재를 사용한다.

1. 판결의 사실, 원문 인용, 답안 문장, 조문, 소송상 위치, 출제별 차이는 기존 data/precedents 카드에서 고친다. 기존 검수 절차를 따른다. 조문은 sources/api/laws, 판결은 sources/api/prec에서 가져온다. 판결 당시의 적용 조문과 수록 시행본을 구별한다.
2. data/reading의 opinions.json·limitation.json·waiver.json은 사건별 편집본이다. writingFacts는 쓰기 지문에 추가로 필요한 사실, noteAt은 각주를 달 문단의 위치다. 첫 문단은 0이다. memoryPivot은 각 판시의 바꿀 수 없는 말을 가리킨다. discharge.json은 구상금 판결의 면제 문언이다. 로컬의 상속·보증 판결 읽기와 같은 원고를 쓴다.
3. data/lineages에는 직접 인용한 양쪽 판결의 문장과 공통 부분을 기록한다. 같은 법리라는 편집자 판단과 구별한다. 판시가 여러 개인데 번호를 모르면 특정 카드로 단정하지 않는다.
4. data/reading/reading-index.json은 판결문에서 구절을 찾기 위한 색인이다. applications.json은 카드·설문·판단별 검토다. 인용 구절이 들어 있는 모든 후보와 적용 검토가 일대일로 맞아야 조립된다. 미결은 보류로 둔다. 이 값은 출제 빈도나 적중률에 가산하지 않는다. 같은 해 선고는 출제 전 공개 여부를 별도로 확인한다.
5. book.html·book.css·book.js에서 편집과 동작을 바꾼다. 기록 옮기기와 저장 키 검사는 기존 공용 파일을 그대로 사용한다. 초안은 과제별로 저장하고 재검토 여부를 따로 둔다. 마지막 대조에서 24시간이 지나면 빈칸으로 열고 이전 답은 다시 열 수 있게 보존한다. 기억을 독립적으로 평가한 점수는 매기지 않는다. 조문 훈련과 작성 기록은 다른 키다.

6. secondary.json에는 같은 사건이지만 해당 판단의 근거 구절을 직접 포함하지 않은 조합을 넣는다. 카드 한 장이 applications와 secondary에 모두 올 수 있다. 같은 카드·배점 묶음·판단을 두 번 세지 않는다.
7. questions.json은 원장에서 편집한 판단, 조문 시행본, 판결의 근거 위치와 연결만 내보낸다. 하급심은 lower로 분리한다. deposit.json은 공탁 사건 편집본과 설문용 답안, pairs.json은 두 사건의 비교, comparisons.json은 선후 문장의 대조다. routes.js에서 읽기 순서를 다룬다. historicalLaw의 두 시점은 연도 말 기준이다.
8. 기존 카드의 연도별·분기별 수록 범위는 history.py --write로 다시 만든다. 원장 갱신 시에는 별도 자료 폴더에서 pipeline/publish_questions.py --check와 pipeline/team.py --check를 먼저 실행한다. 차이와 출처를 검토한 뒤 --write로 갱신한다.

9. standing.json은 추심명령에 관한 기출 복원안, registration.json은 실제 판결과 가처분 설문의 대조다. 후행판결 원문은 조립할 때 사건번호와 인용 관계를 확인한다. law-changes.json은 연도별 문언이 다른 조문과 당시 별도 근거가 필요한 조문을 함께 담는다. 출제연도와 조문 코드로 설문을 연결하므로 같은 조문을 쓴 설문은 모두 열어 본다. 연도 말의 차이는 해당 사건의 준거법을 곧바로 정해 주지 않는다.

10. shop·rent·delay·benefit·tenant·registration·wages·permit·standing의 model은 소제목 뒤에 문단이 이어진다. 각 문장은 역할과 본문을 담는다. 근거를 달 때 사건번호와 각주를 함께 넣는다. chain에 없는 판결을 가리키면 조립을 중단한다. event-laws.json은 로컬 pipeline/event_laws.py에서 생성한다. 월만 확인된 경우 월 전체를 확인한다. 공개 조립에서 시행일과 본문 해시·동일 판정을 다시 검사한다.

11. quarter-연도.json은 기존 카드의 해당 연도 전체를 원문과 대조한 기록이다. history.audit가 반환하는 기준일 전·후 목록과 같은 순서로 refs를 쓴다. 별도 확인한 2002다52657은 자동 집계에서 제외한다. 조립 시 주문에서 찾은 파기·기각·각하 등의 단어와 환송 취지가 검토문에 남았는지 확인한다. 누구의 어떤 청구가 어느 범위에서 인용됐는지는 원문으로 다시 본다. 학습자가 남기는 결과·이유 대조는 브라우저 복습용이며 replay.py에 넘기지 않는다.

12. census.json은 2026년 12월 8일에 고정한 판결·결정 118건의 사건별 결과다. scores는 첫 순서 기본·보완, 역순 기본·보완 순이다. 각 문자열은 주문, 첫 판단, 첫 근거, 둘째 판단, 둘째 근거 순서로 두 채점자가 함께 인정한 자리만 1이다. 주문 유보는 -로 표시한다. disputed는 두 판단 각각에 관해 네 답안 중 채점이 갈린 경우가 있는지 기록한다. prior는 후속 측정 8건과의 중복, known은 구체적인 사건을 미리 기억했다는 신고가 한 명 이상 있었음을 뜻한다. census-focus.json에서 두 판단의 제목을 찾고, 분기 카드가 없는 39건만 census-titles.json에서 사건 제목을 읽는다. 이 자료는 독립 평가에 합치지 않는다.

13. cycle2.json은 두 번째 전수 대조 자료다. outcome은 같은 사건번호에 새 네 답안의 점수를 붙인다. 기존 보완 문단은 모두에게 주고, 둘째와 넷째 답안만 추가 점검 질문을 읽었다. audit는 이전 네 답안이 모두 놓치고 채점에 이견이 없던 49개에 한정한다. accepted는 같은 지문으로 기준을 고친 경우에만 종전 답안 네 개 중 다시 인정한 수를 기록한다. 다른 경우는 비워 둔다. 열람본에서 사건 43건을 통째로 제외한 집계와 판단 49개만 제외한 집계를 구분한다.

14. reasoning.json은 세 번째 118건의 응답별 점수와 검수자별 집계다. 첫 순서와 역순 안에서 각각 기존 강도와 한 단계 높인 조건 순이다. 점수 문자열은 첫 두 전수 대조와 같다. 화면에는 맞힌 수를 표시한다. repair.json의 line은 판결을 바탕으로 다시 쓴 문장이다. fact는 지문에서 읽을 사실, limit는 원문에서 확인할 사실이나 과도한 일반화를 막기 위한 주석이다. 조립할 때 과거 두 판본에서 반복 누락 18개와 회귀 1개를 다시 찾아 일치하는지 확인한다. 보충 문장은 응시자에게 제공하지 않는다.

~~~sh
python3 -I pipeline/precedent_check.py
python3 -I pipeline/check_lineage.py
python3 -I pipeline/reading_links.py --check
python3 -I pipeline/reading/history.py --check
python3 -I pipeline/reading/build.py
python3 -I pipeline/reading/build.py --check
python3 -B -m unittest discover -s pipeline -p test_replay.py
node pipeline/storage-guard/check.cjs
node pipeline/tests/reading.cjs
node pipeline/tests/reading_routes.cjs
~~~

브라우저 검사는 Playwright와 Chrome이 필요하다. 마지막 명령에 배포용 HTML 파일 경로를 추가하면 같은 과제를 그 파일로 다시 검사한다. 검수 질문은 [인계서](../../HANDOFF.md)에서 확인한다. 카드나 색인이 바뀌면 reading_links.py --write로 대조 목록을 갱신하고 변경 전후 차이를 본다. 로컬 자료가 있으면 local/pipeline/team.py --check와 local/pipeline/review.py도 실행한다.

## 12월 9일 이후 재검사

- 조립은 check_ledgers.py의 활성 검사에서 막음이 있으면 중단한다. 표시까지 보려면 `python3 -I pipeline/check_ledgers.py --all`을 쓴다. 학습용 추출에서는 questions.json의 after와 later를 제외한다. 열람본은 after를 해당 판시 바로 아래에 표시한다.
- `python3 -I pipeline/reading/history.py --check`는 quarter-sources-20261208.json에 든 당시 원문을 기준으로 한다. `--new`는 당시 목록 밖의 선행판결을 전부 보인다. 인용한 의견과 이유를 확인한 뒤 해당 분기 파일의 supplement에 no, anchor, note를 넣는다. 사후 대조는 refs의 역사적 집계와 구분한다.
