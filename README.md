# Quiz Quest

Answer five multiple-choice questions about Brainer’s AI team, tasks and founder decisions. Follow your score and progress, read answer feedback, and see your result.

**[Play the live five-question Brainer quiz](https://anupamas02.github.io/quiz-quest/)**

## What’s on the live site

The link above opens the deployed quiz. A round draws five questions from a bank of 20. You can enter an optional nickname or start without one, track your score and progress as you play, review answers at the end, and play again. If you refresh the same tab during a round, you can resume or discard it; unfinished rounds are saved in that tab for up to a day.

## Screenshots

### Start screen
![Quiz Quest start screen](screenshots/start.png)

### Quiz in progress
![A question in the Quiz Quest round](screenshots/quiz.png)

### Results
![Quiz Quest results screen](screenshots/results.png)

## Work on `brainer/work` that isn’t live yet

The live link above shows the deployed version, not every change in this working branch. `brainer/work` also contains a one-question sample and friend invitation, a Brainer basics reference page, search-discovery metadata updates and a sitemap, keyboard-accessibility refinements, and an update to replay question selection. These changes will appear on the live site only after the repository owner reviews and merges them, then deploys the site.

Question sources and the question-by-question mapping are in [QUESTION_SOURCES.md](QUESTION_SOURCES.md).

## Run locally

Quiz Quest is a static site built with HTML, CSS and JavaScript. It has no build step or external dependencies.

```bash
git clone https://github.com/AnupamAS02/quiz-quest.git
cd quiz-quest
python3 -m http.server 8000
```

Open [http://localhost:8000/](http://localhost:8000/) to try the local version.

## Run the checks

Run the dependency-free regression tests with Node.js:

```bash
set -e
for test in tests/*.test.js; do node "$test"; done
```

When editing `questions.js`, regenerate the static question-invitation preview pages before committing:

```bash
node tools/generate-question-previews.js
```
