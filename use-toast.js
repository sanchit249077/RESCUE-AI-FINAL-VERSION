export function toast({ title, description }) {
  window.dispatchEvent(
    new CustomEvent("notice", {
      detail: [title, description].filter(Boolean).join(" · "),
    }),
  );
}
export function useToast() {
  return { toast };
}
