import { signal, Storage } from "nsh";
import { projectCreateCheckpoint } from "../../public/project-creation-model.js";

type Phase = "posting" | "checking" | "review";
const attempt = (initial: Phase) => ({
  phase: signal<Phase>(initial),
  created: false,
});
type Attempt = ReturnType<typeof attempt>;

// The checkpoint outlives both the form and the window. Only an acknowledged
// adoption or an explicit registry review can release an attempt that posted.
export function projectCreationState() {
  const current = signal<Attempt | null>(null);
  let loading: Promise<void> | undefined;
  function load() {
    return (loading ??= Storage.getItem(projectCreateCheckpoint)
      .then((value) => {
        if (value === "1") current.set(attempt("review"));
      })
      .catch((error) => {
        loading = undefined;
        throw error;
      }));
  }
  async function reserve() {
    await load();
    if (current()) return null;
    const next = attempt("posting");
    current.set(next);
    try {
      await Storage.setItem(projectCreateCheckpoint, "1");
      return next;
    } catch (error) {
      if (current() === next) current.set(null);
      throw error;
    }
  }
  async function release(active: Attempt) {
    if (current() !== active) return;
    await Storage.removeItem(projectCreateCheckpoint);
    if (current() === active) current.set(null);
  }
  return { current, load, reserve, release };
}
