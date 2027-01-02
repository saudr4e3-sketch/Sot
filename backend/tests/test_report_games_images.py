"""تقرير الألعاب: صور حقيقية موثقة، شنكرة متوازنة، فيود، بلوت بلا كشف مبكر."""
import asyncio
import unittest


class ImagesRealDocumented(unittest.TestCase):
    def test_picture_bank_only_documented_photos(self):
        from app.picture_game import BANK
        self.assertGreaterEqual(len(BANK), 120)
        for b in BANK:
            self.assertTrue(b["image"].startswith("https://commons.wikimedia.org/"), b["name"])
            self.assertTrue(b["license"] and b["source"], b["name"])
            self.assertNotIn("emoji:", b["image"])

    def test_decode_and_takhmeen_no_emoji_parts(self):
        from app.picture_decode import PUZZLES
        self.assertGreaterEqual(len(PUZZLES), 50)
        for p in PUZZLES:
            for part in p["parts"]:
                if isinstance(part, dict):
                    self.assertTrue(part["license"] and part["source"])
                else:
                    self.assertLessEqual(len(part), 2, (p["answer"], part))

    def test_guess_substring_not_false_positive(self):
        from app.picture_game import BANK, guess_matches
        item = next(b for b in BANK if b["name"] == "برج المملكة")
        self.assertFalse(guess_matches("برج", item))
        self.assertTrue(guess_matches("برج المملكة", item))


class BastaFixes(unittest.TestCase):
    def test_shankara_bots_balanced(self):
        from app.basta_game import CreateReq, basta_create
        out = asyncio.run(basta_create(CreateReq(game="shankara", name="سعود", mode="bots")))
        players = out["data"]["players"]
        self.assertEqual(sum(1 for p in players if p["team"] == 0), 3)
        self.assertEqual(sum(1 for p in players if p["team"] == 1), 3)
        self.assertTrue(all("🤖" not in p["name"] for p in players))

    def test_feud_points_hidden_until_revealed(self):
        from app.basta_game import CreateReq, basta_create
        from app.basta_game import ROOMS, state_for
        out = asyncio.run(basta_create(CreateReq(game="feud", name="سعود", mode="bots")))
        player = state_for(ROOMS[out["data"]["code"]], "غريب", "host")  # غير المضيف لا يرى كشف المضيف
        for a in player["g"]["answers"]:
            if not a["revealed"]:
                self.assertIsNone(a["points"])
                self.assertIsNone(a["text"])


class BalootProjectsHidden(unittest.TestCase):
    def test_announcement_types_hidden_before_reveal(self):
        from app import baloot_game as bg
        room = bg.new_room("سعود", "bots")
        bg.deal(room)
        g = room["g"]
        g["phase"] = "play"; g["proj_revealed"] = False
        g["projects"] = {"1": [{"name": "سرا", "points": 20, "cards": []}]}
        g["declared"] = [1]; g["baloot_declared"] = []
        st = bg.state(room, "سعود")
        ann = st["g"]["project_announcements"]
        self.assertTrue(ann)
        self.assertEqual(ann[0]["types"], [])
        self.assertEqual(st["g"]["projects"], {})


class TahneekaPointsExplained(unittest.TestCase):
    def test_last_explains_points(self):
        from app import tahneeka_game as tg
        room = {"scores": [0, 0], "history": [], "phase": "playing", "round": 0,
                "vs_bot": False,
                "g": {"answers": ["أ", "ب", "ج", "د", "هـ", "و"], "revealed": [False] * 6,
                      "featured": 0, "round_scores": [0, 0], "guesses": [], "last": "",
                      "attempts_left": 1, "double_guess": False, "turn": 0,
                      "deadline": 0, "bot_due": None, "cat": "عامة", "question": "س"}}
        tg._apply_guess(room, 0, "سعود", "أ")
        self.assertIn("الأساس 100", room["g"]["last"])
        self.assertIn("×٢", room["g"]["last"])


if __name__ == "__main__":
    unittest.main()
