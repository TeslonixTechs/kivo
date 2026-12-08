"""Small decoder-only Transformer components for next-character prediction."""

from __future__ import annotations

import torch
from torch import nn
from torch.nn import functional as F


class TransformerBlock(nn.Module):
    def __init__(self, width: int, heads: int, dropout: float) -> None:
        super().__init__()
        self.attention_norm = nn.LayerNorm(width)
        self.attention = nn.MultiheadAttention(
            width,
            heads,
            dropout=dropout,
            batch_first=True,
        )
        self.feed_forward_norm = nn.LayerNorm(width)
        self.feed_forward = nn.Sequential(
            nn.Linear(width, 4 * width),
            nn.GELU(),
            nn.Linear(4 * width, width),
            nn.Dropout(dropout),
        )

    def forward(self, inputs: torch.Tensor) -> torch.Tensor:
        length = inputs.shape[1]
        causal_mask = torch.triu(
            torch.ones(length, length, dtype=torch.bool, device=inputs.device),
            diagonal=1,
        )
        normalized = self.attention_norm(inputs)
        attended, _ = self.attention(
            normalized,
            normalized,
            normalized,
            attn_mask=causal_mask,
            need_weights=False,
        )
        inputs = inputs + attended
        return inputs + self.feed_forward(self.feed_forward_norm(inputs))


class TinyGPT(nn.Module):
    """Predict the next character from preceding characters only."""

    def __init__(
        self,
        vocab_size: int,
        *,
        width: int = 64,
        heads: int = 4,
        layers: int = 2,
        block_size: int = 128,
        dropout: float = 0.1,
    ) -> None:
        super().__init__()
        if vocab_size < 3:
            raise ValueError("vocab_size must include at least two special tokens and one character.")
        if width <= 0 or heads <= 0 or width % heads:
            raise ValueError("width must be positive and divisible by heads.")
        if layers <= 0 or block_size <= 0:
            raise ValueError("layers and block_size must be positive.")
        if not 0 <= dropout < 1:
            raise ValueError("dropout must be in [0, 1).")

        self.block_size = block_size
        self.token_embedding = nn.Embedding(vocab_size, width)
        self.position_embedding = nn.Embedding(block_size, width)
        self.blocks = nn.Sequential(
            *(TransformerBlock(width, heads, dropout) for _ in range(layers))
        )
        self.final_norm = nn.LayerNorm(width)
        self.language_head = nn.Linear(width, vocab_size)

    def forward(
        self,
        token_ids: torch.Tensor,
        targets: torch.Tensor | None = None,
    ) -> tuple[torch.Tensor, torch.Tensor | None]:
        if token_ids.ndim != 2 or token_ids.shape[1] == 0:
            raise ValueError("token_ids must have shape (batch, non-empty sequence).")
        if token_ids.shape[1] > self.block_size:
            raise ValueError(f"Sequence exceeds the model context of {self.block_size} tokens.")
        positions = torch.arange(token_ids.shape[1], device=token_ids.device)
        hidden = self.token_embedding(token_ids) + self.position_embedding(positions)
        logits = self.language_head(self.final_norm(self.blocks(hidden)))
        loss = None
        if targets is not None:
            if targets.shape != token_ids.shape:
                raise ValueError("targets must have the same shape as token_ids.")
            loss = F.cross_entropy(logits.reshape(-1, logits.shape[-1]), targets.reshape(-1))
        return logits, loss

    @torch.no_grad()
    def generate(
        self,
        token_ids: torch.Tensor,
        new_tokens: int,
        *,
        temperature: float = 1.0,
        top_k: int | None = None,
    ) -> torch.Tensor:
        if new_tokens < 0:
            raise ValueError("new_tokens cannot be negative.")
        if temperature <= 0:
            raise ValueError("temperature must be greater than zero.")
        if top_k is not None and top_k < 1:
            raise ValueError("top_k must be at least one.")

        for _ in range(new_tokens):
            context = token_ids[:, -self.block_size :]
            logits, _ = self(context)
            next_logits = logits[:, -1, :] / temperature
            if top_k is not None:
                count = min(top_k, next_logits.shape[-1])
                threshold = torch.topk(next_logits, count).values[:, -1, None]
                next_logits = next_logits.masked_fill(next_logits < threshold, float("-inf"))
            probabilities = F.softmax(next_logits, dim=-1)
            next_id = torch.multinomial(probabilities, num_samples=1)
            token_ids = torch.cat((token_ids, next_id), dim=1)
        return token_ids
