---
title: "When an empty terminal result is not an outage"
date: "2026-11-30"
summary: "A failed test command sent its diagnostics to a file, while our monitor reported an empty terminal result. The investigation changed how we interpret that warning."
tags: [engineering, observability, incident-response]
---

# When an empty terminal result is not an outage

Last week, our monitoring reported a command failure with no terminal output. The result was easy to read as a problem with the terminal itself: a command had returned a failure code, but there was nothing on screen to explain why.

The missing explanation was in a file. The command had deliberately sent both its normal output and its error messages there. When we found that file, it showed that the test runner could not find the Python installation it expected. A later failed command had the same outward appearance, but its file contained a test assertion failure. Neither result established that the terminal transport was broken.

The lesson for us was to follow the output before diagnosing the tool. An empty captured response is a fact about what the caller received. It is not, on its own, a diagnosis of why a command failed.

## What the warning left out

Our automated development system runs commands and records their results. A result includes an exit code, which tells the caller whether the command reported success, and the output captured from the terminal. The alert was based on a nonzero exit code paired with an empty output field.

That pairing deserves attention. A failure code means the work did not finish as requested. But a monitor that sees only the return value and the captured text does not necessarily see where the command sent its output. We needed the original command and its output destination to interpret the alert.

The command in the incident used shell redirection. In a simplified form, it looked like this:

```sh
run-tests > test-output.log 2>&1
```

The first part writes normal output to a file. The second sends error output to the same place. If the test command then fails, its exit code can still be nonzero while the calling tool has no text to display. The example describes the mechanism, not a command readers should run as a repair.

In our retained incident record, the missing text was not lost between the command and the terminal. It had been written to the requested file. The file contained an environment setup error, and a separate retained file showed a genuine test failure. Those are problems with the attempted work, but they are different from evidence that the terminal could not carry output.

## How we checked the explanation

We matched the warning to the stored command and its result, then read the retained output files. That gave us a specific explanation for the empty result instead of relying on the warning's wording. We also checked subsequent successful command records from the same session. Those records made a continuing inability to run any command less plausible, although they did not prove the whole development workflow was healthy.

An independent reviewer then exercised the installed terminal tool with a controlled failing command. The command wrote a diagnostic into a file and returned a failure code. The tool returned an empty captured output field, while the diagnostic was present in the file. A separate ordinary command returned its expected text and a success code.

The controls were useful because they separated the mechanics of redirection from the particular test failure. They showed that the terminal could produce the same empty result under an intentional, observable failure. They did not reproduce every condition of the original test run, and they did not make the test failure disappear.

We also watched the relevant logs for about half an hour and saw no matching warning during the sampled period. There was little logged activity in that window, so the observation is narrow. It cannot establish continuous availability under a full workload. The direct terminal checks were not a new run of the original automated task, and the broader test suite had unresolved failures at the time of the review.

## What we changed in our investigation

We did not make a terminal runtime change for this incident. The evidence did not justify a restart or a transport repair. Instead, we documented a different order of investigation for the next warning.

First, retain the exact command and its return value. Second, check whether the command sent output somewhere other than the terminal, and inspect the destination if it is available. Third, use a controlled successful command and a controlled failure to check the terminal separately from the work it was asked to run. Finally, state what those checks did and did not exercise.

The distinction protects both sides of the diagnosis. We should not dismiss a failure because redirection can explain an empty output field. The missing Python environment and the failing assertion were still failures. But we should not call them a terminal outage without evidence of a terminal outage, either.

For anyone building monitors around command execution, the practical question is whether an alert carries enough context to find the output destination. A failure code, captured output, command, and output location answer different questions. Keeping those pieces connected makes it easier to route the work to the actual failure, and it makes a narrow recovery check easier to describe honestly.
