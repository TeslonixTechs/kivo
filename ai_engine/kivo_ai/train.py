"""Train the tiny character-level GPT on a local plain-text corpus."""

from __future__ import annotations

import argparse
import random
from pathlib import Path

import torch

from kivo_ai.model import TinyGPT
from kivo_ai.tokenizer import BytePairTokenizer, CharacterTokenizer

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = PROJECT_ROOT / "data" / "tiny_education.txt"
DEFAULT_CHECKPOINT = PROJECT_ROOT / "checkpoints" / "kivo-0.pt"


def read_corpus(path: Path) -> str:
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as error:
        raise SystemExit(f"Could not read training text at {path}: {error}") from error
    if not text.strip():
        raise SystemExit(f"Training text at {path} is empty.")
    return text


def get_batch(
    split: torch.Tensor,
    batch_size: int,
    block_size: int,
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor]:
    starts = torch.randint(len(split) - block_size, (batch_size,))
    inputs = torch.stack([split[start : start + block_size] for start in starts])
    targets = torch.stack([split[start + 1 : start + block_size + 1] for start in starts])
    return inputs.to(device), targets.to(device)


@torch.no_grad()
def estimate_loss(
    model: TinyGPT,
    training: torch.Tensor,
    validation: torch.Tensor,
    *,
    batch_size: int,
    block_size: int,
    device: torch.device,
    batches: int = 10,
) -> dict[str, float]:
    model.eval()
    results: dict[str, float] = {}
    for name, split in (("train", training), ("validation", validation)):
        losses = []
        for _ in range(batches):
            inputs, targets = get_batch(split, batch_size, block_size, device)
            _, loss = model(inputs, targets)
            if loss is None:
                raise RuntimeError("Loss was not calculated for a labeled batch.")
            losses.append(loss.item())
        results[name] = sum(losses) / len(losses)
    model.train()
    return results


def save_checkpoint(
    path: Path,
    model: TinyGPT,
    tokenizer: CharacterTokenizer | BytePairTokenizer,
    config: dict[str, int | float],
    step: int,
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_state": model.state_dict(),
            "model_config": config,
            "vocabulary": tokenizer.vocabulary,
            "tokenizer_type": (
                "bpe" if isinstance(tokenizer, BytePairTokenizer) else "character"
            ),
            "merge_ranks": (
                [
                    [left, right, rank]
                    for (left, right), rank in tokenizer.merge_ranks.items()
                ]
                if isinstance(tokenizer, BytePairTokenizer)
                else None
            ),
            "step": step,
        },
        path,
    )


def train(args: argparse.Namespace) -> None:
    if args.steps < 1 or args.batch_size < 1 or args.block_size < 1:
        raise SystemExit("--steps, --batch-size, and --block-size must be positive.")
    if args.eval_interval < 1:
        raise SystemExit("--eval-interval must be positive.")

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    if device.type == "cuda":
        torch.cuda.manual_seed_all(args.seed)
    print(f"Training on {device}.")

    text = read_corpus(args.data)
    if args.tokenizer == "bpe":
        tokenizer = BytePairTokenizer.train(text, args.vocab_size)
    else:
        tokenizer = CharacterTokenizer.train(text)
    encoded = torch.tensor(tokenizer.encode(text, add_bos=True), dtype=torch.long)
    split_at = int(0.9 * len(encoded))
    training, validation = encoded[:split_at], encoded[split_at:]
    if min(len(training), len(validation)) <= args.block_size:
        raise SystemExit(
            f"Corpus needs more than {args.block_size} tokens in both train and validation splits."
        )

    config: dict[str, int | float] = {
        "vocab_size": tokenizer.vocab_size,
        "width": args.width,
        "heads": args.heads,
        "layers": args.layers,
        "block_size": args.block_size,
        "dropout": args.dropout,
    }
    model = TinyGPT(**config).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    print(
        f"{sum(parameter.numel() for parameter in model.parameters()):,} parameters; "
        f"{tokenizer.vocab_size} {args.tokenizer} tokens."
    )

    for step in range(args.steps):
        inputs, targets = get_batch(training, args.batch_size, args.block_size, device)
        _, loss = model(inputs, targets)
        if loss is None:
            raise RuntimeError("Loss was not calculated for a labeled batch.")
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        optimizer.step()

        completed_steps = step + 1
        if completed_steps == 1 or completed_steps % args.eval_interval == 0 or completed_steps == args.steps:
            losses = estimate_loss(
                model,
                training,
                validation,
                batch_size=args.batch_size,
                block_size=args.block_size,
                device=device,
            )
            print(
                f"step {completed_steps:>5} | train loss {losses['train']:.3f} "
                f"| validation loss {losses['validation']:.3f}"
            )

    save_checkpoint(args.output, model, tokenizer, config, args.steps)
    print(f"Saved checkpoint to {args.output}")
    model.eval()
    prompt = tokenizer.encode("AI", add_bos=True)
    sample = model.generate(
        torch.tensor([prompt], dtype=torch.long, device=device),
        240,
        temperature=0.8,
        top_k=8,
    )
    print(f"\n--- Sample ({args.tokenizer}-level; expect rough, repetitive text) ---")
    print(tokenizer.decode(sample[0].tolist()))


def sample(args: argparse.Namespace) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() and not args.cpu else "cpu")
    try:
        checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=True)
    except (OSError, RuntimeError, ValueError) as error:
        raise SystemExit(f"Could not load checkpoint at {args.checkpoint}: {error}") from error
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
    model.eval()

    prompt_ids = tokenizer.encode(args.prompt, add_bos=True)
    generated = model.generate(
        torch.tensor([prompt_ids], dtype=torch.long, device=device),
        args.tokens,
        temperature=args.temperature,
        top_k=args.top_k,
    )
    print(tokenizer.decode(generated[0].tolist()))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    train_parser = commands.add_parser("train", help="train a small model from local text")
    train_parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    train_parser.add_argument("--output", type=Path, default=DEFAULT_CHECKPOINT)
    train_parser.add_argument("--steps", type=int, default=500)
    train_parser.add_argument("--batch-size", type=int, default=16)
    train_parser.add_argument("--block-size", type=int, default=128)
    train_parser.add_argument("--width", type=int, default=64)
    train_parser.add_argument("--heads", type=int, default=4)
    train_parser.add_argument("--layers", type=int, default=2)
    train_parser.add_argument("--dropout", type=float, default=0.1)
    train_parser.add_argument("--learning-rate", type=float, default=3e-4)
    train_parser.add_argument("--eval-interval", type=int, default=100)
    train_parser.add_argument("--seed", type=int, default=1337)
    train_parser.add_argument(
        "--tokenizer",
        choices=("character", "bpe"),
        default="character",
    )
    train_parser.add_argument("--vocab-size", type=int, default=300)
    train_parser.add_argument("--cpu", action="store_true", help="force CPU even when CUDA is available")
    train_parser.set_defaults(run=train)

    sample_parser = commands.add_parser("sample", help="generate text from a saved checkpoint")
    sample_parser.add_argument("--checkpoint", type=Path, default=DEFAULT_CHECKPOINT)
    sample_parser.add_argument("--prompt", default="AI")
    sample_parser.add_argument("--tokens", type=int, default=240)
    sample_parser.add_argument("--temperature", type=float, default=0.8)
    sample_parser.add_argument("--top-k", type=int, default=8)
    sample_parser.add_argument("--cpu", action="store_true", help="force CPU even when CUDA is available")
    sample_parser.set_defaults(run=sample)
    return parser


def main() -> None:
    args = build_parser().parse_args()
    if args.command == "sample" and (args.tokens < 0 or args.temperature <= 0):
        raise SystemExit("--tokens must be non-negative and --temperature must be positive.")
    args.run(args)


if __name__ == "__main__":
    main()
