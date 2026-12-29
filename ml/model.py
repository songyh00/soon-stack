"""글자 단위 BiLSTM. 한글을 초성/중성/종성으로 나눠 처음 보는 글자도 다룹니다."""
import torch
from torch import nn

OTHER = " 0123456789:,.!?~-/%()"
MAX = 64


def encode(text):
    """글자 → (초성, 중성, 종성, 기타) 번호. 0은 해당 없음."""
    out = []
    for ch in text[:MAX]:
        c = ord(ch) - 0xAC00
        if 0 <= c < 11172:
            out.append((c // 588 + 1, c % 588 // 28 + 1, c % 28 + 1, 0))
        else:
            out.append((0, 0, 0, OTHER.index(ch) + 1 if ch in OTHER else len(OTHER) + 1))
    return out


class Tagger(nn.Module):
    def __init__(self, dim=32, hidden=64, drop=0.3):
        super().__init__()
        self.cho, self.jung, self.jong = nn.Embedding(20, dim), nn.Embedding(22, dim), nn.Embedding(29, dim)
        self.other = nn.Embedding(len(OTHER) + 2, dim)
        self.lstm = nn.LSTM(dim, hidden, batch_first=True, bidirectional=True)
        self.drop = nn.Dropout(drop)
        self.tag = nn.Linear(hidden * 2, 4)
        self.kind = nn.Linear(hidden * 4, 4)

    def forward(self, x, lengths):
        e = self.cho(x[..., 0]) + self.jung(x[..., 1]) + self.jong(x[..., 2]) + self.other(x[..., 3])
        packed = nn.utils.rnn.pack_padded_sequence(self.drop(e), lengths.cpu(), batch_first=True, enforce_sorted=False)
        h, _ = nn.utils.rnn.pad_packed_sequence(self.lstm(packed)[0], batch_first=True)
        mask = (torch.arange(h.shape[1], device=h.device)[None] < lengths.to(h.device)[:, None])[..., None]
        mean = (h * mask).sum(1) / mask.sum(1)
        top = h.masked_fill(~mask, -1e9).max(1).values
        return self.tag(self.drop(h)), self.kind(self.drop(torch.cat([mean, top], -1)))


def collate(rows, device):
    n = max(len(encode(t)) for t, _, _ in rows)
    x = torch.zeros(len(rows), n, 4, dtype=torch.long)
    y = torch.full((len(rows), n), -100)
    for i, (t, g, _) in enumerate(rows):
        e = encode(t)
        x[i, : len(e)] = torch.tensor(e)
        y[i, : len(e)] = torch.tensor(g[: len(e)])
    lengths = torch.tensor([min(len(t), MAX) for t, _, _ in rows])
    return x.to(device), lengths, y.to(device), torch.tensor([k for _, _, k in rows]).to(device)
