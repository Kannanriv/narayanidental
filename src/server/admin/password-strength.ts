/** Pure password strength check, shared by the staff form (live hint) and the server (enforcement). */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string; ok: boolean; hint: string } {
  if (!pw) return { score: 0, label: "", ok: false, hint: "At least 10 characters, with letters and numbers." };
  let score = 0;
  if (pw.length >= 10) score++;
  if (pw.length >= 14) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const common = /^(password|narayani|welcome|admin|qwerty|12345)/i.test(pw);
  const ok = pw.length >= 10 && /[A-Za-z]/.test(pw) && /\d/.test(pw) && !common;
  const s = (common ? 0 : Math.min(4, score)) as 0 | 1 | 2 | 3 | 4;
  const label = ["Too weak", "Weak", "Fair", "Good", "Strong"][s];
  const hint = !ok
    ? pw.length < 10
      ? `${10 - pw.length} more characters needed.`
      : common
        ? "Avoid common words like the clinic name."
        : "Mix letters and numbers."
    : s < 3
      ? "Acceptable. Adding symbols or length makes it stronger."
      : "Good to go.";
  return { score: s, label, ok, hint };
}
