import json
import unittest
from pathlib import Path

from scripts.benchmark100 import LABELS, MODES, summarize


class BenchmarkChecks(unittest.TestCase):
    def test_fixed_suite(self):
        docs = json.loads(LABELS.read_text(encoding="utf-8-sig"))
        self.assertEqual(len({d["sha256"] for d in docs}), 10)
        for doc in docs:
            labels = doc["cases"]
            self.assertEqual(len(labels), 10)
            self.assertEqual(sum(bool(c["page"]) for c in labels), 8)
            self.assertCountEqual([c["negative"] for c in labels if not c["page"]],
                                  ["near-topic", "unrelated"])

    def test_report(self):
        report = json.loads(Path(LABELS.with_name("benchmark100.results.json")).read_text())
        expected = [(d["name"], c) for d in json.loads(LABELS.read_text(encoding="utf-8-sig"))
                    for c in d["cases"]]
        for record, (name, case) in zip(report["cases"], expected, strict=True):
            self.assertEqual(record["paper"], name)
            for field, value in case.items():
                self.assertEqual(record[field], value)
            for mode in MODES:
                pages = record[mode]["pages"]
                self.assertLessEqual(len(pages), 4)
                rank = next((i for i, p in enumerate(pages, 1) if p == case["page"]), None)
                self.assertEqual(record[mode]["rank"], rank)
        for mode in MODES:
            self.assertEqual(report["summary"][mode], summarize(report["cases"], mode))

    def test_denominators(self):
        records = [{"page": 2, "vector": {"rank": 2}}, {"page": 3, "vector": {"rank": None}},
                   {"page": None, "negative": "near-topic", "vector": {"pages": []}}]
        score = summarize(records, "vector")
        self.assertEqual(score["hit@4"], 0.5)
        self.assertEqual(score["MRR@4"], 0.25)
        self.assertEqual(score["near-topic"]["empty"], 1)
