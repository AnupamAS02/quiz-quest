#!/usr/bin/env node
// Generate static Open Graph entry pages for hash-based playable question links.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const outputDirectory = path.join(root, "question-invitations");
const publicUrl = "https://anupamas02.github.io/quiz-quest/";
const questionSource = fs.readFileSync(path.join(root, "questions.js"), "utf8");
const questions = JSON.parse(vm.runInNewContext(`${questionSource}\nJSON.stringify(questionBank);`, {}));

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

function renderQuestionPreview(question) {
    if (!/^[a-z0-9-]+$/.test(question.id)) throw new Error(`Unsafe question ID: ${question.id}`);
    const pageUrl = `${publicUrl}question-invitations/${question.id}.html`;
    const title = `Quiz Quest | ${question.question}`;
    const description = `Try this Brainer question: ${question.question} Answer it, then start the five-question quiz.`;
    const imageUrl = `${publicUrl}assets/quiz-preview.png`;
    const imageAlt = "Quiz Quest. How well do you know Brainer? Five multiple-choice questions.";
    const invitationUrl = `../#question=${question.id}`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="noindex,follow" />
    <link rel="canonical" href="${pageUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Quiz Quest" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:url" content="${pageUrl}" />
    <meta property="og:image" content="${imageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${imageAlt}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${imageUrl}" />
    <meta name="twitter:image:alt" content="${imageAlt}" />
    <link rel="stylesheet" href="../style.css" />
</head>
<body>
    <header>
        <p class="sample-site-title"><a href="../">Quiz Quest</a></p>
    </header>
    <main class="sample-main">
        <article class="sample-card" aria-labelledby="invitation-title">
            <p class="sample-eyebrow">One quick question</p>
            <h1 id="invitation-title">Try a Brainer question</h1>
            <h2>${escapeHtml(question.question)}</h2>
            <p>Answer this question, then try the five-question quiz.</p>
            <a id="question-link" class="sample-start-btn" href="${invitationUrl}">Open this question</a>
        </article>
    </main>
    <script>
        window.location.replace(document.getElementById("question-link").href);
    </script>
</body>
</html>
`;
}

function expectedPages() {
    const ids = new Set();
    return questions.map((question) => {
        if (ids.has(question.id)) throw new Error(`Duplicate question ID: ${question.id}`);
        ids.add(question.id);
        return { file: `${question.id}.html`, content: renderQuestionPreview(question) };
    });
}

function checkPages(pages) {
    const missingOrChanged = pages.filter(({ file, content }) => {
        const target = path.join(outputDirectory, file);
        return !fs.existsSync(target) || fs.readFileSync(target, "utf8") !== content;
    });
    const generatedFiles = fs.existsSync(outputDirectory)
        ? fs.readdirSync(outputDirectory).filter((file) => file.endsWith(".html")).sort()
        : [];
    const expectedFiles = pages.map(({ file }) => file).sort();
    const unexpected = generatedFiles.filter((file) => !expectedFiles.includes(file));
    if (missingOrChanged.length || unexpected.length) {
        const problems = [
            ...missingOrChanged.map(({ file }) => `missing or outdated: ${file}`),
            ...unexpected.map((file) => `unexpected generated page: ${file}`),
        ];
        throw new Error(`Question invitation previews need regenerating:\n${problems.join("\n")}`);
    }
    console.log(`Checked ${pages.length} question invitation previews.`);
}

const pages = expectedPages();
if (process.argv.includes("--check")) {
    checkPages(pages);
} else {
    fs.mkdirSync(outputDirectory, { recursive: true });
    for (const { file, content } of pages) fs.writeFileSync(path.join(outputDirectory, file), content);
    console.log(`Generated ${pages.length} question invitation previews in question-invitations/.`);
}
