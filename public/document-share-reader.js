const form = document.querySelector("#share-challenge");
const password = form.elements.password;
const submit = form.querySelector("button");
const feedback = form.querySelector("[role=alert]");
let pending = false;

function sync() {
  submit.disabled = pending || password.value.length === 0;
}
password.addEventListener("input", () => {
  feedback.hidden = true;
  password.removeAttribute("aria-invalid");
  sync();
});
window.addEventListener("pageshow", sync);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending || !password.value) return;
  pending = true;
  sync();
  feedback.hidden = true;
  try {
    const response = await fetch(location.pathname, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({ password: password.value }),
    });
    if (response.status === 204 || response.status === 404) {
      location.replace(location.pathname);
      return;
    }
    const result = await response.json();
    feedback.textContent = result.error || form.dataset.verificationFailed;
    password.setAttribute("aria-invalid", "true");
  } catch {
    feedback.textContent = form.dataset.connectionFailed;
  } finally {
    pending = false;
    sync();
  }
  feedback.hidden = false;
  password.focus();
  password.select();
});
sync();
