import pathlib, unittest
from app.basta_game import _huroof_win
ROOT=pathlib.Path(__file__).resolve().parents[2]
class AzizMapTest(unittest.TestCase):
    def test_green_top_bottom_orange_left_right_bfs(self):
        g={"size":5,"owners":[None]*25,"winning_path":[]}
        for i in (2,7,12,17,22): g["owners"][i]=0
        self.assertTrue(_huroof_win(g,0)); self.assertEqual(g["winning_path"],[2,7,12,17,22])
        g={"size":5,"owners":[None]*25,"winning_path":[]}
        for i in (10,11,12,13,14): g["owners"][i]=1
        self.assertTrue(_huroof_win(g,1)); self.assertEqual(g["winning_path"],[10,11,12,13,14])
    def test_stage_and_map_present(self):
        basta=(ROOT/"frontend/src/app/basta/page.tsx").read_text()
        home=(ROOT/"frontend/src/app/page.tsx").read_text()
        css=(ROOT/"frontend/src/styles/globals.css").read_text()
        for x in ("aziz-stage","aziz-buzzer","aziz-cup","انكشف الجواب عند المقدّم"): self.assertIn(x,basta)
        self.assertIn("خريطة 1/1 لكل لعبة",home)
        for x in ("aziz-pick","aziz-shake","aziz-confetti","hanka-reduced"): self.assertIn(x,css)
if __name__=="__main__": unittest.main()
