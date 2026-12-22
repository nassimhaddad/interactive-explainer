// What the voice says in a chapter: its title and main text, never the cards. Used by voice.mjs and build.mjs.
import crypto from 'node:crypto';

/** `say` in the explainer's `voice` block replaces what reads badly aloud, e.g. {"06:30": "half past six"}. */
export function spoken(step, voice) {
  let s = [step.title, ...step.body].map(p => (/[.:!?]$/.test(p.trim()) ? p.trim() : `${p.trim()}.`)).join('\n').replace(/\*\*|==|`|\*/g, '');
  for (const [a, b] of Object.entries(voice.say ?? {})) s = s.replaceAll(a, b);
  return s;
}
export const settings = v => ({model: v.model, voice: v.name, instructions: v.instructions});
/** Changes when the text or the voice does, so an old recording is never used for new text. */
export const take = (step, voice) => `${step.id}.${crypto.createHash('sha256').update(JSON.stringify([settings(voice), spoken(step, voice)])).digest('hex').slice(0, 12)}`;
