import json
import unittest
from collections import Counter
from pathlib import Path

from app.basta_data import FEUD, HUROOF, SHANKARA, bank_stats
from app.drawing_game import WORDS
from app.imposter_game import NEAR_PAIRS
from app.picture_game import BANK


class DataBanksTest(unittest.TestCase):
    def test_counts(self):
        self.assertGreaterEqual(len(HUROOF), 400)
        self.assertGreaterEqual(len(SHANKARA), 100)
        self.assertGreaterEqual(len(FEUD), 60)
        self.assertGreaterEqual(len(BANK), 340)
        self.assertGreaterEqual(len(WORDS), 225)

    def test_every_letter_has_questions(self):
        letters = Counter(q["letter"] for q in HUROOF)
        self.assertEqual(len(letters), 28)
        self.assertGreaterEqual(min(letters.values()), 10)
        for q in HUROOF:
            self.assertTrue(q["question"] and q["answer"] and q["cat"])
            self.assertIn(q["diff"], (1, 2, 3))

    def test_shankara_and_feud_shape(self):
        for q in SHANKARA:
            self.assertGreaterEqual(len(q["decoys"]), 3)
            self.assertTrue(q["explain"])
        for board in FEUD:
            self.assertTrue(5 <= len(board["answers"]) <= 8)
            self.assertEqual(sum(a["points"] for a in board["answers"]), 100)

    def test_picture_referee_fields(self):
        for item in BANK:
            self.assertTrue(item["attrs"] and item["hint"] and item["cat"])
            self.assertIn(item["diff"], (1, 2, 3))

    def test_imposter_near_pairs_resolve(self):
        words = {w["word"] for w in WORDS}
        for word, near in NEAR_PAIRS.items():
            self.assertIn(word, words)
            self.assertIn(near, words)

    def test_auction_bank(self):
        data = json.loads((Path(__file__).parents[1] / "app/data/players.json").read_text())
        self.assertEqual(sum(len(v) for v in data.values()), 200)
        for rows in data.values():
            self.assertEqual(len({r["name"] for r in rows}), len(rows))
            for r in rows:
                self.assertTrue(50 <= r["rating"] <= 99)
                self.assertTrue(r["club"] and r["nationality"])

    def test_bank_stats(self):
        stats = bank_stats()
        self.assertEqual(stats["huroof"]["total"], len(HUROOF))
        self.assertEqual(stats["shankara"]["total"], len(SHANKARA))
        self.assertEqual(stats["feud"]["total"], len(FEUD))


if __name__ == "__main__":
    unittest.main()
