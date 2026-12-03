"""Build a self-contained reading exercise from a reviewed case and saved judgments."""
import json
import re
from pathlib import Path
from html import escape

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def render(lesson):
    def field(obj, key):
        value = obj[key]
        if not isinstance(value, str) or not value.strip():
            raise ValueError(key)
        return escape(value)

    if len(lesson["roles"]) < 4 or len(lesson["variants"]) < 2 or not lesson["sources"]:
        raise ValueError("역할·변형·근거 부족")
    values = {key: field(lesson, key) for key in
              ("title", "story", "question", "clue", "short", "explain", "answer")}
    values["roles"] = "".join(
        f'<details><summary>{field(r,"name")}</summary><p>{field(r,"text")}</p></details>'
        for r in lesson["roles"])
    values["variants"] = "".join(
        f'<article><b>변형 {i}</b><p>{field(v,"change")}</p><strong>{field(v,"question")}</strong>'
        f'<details><summary>내 결론과 대조하기</summary><p>{field(v,"answer")}</p></details></article>'
        for i, v in enumerate(lesson["variants"], 1))
    refs = []
    for src in lesson["sources"]:
        no, holding = src["id"].split("#")
        if not re.fullmatch(r"[0-9]+[가-힣]+[0-9]+", no) or not holding.isdecimal():
            raise ValueError(src["id"])
        card = read(ROOT / "data/precedents" / f"{no}-{holding}.json")
        doc = read(ROOT / "sources/api/prec" / f"{no}.json")
        if card["id"] != src["id"] or not card.get("verified") or doc["no"] != no:
            raise ValueError("검증 카드 불일치")
        if " ".join(src["quote"].split()) not in " ".join(doc["body"].split()):
            raise ValueError(f"{no} 판결 이유와 인용 불일치")
        url = 'https://www.law.go.kr/LSW/precInfoP.do?precSeq=' + str(int(doc["serial"]))
        if src["url"] != url:
            raise ValueError("판결 링크 불일치")
        refs.append(f'<blockquote>{field(src,"quote")}<footer><a href="{url}" target="_blank" rel="noopener">대법원 {card["case"]["date"]} 선고 {no} ↗</a></footer></blockquote>')
    values["sources"] = "".join(refs)
    template = (ROOT / "pipeline/lesson.html").read_text(encoding="utf-8")
    return re.sub(r"@@(\w+)@@", lambda m: values[m[1]], template)


if __name__ == "__main__":
    page = render(read(ROOT / "data/lessons/bridge.json"))
    (ROOT / "study.html").write_text(page, encoding="utf-8")
