const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("questions.js", "utf8") + "\n" + fs.readFileSync("script.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");

function element() {
    const classes = new Set(["hidden"]);
    return {
        classList: {
            add: (...names) => names.forEach((name) => classes.add(name)),
            remove: (...names) => names.forEach((name) => classes.delete(name)),
            contains: (name) => classes.has(name),
        },
        children: [], style: {}, dataset: {}, attributes: {}, listeners: {},
        textContent: "", value: "", disabled: false, hidden: false, open: false,
        append(...items) { this.children.push(...items); },
        replaceChildren(...items) { this.children = items; },
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name] ?? null; },
        addEventListener(name, callback) { this.listeners[name] = callback; },
        focus() {}, select() {}, setCustomValidity() {}, reportValidity() {},
    };
}

function boot({
    domain = "",
    hostname = "anupamas02.github.io",
    canonical = "https://anupamas02.github.io/quiz-quest/",
    fetcher = () => Promise.resolve({ type: "opaque" }),
} = {}) {
    const elements = {};
    const calls = [];
    const answers = Array.from({ length: 4 }, element);
    const meta = { getAttribute: (name) => name === "content" ? domain : null };
    const canonicalLink = { getAttribute: (name) => name === "href" ? canonical : null };
    const context = {
        document: {
            createElement: element,
            getElementById: (id) => elements[id] ||= element(),
            querySelectorAll: () => answers,
            querySelector: (selector) => selector.includes("quiz-analytics-domain") ? meta : canonicalLink,
        },
        location: { protocol: "https:", hostname, hash: "", pathname: "/quiz-quest/", search: "?nickname=Private" },
        history: { replaceState() {} },
        URL,
        navigator: {},
        sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        window: { addEventListener() {} },
    };
    if (fetcher !== null) {
        context.fetch = (url, options) => {
            calls.push({ url, options });
            return fetcher(url, options);
        };
    }
    vm.runInContext(source, vm.createContext(context));
    const run = (code) => vm.runInContext(code, context);
    return {
        calls, elements, answers, run,
        start(name = "") {
            elements["player-name"].value = name;
            elements["start-form"].listeners.submit({ preventDefault() {} });
        },
        answerAndContinue() {
            const correct = run("questions[currentQuestionIndex].correctIndex");
            answers[correct].listeners.click({ currentTarget: answers[correct] });
            elements["next-question-btn"].listeners.click();
        },
        finishRound() {
            for (let index = 0; index < 5; index++) this.answerAndContinue();
        },
    };
}

function payload(call) {
    assert.equal(call.url, "https://plausible.io/api/event");
    return JSON.parse(call.options.body);
}

// The shipped default is off: invalid starts and a complete playable round send nothing.
assert.match(html, /<meta name="quiz-analytics-domain" content=""\s*\/>/);
assert.match(html, /id="analytics-notice" class="analytics-notice" hidden/);
assert.match(html, /Plausible receives your IP address and browser details/);
const off = boot();
assert.equal(off.elements["analytics-notice"].hidden, true);
off.start("X");
assert.equal(off.calls.length, 0, "An invalid nickname does not count as a start");
off.start();
off.finishRound();
assert.equal(off.elements["results-screen"].classList.contains("hidden"), false);
assert.equal(off.calls.length, 0, "The default configuration sends no analytics requests");

// A configured site makes no pageview request, and sends one minimal event per round edge.
const active = boot({
    domain: "anupamas02.github.io",
    canonical: "https://anupamas02.github.io/quiz-quest/?nickname=Hidden#score=5",
});
assert.equal(active.elements["analytics-notice"].hidden, false);
assert.equal(active.calls.length, 0, "No automatic pageview is sent");
active.start("X");
assert.equal(active.calls.length, 0);
active.start("Private Nickname");
assert.equal(active.calls.length, 1);
const startEvent = payload(active.calls[0]);
assert.deepEqual(Object.keys(startEvent).sort(), ["domain", "name", "url"]);
assert.deepEqual(startEvent, {
    name: "Quiz Start",
    domain: "anupamas02.github.io",
    url: "https://anupamas02.github.io/quiz-quest/",
});
assert.equal(active.calls[0].options.method, "POST");
assert.equal(active.calls[0].options.mode, "no-cors");
assert.equal(active.calls[0].options.credentials, "omit");
assert.equal(active.calls[0].options.referrerPolicy, "no-referrer");
assert.equal(active.calls[0].options.keepalive, true);
assert.equal(active.calls[0].options.headers["Content-Type"], "text/plain");
assert.ok(!active.calls[0].options.body.includes("Private Nickname"));

active.finishRound();
assert.equal(active.calls.length, 2);
assert.equal(payload(active.calls[1]).name, "Quiz Complete");
// A second attempt to show results for the same round must not count twice.
active.elements["next-question-btn"].listeners.click();
assert.equal(active.calls.length, 2);
active.elements["play-again-btn"].listeners.click();
active.start();
active.finishRound();
assert.deepEqual(active.calls.map((call) => payload(call).name), [
    "Quiz Start", "Quiz Complete", "Quiz Start", "Quiz Complete",
]);

// A malformed or wrong-host configuration fails closed, with no disclosure or request.
for (const [domain, hostname] of [
    ["", "anupamas02.github.io"],
    ["https://anupamas02.github.io", "anupamas02.github.io"],
    ["other.example", "anupamas02.github.io"],
    ["not a hostname", "not a hostname"],
]) {
    const invalid = boot({ domain, hostname });
    assert.equal(invalid.elements["analytics-notice"].hidden, true);
    invalid.start();
    invalid.finishRound();
    assert.equal(invalid.calls.length, 0);
}

// A thrown request, rejected network promise, or missing fetch never interrupts play.
for (const fetcher of [
    () => { throw new Error("blocked"); },
    () => Promise.reject(new Error("offline")),
    null,
]) {
    const unavailable = boot({ domain: "anupamas02.github.io", fetcher });
    unavailable.start();
    unavailable.finishRound();
    assert.equal(unavailable.elements["results-screen"].classList.contains("hidden"), false);
}
console.log("Passed: analytics off by default; exact start/completion counts; replay and duplicate completion; minimal query-free payload; domain validation; and blocked, rejected, or unavailable request handling.");
