"""학습하고 앱용 가중치로 내보냅니다.  python ml/train.py --seeds 42 43 44"""
import argparse
import base64
import json
import pathlib
import time

import torch
from torch.nn.functional import cross_entropy

from data import make
from model import Tagger, collate

ROOT = pathlib.Path(__file__).resolve().parent
# 모델이 작아 Apple GPU(mps)보다 CPU가 빠릅니다. 비교하려면 --device mps
pick = lambda: "cuda" if torch.cuda.is_available() else "cpu"


@torch.no_grad()
def evaluate(model, rows, device):
    model.eval()
    tag_ok = tags = kind_ok = exact = 0
    for i in range(0, len(rows), 512):
        x, n, y, k = collate(rows[i: i + 512], device)
        t, c = model(x, n)
        hit = (t.argmax(-1) == y) | (y == -100)
        tag_ok += (hit & (y != -100)).sum().item()
        tags += (y != -100).sum().item()
        exact += hit.all(1).sum().item()
        kind_ok += (c.argmax(-1) == k).sum().item()
    return {"char_acc": tag_ok / tags, "span_exact": exact / len(rows), "kind_acc": kind_ok / len(rows)}


def export(model, path, meta):
    """텐서마다 int8로 줄여 base64로 저장합니다."""
    out = {}
    for name, p in model.state_dict().items():
        p = p.cpu()
        scale = p.abs().max().item() / 127
        q = (p / scale).round().clamp(-127, 127).to(torch.int8)
        out[name] = {"shape": list(p.shape), "scale": scale, "data": base64.b64encode(q.numpy().tobytes()).decode()}
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"meta": meta, "tensors": out}))


def run(seed, a, device):
    torch.manual_seed(seed)
    val, test = make("val", 3000, 0), make("test", 3000, 0)
    model = Tagger(hidden=a.hidden).to(device)
    opt = torch.optim.AdamW(model.parameters(), lr=a.lr, weight_decay=0.01)
    steps = a.epochs * (a.n // a.batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr, total_steps=steps)
    best, state, start = -1, None, time.time()
    for epoch in range(a.epochs):
        rows = make("train", a.n, f"{seed}-{epoch}")  # 매 에폭 새 문장
        model.train()
        total = 0
        for i in range(0, a.n - a.batch + 1, a.batch):
            x, n, y, k = collate(rows[i: i + a.batch], device)
            t, c = model(x, n)
            loss = cross_entropy(t.transpose(1, 2), y, ignore_index=-100) + 0.5 * cross_entropy(c, k)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            sched.step()
            total += loss.item()
        m = evaluate(model, val, device)
        score = m["span_exact"] + m["kind_acc"]
        print(f"seed {seed} epoch {epoch + 1:2d} loss {total / (a.n // a.batch):.3f} " + " ".join(f"{k} {v:.4f}" for k, v in m.items()) + f" {time.time() - start:.0f}s", flush=True)
        if score > best:
            best, state = score, {k: v.detach().clone() for k, v in model.state_dict().items()}
    model.load_state_dict(state)
    result = {"seed": seed, "device": device, "params": sum(p.numel() for p in model.parameters()), "seconds": round(time.time() - start, 1), "val": evaluate(model, val, device), "test": evaluate(model, test, device)}
    model.eval().cpu()
    rows = test[:200]
    x, n, _, _ = collate(rows, "cpu")
    with torch.no_grad():
        t, c = model(x, n)
    parity = [{"text": rows[i][0], "tags": t[i, : n[i]].argmax(-1).tolist(), "kind": c[i].argmax().item()} for i in range(len(rows))]
    (ROOT / "runs").mkdir(exist_ok=True)
    (ROOT / "runs" / f"h{a.hidden}-s{seed}.parity.json").write_text(json.dumps(parity, ensure_ascii=False))
    export(model, ROOT / "runs" / f"h{a.hidden}-s{seed}.json", result)
    print(json.dumps(result), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--seeds", type=int, nargs="+", default=[42])
    p.add_argument("--hidden", type=int, default=64)
    p.add_argument("--epochs", type=int, default=8)
    p.add_argument("--n", type=int, default=20000)
    p.add_argument("--batch", type=int, default=128)
    p.add_argument("--lr", type=float, default=4e-3)
    p.add_argument("--device", default=pick())
    a = p.parse_args()
    for s in a.seeds:
        run(s, a, a.device)
