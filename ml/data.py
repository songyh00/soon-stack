"""합성 문장 생성. 글자마다 O/TITLE/WHEN/REPEAT 태그를, 문장마다 종류를 붙입니다."""
import random
import re
from titles import HEALTH, LIFE, PEOPLE, PEOPLE_ACTIONS, WORK

TAGS = ["O", "TITLE", "WHEN", "REPEAT"]
KINDS = ["사람", "건강", "일", "생활"]
HOURS = "한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두".split()
DAYS = "월 화 수 목 금 토 일".split()
PARTS = "오전 오후 아침 점심 저녁 밤 새벽 낮".split()


def split_titles(split, seed=0):
    """할 일을 train/val/test로 나눕니다. 한 할 일은 한 곳에만 들어갑니다."""
    rng = random.Random(seed)
    people, actions = PEOPLE[:], PEOPLE_ACTIONS[:]
    rng.shuffle(people)
    out = {}
    cut = lambda xs: {"train": xs[: int(len(xs) * 0.7)], "val": xs[int(len(xs) * 0.7): int(len(xs) * 0.85)], "test": xs[int(len(xs) * 0.85):]}[split]
    out["사람"] = [a.format(p=p) for p in cut(people) for a in actions]
    for kind, xs in (("건강", HEALTH), ("일", WORK), ("생활", LIFE)):
        xs = xs[:]
        rng.shuffle(xs)
        out[kind] = cut(xs)
    return out


def date(r):
    week = r.choice(["이번 주", "이번주", "다음 주", "다음주", "담주", "다다음 주"])
    return r.choice([
        lambda: r.choice(["오늘", "내일", "내일", "낼", "모레", "내일모레", "글피"]),
        lambda: f"{r.choice(DAYS)}{r.choice(['요일', '요일', '욜'])}",
        lambda: f"{week} {r.choice(DAYS)}요일",
        lambda: r.choice(["주말", "이번 주말", "다음 주말", week]),
        lambda: f"{r.randint(1, 12)}월 {r.randint(1, 28)}일",
        lambda: f"{r.randint(1, 28)}일",
        lambda: f"{r.choice(['하루', '이틀', '사흘', '나흘', '일주일', '열흘', '보름', '한 달', '2주', '두 달', f'{r.randint(2, 30)}일'])} {r.choice(['뒤', '후'])}",
    ])()


def clock(r):
    h = r.choice([str(r.randint(1, 12)), str(r.randint(1, 12)), r.choice(HOURS)])
    m = r.choice(["", "", "", " 반", " 30분", f" {r.randint(1, 59)}분"])
    part = r.choice(["", "", r.choice(PARTS) + " "])
    return r.choice([f"{part}{h}시{m}", f"{part}{h}시{m}", f"{part}{h}시{m}", f"{r.randint(0, 23)}:{r.randint(0, 59):02d}", r.choice(["정오", "자정"]), r.choice(PARTS)])


def relative(r):
    n = r.choice([str(r.randint(1, 12)), r.choice(HOURS[:6])])
    return r.choice([f"{r.choice([5, 10, 15, 20, 30, 40, 50, '오', '십', '십오', '이십', '삼십', '사십'])}분", f"{n} 시간", f"{n}시간", f"{n}시간 반", f"{n}시간 {r.choice([10, 20, 30])}분"]) + " " + r.choice(["뒤", "후", "있다가"])


def when(r):
    tail = r.choice(["", "", "에", "에", "까지", "쯤", "에는", "부터"])
    x = r.random()
    if x < 0.15:
        return [relative(r) + r.choice(["", "에"])]
    if x < 0.35:
        return [date(r) + r.choice(["", "", "에", "까지"])]
    if x < 0.55:
        return [r.choice(["", "", "이따 "]) + clock(r) + tail]
    return [date(r), clock(r) + tail]


def repeat(r):
    """(반복 표현, 뒤에 오는 시간 표현)"""
    if r.random() < 0.5:
        return r.choice([[("매일", "REPEAT")], [("날마다", "REPEAT")], [(r.choice(["아침", "저녁", "밤"]), "WHEN"), ("마다", "REPEAT")]])
    return r.choice([[("매주", "REPEAT"), (" ", "O"), (f"{r.choice(DAYS)}요일", "WHEN")], [(f"{r.choice(DAYS)}요일", "WHEN"), ("마다", "REPEAT")]])


def spoken(title, r):
    """할 일을 말하는 투로 바꾸고 명령을 붙입니다: 약 먹기 → 약 먹으라고 알려줘"""
    x = r.random()
    if title.endswith("하기"):
        if x < 0.12:
            return title[:-1] + "라고", " " + r.choice(["알려줘", "말해줘", "알려주세요"])
        if x < 0.2:
            return title[:-2] + r.choice(["해야 해", "해야 돼", "해야 함"]), ""
    if title.endswith("먹기") and x < 0.2:
        return title[:-1] + "으라고", " " + r.choice(["알려줘", "말해줘"])
    if x > 0.85:
        return title, " " + r.choice(["알려줘", "알림", "알림 맞춰줘", "잊지 말고 알려줘", "리마인드 해줘", "알림 설정해줘"])
    return title, ""


COMMON = "가각간감강개거건검게격결경계고공과관교구국군권그극근금급기길김나남내너네노농누눈다단담당대더도독동두드들등디라락란람랑래량러럭레려력련로록론료루류르리린림마만말망매머메면명모목무문물미민바박반발방배백버번벌법베벽변별병보복본볼부북분불브비빈사산살삼상새색생서석선설성세소속손송수숙순술스습승시식신실심싸쌀아악안앙애야약양어억언얼업에여역연열영예오온올와완외요용우운울원월위유육율은음응의이인일임입자작잔장재저적전절점정제조족종좌주죽준중즉증지직진질집차착찬창채책처천철청체초촌총최추축출충취치카커컴코크클키타탁탄태택터테토통투트특티파판패퍼페편평포표품풍프플피필하학한할함합항해행향허험헤혁현형호혼화환활황회획효후훈휴흐흥희히"
JOIN = ["", "", "을", "를", "이랑", "한테", "에서", "으로", "은", "는", "에"]
VERB = "하기 보기 가기 사기 찾기 쓰기 확인 준비 정리 접수 고치기 바꾸기 만들기 챙기기 데리러 가기 물어보기 신청 점검 교체 연습 약속 구경".split()
TIMEY = ["월요일", "금요일", "점심", "저녁", "아침", "주말", "3시", "12월", "1분기", "내일", "오늘"]


def unknown(r):
    """처음 보는 단어로 된 할 일. 글자 모양을 외우지 않고 문장 구조로 찾게 만듭니다."""
    word = lambda: "".join(r.choice(COMMON) for _ in range(r.choice([2, 2, 2, 3, 3, 4])))
    return " ".join([word() + r.choice(JOIN) for _ in range(r.choice([1, 1, 2, 3]))] + ([r.choice(VERB)] if r.random() < 0.8 else []))


def sentence(titles, r, augment=False):
    """kind가 None이면 종류는 학습하지 않습니다."""
    kind = r.choice(KINDS)
    title = r.choice(titles[kind])
    timey = False
    if augment:
        x = r.random()
        if x < 0.35:
            title, kind = unknown(r), None
        elif x < 0.45:  # 다른 단어를 앞에 붙임
            title = unknown(r).split(" ")[0] + " " + title
        elif x < 0.55:  # "월요일 회의 자료"처럼 할 일 안에 시간 낱말이 든 경우
            title, timey = r.choice(TIMEY) + " " + title, True
    title, tail = spoken(title, r)
    parts = []
    add = lambda text, tag: parts.append((text, tag))
    if not timey and r.random() < 0.05:
        return [(title, "TITLE"), (tail, "O")], kind
    if r.random() < 0.2:
        time = repeat(r) + ([(" ", "O"), (clock(r) + r.choice(["", "에"]), "WHEN")] if r.random() < 0.7 else [])
    else:
        ws = when(r)
        time = []
        for i, w in enumerate(ws):
            time += ([(" ", "O")] if i else []) + [(w, "WHEN")]
    x = r.random()
    if timey:  # 시간 표현과 헷갈리지 않게 조사나 어순으로 구분되는 문장만 만듭니다
        last = time[-1]
        if last[1] == "WHEN" and last[0][-1] not in "에지":
            time[-1] = (last[0] + r.choice(["까지", "에"]), "WHEN")
        parts = time + [(" ", "O"), (title, "TITLE")] if x < 0.6 else [(title, "TITLE"), (" ", "O")] + time
    elif x < 0.65:
        parts = time + [(" ", "O"), (title, "TITLE")]
    elif x < 0.9 or " " not in title:
        parts = [(title, "TITLE"), (" ", "O")] + time
    else:  # 할 일 사이에 시간이 끼는 경우
        i = r.choice([m.start() for m in re.finditer(" ", title)])
        parts = [(title[:i], "TITLE"), (" ", "O")] + time + [(" ", "O"), (title[i + 1:], "TITLE")]
    return parts + [(tail, "O")], kind


def make(split, n, seed):
    r = random.Random(f"{split}-{seed}")
    titles = split_titles(split)
    rows = []
    for _ in range(n):
        parts, kind = sentence(titles, r, augment=split == "train")
        text, tags = "", []
        for t, g in parts:
            for ch in t:
                if ch == " " and r.random() < 0.12:  # 띄어쓰기를 빠뜨린 문장
                    continue
                text += ch
                tags.append(TAGS.index(g))
        rows.append((text, tags, -100 if kind is None else KINDS.index(kind)))
    return rows
