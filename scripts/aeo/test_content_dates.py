"""Offline tests using real disposable Git histories, never model/network calls."""
import json
from datetime import datetime
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import content_dates as dates


BASE = "2026-02-01T12:00:00+00:00"
LATER = "2026-03-05T18:00:00+00:00"
URL = "https://edgelesslab.com/blog/example"
ROUTE = '''import { posts } from "@/lib/blog";
export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();
  const html = renderMarkdown(post.content);
  return html;
}
'''
TAIL = '''
  ...newPosts.sort((a: BlogPost, b: BlogPost) => new Date(b.date).getTime() - new Date(a.date).getTime()),
];
const seenSlugs = new Set<string>();
export const posts: BlogPost[] = allPosts.filter((post) => {
  if (seenSlugs.has(post.slug)) return false;
  seenSlugs.add(post.slug);
  return true;
});
'''


def record(slug="example", date="2026-01-10", updated=None, content="Prose"):
    update = f'updated: "{updated}",' if updated is not None else ""
    return ('{slug: "%s", date: "%s", %s tags: ["a", "b"], '
            'content: `%s`.trim(),},' % (slug, date, update, content))


class ContentDatesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="content-dates-", dir=os.environ.get("TMPDIR"))
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name) / "repo"
        self.root.mkdir()
        self.git("init", "-q")
        self.git("config", "user.name", "Content Dates Test")
        self.git("config", "user.email", "test@example.invalid")
        self.write("article.md", "---\ndate: 2026-01-10\n---\nArticle\n")
        self.commit(BASE)

    def git(self, *args, env=None):
        run = subprocess.run(["git", "-C", str(self.root), *args], capture_output=True,
                             text=True, env=env, check=True)
        return run.stdout.strip()

    def assertInstantEqual(self, actual, expected):
        # Git may spell UTC %cI as Z or +00:00; preserve its raw evidence.
        self.assertEqual(datetime.fromisoformat(actual.replace("Z", "+00:00")),
                         datetime.fromisoformat(expected.replace("Z", "+00:00")))

    def write(self, relative, text):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    def commit(self, when):
        self.git("add", ".")
        env = os.environ.copy()
        env.update(GIT_AUTHOR_DATE=when, GIT_COMMITTER_DATE=when)
        self.git("-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null",
                 "commit", "-qm", "content fixture", env=env)
        return self.git("rev-parse", "HEAD")

    def layout(self, main=None, extra=None):
        self.write("src/app/blog/[slug]/page.tsx", ROUTE)
        self.write("src/lib/blog.ts", 'import { newPosts } from "./blog-new-posts";\n'
                   'const allPosts: BlogPost[] = [\n' + (main if main is not None else record()) + TAIL)
        self.write("src/lib/blog-new-posts.ts", "export const newPosts: BlogPost[] = [\n" +
                   (extra if extra is not None else record("extra", "2026-01-11")) + "\n];\n")
        self.commit(BASE)

    def test_publication_and_git_evidence(self):
        result = dates.resolve_dates("article.md", self.root)
        self.assertEqual(result["datePublished"], "2026-01-10")
        self.assertInstantEqual(result["dateModified"], BASE)
        self.assertEqual(result["source"], "article.md")
        self.assertEqual(result["git"]["commit"], self.git("rev-parse", "HEAD"))
        self.assertInstantEqual(result["git"]["committed_at"], BASE)
        self.assertEqual(result["git"]["committed_at"], self.git("log", "-1", "--format=%cI", "--", "article.md"))
        self.assertFalse(result["git"]["dirty"])
        self.assertFalse(result["source_evidence"]["shared_file_history"])
        self.assertEqual(result["source_evidence"]["modified_from"], "git")

    def test_real_source_update_changes_date_modified_not_publication(self):
        self.write("article.md", "---\ndate: 2026-01-10\n---\nChanged\n")
        commit = self.commit(LATER)
        result = dates.resolve_dates("article.md", self.root)
        self.assertEqual(result["datePublished"], "2026-01-10")
        self.assertInstantEqual(result["dateModified"], LATER)
        self.assertEqual(result["git"]["commit"], commit)

    def test_unrelated_head_and_mtime_are_not_modified_date(self):
        self.write("other.txt", "unrelated")
        head = self.commit(LATER)
        os.utime(self.root / "article.md", (1900000000, 1900000000))
        result = dates.resolve_dates("article.md", self.root)
        self.assertInstantEqual(result["dateModified"], BASE)
        self.assertEqual(result["git"]["head"], head)
        self.assertNotEqual(result["git"]["commit"], head)

    def test_updated_and_publication_can_each_win(self):
        for frontmatter, expected, winner in [
            ("date: 2026-01-10\nupdated: 2026-04-01", "2026-04-01", "updated"),
            ("date: 2026-04-02\nupdated: 2026-04-01", "2026-04-02", "date"),
            ("date: 2026-01-10\nupdated: 2026-01-11", BASE, "git"),
        ]:
            with self.subTest(frontmatter=frontmatter):
                self.write("article.md", f"---\n{frontmatter}\n---\nArticle")
                result = dates.resolve_dates("article.md", self.root)
                if expected == BASE:
                    self.assertInstantEqual(result["dateModified"], expected)
                else:
                    self.assertEqual(result["dateModified"], expected)
                self.assertEqual(result["source_evidence"]["modified_from"], winner)
                self.assertTrue(result["git"]["dirty"])

    def test_timezone_comparison_is_not_lexicographic(self):
        self.write("article.md", "---\ndate: 2026-01-10\nupdated: 2026-02-01T05:00:00-08:00\n---\n")
        self.assertEqual(dates.resolve_dates("article.md", self.root)["dateModified"],
                         "2026-02-01T05:00:00-08:00")

    def test_quoted_frontmatter_comments_and_nested_fields(self):
        self.write("article.md", "---\r\ndate: '2026-01-10' # source date\r\n"
                   'updated: "2026-04-01T13:00:00Z" # revision\r\n'
                   "nested:\r\n  date: 2099-01-01\r\n---\r\nupdated: 2099-01-01\r\n")
        result = dates.resolve_dates("article.md", self.root)
        self.assertEqual(result["datePublished"], "2026-01-10")
        self.assertEqual(result["dateModified"], "2026-04-01T13:00:00Z")

    def test_invalid_or_missing_frontmatter_fails_closed(self):
        bad = ["body only", "---\ndate: 2026-01-01", "---\ntitle: date\n---\n",
               "---\ndate: 2026-01-01\ndate: 2026-01-02\n---\n",
               "---\ndate: 2026-02-30\n---\n", "---\ndate: yesterday\n---\n",
               "---\ndate: 2026-01-01\nupdated: invalid\n---\n",
               "---\ndate: 2026-01-01T10:00:00\n---\n",
               "---\ndate: [2026-01-01]\n---\n", "---\ndate: null\n---\n",
               "---\ndate: 2026-01-01\nupdated: |\n  2026-04-01\n---\n"]
        for text in bad:
            with self.subTest(text=text):
                self.write("article.md", text)
                with self.assertRaises(dates.ContentDateError):
                    dates.resolve_dates("article.md", self.root)

    def test_absolute_source_discovers_repository_without_repo_argument(self):
        result = dates.resolve_dates(self.root / "article.md")
        self.assertInstantEqual(result["dateModified"], BASE)

    def test_missing_untracked_and_uncommitted_sources_rejected(self):
        self.write("untracked.md", "---\ndate: 2026-01-01\n---\n")
        self.write("staged.md", "---\ndate: 2026-01-01\n---\n")
        self.git("add", "staged.md")
        for path in ("missing.md", "untracked.md", "staged.md"):
            with self.subTest(path=path), self.assertRaises(dates.ContentDateError):
                dates.resolve_dates(path, self.root)

    def test_outside_repository_and_unknown_format_rejected(self):
        outside = Path(self.tmp.name) / "outside.md"
        outside.write_text("---\ndate: 2026-01-01\n---\n")
        self.write("article.json", '{"date": "2026-01-01"}')
        self.commit(BASE)
        for path in (outside, "article.json", "article.md#example"):
            with self.subTest(path=path), self.assertRaises(dates.ContentDateError):
                dates.resolve_dates(path, self.root)

    def test_shallow_clone_rejected_by_both_apis_and_cli(self):
        self.layout()
        clone = Path(self.tmp.name) / "shallow"
        subprocess.run(["git", "clone", "-q", "--depth=1", self.root.as_uri(), str(clone)],
                       capture_output=True, text=True, check=True)
        self.assertEqual(subprocess.run(["git", "-C", str(clone), "rev-parse", "--is-shallow-repository"],
                                        capture_output=True, text=True, check=True).stdout.strip(), "true")
        for fn, source in ((dates.resolve_dates, "article.md"), (dates.resolve_target, URL)):
            with self.subTest(api=fn.__name__), self.assertRaisesRegex(dates.ContentDateError, "Shallow"):
                fn(source, clone)
        run = self.cli("--repo", str(clone), "--source", "article.md")
        self.assertEqual(run.returncode, 2)
        self.assertIn("Shallow", json.loads(run.stderr)["error"])
        self.assertEqual(run.stdout, "")

    def test_target_uses_inline_record_not_markdown_migration_copy(self):
        self.layout()
        self.write("content/blog/example.md", "---\ndate: 2026-09-01\n---\nUnwired copy")
        self.commit(LATER)
        result = dates.resolve_target(URL + "/", self.root)
        self.assertEqual(result["source"], "src/lib/blog.ts")
        self.assertEqual(result["datePublished"], "2026-01-10")
        self.assertInstantEqual(result["dateModified"], BASE)
        self.assertTrue(result["source_evidence"]["shared_file_history"])
        self.assertEqual(result["canonical_url"], URL)
        self.assertFalse(result["mapping_evidence"]["markdown_loader_active"])

    def test_target_selects_correct_record_and_updated_in_each_registry(self):
        self.layout(record("first", "2026-01-01", "2026-04-01") +
                    record("example", "2026-01-02", "2026-05-01"),
                    record("extra", "2026-01-03", "2026-06-01"))
        for slug, published, modified, source in (
            ("example", "2026-01-02", "2026-05-01", "blog.ts"),
            ("extra", "2026-01-03", "2026-06-01", "blog-new-posts.ts"),
        ):
            with self.subTest(slug=slug):
                result = dates.resolve_target(f"https://edgelesslab.com/blog/{slug}", self.root)
                self.assertEqual(result["datePublished"], published)
                self.assertEqual(result["dateModified"], modified)
                self.assertEqual(result["source"], "src/lib/" + source)
                self.assertEqual(result["source_evidence"]["slug"], slug)

    def test_shared_file_commit_updates_other_posts_with_explicit_provenance(self):
        self.layout(record() + record("other"))
        path = self.root / "src/lib/blog.ts"
        path.write_text(path.read_text().replace("Prose", "Changed prose", 1))
        self.commit(LATER)
        result = dates.resolve_target("https://edgelesslab.com/blog/other", self.root)
        self.assertInstantEqual(result["dateModified"], LATER)
        self.assertTrue(result["source_evidence"]["shared_file_history"])

    def test_first_registry_wins_duplicate_between_files(self):
        self.layout(record("example", "2026-01-01"), record("example", "2026-01-02"))
        result = dates.resolve_target(URL, self.root)
        self.assertEqual(result["source"], "src/lib/blog.ts")
        self.assertEqual(result["datePublished"], "2026-01-01")

    def test_ts_selector_api_requires_slug_and_resolves_extra_registry(self):
        self.layout()
        for source in ("src/lib/blog.ts", "src/lib/blog.ts#missing", "src/lib/blog.ts#../example"):
            with self.subTest(source=source), self.assertRaises(dates.ContentDateError):
                dates.resolve_dates(source, self.root)
        result = dates.resolve_dates("src/lib/blog-new-posts.ts#extra", self.root)
        self.assertEqual(result["datePublished"], "2026-01-11")

    def test_content_and_comments_cannot_inject_metadata(self):
        self.layout('/* slug: "fake", date: "2099-01-01" */\n' +
                    record(content='\\`code\\` { slug: "fake", date: "2099-01-01" }\n'
                                   'updated: "2099-02-01" // /* */'))
        self.assertInstantEqual(dates.resolve_target(URL, self.root)["dateModified"], BASE)
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_target("https://edgelesslab.com/blog/fake", self.root)

    def test_ts_unknown_dynamic_duplicate_and_malformed_records_fail(self):
        bad = [record() + record(), record().replace('date: "2026-01-10"', "date: dateNow()"),
               record().replace('date: "2026-01-10"', 'date: "2026-01-10", date: "2026-01-11"'),
               record().replace('date: "2026-01-10"', 'date: "bad"'),
               record(content="${external}"), record().replace('slug: "example",', "...external,"),
               record().replace("},", "", 1)]
        for main in bad:
            with self.subTest(main=main):
                self.layout(main)
                with self.assertRaises(dates.ContentDateError):
                    dates.resolve_target(URL, self.root)

    def test_missing_brace_in_extra_registry_fails_loudly(self):
        self.layout(extra=record("extra").replace("},", "", 1))
        with self.assertRaisesRegex(dates.ContentDateError, "Unbalanced|Unclosed"):
            dates.resolve_target("https://edgelesslab.com/blog/extra", self.root)

    def test_unknown_slug_does_not_guess_matching_markdown(self):
        self.layout()
        self.write("content/blog/unknown.md", "---\ndate: 2026-01-01\n---\n")
        self.commit(LATER)
        with self.assertRaisesRegex(dates.ContentDateError, "Unknown rendered"):
            dates.resolve_target("https://edgelesslab.com/blog/unknown", self.root)

    def test_route_migration_and_assembly_changes_fail_closed(self):
        self.layout()
        path = self.root / "src/app/blog/[slug]/page.tsx"
        path.write_text(ROUTE.replace("@/lib/blog", "@/lib/blog-loader"))
        with self.assertRaisesRegex(dates.ContentDateError, "Unsupported blog route"):
            dates.resolve_target(URL, self.root)
        path.write_text(ROUTE)
        path = self.root / "src/lib/blog.ts"
        path.write_text(path.read_text().replace("if (seenSlugs.has(post.slug)) return false;", ""))
        with self.assertRaisesRegex(dates.ContentDateError, "assembly changed"):
            dates.resolve_target(URL, self.root)

    def imported_layout(self, main=None, body=None):
        self.layout(main='examplePost,\n' + (main or record()))
        path = self.root / "src/lib/blog.ts"
        path.write_text('import { examplePost } from "./example-post";\n' + path.read_text())
        self.write("src/lib/example-post.ts", body or (
            'import type { BlogPost } from "./blog-types";\n'
            'export const examplePost: BlogPost = ' + record(date="2026-01-09").rstrip(",") + ';\n'))
        route = self.root / "src/app/blog/[slug]/page.tsx"
        route.write_text(ROUTE.replace('renderMarkdown(post.content)',
                                      'insertShopPick(renderMarkdown(post.content), post.slug)'))
        self.commit(BASE)

    def test_shop_wrapper_preserves_inline_source(self):
        self.layout()
        path = self.root / "src/app/blog/[slug]/page.tsx"
        path.write_text(ROUTE.replace('renderMarkdown(post.content)',
                                     'insertShopPick(renderMarkdown(post.content), post.slug)'))
        self.assertEqual(dates.resolve_target(URL, self.root)["source"], "src/lib/blog.ts")
        path.write_text(path.read_text().replace('post.slug)', 'other.slug)'))
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_target(URL, self.root)

    def test_imported_literal_wins_and_uses_its_own_git_time(self):
        self.imported_layout()
        path = self.root / "src/lib/blog.ts"
        path.write_text(path.read_text() + '\n// unrelated registry update\n')
        self.commit(LATER)
        result = dates.resolve_target(URL, self.root)
        self.assertEqual(result["source"], "src/lib/example-post.ts")
        self.assertEqual(result["datePublished"], "2026-01-09")
        self.assertInstantEqual(result["dateModified"], BASE)
        self.assertFalse(result["source_evidence"]["shared_file_history"])
        path = self.root / "src/lib/example-post.ts"
        path.write_text(path.read_text().replace('Prose', 'Changed'))
        self.assertTrue(dates.resolve_target(URL, self.root)["git"]["dirty"])
        commit = self.commit(LATER)
        result = dates.resolve_target(URL, self.root)
        self.assertInstantEqual(result["dateModified"], LATER)
        self.assertEqual(result["git"]["commit"], commit)
        self.assertEqual(dates.resolve_dates("src/lib/blog.ts#example", self.root)["source"],
                         "src/lib/example-post.ts")
        self.assertEqual(dates.resolve_dates("src/lib/example-post.ts#example", self.root)["source"],
                         "src/lib/example-post.ts")

    def test_imported_literal_unknown_or_dynamic_assembly_fails_closed(self):
        bodies = [
            'export const examplePost: BlogPost = makePost();',
            'export const examplePost: BlogPost = {...external, slug: "example", date: "2026-01-09"};',
            'export const differentPost: BlogPost = ' + record().rstrip(',') + ';',
            'export const examplePost: BlogPost = ' + record().rstrip(',') + '; examplePost.date = "2099-01-01";',
        ]
        for body in bodies:
            with self.subTest(body=body):
                self.imported_layout(body=body)
                with self.assertRaises(dates.ContentDateError):
                    dates.resolve_target(URL, self.root)

    def test_imported_array_order_is_first_slug_wins(self):
        self.imported_layout()
        path = self.root / "src/lib/blog.ts"
        # Move the existing inline record before the import without duplicating it.
        path.write_text(path.read_text().replace('examplePost,\n', '').replace(
            record(), record() + '\nexamplePost,\n'))
        result = dates.resolve_target(URL, self.root)
        self.assertEqual(result["source"], "src/lib/blog.ts")
        self.assertEqual(result["datePublished"], "2026-01-10")

    def test_imported_missing_path_and_unknown_import_fail_closed(self):
        self.imported_layout()
        source = self.root / "src/lib/example-post.ts"
        source.unlink()
        with self.assertRaisesRegex(dates.ContentDateError, "Missing source"):
            dates.resolve_target(URL, self.root)
        self.write("src/lib/example-post.ts", 'export const examplePost = execute();')
        path = self.root / "src/lib/blog.ts"
        path.write_text(path.read_text().replace('./example-post', '../outside-post'))
        with self.assertRaisesRegex(dates.ContentDateError, "Unsupported literal post import"):
            dates.resolve_target(URL, self.root)

    def test_imported_literal_requires_tracked_committed_history(self):
        self.imported_layout()
        self.git("rm", "--cached", "src/lib/example-post.ts")
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_target(URL, self.root)
        self.git("add", "src/lib/example-post.ts")
        self.git("reset", "--soft", "HEAD~1")
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_target(URL, self.root)

    def nested_layout(self, guides=None):
        self.layout(main=record("main"), extra='...creativeCodingGuides, superdarkFactoryPost,\n' +
                    record("example", "2026-01-12") + record("inline"))
        path = self.root / "src/lib/blog-new-posts.ts"
        path.write_text('import { creativeCodingGuides } from "./creative-coding-guides";\n'
                        'import { superdarkFactoryPost } from "./blog-superdark-factory";\n' + path.read_text())
        self.write("src/lib/creative-coding-guides.ts",
                   'import type { BlogPost } from "./blog-types";\n'
                   'export const creativeCodingGuides: BlogPost[] = [\n' +
                   (guides if guides is not None else record("guide")) + '\n];\n')
        self.write("src/lib/blog-superdark-factory.ts",
                   'import type { BlogPost } from "./blog-types";\n'
                   'export const superdarkFactoryPost: BlogPost = ' +
                   record("factory").rstrip(',') + ';\n')
        self.commit(BASE)

    def test_nested_known_imports_preserve_defining_file_history(self):
        self.nested_layout()
        path = self.root / "src/lib/blog-new-posts.ts"
        path.write_text(path.read_text() + '\n// registry-only change\n')
        self.commit(LATER)
        for slug, source, shared in [
            ("guide", "creative-coding-guides.ts", True),
            ("factory", "blog-superdark-factory.ts", False),
            ("inline", "blog-new-posts.ts", True),
        ]:
            with self.subTest(slug=slug):
                result = dates.resolve_target(URL.replace('example', slug), self.root)
                self.assertEqual(result['source'], 'src/lib/' + source)
                self.assertEqual(result['source_evidence']['shared_file_history'], shared)
                self.assertInstantEqual(result['dateModified'], LATER if slug == 'inline' else BASE)
                direct = dates.resolve_dates('src/lib/' + source + '#' + slug, self.root)
                self.assertEqual(direct['source'], result['source'])
                via_registry = dates.resolve_dates('src/lib/blog-new-posts.ts#' + slug, self.root)
                self.assertEqual(via_registry['source'], result['source'])

    def test_new_posts_inline_duplicates_sort_before_first_slug_wins(self):
        for first, second, expected in [
            ('2026-01-10', '2026-01-11', '2026-01-11'),
            ('2026-01-12', '2026-01-11', '2026-01-12'),
        ]:
            with self.subTest(first=first):
                self.layout(main=record('main'), extra=record('example', first) + record('example', second))
                self.assertEqual(dates.resolve_target(URL, self.root)['datePublished'], expected)
                self.assertEqual(dates.resolve_dates('src/lib/blog-new-posts.ts#example', self.root)['datePublished'], expected)

    def test_nested_sort_newest_then_stable_first_slug_wins(self):
        for guide_date, expected_source in [
            ('2026-01-13', 'creative-coding-guides.ts'),
            ('2026-01-12', 'creative-coding-guides.ts'),
            ('2026-01-11', 'blog-new-posts.ts'),
        ]:
            with self.subTest(guide_date=guide_date):
                self.nested_layout(record('example', guide_date))
                self.assertEqual(dates.resolve_target(URL, self.root)['source'], 'src/lib/' + expected_source)
        # allPosts precedes even a newer newPosts record.
        path = self.root / 'src/lib/blog.ts'
        path.write_text(path.read_text().replace(record('main'), record()))
        self.assertEqual(dates.resolve_target(URL, self.root)['source'], 'src/lib/blog.ts')

    def test_nested_unknown_dynamic_cyclic_and_mutated_assembly_fail_closed(self):
        for replacement in [
            '...unknownGuides', '...creativeCodingGuides.map(transform)',
            '...newPosts', '...creativeCodingGuides, ...creativeCodingGuides',
        ]:
            with self.subTest(replacement=replacement):
                self.nested_layout()
                path = self.root / 'src/lib/blog-new-posts.ts'
                path.write_text(path.read_text().replace('...creativeCodingGuides', replacement))
                with self.assertRaises(dates.ContentDateError):
                    dates.resolve_target(URL.replace('example', 'main'), self.root)
        for body in [
            'export const creativeCodingGuides: BlogPost[] = makeGuides();',
            'import { newPosts } from "./blog-new-posts";\nexport const creativeCodingGuides: BlogPost[] = [...newPosts];',
            'export const creativeCodingGuides: BlogPost[] = [' + record('guide') + ']; creativeCodingGuides.reverse();',
        ]:
            with self.subTest(body=body):
                self.nested_layout()
                self.write('src/lib/creative-coding-guides.ts', body)
                with self.assertRaises(dates.ContentDateError):
                    dates.resolve_target(URL, self.root)

    def test_nested_import_paths_and_tracking_fail_closed(self):
        self.nested_layout()
        path = self.root / 'src/lib/blog-new-posts.ts'
        original = path.read_text()
        for target in ['./other-guides', './blog-new-posts', '../creative-coding-guides']:
            path.write_text(original.replace('./creative-coding-guides', target))
            with self.subTest(target=target), self.assertRaises(dates.ContentDateError):
                dates.resolve_target(URL, self.root)
        path.write_text(original)
        self.git('rm', '--cached', 'src/lib/creative-coding-guides.ts')
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_target(URL, self.root)

    def test_noncanonical_urls_are_rejected(self):
        bad = ["http://edgelesslab.com/blog/example", "https://evil.invalid/blog/example",
               "https://edgelesslab.com:443/blog/example", "https://edgelesslab.com/blog/example?x=1",
               URL + "?", URL + "#", URL + "#fragment", URL + "/extra", "https://edgelesslab.com/blog/../example",
               "https://edgelesslab.com/blog/Example", "https://edgelesslab.com/blog/%65xample",
               "https://user@edgelesslab.com/blog/example", "https://edgelesslab.com/field-notes/example"]
        for target in bad:
            with self.subTest(target=target), self.assertRaises(dates.ContentDateError):
                dates.resolve_target(target, self.root)

    def test_missing_history_object_surfaces_git_error(self):
        # Exercise a real repository failure, not a fabricated Git API response.
        self.git("update-ref", "refs/heads/broken", "HEAD")
        sha = self.git("rev-parse", "HEAD")
        loose = self.root / ".git" / "objects" / sha[:2] / sha[2:]
        loose.unlink()
        with self.assertRaises(dates.ContentDateError):
            dates.resolve_dates("article.md", self.root)

    def cli(self, *args):
        return subprocess.run([sys.executable, dates.__file__, *args], capture_output=True, text=True)

    def test_cli_source_and_target_emit_machine_readable_evidence(self):
        self.layout()
        for flag, value in (("--source", "article.md"), ("--target", URL)):
            with self.subTest(flag=flag):
                run = self.cli("--repo", str(self.root), flag, value)
                self.assertEqual(run.returncode, 0, run.stderr)
                result = json.loads(run.stdout)
                self.assertInstantEqual(result["dateModified"], BASE)
                self.assertIn("source_evidence", result)
                self.assertIn("commit", result["git"])
                self.assertEqual(run.stderr, "")


if __name__ == "__main__":
    unittest.main()
