"""قوانين صارمة: الأقوى لا يخسر بفارق كبير إلا نادرًا جدًا."""
import collections
import random

from app.game.auction import _draw_goals


def _dist(lam1, lam2, diff, n=20000, seed=7):
    random.seed(seed)
    out = collections.Counter()
    goals = 0
    for _ in range(n):
        g1, g2 = _draw_goals(lam1, lam2, diff)
        goals += g1 + g2
        margin = g1 - g2
        out["win" if margin > 0 else "draw" if margin == 0 else "lose1" if margin == -1 else "lose2plus"] += 1
    return {k: round(100 * v / n, 2) for k, v in out.items()}, round(goals / n, 2)


def test_stronger_rarely_loses_big():
    # حالة سعود: مجموع 64.1 مقابل 55.4 وأهداف متوقعة 1.88 مقابل 0.79، خسر 0-2
    dist, avg = _dist(1.88, 0.79, 8.7)
    assert dist.get("lose2plus", 0) < 0.5, dist
    assert dist["win"] > 55, dist
    assert 2.2 <= avg <= 3.1, avg


def test_even_match_still_open():
    dist, avg = _dist(1.35, 1.35, 0)
    assert 35 <= dist["win"] <= 48, dist
    assert 18 <= dist["draw"] <= 32, dist
    assert dist.get("lose2plus", 0) > 5, dist  # بلا فرق، النتائج مفتوحة
    assert 2.3 <= avg <= 3.1, avg


def test_bigger_edge_means_rarer_blowout_upset():
    small, _ = _dist(1.6, 1.1, 3)
    big, _ = _dist(2.2, 0.6, 14)
    assert big.get("lose2plus", 0) < small.get("lose2plus", 0)
    assert big.get("lose2plus", 0) < 0.2, big
