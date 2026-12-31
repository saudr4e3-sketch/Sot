import unittest
from app.basta_game import _huroof_new
class ProPlatformTest(unittest.TestCase):
    def test_classic_board_unique_no_joker(self):
        room={"settings":{"size":5,"classic":True,"jokers":0},"g":None,"phase":"lobby"}
        _huroof_new(room)
        self.assertEqual(len(room["g"]["letters"]),25)
        self.assertEqual(len(set(room["g"]["letters"])),25)
        self.assertEqual(room["g"]["jokers"],[])
if __name__=="__main__": unittest.main()
