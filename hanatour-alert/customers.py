"""
손님 명단 메시지.

규칙:
  - 나이 많은 순으로 나열, 나이는 세는 나이(행사 시작 연도 - 출생 연도 + 1)
  - 상품코드(AVP…) 안에서 예약(접수) 번호(HP…)가 다르면 일행별로 나눠 보여 준다
  - 예약자에게 ★: 화면에서 이름 옆에 빨간 * 가 붙은 사람, 없으면 그 일행에서 첫 번째로 나온 사람
  - 생일이 행사 시작일 앞뒤 15일 안이면 🎂 날짜 표시

고객정보 화면(customer.hnt) 구조(2026-11 기준):
  ul.personList > li                     손님 1명
    span[data-customer-field=resKname]   이름 (화면 글자는 가려져 있고 data-unmasked-value 에 원래 값)
    span[data-customer-field=birthday]   생년월일 "YYYY.MM.DD"
    span[data-customer-field=sex]        "남" / "여"
    sup.c_red                            예약자 표시(*)
  전화번호(hpNo)는 읽지 않는다.
"""
import re
from dataclasses import dataclass
from datetime import date

from bs4 import BeautifulSoup

BIRTHDAY_WINDOW = 15  # 행사 시작일 앞뒤 일수


@dataclass
class Customer:
    name: str
    gender: str     # "남" / "여" / ""
    birth: date | None
    order: int      # HAS 화면에 나온 순서(0부터)
    booker: bool = False
    res_code: str = ""  # 예약(접수) 번호 "HP2636287276". 같은 상품코드 안에서도 접수가 다르면 다른 일행


def _field(li, name):
    el = li.select_one(f'[data-customer-field="{name}"]')
    if not el:
        return ""
    return (el.get("data-unmasked-value") or el.get_text()).strip()


def parse(html):
    soup = BeautifulSoup(html, "html.parser")
    people = []
    for n, li in enumerate(soup.select("ul.personList > li")):
        name = _field(li, "resKname")
        if not name:
            continue
        m = re.fullmatch(r"(\d{4})\.(\d{2})\.(\d{2})", _field(li, "birthday"))
        birth = date(*map(int, m.groups())) if m else None
        # 제목 줄 "AVP225261205TWC / HP2636287276 / 1 / A" 의 두 번째 칸이 예약(접수) 번호
        tit = li.select_one(".titBox")
        m = re.search(r"/\s*([A-Z]{2}\d{6,})\s*/", tit.get_text(" ", strip=True)) if tit else None
        people.append(Customer(name, _field(li, "sex"), birth, n, bool(li.select_one("sup.c_red")),
                               m.group(1) if m else ""))
    # 예약자 표시(*)가 없는 접수는 화면 첫 사람을 예약자로 본다.
    for res in dict.fromkeys(p.res_code for p in people):
        group = [p for p in people if p.res_code == res]
        if not any(p.booker for p in group):
            group[0].booker = True
    return people


def age_on(birth, day):
    """세는 나이: day 의 연도 - 출생 연도 + 1 (생일 지남 여부와 관계없음)"""
    return day.year - birth.year + 1


def birthday_near(birth, start):
    """start 앞뒤 BIRTHDAY_WINDOW일 안에 생일이 있으면 그 날짜, 없으면 None"""
    for year in (start.year - 1, start.year, start.year + 1):
        try:
            bday = birth.replace(year=year)
        except ValueError:  # 2/29 생일
            bday = date(year, 3, 1)
        if abs((bday - start).days) <= BIRTHDAY_WINDOW:
            return bday
    return None


def _line(n, c, start):
    star = "★" if c.booker else ""
    parts = [f"{star}{c.name}"]
    if c.gender:
        parts.append(c.gender)
    if c.birth:
        parts.append(f"{c.birth:%Y.%m.%d} ({age_on(c.birth, start)}세)")
    line = f"{n}. " + " · ".join(parts)
    bday = birthday_near(c.birth, start) if c.birth else None
    if bday:
        line += f" 🎂 {bday.month}/{bday.day}"
    return line


def format_list(code, customers, start):
    """상품코드(AVP…) 아래를 예약(접수) 번호(HP…)별 일행으로 나눈다. 일행 안에서는 나이 많은 순.
    접수가 하나뿐이면 나누지 않는다."""
    lines = [f"**{code}**"]
    groups = {}
    for c in sorted(customers, key=lambda c: c.order):  # 화면에 처음 나온 순서대로 일행을 나열
        groups.setdefault(c.res_code, []).append(c)
    for res, members in groups.items():
        if len(groups) > 1:
            lines.append(f"▸ 예약 {res or '번호 없음'} · {len(members)}명")
        ordered = sorted(members, key=lambda c: (c.birth or date.max, c.order))
        lines += [_line(n, c, start) for n, c in enumerate(ordered, 1)]
    return "\n".join(lines)
