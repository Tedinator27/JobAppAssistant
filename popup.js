// ── pdf.js worker ─────────────────────────────────────────────────────────────
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('lib/pdf.worker.min.js');
}

// ── Storage keys ──────────────────────────────────────────────────────────────
const STORE = {
  apiKey:          'anthropicApiKey',
  model:           'anthropicModel',
  resume:          'resumeText',
  resumeFileName:  'resumeFileName',
  company:         'savedCompany',
  role:            'savedRole',
  jobDescription:  'savedJobDescription',
  linkedin:        'userLinkedIn',
  github:          'userGitHub',
};

const DEFAULT_MODEL = 'claude-opus-4-8';
const $ = (id) => document.getElementById(id);
let currentKind = null;

// ── Element refs ──────────────────────────────────────────────────────────────
const els = {
  // Header
  apiWarning:        $('apiWarning'),
  openOptions:       $('openOptions'),
  linkedinBtn:       $('linkedinBtn'),
  githubBtn:         $('githubBtn'),
  settingsBtn:       $('settingsBtn'),
  // Job tab
  company:           $('company'),
  role:              $('role'),
  jobDescription:    $('jobDescription'),
  genCoverLetter:    $('genCoverLetter'),
  genResume:         $('genResume'),
  statusWrap:        $('statusWrap'),
  statusText:        $('statusText'),
  errorWrap:         $('errorWrap'),
  errorText:         $('errorText'),
  // Resume tab
  uploadZone:        $('uploadZone'),
  resumeFile:        $('resumeFile'),
  uploadBtn:         $('uploadBtn'),
  extractStatus:     $('extractStatus'),
  extractStatusText: $('extractStatusText'),
  extractNote:       $('extractNote'),
  extractNoteText:   $('extractNoteText'),
  resumeReady:       $('resumeReady'),
  resumeReadyName:   $('resumeReadyName'),
  replaceResume:     $('replaceResume'),
  // Q&A tab
  questions:         $('questions'),
  genAnswers:        $('genAnswers'),
  // Output tab
  output:            $('output'),
  outputTitle:       $('outputTitle'),
  copyOutput:        $('copyOutput'),
  downloadPdf:       $('downloadPdf'),
};

// ── Tabs ──────────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((t) =>
    t.classList.toggle('active', t.dataset.tab === name)
  );
  document.querySelectorAll('.tab-panel').forEach((p) =>
    p.classList.toggle('active', p.id === `tab-${name}`)
  );
}

// ── Load saved state ──────────────────────────────────────────────────────────
async function loadState() {
  const data = await chrome.storage.local.get([
    STORE.apiKey, STORE.resume, STORE.resumeFileName,
    STORE.company, STORE.role, STORE.jobDescription,
  ]);

  if (data[STORE.resume]) {
    showResumeReady(data[STORE.resumeFileName] || 'your resume');
  }
  if (data[STORE.company])        els.company.value        = data[STORE.company];
  if (data[STORE.role])           els.role.value           = data[STORE.role];
  if (data[STORE.jobDescription]) els.jobDescription.value = data[STORE.jobDescription];
  els.apiWarning.classList.toggle('hidden', !!data[STORE.apiKey]);
}

// ── Auto-save job fields ──────────────────────────────────────────────────────
let jobSaveTimer = null;
function scheduleJobSave() {
  clearTimeout(jobSaveTimer);
  jobSaveTimer = setTimeout(() => {
    chrome.storage.local.set({
      [STORE.company]:        els.company.value,
      [STORE.role]:           els.role.value,
      [STORE.jobDescription]: els.jobDescription.value,
    });
  }, 600);
}
els.company.addEventListener('input', scheduleJobSave);
els.role.addEventListener('input', scheduleJobSave);
els.jobDescription.addEventListener('input', scheduleJobSave);

// ── Upload zone ───────────────────────────────────────────────────────────────
els.uploadZone.addEventListener('click', () => els.resumeFile.click());
els.uploadBtn.addEventListener('click', (e) => { e.stopPropagation(); els.resumeFile.click(); });

els.uploadZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.uploadZone.classList.add('drag-over');
});
els.uploadZone.addEventListener('dragleave', () => els.uploadZone.classList.remove('drag-over'));
els.uploadZone.addEventListener('drop', (e) => {
  e.preventDefault();
  els.uploadZone.classList.remove('drag-over');
  const file = e.dataTransfer.files[0];
  if (file) processFile(file);
});

els.resumeFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) processFile(file);
});

// Replace button: open picker to swap the file (keeps existing resume until new one is ready)
els.replaceResume.addEventListener('click', () => {
  els.resumeFile.value = '';
  els.resumeFile.click();
});

// ── File processing ───────────────────────────────────────────────────────────
async function processFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['pdf', 'docx', 'txt'].includes(ext)) {
    showExtractError('Unsupported file type. Please use PDF, DOCX, or TXT.');
    return;
  }

  // Hide all states, show spinner
  els.uploadZone.classList.add('hidden');
  els.resumeReady.classList.add('hidden');
  els.extractNote.classList.add('hidden');
  els.extractStatus.classList.remove('hidden');
  els.extractStatusText.textContent = 'Extracting text from file…';

  try {
    const text = await extractTextFromFile(file, ext);

    await chrome.storage.local.set({
      [STORE.resume]:         text,
      [STORE.resumeFileName]: file.name,
    });

    els.extractStatus.classList.add('hidden');
    showResumeReady(file.name);
  } catch (err) {
    els.extractStatus.classList.add('hidden');
    // Fall back to whichever state was visible before
    const hasExisting = !!(await chrome.storage.local.get(STORE.resume))[STORE.resume];
    if (hasExisting) {
      els.resumeReady.classList.remove('hidden');
    } else {
      els.uploadZone.classList.remove('hidden');
    }
    showExtractError(err.message || 'Failed to extract text from file.');
  }
}

function showResumeReady(filename) {
  els.uploadZone.classList.add('hidden');
  els.extractNote.classList.add('hidden');
  els.resumeReady.classList.remove('hidden');
  els.resumeReadyName.textContent = filename;
}

function showExtractError(msg) {
  els.extractNoteText.textContent = msg;
  els.extractNote.classList.remove('hidden');
}

// ── Text extraction ───────────────────────────────────────────────────────────
async function extractTextFromFile(file, ext) {
  if (ext === 'txt') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsText(file);
    });
  }

  if (ext === 'pdf') {
    if (typeof pdfjsLib === 'undefined') {
      throw new Error('PDF library failed to load. Try a TXT or DOCX file instead.');
    }
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      let lastY = null;
      const pageLines = [];
      let currentLine = [];
      for (const item of content.items) {
        if (item.str === '') continue;
        const y = Math.round(item.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          pageLines.push(currentLine.join(' '));
          currentLine = [];
        }
        currentLine.push(item.str);
        lastY = y;
      }
      if (currentLine.length) pageLines.push(currentLine.join(' '));
      fullText += pageLines.reverse().join('\n') + '\n';
    }
    return fullText.trim();
  }

  if (ext === 'docx') {
    if (typeof mammoth === 'undefined') {
      throw new Error('DOCX library failed to load. Try a TXT file instead.');
    }
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value.trim();
  }

  throw new Error('Unsupported file type.');
}

// ── LinkedIn / GitHub quick-copy ──────────────────────────────────────────────
async function copyProfileLink(storageKey, btn) {
  const data = await chrome.storage.local.get(storageKey);
  const url  = (data[storageKey] || '').trim();
  if (!url) {
    btn.style.color = '#f87171';
    setTimeout(() => (btn.style.color = ''), 1400);
    return;
  }
  await navigator.clipboard.writeText(url);
  btn.style.color = '#4ade80';
  setTimeout(() => (btn.style.color = ''), 1400);
}

els.linkedinBtn.addEventListener('click', () => copyProfileLink(STORE.linkedin, els.linkedinBtn));
els.githubBtn.addEventListener('click',   () => copyProfileLink(STORE.github,   els.githubBtn));

// ── Settings ──────────────────────────────────────────────────────────────────
els.settingsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
els.openOptions.addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

// ── Copy output ───────────────────────────────────────────────────────────────
els.copyOutput.addEventListener('click', async () => {
  await navigator.clipboard.writeText(els.output.value);
  els.copyOutput.textContent = 'Copied ✓';
  els.copyOutput.classList.add('copied');
  setTimeout(() => {
    els.copyOutput.innerHTML =
      `<svg viewBox="0 0 14 14" fill="currentColor" width="12" height="12"><rect x="4" y="4" width="8" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M2 10V3a1 1 0 011-1h7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/></svg> Copy`;
    els.copyOutput.classList.remove('copied');
  }, 1800);
});

// ── Download PDF ──────────────────────────────────────────────────────────────
els.downloadPdf.addEventListener('click', () => {
  const company = els.company.value.trim();
  const safe    = company
    ? company.replace(/[^a-z0-9\s]/gi, '').trim().replace(/\s+/g, '_').substring(0, 28)
    : '';
  if (currentKind === 'resume') {
    downloadAsPDF(els.output.value, company);
  } else if (currentKind === 'questions') {
    downloadCoverLetterPDF(els.output.value, company, safe ? `${safe}_QA_Answers.pdf` : 'QA_Answers.pdf');
  } else {
    downloadCoverLetterPDF(els.output.value, company);
  }
});

// ── Generation ────────────────────────────────────────────────────────────────
els.genCoverLetter.addEventListener('click', () => generate('coverLetter'));
els.genResume.addEventListener('click', () => generate('resume'));
els.genAnswers.addEventListener('click', () => generate('questions'));

function setStatus(msg) {
  els.statusWrap.classList.remove('hidden');
  els.errorWrap.classList.add('hidden');
  els.statusText.textContent = msg;
}

function clearStatus() {
  els.statusWrap.classList.add('hidden');
  els.errorWrap.classList.add('hidden');
}

function setError(msg) {
  els.errorWrap.classList.remove('hidden');
  els.statusWrap.classList.add('hidden');
  els.errorText.textContent = msg;
}

async function generate(kind) {
  const cfg = await chrome.storage.local.get([
    STORE.apiKey, STORE.model, STORE.resume, STORE.linkedin, STORE.github,
  ]);

  const apiKey         = cfg[STORE.apiKey];
  const model          = cfg[STORE.model] || DEFAULT_MODEL;
  const resume         = cfg[STORE.resume];
  const jobDescription = els.jobDescription.value.trim();
  const company        = els.company.value.trim();
  const role           = els.role.value.trim();
  const linkedin       = cfg[STORE.linkedin] || '';
  const github         = cfg[STORE.github]   || '';
  const questions      = els.questions.value.trim();

  if (!apiKey) {
    setError('Add your Claude API key in settings first.');
    chrome.runtime.openOptionsPage();
    return;
  }
  if (!resume?.trim()) {
    setError("Upload your resume on the 'My Resume' tab first.");
    switchTab('resume');
    return;
  }
  if (kind === 'questions' && !questions) {
    setError('Paste your application questions first.');
    return;
  }
  if (kind !== 'questions' && !jobDescription) {
    setError('Paste a job posting first.');
    return;
  }

  clearStatus();
  const statusMsg = kind === 'coverLetter' ? 'Writing your cover letter…'
                  : kind === 'resume'      ? 'Tailoring your resume…'
                  :                          'Answering questions…';
  setStatus(statusMsg);
  els.genCoverLetter.disabled = true;
  els.genResume.disabled      = true;
  els.genAnswers.disabled     = true;
  els.downloadPdf.classList.add('hidden');

  try {
    const { system, user } = buildPrompt(kind, { resume, jobDescription, company, role, linkedin, github, questions });
    const text = await callClaude({ apiKey, model, system, user });
    els.output.value = text;
    currentKind = kind;
    els.outputTitle.textContent = kind === 'coverLetter' ? 'Cover Letter'
                                : kind === 'resume'      ? 'Tailored Resume'
                                :                          'Application Q&A';
    els.downloadPdf.classList.remove('hidden');
    clearStatus();
    switchTab('output');
  } catch (err) {
    setError(err.message || 'Something went wrong.');
  } finally {
    els.genCoverLetter.disabled = false;
    els.genResume.disabled      = false;
    els.genAnswers.disabled     = false;
  }
}

// ── Prompts ───────────────────────────────────────────────────────────────────
function buildPrompt(kind, { resume, jobDescription, company, role, linkedin, github, questions }) {
  const parts = [];
  if (company) parts.push(`Company: ${company}`);
  if (role)    parts.push(`Role: ${role}`);
  const companyLine = parts.length ? parts.join('\n') + '\n\n' : '';

  const linkLines = [];
  if (linkedin) linkLines.push(`LinkedIn: ${linkedin}`);
  if (github)   linkLines.push(`GitHub: ${github}`);
  const candidateBlock = resume + (linkLines.length ? '\n\n' + linkLines.join('\n') : '');

  if (kind === 'coverLetter') {
    return {
      system:
        'You are an expert career coach and professional writer. You write concise, ' +
        'specific, and genuine cover letters that connect a candidate\'s real experience ' +
        'to the job\'s requirements. Avoid clichés, generic filler, and overstatement. ' +
        'Only use facts found in the candidate\'s resume — never invent experience. ' +
        'Never include the candidate\'s name, contact details, address, phone, email, ' +
        'or any letterhead in your output.',
      user:
        `${companyLine}Write a tailored cover letter for the following job posting ` +
        `based strictly on the candidate\'s resume.\n\n` +
        `Guidelines:\n` +
        `- Write the entire cover letter as ONE single paragraph — no line breaks, no paragraph splits.\n` +
        `- Begin directly with the opening sentence — no name, no contact info, no date, no address block.\n` +
        `- Open with genuine interest in the role, weave in the 2 to 3 most relevant resume items, and close with a confident call to action — all within that single paragraph.\n` +
        `- Professional but human tone. No clichés. Do not fabricate anything.\n` +
        `- Do not use any dashes as punctuation: no em dashes, no en dashes, and no ` +
        `hyphens used to separate clauses. Hyphenated compound words such as ` +
        `"well-organized" are acceptable.\n` +
        `- Output only the single-paragraph cover letter body. No subject line, no salutation header, no commentary.\n\n` +
        `=== JOB POSTING ===\n${jobDescription}\n\n` +
        `=== CANDIDATE RESUME & PROFILE ===\n${candidateBlock}`,
    };
  }

  if (kind === 'questions') {
    return {
      system:
        'You are a professional job application assistant. Answer each question on behalf ' +
        'of the candidate using only information found in their resume and profile. ' +
        'Be specific, concise, and professional. Never fabricate experience, credentials, ' +
        'or details not present in the provided information.',
      user:
        `${companyLine}Answer each of the following job application questions based ` +
        `strictly on the candidate\'s resume and profile.\n\n` +
        `Guidelines:\n` +
        `- Write in first person ("I", "my").\n` +
        `- For each question, restate it as a label then write the answer on the next line.\n` +
        `- Keep answers specific and grounded in real resume details.\n` +
        `- If a question cannot be answered from the provided information, say so honestly.\n` +
        `- Do not use any dashes as clause separators (em dashes, en dashes, standalone hyphens).\n\n` +
        `=== APPLICATION QUESTIONS ===\n${questions}\n\n` +
        `=== CANDIDATE RESUME & PROFILE ===\n${candidateBlock}`,
    };
  }

  // Tailor resume — wording only, concise to fit one page
  return {
    system:
      'You are a precise resume editor. Your only task is to rephrase the descriptive ' +
      'and action text within existing bullets to better incorporate keywords from the ' +
      'job posting. Nothing else in the resume may change.',
    user:
      `${companyLine}Rewrite the resume below by ONLY changing the wording of descriptive ` +
      `phrases and action verbs to better reflect the job posting. Follow every rule exactly:\n\n` +
      `ABSOLUTE RULES:\n` +
      `1. Keep every section in its EXACT current order — do not add, rename, move, or remove any section.\n` +
      `2. Keep every bullet point — same count, same position within each role or section.\n` +
      `3. Never change: company names, job titles, employment dates, school names, degrees, ` +
      `GPA, contact info, URLs, or locations.\n` +
      `4. Never add bullet points, skills, or accomplishments that do not already exist.\n` +
      `5. Never remove any bullet points or content.\n` +
      `6. Preserve the formatting style: how headers are written, how bullets are formatted, ` +
      `indentation patterns.\n` +
      `7. ONLY rephrase the verb phrases and descriptive text within existing bullets or ` +
      `sentences to naturally incorporate relevant keywords from the job posting, and only ` +
      `where doing so is truthful.\n` +
      `8. If a bullet already uses good keywords or does not benefit from rephrasing, ` +
      `leave it word-for-word.\n` +
      `9. Keep all rewording tight and punchy — strong action verbs, no filler words or ` +
      `padding. Every word must earn its place.\n` +
      `10. Output each bullet point as one complete continuous line — never insert a line break within a bullet.\n` +
      `11. In the contact/header line, remove any mention of LinkedIn, GitHub, profile links, or URLs — keep only name, title, phone, email, and location.\n\n` +
      `Output only the rewritten resume text. No commentary, no preamble.\n\n` +
      `=== JOB POSTING ===\n${jobDescription}\n\n` +
      `=== ORIGINAL RESUME (edit wording only) ===\n${resume}`,
  };
}

// ── Claude API ────────────────────────────────────────────────────────────────
async function callClaude({ apiKey, model, system, user }) {
  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
  } catch {
    throw new Error('Network error reaching the Claude API.');
  }

  if (!res.ok) {
    let detail = `${res.status}`;
    try {
      const body = await res.json();
      if (body.error?.message) detail = body.error.message;
    } catch (_) {}
    if (res.status === 401) detail = 'Invalid API key — check it in settings.';
    throw new Error(`Claude API error: ${detail}`);
  }

  const data = await res.json();
  const text = (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
  if (!text) throw new Error('Empty response from Claude.');
  return text;
}

// ── Resume PDF helpers ────────────────────────────────────────────────────────

const _MONTH  = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const _DR     = `${_MONTH}\\s+\\d{4}\\s*[–\\-]\\s*(?:${_MONTH}\\s+\\d{4}|Present)`;
const DATE_LINE_RE = new RegExp(`^(.+?)\\s+(${_DR})$`, 'i');

// All 50 US state + DC codes
const US_STATES = new Set([
  'AK','AL','AR','AZ','CA','CO','CT','DC','DE','FL','GA','HI','IA','ID',
  'IL','IN','KS','KY','LA','MA','MD','ME','MI','MN','MO','MS','MT','NC',
  'ND','NE','NH','NJ','NM','NV','NY','OH','OK','OR','PA','RI','SC','SD',
  'TN','TX','UT','VA','VT','WA','WI','WV','WY',
]);

// Words that begin a multi-word US city ("San Jose", "Los Angeles", "New York", etc.)
const CITY_PREFIXES = new Set([
  'san','los','new','fort','el','las','mount','santa','st','lake',
  'north','south','east','west','palm','port','grand','great','salt','la',
]);

function isHdrText(s) {
  return (
    s.length >= 6 && s.length <= 60 &&
    s === s.toUpperCase() &&
    /^[A-Z][A-Z0-9 &\/\-|]+$/.test(s)
  );
}

function parseDateLine(s) {
  if (/^[•\-\*]/.test(s)) return null;
  const m = s.match(DATE_LINE_RE);
  return m ? { left: m[1].trim(), right: m[2].trim() } : null;
}

function parseLocationLine(s) {
  if (/^[•\-\*]/.test(s) || isHdrText(s) || parseDateLine(s)) return null;

  // Line must end with ", ST" where ST is a real US state code
  const stateMatch = s.match(/,\s*([A-Z]{2})$/);
  if (!stateMatch || !US_STATES.has(stateMatch[1])) return null;

  const stateStr    = stateMatch[0];                      // ", CA"
  const beforeState = s.slice(0, stateMatch.index).trim(); // "DevOps Engineer Intern San Jose"

  const words = beforeState.split(/\s+/);
  if (words.length < 2) return null;

  const last   = words[words.length - 1];
  const second = words[words.length - 2];

  // Detect multi-word cities like "San Jose", "Los Angeles", "New York"
  const cityWords = CITY_PREFIXES.has(second.toLowerCase())
    ? [second, last]   // two-word city
    : [last];          // single-word city

  const location   = cityWords.join(' ') + stateStr;
  const titleWords = words.slice(0, words.length - cityWords.length);

  if (titleWords.length === 0 || location.length > 32) return null;
  return { left: titleWords.join(' '), right: location };
}

// Join wrapped bullet continuations caused by hard line-breaks in source text
function mergeWrappedLines(text) {
  const lines = text.split('\n');
  const out   = [];

  for (const raw of lines) {
    const t = raw.trim();
    if (!t) { out.push(''); continue; }

    const prevRaw      = out.length > 0 ? out[out.length - 1] : '';
    const prevWasBlank = !prevRaw.trim();

    let lastIdx = -1;
    for (let i = out.length - 1; i >= 0; i--) {
      if (out[i].trim()) { lastIdx = i; break; }
    }

    const prevLine     = lastIdx >= 0 ? out[lastIdx].trim() : '';
    const prevIsBullet = prevLine.startsWith('•');
    const isSpecial    =
      /^[•\-\*]/.test(t) || isHdrText(t) ||
      parseDateLine(t) !== null || parseLocationLine(t) !== null;

    if (prevIsBullet && !prevWasBlank && !isSpecial) {
      out[lastIdx] = out[lastIdx].trimEnd() + ' ' + t;
    } else {
      out.push(raw.trimEnd());
    }
  }
  return out.join('\n');
}

// ── PDF download — resume, auto-scales to fit one page ───────────────────────
function downloadAsPDF(text, company) {
  if (typeof window.jspdf === 'undefined') {
    alert('PDF library not loaded. Try refreshing the extension.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const mL = 54, mR = 54, mT = 54, mB = 50;

  // ns=name, cs=contact, hs=header, es=entry (company/title), bs=body/bullet
  const configs = [
    { ns:20, cs:9.5, hs:10.5, es:10,  bs:9.5, nH:27, cH:13, hH:16, eH:14, bH:13 },
    { ns:18, cs:9,   hs:10,   es:9.5, bs:9,   nH:24, cH:12, hH:15, eH:13, bH:12 },
    { ns:16, cs:8.5, hs:9.5,  es:9,   bs:8.5, nH:21, cH:11, hH:14, eH:12, bH:11 },
    { ns:14, cs:8,   hs:9,    es:8.5, bs:8,   nH:18, cH:10, hH:13, eH:11, bH:10 },
    { ns:13, cs:7.5, hs:8.5,  es:8,   bs:7.5, nH:16, cH:9,  hH:12, eH:10, bH:9  },
  ];

  const safe = company
    ? company.replace(/[^a-z0-9\s]/gi, '').trim().replace(/\s+/g, '_').substring(0, 28)
    : '';
  const filename = safe ? `Resume_${safe}.pdf` : 'Tailored_Resume.pdf';

  const processed = mergeWrappedLines(text);

  for (const cfg of configs) {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    if (renderResumeToPDF(doc, processed, mL, mR, mT, mB, cfg) <= 1) {
      doc.save(filename);
      return;
    }
  }
  // Fallback: save at smallest config even if slightly over one page
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  renderResumeToPDF(doc, processed, mL, mR, mT, mB, configs[configs.length - 1]);
  doc.save(filename);
}

function renderResumeToPDF(doc, text, mL, mR, mT, mB, cfg) {
  const { ns, cs, hs, es, bs, nH, cH, hH, eH, bH } = cfg;
  const pageW   = doc.internal.pageSize.getWidth();
  const pageH   = doc.internal.pageSize.getHeight();
  const bodyW   = pageW - mL - mR;
  const bulletX = mL + 5;   // • glyph x-position
  const hangX   = mL + 14;  // bullet text x-position (hanging indent)
  const hangW   = bodyW - 14;

  let y         = mT;
  let pageCount = 1;
  let lineCount = 0; // counts non-blank lines processed

  const bump = (needed) => {
    if (y + needed > pageH - mB) { doc.addPage(); pageCount++; y = mT; }
  };

  for (const raw of text.split('\n')) {
    const t = raw.trim();
    if (!t) { y += 6; continue; }

    // ── Name: first non-blank line, centered serif bold ─
    if (lineCount === 0) {
      doc.setFont('Times', 'bold');
      doc.setFontSize(ns);
      for (const chunk of doc.splitTextToSize(t, bodyW)) {
        bump(nH); doc.text(chunk, pageW / 2, y, { align: 'center' }); y += nH;
      }
      lineCount++;
      continue;
    }

    // ── Contact: second non-blank line if it contains | ─
    if (lineCount === 1 && t.includes('|')) {
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(cs);
      for (const chunk of doc.splitTextToSize(t, bodyW)) {
        bump(cH); doc.text(chunk, pageW / 2, y, { align: 'center' }); y += cH;
      }
      lineCount++;
      y += 5;
      continue;
    }

    lineCount++;

    // ── Section header: ALL CAPS, bold + rule ───────────
    if (isHdrText(t)) {
      y += 6;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(hs);
      bump(hH + 5);
      doc.text(t, mL, y);
      y += 3;
      doc.setDrawColor(160, 160, 160);
      doc.setLineWidth(0.5);
      doc.line(mL, y, pageW - mR, y);
      y += hH - 1;
      continue;
    }

    // ── Entry name + date range: bold, two-column ───────
    const dl = parseDateLine(t);
    if (dl) {
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(es);
      bump(eH);
      doc.text(dl.left,  mL,         y);
      doc.text(dl.right, pageW - mR, y, { align: 'right' });
      y += eH;
      continue;
    }

    // ── Entry title + location: italic, two-column ──────
    const ll = parseLocationLine(t);
    if (ll) {
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(es);
      bump(eH);
      doc.text(ll.left,  mL,         y);
      doc.text(ll.right, pageW - mR, y, { align: 'right' });
      y += eH;
      continue;
    }

    // ── Bullet point: hanging indent ────────────────────
    if (t.startsWith('•')) {
      const bt     = t.replace(/^•\s*/, '');
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(bs);
      const chunks = doc.splitTextToSize(bt, hangW);
      bump(bH);
      doc.text('•', bulletX, y);
      if (chunks[0]) doc.text(chunks[0], hangX, y);
      y += bH;
      for (let i = 1; i < chunks.length; i++) {
        bump(bH); doc.text(chunks[i], hangX, y); y += bH;
      }
      continue;
    }

    // ── Body text (Technologies used: etc.) ─────────────
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(bs);
    for (const chunk of doc.splitTextToSize(t, bodyW)) {
      bump(bH); doc.text(chunk, mL, y); y += bH;
    }
  }

  return pageCount;
}

// ── Cover letter PDF — indented paragraphs ────────────────────────────────────
function downloadCoverLetterPDF(text, company, filenameOverride) {
  if (typeof window.jspdf === 'undefined') {
    alert('PDF library not loaded. Try refreshing the extension.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const mL = 72, mR = 72, mT = 72, mB = 72;
  const paraIndent = 24;
  const fontSize = 11;
  const lineH = 15;
  const paraGap = 10;

  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const bodyW = pageW - mL - mR;

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(fontSize);

  let y = mT;
  const bump = (needed) => {
    if (y + needed > pageH - mB) {
      doc.addPage();
      y = mT;
    }
  };

  const paragraphs = text.split(/\n{2,}/);
  for (const para of paragraphs) {
    const block = para.trim().replace(/\n/g, ' ');
    if (!block) continue;

    const lines = doc.splitTextToSize(block, bodyW - paraIndent);
    if (!lines.length) continue;

    // First line of each paragraph is indented
    bump(lineH);
    doc.text(lines[0], mL + paraIndent, y);
    y += lineH;

    for (let i = 1; i < lines.length; i++) {
      bump(lineH);
      doc.text(lines[i], mL, y);
      y += lineH;
    }
    y += paraGap;
  }

  const safe = company
    ? company.replace(/[^a-z0-9\s]/gi, '').trim().replace(/\s+/g, '_').substring(0, 36)
    : '';
  const filename = filenameOverride || (safe ? `${safe}_Cover_Letter.pdf` : 'Cover_Letter.pdf');
  doc.save(filename);
}

// ── Storage change listener ───────────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes) => {
  if (changes[STORE.apiKey]) {
    els.apiWarning.classList.toggle('hidden', !!changes[STORE.apiKey].newValue);
  }
});

loadState();
