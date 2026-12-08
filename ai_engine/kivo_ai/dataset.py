"""Validated educational instruction-dataset utilities."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
import random


@dataclass(frozen=True)
class InstructionExample:
    instruction: str
    response: str
    context: str = ""
    source: str = "project-authored"


def format_instruction(example: InstructionExample) -> str:
    parts = [f"Instruction: {example.instruction.strip()}"]
    if example.context.strip():
        parts.append(f"Context: {example.context.strip()}")
    parts.append(f"Response: {example.response.strip()}")
    return "\n".join(parts)


def load_instruction_jsonl(path: Path) -> list[InstructionExample]:
    if not path.is_file():
        raise ValueError(f"Instruction dataset does not exist: {path}")
    examples: list[InstructionExample] = []
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError as error:
        raise ValueError(f"Could not read instruction dataset: {error}") from error

    for line_number, line in enumerate(lines, start=1):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError as error:
            raise ValueError(f"Invalid JSON on line {line_number}: {error}") from error
        instruction = str(record.get("instruction", "")).strip()
        response = str(record.get("response", "")).strip()
        if not instruction or not response:
            raise ValueError(
                f"Line {line_number} must contain non-empty instruction and response fields."
            )
        examples.append(
            InstructionExample(
                instruction=instruction,
                response=response,
                context=str(record.get("context", "")).strip(),
                source=str(record.get("source", "project-authored")).strip(),
            )
        )
    if not examples:
        raise ValueError("Instruction dataset contains no examples.")
    return examples


def split_examples(
    examples: list[InstructionExample],
    *,
    validation_fraction: float = 0.1,
    seed: int = 1337,
) -> tuple[list[InstructionExample], list[InstructionExample]]:
    if not 0 < validation_fraction < 1:
        raise ValueError("validation_fraction must be between 0 and 1.")
    if len(examples) < 2:
        raise ValueError("At least two instruction examples are required.")
    shuffled = list(examples)
    random.Random(seed).shuffle(shuffled)
    validation_size = max(1, round(len(shuffled) * validation_fraction))
    if validation_size >= len(shuffled):
        validation_size = len(shuffled) - 1
    return shuffled[:-validation_size], shuffled[-validation_size:]
