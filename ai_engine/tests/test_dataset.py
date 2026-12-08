import tempfile
import unittest
from pathlib import Path

from kivo_ai.dataset import (
    format_instruction,
    load_instruction_jsonl,
    split_examples,
)


class InstructionDatasetTests(unittest.TestCase):
    def test_load_and_format_jsonl(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "instructions.jsonl"
            path.write_text(
                '{"instruction":"Define a weight.","response":"A weight controls a signal.","context":"Neural networks"}\n',
                encoding="utf-8",
            )
            examples = load_instruction_jsonl(path)

        formatted = format_instruction(examples[0])
        self.assertIn("Instruction: Define a weight.", formatted)
        self.assertIn("Context: Neural networks", formatted)
        self.assertIn("Response: A weight controls a signal.", formatted)

    def test_split_is_reproducible(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "instructions.jsonl"
            lines = [
                f'{{"instruction":"Question {index}", "response":"Answer {index}"}}'
                for index in range(10)
            ]
            path.write_text("\n".join(lines), encoding="utf-8")
            examples = load_instruction_jsonl(path)

        first_training, first_validation = split_examples(examples, seed=7)
        second_training, second_validation = split_examples(examples, seed=7)
        self.assertEqual(first_training, second_training)
        self.assertEqual(first_validation, second_validation)

    def test_rejects_missing_fields(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "instructions.jsonl"
            path.write_text('{"instruction":"Missing response"}\n', encoding="utf-8")
            with self.assertRaises(ValueError):
                load_instruction_jsonl(path)


if __name__ == "__main__":
    unittest.main()
