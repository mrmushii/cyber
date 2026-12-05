# `/quizzes/[quizId]` — Quiz attempt and result

## Purpose
Answer timed questions without distraction, then see the score and, once released, the answers.

## Data
Existing quiz detail and submit endpoints. Facts that shape the design:
- Submit returns only `{ score, max_score }`; no per-question correctness.
- `answer_key` and `explanation` exist only when `answers_released` is true.
- No server start time: the timer is client-side from `time_limit_minutes` and restarts on reload. Say so under
  the timer ("Timer restarts if you reload").
- Questions are `mcq` (options) or free-text.
- No `topic_id` on the quiz, so the result links "Back to dashboard", not to the topic.

## Start screen
A short intro precedes the first question: question count, time limit, attempts used and best score, and the
note that the timer starts on "Start quiz" and restarts on reload. The timer begins at Start (not at page load)
so reading the details costs no time. Exhausted attempts show a warning and disable Start. "Review answers"
appears when `answers_released` and the student has attempted.

## Layout (focus shell)
Top bar: quiz title, timer (mono), "Exit". Column max-w 720:
```
Question 3 of 10   [■■■□□□□□□□]
Prompt
MCQ: full-width radio rows   |   Free text: textarea
[Previous]                   [Next] / [Submit answers]
```
Navigator: numbered squares (a real sequence) showing answered, current, unanswered.

Result: score `7 / 10` (mono) and, if `answers_released`, a per-question review with your answer, the correct
answer and the explanation. A Correct badge appears only on multiple-choice questions, where the client can
compare exactly; free-text correctness is decided by the server and not shown per question. If not released: "Answers are shown after the quiz closes."

## Interaction
Arrow keys move between radio options. Enter advances only from radio questions; in a textarea Enter adds a
line and Ctrl/Cmd+Enter advances. Submitting with unanswered questions opens a confirm `Dialog` naming how many.

## States
Loading: skeleton question. Load failure: keep today's redirect to `/dashboard`. Timer under 60s turns
`warning` and is announced once; at 0 the quiz auto-submits with a notice. Submit network error: keep answers,
show danger `Alert` with retry.
