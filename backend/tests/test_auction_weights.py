"""نسب محاكاة مزاد المحنكين المعتمدة: فريق 45٪ مدرب 25٪ حظ 30٪."""
import unittest

from app.game.auction import MATCH_WEIGHTS, OSMDualBattle
from app.utils.constants import MATCH_SIMULATION_WEIGHTS


def squad(base, coach_boost):
    positions = ["GK", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT"]
    cards = [{"name": f"لاعب{i}", "position": pos, "ovr": base + i}
             for i, pos in enumerate(positions)]
    cards.append({"name": "المدرب", "position": "COACH", "ovr": 88, "boost": coach_boost})
    return cards


class AuctionWeights(unittest.TestCase):
    def test_weights_everywhere(self):
        expected = {"squad_strength": 0.45, "manager_tactic": 0.25, "luck": 0.30}
        self.assertEqual(MATCH_WEIGHTS, expected)
        self.assertEqual(MATCH_SIMULATION_WEIGHTS, expected)
        self.assertAlmostEqual(sum(MATCH_WEIGHTS.values()), 1.0)

    def test_full_simulation_uses_new_weights(self):
        game = OSMDualBattle()
        created = game.create_session("saud", vs_bot=True)
        sid = created.get("session_id") or created.get("room_code") or list(game.sessions)[0]
        session = game.sessions[sid]
        players = list(session["players"].keys())
        self.assertEqual(len(players), 2)
        session["players"][players[0]]["squad"] = squad(84, 6)
        session["players"][players[1]]["squad"] = squad(76, 2)
        result = game.play_match(sid)["match_result"]
        self.assertEqual(result["weights"],
                         {"squad_strength": 0.45, "manager_tactic": 0.25, "luck": 0.30})
        for pid in players:
            expected = round(0.45 * result["ovr"][pid]
                             + 0.25 * result["tactic"][pid]
                             + 0.30 * result["luck"][pid], 1)
            self.assertAlmostEqual(result["score"][pid], expected, places=1)
        self.assertIn(result["winner"], players + ["تعادل"])
        self.assertTrue(result["events"] is not None)
        self.assertTrue(result["commentary"])


if __name__ == "__main__":
    unittest.main()
