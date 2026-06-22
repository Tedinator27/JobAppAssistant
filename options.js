const STORE = {
  apiKey:   "anthropicApiKey",
  model:    "anthropicModel",
  linkedin: "userLinkedIn",
  github:   "userGitHub",
};
const DEFAULT_MODEL = "claude-opus-4-8";

const apiKeyEl   = document.getElementById("apiKey");
const modelEl    = document.getElementById("model");
const linkedinEl = document.getElementById("linkedin");
const githubEl   = document.getElementById("github");
const savedEl    = document.getElementById("saved");

async function load() {
  const data = await chrome.storage.local.get([STORE.apiKey, STORE.model, STORE.linkedin, STORE.github]);
  if (data[STORE.apiKey])   apiKeyEl.value   = data[STORE.apiKey];
  if (data[STORE.linkedin]) linkedinEl.value = data[STORE.linkedin];
  if (data[STORE.github])   githubEl.value   = data[STORE.github];
  modelEl.value = data[STORE.model] || DEFAULT_MODEL;
}

document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.local.set({
    [STORE.apiKey]:   apiKeyEl.value.trim(),
    [STORE.model]:    modelEl.value,
    [STORE.linkedin]: linkedinEl.value.trim(),
    [STORE.github]:   githubEl.value.trim(),
  });
  savedEl.classList.remove("hidden");
  setTimeout(() => savedEl.classList.add("hidden"), 2200);
});

load();
