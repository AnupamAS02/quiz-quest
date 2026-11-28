const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// DOM contract tests, not a substitute for browser keyboard or screen-reader tests.
let focused;
function element(id = "") {
    const classes = new Set();
    return {
        id, children: [], attributes: {}, listeners: {}, dataset: {}, style: {},
        textContent: "", value: "", disabled: false, open: false,
        classList: {
            add: (...names) => names.forEach((name) => classes.add(name)),
            remove: (...names) => names.forEach((name) => classes.delete(name)),
            contains: (name) => classes.has(name),
        },
        append(...items) { this.children.push(...items); },
        replaceChildren(...items) { this.children = items; },
        setAttribute(name, value) { this.attributes[name] = String(value); },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        focus() { focused = this.id; },
        setCustomValidity(message) { this.validationMessage = message; },
        reportValidity() { this.focus(); },
    };
}
const elements = {};
const answers = Array.from({ length: 4 }, (_, index) => element(`answer-${index}`));
const context = vm.createContext({ document: {
    getElementById: (id) => elements[id] ||= element(id),
    querySelectorAll: () => answers,
    createElement: () => element(),
} });
vm.runInContext(fs.readFileSync("questions.js", "utf8") + "\n" + fs.readFileSync("script.js", "utf8"), context);
const run = (code) => vm.runInContext(code, context);
const submit = () => elements["start-form"].listeners.submit({ preventDefault() {} });
const html = fs.readFileSync("index.html", "utf8");
function tag(id) {
    return html.match(new RegExp(`<[^>]+id="${id}"[^>]*>`))[0];
}
assert.match(tag("question-text"), /tabindex="-1".*aria-describedby="question-counter score-display"/);
assert.match(tag("answer-buttons"), /role="group".*aria-labelledby="question-text"/);
assert.match(tag("results-heading"), /aria-describedby="final-message final-score"/);
assert.match(tag("resume-heading"), /aria-describedby="resume-summary"/);
assert.match(tag("answer-feedback"), /tabindex="-1"/);
assert.doesNotMatch(tag("answer-feedback"), /role="status"|aria-live/,
    "Focused feedback must not also generate a competing live announcement");
assert.match(tag("review-list"), /role="list"/, "Keep list semantics when CSS removes markers");

for (const nickname of ["", "Alex", "   "]) {
    elements["player-name"].value = nickname;
    submit();
    assert.equal(focused, "question-text");
    let expectedScore = 0;
    for (let index = 0; index < 5; index++) {
        assert.equal(elements["question-counter"].textContent, `Question ${index + 1} of 5`);
        assert.equal(elements["score-display"].textContent, `Score: ${expectedScore}`);
        assert.equal(elements["quiz-progress"].attributes["aria-valuetext"], `${index} of 5 questions answered`);
        const question = run("questions[currentQuestionIndex]");
        const selected = index % 2 ? (question.correctIndex + 1) % 4 : question.correctIndex;
        expectedScore += Number(selected === question.correctIndex);
        const answer = () => answers[selected].listeners.click({ currentTarget: answers[selected] });
        answer();
        assert.equal(focused, "answer-feedback");
        const feedback = elements["answer-feedback"].textContent;
        assert.ok(feedback.startsWith(index % 2 ? "Not quite." : "Correct!"));
        assert.ok(feedback.includes(`Your answer: ${question.choices[selected]}.`));
        assert.ok(feedback.includes(`Correct answer: ${question.choices[question.correctIndex]}.`));
        assert.ok(feedback.includes(question.explanation));
        assert.ok(feedback.endsWith(`Score: ${expectedScore} out of 5. ${index + 1} of 5 questions answered.`));
        assert.equal(elements["quiz-progress"].attributes["aria-valuetext"], `${index + 1} of 5 questions answered`);
        assert.ok(answers.every((button) => button.disabled));
        assert.equal(elements["next-question-btn"].classList.contains("hidden"), false);
        answer();
        assert.equal(elements["answer-feedback"].textContent, feedback, "Repeated answer cannot change feedback or score");
        elements["next-question-btn"].listeners.click();
        assert.equal(focused, index === 4 ? "results-heading" : "question-text");
    }
    assert.equal(elements["final-score"].textContent, "You scored 3 out of 5 (60%)");
    assert.equal(elements["final-message"].textContent, nickname.trim() ? "Nice job, Alex!" : "Nice job!");
    assert.equal(elements["review-list"].children.length, 5);
    elements["answer-review"].open = true;
    elements["play-again-btn"].listeners.click();
    assert.equal(focused, "player-name");
    assert.equal(elements["player-name"].value, "");
    assert.equal(elements["review-list"].children.length, 0);
    assert.equal(elements["answer-review"].open, false);
    assert.equal(elements["answer-feedback"].textContent, "");
    assert.equal(elements["quiz-progress"].attributes["aria-valuetext"], "0 of 5 questions answered");
}
console.log("Passed: question context, focused complete feedback with score/progress, results description, named/anonymous rounds, single-answer protection and replay focus/reset. Browser and real screen-reader checks remain separate.");
