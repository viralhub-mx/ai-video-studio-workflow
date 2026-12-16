"""Test bộ đệm giọng từng câu (CachedTTS) — không gọi mạng."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tts_engines import CachedTTS, SynthResult, tts_cache_key  # noqa: E402


class FakeTTS:
    name = "elevenlabs"

    def __init__(self):
        self.calls = []
        self.chars_sent = 0

    def synth(self, text, out_stem, previous_text=None, next_text=None):
        self.calls.append((text, previous_text, next_text))
        self.chars_sent += len(text)
        p = Path(str(out_stem) + ".mp3")
        p.write_bytes(("AUDIO:" + text).encode("utf-8"))
        return SynthResult(audio_path=p, words=[{"word": text, "start": 0.0, "end": 1.0}])


class CachedTTSTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_second_call_same_text_uses_cache(self):
        fake = FakeTTS()
        c = CachedTTS(fake, self.root / "cache", {"voice_id": "v1"})
        r1 = c.synth("Xin chào", self.root / "a", previous_text="x")
        r2 = c.synth("Xin chào", self.root / "b", previous_text="khác")  # ngữ cảnh khác vẫn dùng đệm
        self.assertEqual(len(fake.calls), 1)
        self.assertEqual((c.cache_hits, c.cache_misses), (1, 1))
        self.assertEqual(r2.audio_path.read_bytes(), r1.audio_path.read_bytes())
        self.assertEqual(r2.words, r1.words)
        self.assertEqual(c.chars_sent, len("Xin chào"))

    def test_changed_text_or_settings_calls_api(self):
        fake = FakeTTS()
        CachedTTS(fake, self.root / "cache", {"voice_id": "v1"}).synth("Câu A", self.root / "a")
        CachedTTS(fake, self.root / "cache", {"voice_id": "v1"}).synth("Câu B", self.root / "b")
        CachedTTS(fake, self.root / "cache", {"voice_id": "v2"}).synth("Câu A", self.root / "c")
        self.assertEqual([t for t, _, _ in fake.calls], ["Câu A", "Câu B", "Câu A"])

    def test_key_ignores_settings_order(self):
        self.assertEqual(tts_cache_key("e", "t", {"a": 1, "b": 2}), tts_cache_key("e", "t", {"b": 2, "a": 1}))
        self.assertNotEqual(tts_cache_key("e", "t", {}), tts_cache_key("e", "t2", {}))


if __name__ == "__main__":
    unittest.main()


class TailSilenceTest(unittest.TestCase):
    def setUp(self):
        sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
        import run_batch
        self.f = run_batch.parse_tail_silence

    def test_open_tail_silence(self):
        log = "[silencedetect] silence_start: 0.8\n[silencedetect] silence_end: 1.1 | silence_duration: 0.3\n[silencedetect] silence_start: 2.95\n"
        self.assertAlmostEqual(self.f(log, 3.4), 2.95)

    def test_closed_at_file_end_counts_as_tail(self):
        log = "silence_start: 2.9\nsilence_end: 3.39 | silence_duration: 0.49\n"
        self.assertAlmostEqual(self.f(log, 3.4), 2.9)

    def test_mid_silence_only_no_trim(self):
        log = "silence_start: 0.8\nsilence_end: 1.1 | silence_duration: 0.3\n"
        self.assertIsNone(self.f(log, 3.4))
        self.assertIsNone(self.f("", 3.4))


class ShiftWordsLimitTest(unittest.TestCase):
    def test_limit_clamps_last_word(self):
        from tts_engines import shift_words
        w = [{"word": "a", "start": 0.0, "end": 0.5}, {"word": "b", "start": 0.6, "end": 2.3}]
        out = shift_words(w, 10.0, 1.15, limit=1.5)
        self.assertEqual(out[1]["end"], 11.5)
        self.assertEqual(out[0]["end"], round(10 + 0.5 / 1.15, 3))
        self.assertEqual(shift_words(w, 0.0, 1.0)[1]["end"], 2.3)  # không limit → giữ nguyên


class QcTimestampsTest(unittest.TestCase):
    def test_includes_start_and_end_of_last_scene(self):
        import run_batch
        spans = [(0.25, 13.5), (13.5, 17.4), (17.4, 20.2), (20.2, 22.5), (22.5, 25.0), (25.0, 31.69)]
        ts = run_batch.qc_timestamps(31.69, spans)
        for a, b in spans[:-1]:  # mỗi cảnh có ít nhất 1 khung
            self.assertTrue(any(a <= t < b for t in ts), (a, b, ts))
        self.assertEqual(len(ts), 9)
        self.assertAlmostEqual(ts[7], 25.4)
        self.assertAlmostEqual(ts[8], 31.54)
        self.assertTrue(all(a < b for a, b in zip(ts, ts[1:])))
        self.assertEqual(len(run_batch.qc_timestamps(10.0, None)), 9)


class CaptionTokenTimesTest(unittest.TestCase):
    def test_numbers_and_skipped_lead_words(self):
        import run_batch
        words = [{"word": w, "start": float(i)} for i, w in enumerate(
            "Muốn có nhãn, cần bốn nhóm chỉ số này, cùng gần chục điều kiện khác.".split())]
        ts = run_batch.caption_token_times("4 nhóm + gần chục điều kiện", words)
        self.assertEqual(ts[0], 4.0)   # "4" sáng khi đọc "bốn", không phải lúc "Muốn"
        self.assertEqual(ts[1], 5.0)
        self.assertTrue(5.0 < ts[2] < 10.0)  # "+" nội suy
        self.assertEqual(ts[3:], [10.0, 11.0, 12.0, 13.0])

    def test_percent_and_no_words(self):
        import run_batch
        words = [{"word": w, "start": float(i)} for i, w in enumerate("Năm ngoái, doanh số tăng gần ba mươi lăm phần trăm,".split())]
        ts = run_batch.caption_token_times("Doanh số tăng gần 35%", words)
        self.assertEqual(ts, [2.0, 3.0, 4.0, 5.0, 6.0])
        self.assertIsNone(run_batch.caption_token_times("abc", []))
