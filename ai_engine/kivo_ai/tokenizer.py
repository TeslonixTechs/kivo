"""A deliberately small character tokenizer for learning and experiments."""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path


class CharacterTokenizer:
    """Map characters to integer IDs, reserving IDs for unknown and start tokens."""

    UNK = "<unk>"
    BOS = "<bos>"

    def __init__(self, vocabulary: list[str]) -> None:
        if len(vocabulary) < 3 or vocabulary[:2] != [self.UNK, self.BOS]:
            raise ValueError("Vocabulary must start with <unk> and <bos>.")
        if len(set(vocabulary)) != len(vocabulary):
            raise ValueError("Vocabulary entries must be unique.")
        self.vocabulary = vocabulary
        self.token_to_id = {token: index for index, token in enumerate(vocabulary)}

    @classmethod
    def train(cls, text: str) -> CharacterTokenizer:
        if not text:
            raise ValueError("Cannot train a tokenizer on empty text.")
        return cls([cls.UNK, cls.BOS, *sorted(set(text))])

    @property
    def vocab_size(self) -> int:
        return len(self.vocabulary)

    def encode(self, text: str, *, add_bos: bool = False) -> list[int]:
        ids = [self.token_to_id.get(character, self.token_to_id[self.UNK]) for character in text]
        if add_bos:
            ids.insert(0, self.token_to_id[self.BOS])
        return ids

    def decode(self, ids: list[int]) -> str:
        if any(index < 0 or index >= self.vocab_size for index in ids):
            raise ValueError("Token ID is outside the vocabulary.")
        characters = []
        for index in ids:
            token = self.vocabulary[index]
            if token == self.UNK:
                characters.append("?")
            elif token != self.BOS:
                characters.append(token)
        return "".join(characters)


class BytePairTokenizer:
    """A small, readable BPE implementation for local text experiments."""

    UNK = "<unk>"
    BOS = "<bos>"
    EOS = "<eos>"
    WORD_MARKER = "\u2581"

    def __init__(
        self,
        vocabulary: list[str],
        merge_ranks: dict[tuple[str, str], int],
    ) -> None:
        expected_specials = [self.UNK, self.BOS, self.EOS]
        if vocabulary[:3] != expected_specials:
            raise ValueError("Vocabulary must start with <unk>, <bos>, and <eos>.")
        if len(set(vocabulary)) != len(vocabulary):
            raise ValueError("Vocabulary entries must be unique.")
        self.vocabulary = vocabulary
        self.token_to_id = {token: index for index, token in enumerate(vocabulary)}
        self.merge_ranks = merge_ranks

    @classmethod
    def train(cls, text: str, vocab_size: int = 300) -> BytePairTokenizer:
        if not text.strip():
            raise ValueError("Cannot train a tokenizer on empty text.")
        if vocab_size < 3:
            raise ValueError("vocab_size must be at least 3.")

        words = cls._pretokenize(text)
        counts = Counter(tuple(word) for word in cls._split_words(words))
        alphabet = {piece for word in counts for piece in word}
        if vocab_size < len(alphabet) + 3:
            raise ValueError(
                f"vocab_size must be at least {len(alphabet) + 3} "
                "to retain every starting character."
            )

        merge_ranks: dict[tuple[str, str], int] = {}
        vocabulary = [cls.UNK, cls.BOS, cls.EOS]
        vocabulary.extend(sorted(alphabet))

        while len(vocabulary) < vocab_size:
            pair_counts: Counter[tuple[str, str]] = Counter()
            for word, frequency in counts.items():
                for left, right in zip(word, word[1:], strict=False):
                    pair_counts[(left, right)] += frequency
            if not pair_counts:
                break

            pair = max(pair_counts, key=lambda candidate: (pair_counts[candidate], candidate))
            merged = pair[0] + pair[1]
            if merged in vocabulary:
                break

            merge_ranks[pair] = len(merge_ranks)
            vocabulary.append(merged)
            merged_counts: Counter[tuple[str, ...]] = Counter()
            for word, frequency in counts.items():
                merged_word = cls._merge_pair(word, pair)
                merged_counts[merged_word] += frequency
            counts = merged_counts

        return cls(vocabulary, merge_ranks)

    @staticmethod
    def _pretokenize(text: str) -> list[str]:
        return re.findall(r"\S+", text)

    @classmethod
    def _split_words(cls, words: list[str]) -> list[tuple[str, ...]]:
        return [
            tuple([cls.WORD_MARKER] + list(word))
            for word in words
        ]

    @classmethod
    def _merge_pair(
        cls,
        word: tuple[str, ...],
        pair: tuple[str, str],
    ) -> tuple[str, ...]:
        merged: list[str] = []
        index = 0
        while index < len(word):
            if index + 1 < len(word) and (word[index], word[index + 1]) == pair:
                merged.append(word[index] + word[index + 1])
                index += 2
            else:
                merged.append(word[index])
                index += 1
        return tuple(merged)

    @property
    def vocab_size(self) -> int:
        return len(self.vocabulary)

    def encode(self, text: str, *, add_bos: bool = False) -> list[int]:
        ids = [self.token_to_id[self.BOS]] if add_bos else []
        for word in self._pretokenize(text):
            pieces = tuple([self.WORD_MARKER] + list(word))
            while True:
                candidates = [
                    (rank, pair)
                    for pair, rank in self.merge_ranks.items()
                    if pair[0] in pieces and pair[1] in pieces
                    and any(pieces[index:index + 2] == pair for index in range(len(pieces) - 1))
                ]
                if not candidates:
                    break
                _, pair = min(candidates, key=lambda item: item[0])
                pieces = self._merge_pair(pieces, pair)

            for piece in pieces:
                ids.append(self.token_to_id.get(piece, self.token_to_id[self.UNK]))
        return ids

    def decode(self, ids: list[int]) -> str:
        if any(index < 0 or index >= self.vocab_size for index in ids):
            raise ValueError("Token ID is outside the vocabulary.")
        text = ""
        for index in ids:
            token = self.vocabulary[index]
            if token in (self.UNK,):
                text += "?"
            elif token in (self.BOS, self.EOS):
                continue
            elif token.startswith(self.WORD_MARKER):
                text += " " + token[len(self.WORD_MARKER):]
            else:
                text += token
        return text.lstrip()

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        serializable_ranks = [
            [left, right, rank]
            for (left, right), rank in sorted(
                self.merge_ranks.items(),
                key=lambda item: item[1],
            )
        ]
        path.write_text(
            json.dumps(
                {"vocabulary": self.vocabulary, "merge_ranks": serializable_ranks},
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    @classmethod
    def load(cls, path: Path) -> BytePairTokenizer:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            merge_ranks = {
                (left, right): rank
                for left, right, rank in data["merge_ranks"]
            }
            return cls(data["vocabulary"], merge_ranks)
        except (OSError, json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
            raise ValueError(f"Could not load tokenizer at {path}: {error}") from error
