"""Run from this folder or the repo root. No working files are changed."""
from build import build, ROOT, ORDER
import json
from pathlib import Path
from unittest.mock import patch

assert build() == (ROOT/'land.html').read_text(encoding='utf-8')
read_bytes = Path.read_bytes
changes = [('거절할 수 있다','거절할 수 없다'),('토지 전부','토지 절반'),
           ('함께 취득한다','취득하지 않는다'),('성립하지 않는다','성립한다')]
for key, (before, after) in zip(ORDER, changes):
    path = ROOT/'data/lessons/land'/(key+'.json')
    text = path.read_text(encoding='utf-8')
    assert before in json.loads(text)['short']
    mutated = text.replace(before,after,1).encode()
    assert before not in json.loads(mutated)['short']
    with patch.object(Path, 'read_bytes', lambda p: mutated if p==path else read_bytes(p)):
        try:
            build()
        except ValueError as err:
            assert str(err).startswith(key+' 원고 변경')
        else:
            raise AssertionError(key)
print('생성본 일치, 검토 뒤 결론 변경 4건 모두 재검토 대상')
