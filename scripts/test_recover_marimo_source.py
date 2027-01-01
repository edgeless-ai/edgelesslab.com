import json
from pathlib import Path
import tempfile
import unittest
from package_marimo_pages import PackagingError, digest, inventory, manifest_digest
from recover_marimo_source import recover


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.pkg = self.root / 'package'
        (self.pkg / 'demo').mkdir(parents=True)
        (self.pkg / 'assets').mkdir()
        (self.pkg / 'demo/index.html').write_bytes(b'<title>demo</title>')
        (self.pkg / 'assets/main.css').write_bytes(b'approved')
        pm = inventory(self.pkg)[0]
        self.logical = {'index.html': pm['demo/index.html'], 'assets/main.css': pm['assets/main.css']}
        self.receipt = dict(package_manifest=pm, package_manifest_sha256=manifest_digest(pm),
                            logical_manifest={'demo/' + k: v for k, v in self.logical.items()},
                            rewrites={'demo/assets': 'assets'})
        self.approved = manifest_digest(self.logical)
        self.out = self.root / 'restored'

    def run_recovery(self):
        return recover(self.pkg, self.receipt, 'demo', self.approved, self.out)

    def test_exact_rewrite_reconstruction(self):
        result = self.run_recovery()
        self.assertEqual(result['files'], 2)
        self.assertEqual(inventory(self.out)[0], self.logical)

    def test_wrong_approval_fails_without_output(self):
        self.approved = '0' * 64
        with self.assertRaises(PackagingError): self.run_recovery()
        self.assertFalse(self.out.exists())

    def test_physical_drift_fails(self):
        (self.pkg / 'assets/main.css').write_bytes(b'changed')
        with self.assertRaises(PackagingError): self.run_recovery()
        self.assertFalse(self.out.exists())

    def test_no_by_hash_fallback(self):
        self.receipt['rewrites'] = {'demo/assets': 'absent/assets'}
        with self.assertRaises(PackagingError): self.run_recovery()
        self.assertFalse(self.out.exists())

    def test_no_overwrite(self):
        self.out.mkdir()
        with self.assertRaises(PackagingError): self.run_recovery()

    def test_concurrent_destination_is_not_replaced(self):
        from unittest.mock import patch
        original = Path.mkdir
        def raced_mkdir(path, *args, **kwargs):
            if path == self.out:
                original(path)
                (path / 'concurrent-owner').write_text('retain')
            return original(path, *args, **kwargs)
        with patch.object(Path, 'mkdir', raced_mkdir):
            with self.assertRaises(PackagingError): self.run_recovery()
        self.assertEqual((self.out / 'concurrent-owner').read_text(), 'retain')
        self.assertFalse((self.out / 'index.html').exists())

    def test_no_traversal_or_symlink(self):
        self.receipt['rewrites'] = {'demo/assets': '../assets'}
        with self.assertRaises(PackagingError): self.run_recovery()
        self.receipt['rewrites'] = {'demo/assets': 'assets'}
        (self.pkg / 'link').symlink_to(self.pkg / 'assets/main.css')
        with self.assertRaises(PackagingError): self.run_recovery()

    def test_no_nested_output(self):
        self.out = self.pkg / 'nested'
        with self.assertRaises(PackagingError): self.run_recovery()


if __name__ == '__main__': unittest.main()
