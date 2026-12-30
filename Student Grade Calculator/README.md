# Eduly
### Smart Student Grade Calculator
*A smarter way to calculate, track and understand academic performance.*

## Live demo
- Netlify: Deployment URL not supplied; live status is unverified.
- Vercel: Deployment URL not supplied; live status is unverified.

## Team
| Name | Contribution |
|---|---|
| Hareeshny M | Contribution details require confirmation. |
| Additional members | Team roster and contributions require confirmation. |

## Problem statement
Students and teachers need quick, accurate results and printable report cards, even without internet.

## Features
Weighted grades and GPA, editable grade bands with a saved-student impact preview, Hindi/Tamil grade labels, student directory and profiles, dynamic 1–15 subject entry with inline validation, drag- and keyboard-reorderable subjects, next-grade guidance, student-versus-class averages, ranking, single and batch printable report cards, subject catalog, attendance roster with an interactive monthly calendar, class analytics with an anonymized grade-band explorer, performance rankings, semester progress and saved GPA/percentage goals, CSV import/export, timetable and examination records, announcements and read-state notifications, global search, profile settings, local JSON backup/restore, bulk marks entry, a royal-blue, white, and periwinkle light theme, and a separate dark theme.

## Tech stack
HTML5, CSS3, vanilla JavaScript, localStorage.

## Screenshots
Screenshots are not currently included. Add verified home, result, and mobile screenshots before submission.

## How to run
Open `index.html` in a browser, or use VS Code Live Server.

## API used
No third-party APIs or dependencies. Text motion is implemented locally in vanilla JavaScript.

## Text motion
`TextMotion.split(element, options)` supports `by: "character"`, `"word"`, or `"line"`, plus `delimiter`, `splitSpecialCharacters`, `delay`, and `animateOnScroll`. Inline tags and emoji are preserved. Page titles animate character-by-character as you navigate; section headings and introductory copy reveal word-by-word as they enter the viewport. Add `data-text-motion="word"` to customize additional elements.

The shared motion system adds one-time scroll reveals for cards, staggered entrance timing, animated statistics and progress bars, desktop-only card tilt, button ripples, and responsive menu transitions. It avoids repeated counter animations when values are unchanged and respects `prefers-reduced-motion`.

In Marks & Grades, use Alt+Arrow Up/Down to reorder the focused subject, Alt+Insert to add a row, and Alt+Delete to remove it. Subject rows can also be dragged with the grip or moved using their on-screen arrow buttons.

## Known limitations
This remains a client-side offline application. Data is stored in the current browser and is not synchronized between users or devices. CSV exports open in spreadsheet software; PDF output uses the browser print dialog.

## AI tool usage declaration
Claude (AI) generated the initial HTML, CSS, and JavaScript. Copilot assistance was also used for later feature work, responsive styling, and verification. The project team must review the final code, confirm each member's contributions, and be able to explain the implementation.

## Acknowledgements
No external references are currently listed. Record any templates, assets, or other sources used before submission.
