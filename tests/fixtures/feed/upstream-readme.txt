# rustral-network (recorded fixture)

| batch | fused off -> on |
| 8 | 15.0k -> 24.5k |
| 16 | 17.6k -> 30.3k |
| 24 | ~2.4k (VRAM cliff) -> 32-34k |
| 24 + grad checkpoint | 14.1k (fused off) / 26.2k (fused on) |

Notes: laptop-GPU noise about 5-10%.
vs original PyTorch: probably 0.5-0.8x on matched hardware (estimate, not measured).
