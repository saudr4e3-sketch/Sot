"""إصلاحات تدقيق بسطة: نسبة شنكرة، مطابقة/مواجهة فيود، بوت/تلميح حروف،
توحيد الفئات بلا حذف، وتزامن أسماء/ألوان الفرق."""
import asyncio
import unittest
from collections import Counter

from app.basta_data import FEUD, HUROOF, SHANKARA, canonical_category, matches
from app.basta_game import (ActionReq, CreateReq, ROOMS, _feud_guess,
                            _feud_match, _shankara_advance, basta_action,
                            basta_create, basta_state)


def run(coro):
    return asyncio.get_event_loop_policy().new_event_loop().run_until_complete(coro)


class BastaFixBase(unittest.TestCase):
    def _create(self, game, mode="bots", settings=None, name="سعود"):
        return run(basta_create(CreateReq(
            game=game, name=name, mode=mode, settings=settings or {})))["data"]

    def _act(self, code, action, payload=None, name="سعود"):
        return run(basta_action(code, ActionReq(
            name=name, action=action, payload=payload or {})))["data"]


class ShankaraAttribution(BastaFixBase):
    def _room(self):
        q = SHANKARA[0]
        return {"game": "shankara", "mode": "online", "phase": "playing",
                "host": "سعود", "round": 1, "used": set(), "settings": {},
                "players": [{"name": "سعود", "team": 0, "bot": False},
                            {"name": "بوت بسطة 🤖", "team": 0, "bot": True},
                            {"name": "مشاري", "team": 0, "bot": False}],
                "scores": {"سعود": 0, "بوت بسطة 🤖": 0, "مشاري": 0},
                "team_scores": [0, 0],
                "g": {"question": q, "phase": "write", "votes": {},
                      "options": [], "deadline": None, "revealed": False,
                      "auto": [],
                      # البوت كتب أولًا، والبشري كتب نفس النص بعده
                      "fakes": {"بوت بسطة 🤖": "جواب مكرر", "سعود": "جواب مكرر",
                                "مشاري": "جواب آخر"}}}

    def test_duplicate_fake_credited_to_human_and_bot(self):
        room = self._room()
        _shankara_advance(room)
        g = room["g"]
        self.assertEqual(g["phase"], "vote")
        dup = next(o for o in g["options"] if o["text"] == "جواب مكرر")
        self.assertEqual(set(dup["authors"]), {"سعود", "بوت بسطة 🤖"})
        self.assertIn("سعود", dup["author"])
        # خيارات الحشو ليست منسوبة لأي لاعب
        for o in g["options"]:
            if o["text"] not in ("جواب مكرر", "جواب آخر") and not o["correct"]:
                self.assertEqual(o["authors"], [])
                self.assertIsNone(o["author"])
        # تصويت على المكرر يعطي كل كاتبيه، لا البوت وحده
        idx = g["options"].index(dup)
        g["votes"] = {"سعود": 0, "بوت بسطة 🤖": 0, "مشاري": idx}
        # اجعل صوتَي الأولين على الصحيح حتى لا يلوّثا الحساب
        correct = next(i for i, o in enumerate(g["options"]) if o["correct"])
        g["votes"]["سعود"] = correct
        g["votes"]["بوت بسطة 🤖"] = correct
        _shankara_advance(room)
        self.assertEqual(room["scores"]["سعود"], 3)       # ٢ صح + ١ شنكرة
        self.assertEqual(room["scores"]["بوت بسطة 🤖"], 3)
        self.assertEqual(room["scores"]["مشاري"], 0)

    def test_human_same_as_bot_in_live_bot_game(self):
        data = self._create("shankara")
        room = ROOMS[data["code"]]
        bot_fake = next(iter(room["g"]["fakes"].values()))
        data = self._act(data["code"], "write", {"text": bot_fake})
        mine = [o for o in data["g"]["options"] if o["mine"]]
        self.assertEqual(len(mine), 1)
        self.assertEqual(mine[0]["text"], bot_fake)


class FeudMatching(BastaFixBase):
    def test_weather_is_not_travel_and_biology_is_not_statistics(self):
        self.assertFalse(matches("طقس", "السفر", strict=True))
        self.assertFalse(matches("سفر", "الطقس", strict=True))
        self.assertFalse(matches("الأحياء", "الإحصاء", strict=True))
        self.assertFalse(matches("20 دولة", "22 دولة"))  # رقم مختلف ≠ خطأ إملائي
        self.assertTrue(matches("٢٢ دولة", "22 دولة"))
        board = next(q for q in FEUD if "موضوعًا يتحدث" in q["question"])
        g = {"question": board, "revealed": [False] * len(board["answers"])}
        self.assertEqual(board["answers"][_feud_match(g, "طقس")]["text"], "الطقس")
        self.assertEqual(board["answers"][_feud_match(g, "سفر")]["text"], "السفر")
        subjects = next(q for q in FEUD if "مادة يجدها" in q["question"])
        g = {"question": subjects, "revealed": [False] * len(subjects["answers"])}
        self.assertEqual(subjects["answers"][_feud_match(g, "الأحياء")]["text"], "الأحياء")
        # تخمين مكشوفة لا يكشف غيرها
        g["revealed"][_feud_match(g, "الأحياء")] = True
        self.assertIsNone(_feud_match(g, "الأحياء"))

    def _feud_room(self):
        data = self._create("feud", mode="device",
                            settings={"team_names": ["الخضر", "البرتقاليون"]})
        room = ROOMS[data["code"]]
        # لوحة ثابتة للاختبار: موضوعات المجلس (فيها الطقس والسفر)
        board = next(q for q in FEUD if "موضوعًا يتحدث" in q["question"])
        room["g"].update(question=board, phase="faceoff",
                         revealed=[False] * len(board["answers"]), bank=0,
                         strikes=0, control=None, faceoff_winner=None,
                         faceoff_guess=None, guesses=[], last="")
        return data["code"], room

    def test_faceoff_second_guess_resolves_after_first_miss(self):
        code, room = self._feud_room()
        _feud_guess(room, 0, "شيء مو موجود")
        self.assertEqual(room["g"]["phase"], "faceoff")
        # نفس الفريق لا يخمّن مرتين وإدخاله لا يُستهلك
        with self.assertRaises(Exception):
            _feud_guess(room, 0, "الطقس")
        self.assertEqual(len(room["g"]["guesses"]), 1)
        # صواب الثاني غير الأعلى يحسم المواجهة له (كان يعلّق سابقًا)
        _feud_guess(room, 1, "طقس")
        self.assertEqual(room["g"]["phase"], "choose")
        self.assertEqual(room["g"]["faceoff_winner"], 1)
        self.assertIn("البرتقاليون", room["g"]["last"])
        # إدخالا المواجهة محفوظان بعد انتقال الدور
        self.assertEqual([x["text"] for x in room["g"]["guesses"]],
                         ["شيء مو موجود", "طقس"])

    def test_empty_guess_is_not_a_strike(self):
        code, room = self._feud_room()
        with self.assertRaises(Exception):
            self._act(code, "buzz_guess", {"text": "  ", "team": 0},
                      name=room["host"])
        self.assertEqual(room["g"]["guesses"], [])
        self.assertIsNone(room["g"]["faceoff_guess"])


class HuroofBotAndHint(BastaFixBase):
    def test_swap_clears_old_hint(self):
        data = self._create("huroof", mode="device")
        code, room = data["code"], ROOMS[data["code"]]
        cell = next(i for i, o in enumerate(data["g"]["owners"]) if o is None)
        data = self._act(code, "pick", {"cell": cell, "team": 0}, name=room["host"])
        data = self._act(code, "hint", name=room["host"])
        old_hint = data["g"]["last"]
        self.assertEqual(data["g"]["hint_level"], 1)
        data = self._act(code, "swap", name=room["host"])
        self.assertEqual(data["g"]["hint_level"], 0)
        self.assertNotEqual(data["g"]["last"], old_hint)
        self.assertNotIn("💡", data["g"]["last"])

    def test_bot_answer_and_grant_path(self):
        data = self._create("huroof")  # ضد البوت
        code, room = data["code"], ROOMS[data["code"]]
        cell = next(i for i, o in enumerate(data["g"]["owners"]) if o is None)
        data = self._act(code, "pick", {"cell": cell, "team": 0})
        # إدخال فاضي لا يحرق فرصة
        with self.assertRaises(Exception):
            self._act(code, "answer", {"text": "", "team": 0})
        self.assertEqual(room["g"]["chances"], 0)
        # غلط البشر ← دور البوت واضح ومعلّق
        data = self._act(code, "answer", {"text": "جواب غلط تمامًا", "team": 0})
        self.assertEqual(data["g"]["answering"], 1)
        self.assertTrue(data["g"]["bot_pending"])
        self.assertEqual(data["g"]["answering_team_name"], "فريق ٢")
        room["g"]["bot_at"] = 1
        run(basta_state(code, "سعود"))  # البوت يجاوب فعلًا
        self.assertIn(room["g"]["phase"], ("pick", "answer"))
        # كشف ← منح واضح للفريقين ثم تنفيذ المنح
        for _ in range(4):
            if room["g"]["phase"] == "answer":
                break
            if room["g"]["turn"] == 1:  # دور البوت يختار خليته بنفسه
                room["g"]["bot_at"] = 1
                run(basta_state(code, "سعود"))
            else:
                cell = next(i for i, o in enumerate(room["g"]["owners"]) if o is None)
                self._act(code, "pick", {"cell": cell, "team": 0})
        data = self._act(code, "reveal")
        self.assertEqual(data["g"]["grant_teams"], [0, 1])
        self.assertFalse(data["g"]["bot_pending"])
        cell = room["g"]["cell"]
        data = self._act(code, "grant", {"team": 1})
        self.assertEqual(data["g"]["owners"][cell], 1)
        self.assertEqual(data["g"]["hint_level"], 0)


class CategoriesUnified(BastaFixBase):
    def test_no_duplicate_category_names_and_no_questions_lost(self):
        self.assertEqual((len(HUROOF), len(SHANKARA), len(FEUD)), (404, 100, 60))
        cats = Counter(q["cat"] for q in HUROOF + SHANKARA + FEUD)
        for dup in ("أكلات", "أكل", "أكل بحري", "لبس", "تراث", "سعودي"):
            self.assertNotIn(dup, cats)
        huroof_cats = Counter(q["cat"] for q in HUROOF)
        self.assertEqual(huroof_cats["طعام"], 68)        # ٤٦ طعام + ٢٢ أكلات
        self.assertEqual(huroof_cats["تراث سعودي"], 35)  # ٢٤ + ١١ تراث
        self.assertEqual(canonical_category("لبس"), "ملابس")
        self.assertEqual(canonical_category("أكل بحري"), "طعام")

    def test_old_category_selection_still_matches(self):
        data = self._create("huroof", settings={"categories": ["أكلات", "تراث"]})
        self.assertEqual(data["settings"]["categories"], ["طعام", "تراث سعودي"])


class TeamSync(BastaFixBase):
    def test_create_cleans_names_and_colors(self):
        data = self._create("feud", settings={
            "team_names": ["", "  البرتقاليون  "],
            "team_colors": ["أحمر", "أحمر"]})
        self.assertEqual(data["teams"][0]["name"], "فريق ١")
        self.assertEqual(data["teams"][1]["name"], "البرتقاليون")
        colors = [t["color"] for t in data["teams"]]
        self.assertNotEqual(colors[0].lower(), colors[1].lower())
        for c in colors:
            self.assertRegex(c, r"^#[0-9a-fA-F]{6}$")
        data = self._create("feud", settings={"team_colors": ["#123456", "#123456"]})
        self.assertNotEqual(data["teams"][0]["color"], data["teams"][1]["color"])

    def test_teams_action_syncs_device_players_scores_host(self):
        data = self._create("huroof", mode="device",
                            settings={"team_names": ["الخضر", "البرتقاليون"]})
        code, room = data["code"], ROOMS[data["code"]]
        room["scores"]["الخضر"] = 7
        data = self._act(code, "teams",
                         {"team_names": ["الصقور", "الذئاب"],
                          "team_colors": ["#111111", "#222222"]},
                         name=room["host"])
        self.assertEqual([t["name"] for t in data["teams"]], ["الصقور", "الذئاب"])
        self.assertEqual([t["color"] for t in data["teams"]], ["#111111", "#222222"])
        self.assertEqual([p["name"] for p in data["players"]], ["الصقور", "الذئاب"])
        self.assertEqual(data["scores"]["الصقور"], 7)
        self.assertEqual(data["host"], "الصقور")


if __name__ == "__main__":
    unittest.main()
