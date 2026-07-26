# Job Apply Assistant

A Chrome extension that saves your resume, takes a pasted job posting, and uses the
Claude API to (1) write a tailored cover letter and (2) rewrite your resume to match
what the company is looking for.

## Install (load unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this `job-apply-assistant` folder.
4. Pin the extension (puzzle-piece icon → pin) for easy access.

## First-time setup

1. Click the extension icon, then the ⚙︎ (settings) button — or right-click the icon → **Options**.
2. Paste your Claude API key (get one at https://console.anthropic.com/settings/keys).
3. Pick a model and click **Save**.

## Usage

1. **My Resume** tab — paste your resume as plain text and click **Save Resume**.
   It's stored locally on your device and reused for every application.
2. **Job** tab — paste the job posting (and optionally the company/role name).
3. Click **Write Cover Letter** or **Tailor My Resume**.
4. **Output** tab — review/edit the result and click **Copy**.

## Notes

- Your API key and resume are stored only in your browser via `chrome.storage.local`.
  Nothing is sent anywhere except directly to the Anthropic API when you click generate.
- The prompts instruct Claude to never invent experience — it only reorganizes and
  rewords what's already in your resume. Always review before sending.
- API usage is billed to your own Anthropic account.
