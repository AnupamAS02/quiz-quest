const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const questionSource = fs.readFileSync(path.join(root, "questions.js"), "utf8");
const questions = JSON.parse(vm.runInNewContext(`${questionSource}\nJSON.stringify(questionBank);`, {}));
const publicUrl = "https://anupamas02.github.io/quiz-quest/";
const imageUrl = `${publicUrl}assets/quiz-preview.png`;
const imageAlt = "Quiz Quest. How well do you know Brainer? Five multiple-choice questions.";
const directory = path.join(root, "question-invitations");
const pageFiles = fs.readdirSync(directory).filter((file) => file.endsWith(".html")).sort();
assert.deepEqual(pageFiles, questions.map(({ id }) => `${id}.html`).sort(), "There must be exactly one static preview for each current question");

function metadata(head) {
    const result = new Map();
    for (const match of head.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]+)"\s*\/>/g)) {
        assert.ok(!result.has(match[1]), `Duplicate metadata: ${match[1]}`);
        result.set(match[1], match[2]);
    }
    return result;
}

for (const question of questions) {
    const pageUrl = `${publicUrl}question-invitations/${question.id}.html`;
    const html = fs.readFileSync(path.join(directory, `${question.id}.html`), "utf8");
    const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
    assert.ok(head, `${question.id} must have a static head for social crawlers`);
    const tags = metadata(head);
    const title = `Quiz Quest | ${question.question}`;
    const description = `Try this Brainer question: ${question.question} Answer it, then start the five-question quiz.`;
    assert.equal(head.match(/<title>([^<]+)<\/title>/)?.[1], title);
    assert.equal(tags.get("description"), description);
    assert.equal(head.match(/<link rel="canonical" href="([^"]+)"\s*\/>/)?.[1], pageUrl);
    assert.equal(tags.get("robots"), "noindex,follow");
    assert.equal(tags.get("og:type"), "website");
    assert.equal(tags.get("og:site_name"), "Quiz Quest");
    assert.equal(tags.get("og:title"), title);
    assert.equal(tags.get("og:description"), description);
    assert.equal(tags.get("og:url"), pageUrl);
    assert.equal(tags.get("og:image"), imageUrl);
    assert.equal(tags.get("og:image:type"), "image/png");
    assert.equal(tags.get("og:image:width"), "1200");
    assert.equal(tags.get("og:image:height"), "630");
    assert.equal(tags.get("og:image:alt"), imageAlt);
    assert.equal(tags.get("twitter:card"), "summary_large_image");
    assert.equal(tags.get("twitter:title"), title);
    assert.equal(tags.get("twitter:description"), description);
    assert.equal(tags.get("twitter:image"), imageUrl);
    assert.equal(tags.get("twitter:image:alt"), imageAlt);

    const parsedUrl = new URL(pageUrl);
    assert.equal(parsedUrl.origin, "https://anupamas02.github.io");
    assert.ok(parsedUrl.pathname.startsWith("/quiz-quest/question-invitations/"));
    assert.equal(parsedUrl.search, "");
    assert.equal(parsedUrl.hash, "");
    const page = html.match(/<article class="sample-card"[\s\S]*?<\/article>/)?.[0];
    assert.ok(page?.includes(question.question), "The no-JavaScript fallback identifies the invited question");
    assert.match(page, new RegExp(`href="\\.\\./#question=${question.id}"`));
    assert.ok(!page.includes(question.explanation), "The fallback must not expose the explanation");
    assert.ok(!page.includes(question.choices[question.correctIndex]), "The fallback must not expose the correct answer");
    assert.match(html, /window\.location\.replace\(document\.getElementById\("question-link"\)\.href\)/,
        "Opening a preview must go straight to the existing playable question route");
    assert.equal(new URL(`../#question=${question.id}`, pageUrl).href, `${publicUrl}#question=${question.id}`,
        "The invitation handoff must resolve at the GitHub Pages subpath root");
    assert.equal(new URL("../style.css", pageUrl).href, `${publicUrl}style.css`);

    const socialText = [tags.get("og:title"), tags.get("og:description"), tags.get("twitter:title"), tags.get("twitter:description")].join(" ");
    assert.ok(!socialText.includes(question.explanation), "Social previews must not reveal answer feedback");
    assert.ok(!/score|nickname|playerName|selectedAnswers|answer=/i.test(socialText), "Social previews must not include player state");
}

const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.match(indexHtml, /id="invitation-start-btn"[^>]*>Try the Full Quiz<\/button>/,
    "The playable invitation must offer a clear full-quiz action");
assert.match(indexHtml, /Ready for more\? Answer five multiple-choice questions about Brainer\./,
    "The full-quiz action must clearly set expectations");

console.log(`Passed: unique question-specific social metadata and safe, subpath-correct playable handoffs for all ${questions.length} invitations.`);
