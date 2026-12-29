interface Toast {
  text: string;
  action?: { label: string; run: () => void };
}

let current = $state.raw<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

export const toast = {
  get current() {
    return current;
  },
  show(text: string, action?: Toast['action']) {
    clearTimeout(timer);
    current = { text, action };
    timer = setTimeout(() => (current = null), action ? 15_000 : 5_000);
  },
  hide() {
    clearTimeout(timer);
    current = null;
  },
};
