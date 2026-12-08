import unittest

import torch

from kivo_ai.model import TinyGPT


class TinyGPTTests(unittest.TestCase):
    def setUp(self) -> None:
        torch.manual_seed(7)
        self.model = TinyGPT(
            vocab_size=12,
            width=16,
            heads=4,
            layers=1,
            block_size=8,
            dropout=0,
        )

    def test_forward_loss_and_backpropagation(self) -> None:
        tokens = torch.randint(0, 12, (2, 5))
        logits, loss = self.model(tokens, tokens)

        self.assertEqual(logits.shape, (2, 5, 12))
        self.assertIsNotNone(loss)
        loss.backward()
        self.assertIsNotNone(self.model.language_head.weight.grad)

    def test_generation_respects_context_window(self) -> None:
        generated = self.model.generate(torch.tensor([[1, 2]]), 10, top_k=3)

        self.assertEqual(generated.shape, (1, 12))
        self.assertTrue(torch.all((generated >= 0) & (generated < 12)).item())

    def test_future_tokens_do_not_change_earlier_predictions(self) -> None:
        self.model.eval()
        first = torch.tensor([[1, 2, 3, 4]])
        changed_future = torch.tensor([[1, 2, 3, 8]])

        first_logits, _ = self.model(first)
        changed_logits, _ = self.model(changed_future)

        self.assertTrue(torch.allclose(first_logits[:, :3], changed_logits[:, :3]))

    def test_rejects_sequences_larger_than_context(self) -> None:
        with self.assertRaises(ValueError):
            self.model(torch.zeros((1, 9), dtype=torch.long))


if __name__ == "__main__":
    unittest.main()
