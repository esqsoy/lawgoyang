# 판결 읽기를 고치고 다시 확인하는 법

저장소 루트에서 작업한다. 완성된 index.html은 손으로 고치지 않는다. 브라우저에서 단독으로 열 수 있고, 보존판으로 가는 링크는 같은 폴더의 기존 교재를 사용한다.

1. 판결의 사실, 원문 인용, 답안 문장, 조문, 소송상 위치, 출제별 차이는 기존 data/precedents 카드에서 고친다. 기존 검수 절차를 따른다. 조문은 sources/api/laws, 판결은 sources/api/prec에서 가져온다. 판결 당시의 적용 조문과 수록 시행본을 구별한다.
2. data/reading/opinions.json은 사건별 편집본이다. writingFacts는 쓰기 지문에 추가로 필요한 사실, noteAt은 각주를 달 문단의 위치다. 첫 문단은 0이다. memoryPivot은 각 판시의 바꿀 수 없는 말을 가리킨다. discharge.json은 구상금 판결의 면제 문언이다. 로컬의 상속·보증 판결 읽기와 같은 원고를 쓴다.
3. data/lineages에는 직접 인용한 양쪽 판결의 문장과 공통 부분을 기록한다. 같은 법리라는 편집자 판단과 구별한다. 판시가 여러 개인데 번호를 모르면 특정 카드로 단정하지 않는다.
4. data/reading/reading-index.json은 판결문에서 구절을 찾기 위한 색인이다. applications.json은 카드·설문·판단별 검토다. 인용 구절이 들어 있는 모든 후보와 적용 검토가 일대일로 맞아야 조립된다. 미결은 보류로 둔다. 이 값은 출제 빈도나 적중률에 가산하지 않는다. 같은 해 선고는 출제 전 공개 여부를 별도로 확인한다.
5. book.html·book.css·book.js에서 편집과 동작을 바꾼다. 기록 옮기기와 저장 키 검사는 기존 공용 파일을 그대로 사용한다. 초안은 과제별로 저장하고 재검토 여부를 따로 둔다. 하루 뒤 같은 문장을 다시 대조해도 앞서 쓴 글이 남으므로 독립적인 지연 회상으로 채점하지 않는다. 조문 훈련과 작성 기록은 다른 키다.

~~~sh
python3 -I pipeline/precedent_check.py
python3 -I pipeline/check_lineage.py
python3 -I pipeline/reading_links.py --check
python3 -I pipeline/reading/build.py
python3 -I pipeline/reading/build.py --check
python3 -B -m unittest discover -s pipeline -p test_replay.py
node pipeline/storage-guard/check.cjs
node pipeline/tests/reading.cjs
~~~

브라우저 검사는 Playwright와 Chrome이 필요하다. 마지막 명령에 배포용 HTML 파일 경로를 추가하면 같은 과제를 그 파일로 다시 검사한다. 검수 질문은 [인계서](../../HANDOFF.md)에서 확인한다. 카드나 색인이 바뀌면 reading_links.py --write로 대조 목록을 갱신하고 변경 전후 차이를 본다. 로컬 자료가 있으면 local/pipeline/team.py --check와 local/pipeline/review.py도 실행한다.
