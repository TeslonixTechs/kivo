import unittest
import tempfile
from pathlib import Path

from kivo_ai.tokenizer import BytePairTokenizer, CharacterTokenizer


class CharacterTokenizerTests(unittest.TestCase):
    def test_round_trip_and_unknown_character(self) -> None:
        tokenizer = CharacterTokenizer.train("aba")
        encoded = tokenizer.encode("ab?b")

        self.assertEqual(tokenizer.decode(encoded), "ab?b")
        self.assertEqual(tokenizer.decode(tokenizer.encode("aba", add_bos=True)), "aba")
        self.assertEqual(encoded[2], tokenizer.token_to_id[CharacterTokenizer.UNK])

    def test_rejects_empty_training_text(self) -> None:
        with self.assertRaises(ValueError):
            CharacterTokenizer.train("")

    def test_rejects_invalid_token_ids(self) -> None:
        tokenizer = CharacterTokenizer.train("abc")
        with self.assertRaises(ValueError):
            tokenizer.decode([tokenizer.vocab_size])


class BytePairTokenizerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tokenizer = BytePairTokenizer.train(
            "machine learning builds models\nmachine learning explains concepts",
            vocab_size=80,
        )

    def test_trains_bigger_vocabulary_and_encodes_text(self) -> None:
        encoded = self.tokenizer.encode("machine learning")

        self.assertGreater(self.tokenizer.vocab_size, 3)
        self.assertTrue(encoded)
        self.assertTrue(all(0 <= token < self.tokenizer.vocab_size for token in encoded))

    def test_round_trip_known_text(self) -> None:
        text = "machine learning"
        encoded = self.tokenizer.encode(text, add_bos=True)

        self.assertEqual(self.tokenizer.decode(encoded), text)

    def test_unknown_text_uses_unknown_token(self) -> None:
        encoded = self.tokenizer.encode("zzzz")

        self.assertIn(self.tokenizer.token_to_id[BytePairTokenizer.UNK], encoded)

    def test_save_and_load(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "bpe.json"
            self.tokenizer.save(path)
            loaded = BytePairTokenizer.load(path)

            self.assertEqual(loaded.vocabulary, self.tokenizer.vocabulary)
            self.assertEqual(loaded.merge_ranks, self.tokenizer.merge_ranks)
            self.assertEqual(
                loaded.decode(loaded.encode("machine")),
                "machine",
            )

    def test_rejects_empty_training_text(self) -> None:
        with self.assertRaises(ValueError):
            BytePairTokenizer.train("", vocab_size=20)


if __name__ == "__main__":
    unittest.main()
