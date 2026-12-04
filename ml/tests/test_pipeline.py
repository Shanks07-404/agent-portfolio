"""Smoke tests for ml/: python -m unittest discover -s ml/tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import baselines  # noqa: E402
from fitdata import FIXTURE_DIR, LABELS, LEVELS, load_docs, load_evidence, split_for, tables  # noqa: E402


class Pipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.docs = load_docs(FIXTURE_DIR)
        cls.t = tables(cls.docs)

    def test_split_is_stable_and_roughly_70_15_15(self):
        self.assertEqual(split_for("abc"), split_for("abc"))
        counts = {s: 0 for s in ("train", "val", "test")}
        for i in range(3000):
            counts[split_for(f"jd-{i}")] += 1
        self.assertAlmostEqual(counts["train"] / 3000, 0.70, delta=0.03)
        self.assertAlmostEqual(counts["test"] / 3000, 0.15, delta=0.03)

    def test_labels_are_closed_sets_and_evidence_exists(self):
        ids = {e["id"] for e in load_evidence()}
        self.assertTrue(all(r["label"] in LABELS for r in self.t["lines"]))
        for r in self.t["requirements"]:
            self.assertIn(r["level"], LEVELS)
            self.assertTrue(set(r["evidence_ids"]) <= ids, r)
            self.assertEqual(r["level"] == "gap", not r["evidence_ids"])

    def test_no_jd_in_two_splits(self):
        seen = {}
        for r in self.t["lines"]:
            self.assertEqual(seen.setdefault(r["jd_id"], r["split"]), r["split"])

    def test_baselines_run(self):
        baselines.QUERY = "span"
        lc = baselines.line_classifier(self.t["lines"], allow_synthetic_test=True)
        self.assertGreater(lc["tfidf_lr"]["macro_f1"], 0.5)
        self.assertGreater(lc["rules"]["macro_f1"], 0.5)
        synthetic = {d["jd_id"] for d in self.docs if d.get("synthetic")}
        mt = baselines.matcher(self.t["requirements"], "tfidf", True, synthetic)
        self.assertIn("precision_at_1", mt["exact"])
        # real runs never score synthetic JDs
        self.assertIn("skipped", baselines.matcher(self.t["requirements"], "tfidf", False, synthetic))


if __name__ == "__main__":
    unittest.main()
