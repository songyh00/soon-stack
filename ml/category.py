"""할 일 → 종류 분류기. 공개된 fastText 한국어 벡터(CC BY-SA 3.0)를 줄여 쓰므로 학습에 없던 낱말의 뜻도 압니다.
  curl -s https://dl.fbaipublicfiles.com/fasttext/vectors-crawl/cc.ko.300.vec.gz | gunzip | head -n 120001 > ko.vec
  python ml/category.py ko.vec [--search]
"""
import argparse
import base64
import json
import pathlib
import random
import re

import numpy as np
import torch

from data import KINDS
from lexicon import CLEAN
from titles import HEALTH, LIFE, PEOPLE, PEOPLE_ACTIONS, WORK

ROOT = pathlib.Path(__file__).resolve().parent


def load(path, size, dim):
    """자주 쓰는 한글 단어만 남기고 PCA로 줄인 단위 벡터"""
    words, rows = [], []
    with open(path, encoding="utf-8") as f:
        next(f)
        for line in f:
            w, *v = line.rstrip().split(" ")
            if re.fullmatch("[가-힣]{1,6}", w) and len(v) == 300:
                words.append(w)
                rows.append(np.array(v, dtype=np.float32))
                if len(words) == size:
                    break
    x = np.stack(rows)
    x /= np.linalg.norm(x, axis=1, keepdims=True)
    x -= x.mean(0)
    _, vec = np.linalg.eigh(x.T @ x)
    x = x @ vec[:, ::-1][:, :dim]
    x /= np.linalg.norm(x, axis=1, keepdims=True) + 1e-8
    return {w: i for i, w in enumerate(words)}, x


def tokens(title, vocab):
    """어절마다 왼쪽부터 가장 긴 단어를 찾습니다. 한 글자는 어절 전체일 때만 씁니다."""
    out = []
    for word in title.split():
        i = 0
        while i < len(word):
            for j in range(min(len(word), i + 6), i, -1):
                if word[i:j] in vocab and (j - i > 1 or len(word) == 1):
                    out.append(vocab[word[i:j]])
                    i = j
                    break
            else:
                i += 1
    return out


class Head(torch.nn.Module):
    """단어마다 중요도를 매겨 평균을 낸 뒤 분류합니다."""

    def __init__(self, dim):
        super().__init__()
        self.attn, self.out = torch.nn.Linear(dim, 1), torch.nn.Linear(dim, 4)

    def forward(self, x, mask):
        a = self.attn(x).squeeze(-1).masked_fill(~mask, -1e9).softmax(-1)
        return self.out((a[..., None] * x).sum(1))


def batch(rows, vocab, x):
    ids = [tokens(t, vocab) or [0] for t, _ in rows]
    n = max(map(len, ids))
    out, mask = torch.zeros(len(rows), n, x.shape[1]), torch.zeros(len(rows), n, dtype=torch.bool)
    for i, t in enumerate(ids):
        out[i, : len(t)] = torch.tensor(x[t])
        mask[i, : len(t)] = True
    return out, mask, torch.tensor([k for _, k in rows])


def fit(rows, vocab, x, decay, seed=0, steps=400):
    torch.manual_seed(seed)
    m = Head(x.shape[1])
    opt = torch.optim.AdamW(m.parameters(), lr=0.03, weight_decay=decay)
    a, mask, y = batch(rows, vocab, x)
    weight = 1 / torch.bincount(y, minlength=4).float()
    for _ in range(steps):
        loss = torch.nn.functional.cross_entropy(m(a, mask), y, weight=weight)
        opt.zero_grad()
        loss.backward()
        opt.step()
    return m


WORDS = [(w, KINDS.index(k)) for k, ws in CLEAN.items() for w in ws]


def folds(k=5, seed=0):
    """할 일을 k묶음으로. 사람은 이름과 행동을 둘 다 나눠 처음 보는 조합으로 시험합니다."""
    r = random.Random(seed)
    lists = [xs[:] for xs in (HEALTH, WORK, LIFE)]
    people, actions = PEOPLE[:], PEOPLE_ACTIONS[:]
    for xs in (*lists, people, actions):
        r.shuffle(xs)
    for f in range(k):
        train, val = [], []
        for kind, xs in zip((1, 2, 3), lists):
            for i, t in enumerate(xs):
                (val if i % k == f else train).append((t, kind))
        for i, p in enumerate(people):
            for j, a in enumerate(actions):
                if (i % k == f) == (j % k == f):
                    (val if i % k == f else train).append((a.format(p=p), 0))
        # 검증할 할 일에 나오는 낱말은 그 묶음의 학습에서 뺍니다
        seen = "".join(t for t, _ in val).replace(" ", "")
        yield train + [(w, c) for w, c in WORDS if w not in seen], val


def macro(m, rows, vocab, x):
    a, mask, y = batch(rows, vocab, x)
    hit = m(a, mask).argmax(-1) == y
    return np.mean([hit[y == k].float().mean().item() for k in range(4)])


def main():
    p = argparse.ArgumentParser()
    p.add_argument("vectors")
    p.add_argument("--size", type=int, default=20000)
    p.add_argument("--dim", type=int, default=48)
    p.add_argument("--decay", type=float, default=0.1)
    p.add_argument("--search", action="store_true")
    a = p.parse_args()
    if a.search:
        for size in (10000, 20000, 40000):
            for dim in (32, 64, 128):
                vocab, x = load(a.vectors, size, dim)
                print(size, dim, {d: round(float(np.mean([macro(fit(t, vocab, x, d), v, vocab, x) for t, v in folds()])), 3) for d in (0.01, 0.1, 1.0)}, flush=True)
        return
    vocab, x = load(a.vectors, a.size, a.dim)
    score = float(np.mean([macro(fit(t, vocab, x, a.decay), v, vocab, x) for t, v in folds()]))
    every = [(q.format(p=n), 0) for n in PEOPLE for q in PEOPLE_ACTIONS] + [(t, k) for k, xs in ((1, HEALTH), (2, WORK), (3, LIFE)) for t in xs] + WORDS
    q = np.clip(np.round(x * 127), -127, 127).astype(np.int8)
    m = fit(every, vocab, q.astype(np.float32) / 127, a.decay)
    data = {
        "meta": {"cv": round(score, 4), "source": "fastText cc.ko.300 (CC BY-SA 3.0), reduced"},
        "dim": a.dim, "words": " ".join(vocab), "vectors": base64.b64encode(q.tobytes()).decode(),
        "attn": [round(v, 4) for v in m.attn.weight[0].tolist()],
        "out": [[round(v, 4) for v in r] for r in m.out.weight.tolist()], "bias": [round(v, 4) for v in m.out.bias.tolist()],
    }
    path = ROOT / "runs" / "category.json"
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False))
    print("cv", round(score, 4), "MB", round(path.stat().st_size / 1e6, 2), KINDS)


if __name__ == "__main__":
    main()
