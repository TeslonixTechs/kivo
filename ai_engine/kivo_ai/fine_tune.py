"""Supervised instruction fine-tuning for a saved Kivo language-model checkpoint."""

from __future__ import annotations

import argparse
import math
import random
from pathlib import Path

import torch

from kivo_ai.dataset import (
    format_instruction,
    load_instruction_jsonl,
    split_examples,
)
from kivo_ai.model import TinyGPT
from kivo_ai.tokenizer import BytePairTokenizer, CharacterTokenizer

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BASE = PROJECT_ROOT / "checkpoints" / "kivo-0.pt"
DEFAULT_DATA = PROJECT_ROOT / "data" / "instructions.jsonl"
DEFAULT_OUTPUT = PROJECT_ROOT / "checkpoints" / "kivo-instruct.pt"


def load_components(
    checkpoint_path: Path,
    device: torch.device,
) -> tuple[TinyGPT, CharacterTokenizer | BytePairTokenizer]:
    try:
        checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=True)
    except (OSError, RuntimeError, ValueError) as error:
        raise SystemExit(f"Could not load checkpoint at {checkpoint_path}: {error}") from error
    tokenizer_type = checkpoint.get("tokenizer_type", "character")
    if tokenizer_type == "bpe":
        merge_ranks = {
            (left, right): rank
            for left, right, rank in checkpoint.get("merge_ranks", [])
        }
        tokenizer = BytePairTokenizer(checkpoint["vocabulary"], merge_ranks)
    else:
        tokenizer = CharacterTokenizer(checkpoint["vocabulary"])
    model = TinyGPT(**checkpoint["model_config"]).to(device)
    model.load_state_dict(checkpoint["model_state"])
    return model, tokenizer


def encode_example(
    example,
    tokenizer: CharacterTokenizer | BytePairTokenizer,
    block_size: int,
) -> torch.Tensor:
    ids = tokenizer.encode(format_instruction(example), add_bos=True)
    if not ids:
        raise ValueError("An instruction example encoded to no tokens.")
    if len(ids) > block_size:
        ids = ids[:block_size]
    return torch.tensor(ids, dtype=torch.long)


@torch.no_grad()
def evaluate(
    model: TinyGPT,
    examples,
    tokenizer: CharacterTokenizer | BytePairTokenizer,
    *,
    block_size: int,
    device: torch.device,
) -> dict[str, float]:
    model.eval()
    losses = []
    for example in examples:
        sequence = encode_example(example, tokenizer, block_size).unsqueeze(0)
        if sequence.shape[1] < 2:
            continue
        sequence = sequence.to(device)
        _, loss = model(sequence[:, :-1], sequence[:, 1:])
        if loss is not None:
            losses.append(loss.item())
    model.train()
    if not losses:
        raise ValueError("Validation data is too short to evaluate.")
    loss = sum(losses) / len(losses)
    try:
        perplexity = math.exp(loss)
    except OverflowError:
        perplexity = float("inf")
    return {"loss": loss, "perplexity": perplexity}


def fine_tune(args: argparse.Namespace) -> None:
    if args.steps < 1 or args.batch_size < 1:
        raise SystemExit("--steps and --batch-size must be positive.")
    if args.learning_rate <= 0:
        raise SystemExit("--learning-rate must be positive.")

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    model, tokenizer = load_components(args.base, device)
    block_size = model.block_size

    examples = load_instruction_jsonl(args.data)
    training, validation = split_examples(
        examples,
        validation_fraction=args.validation_fraction,
        seed=args.seed,
    )
    print(
        f"Instruction tuning on {device}: "
        f"{len(training)} training, {len(validation)} validation examples."
    )
    print(f"Base parameters: {sum(parameter.numel() for parameter in model.parameters()):,}")

    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=args.learning_rate,
        weight_decay=args.weight_decay,
    )

    for step in range(1, args.steps + 1):
        batch_examples = random.choices(training, k=args.batch_size)
        sequences = [
            encode_example(example, tokenizer, block_size)
            for example in batch_examples
        ]
        padded_length = min(block_size, max(len(sequence) for sequence in sequences))
        if padded_length < 2:
            raise SystemExit("Instruction examples are too short after tokenization.")
        batch = torch.zeros((len(sequences), padded_length), dtype=torch.long)
        for index, sequence in enumerate(sequences):
            length = min(len(sequence), padded_length)
            batch[index, :length] = sequence[:length]

        batch = batch.to(device)
        _, loss = model(batch[:, :-1], batch[:, 1:])
        if loss is None:
            raise RuntimeError("Loss was not calculated.")
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), args.grad_clip)
        optimizer.step()

        if step == 1 or step % args.eval_interval == 0 or step == args.steps:
            train_metrics = evaluate(
                model, training, tokenizer, block_size=block_size, device=device
            )
            validation_metrics = evaluate(
                model, validation, tokenizer, block_size=block_size, device=device
            )
            print(
                f"step {step:>5} | "
                f"train loss {train_metrics['loss']:.3f} "
                f"| validation loss {validation_metrics['loss']:.3f} "
                f"| validation perplexity {validation_metrics['perplexity']:.2f}"
            )

    args.output.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_state": model.state_dict(),
            "model_config": model_config(checkpoint_path=args.base),
            "vocabulary": tokenizer.vocabulary,
            "tokenizer_type": "bpe" if isinstance(tokenizer, BytePairTokenizer) else "character",
            "merge_ranks": [
                [left, right, rank]
                for (left, right), rank in tokenizer.merge_ranks.items()
            ] if isinstance(tokenizer, BytePairTokenizer) else None,
            "step": args.steps,
            "training_type": "instruction-supervised",
            "base_checkpoint": str(args.base),
        },
        args.output,
    )
    print(f"Saved instruction checkpoint to {args.output}")


def model_config(checkpoint_path: Path) -> dict:
    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=True)
    return checkpoint["model_config"]


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", type=Path, default=DEFAULT_BASE)
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--steps", type=int, default=100)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--weight-decay", type=float, default=0.01)
    parser.add_argument("--grad-clip", type=float, default=1.0)
    parser.add_argument("--validation-fraction", type=float, default=0.1)
    parser.add_argument("--eval-interval", type=int, default=20)
    parser.add_argument("--seed", type=int, default=1337)
    parser.add_argument("--cpu", action="store_true")
    return parser


def main() -> None:
    args = build_parser().parse_args()
    fine_tune(args)


if __name__ == "__main__":
    main()
