import asyncio
import unittest
from collections import Counter

from app.basta_data import HUROOF
from app.basta_game import ActionReq, CreateReq, basta_action, basta_create
from app.picture_decode import PUZZLES, CreateIn, JoinIn, RoomGuessIn, RoomHintIn, decode_create, decode_join, decode_room_buzz, decode_room_guess, decode_start


class MissingTest(unittest.TestCase):
    def test_specific_questions_no_templates(self):
        templated = [q for q in HUROOF if "من فئة" in q["question"] and "وش هو" in q["question"]]
        self.assertEqual(templated, [])

    def test_joker_numbers_categories_letters(self):
        data = asyncio.run(basta_create(CreateReq(
            game="huroof", name="مضيف", mode="bots",
            settings={"size": 5, "jokers": 2, "categories": ["جغرافيا"], "classic": False, "numbers_mode": True})))["data"]
        g = data["g"]
        self.assertEqual(len(g["jokers"]), 2)
        self.assertEqual(g["numbers"], list(range(1, 26)))
        counts = Counter(g["letters"])
        self.assertLessEqual(max(counts.values()), 3)
        cell = g["jokers"][0]
        picked = asyncio.run(basta_action(data["code"], ActionReq(
            name="مضيف", action="pick", payload={"cell": cell, "team": 0})))["data"]
        self.assertEqual(picked["g"]["question"]["cat"], "جغرافيا")

    def test_photo_puzzles_licensed(self):
        photos = [p for p in PUZZLES if p["cat"] == "صور حقيقية"]
        self.assertGreaterEqual(len(photos), 24)
        for p in photos:
            imgs = [x for x in p["parts"] if isinstance(x, dict)]
            self.assertGreaterEqual(len(imgs), 1)  # صورة+صورة أو صورة+حرف (معادلة صوتية)
            for img in imgs:
                self.assertIn("wikimedia.org", img["img"])
                self.assertTrue(img["license"] and img["source"] and img["credit"])

    def test_decode_teams_buzzer_categories(self):
        room = asyncio.run(decode_create(CreateIn(
            name="أ", categories=["صور حقيقية"], team_names=["الصقور", "الذئاب"])))["data"]
        code = room["code"]
        self.assertEqual(room["team_names"], ["الصقور", "الذئاب"])
        asyncio.run(decode_join(JoinIn(code=code, name="ب", team=1)))
        started = asyncio.run(decode_start(code, RoomHintIn(name="أ")))["data"]
        self.assertEqual(started["puzzle"]["cat"], "صور حقيقية")
        buzzed = asyncio.run(decode_room_buzz(code, RoomHintIn(name="ب")))["data"]
        self.assertEqual(buzzed["buzz"]["name"], "ب")
        with self.assertRaises(Exception):
            asyncio.run(decode_room_guess(code, RoomGuessIn(name="أ", text="شيء")))


if __name__ == "__main__":
    unittest.main()
