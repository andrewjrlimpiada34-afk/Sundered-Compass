/**
 * Contextual Action Verb Classifier & Mobile Prompt Cleaner.
 * Maps any interactable label across Orelia's 5 regions to a short,
 * clear touch button verb (TALK, PICK, REPAIR, READ, BOARD, USE)
 * and removes PC keyboard hints when playing on Android / touchscreens.
 */
export function resolveContextualVerb(label = '') {
  const raw = String(label || '').trim();
  if (!raw) return { verb: 'USE', active: false, tone: 'idle', icon: 'use' };

  const l = raw.toLowerCase();
  if (/^(talk|speak|trade|greet|ask|chat|hail)\b/.test(l)) {
    return { verb: 'TALK', active: true, tone: 'talk', icon: 'talk' };
  }
  if (/^(pick|take|gather|collect|harvest|pluck|salvage|recover|grab|find|scoop)\b/.test(l)) {
    return { verb: 'PICK', active: true, tone: 'pick', icon: 'pick' };
  }
  if (/^(repair|patch|seal|bolt|fix|hammer|bleed|tune|mend|stabilize)\b/.test(l)) {
    return { verb: 'REPAIR', active: true, tone: 'repair', icon: 'repair' };
  }
  if (/^(read|transcribe|sketch|inspect|examine|record|log|survey)\b/.test(l)) {
    return { verb: 'READ', active: true, tone: 'read', icon: 'read' };
  }
  if (/^(board|ride|descend|ascend|dive|climb|sail|enter|exit)\b/.test(l)) {
    return { verb: 'BOARD', active: true, tone: 'action', icon: 'board' };
  }
  return { verb: 'USE', active: true, tone: 'action', icon: 'use' };
}

export function stripMobileKeyHints(text = '') {
  if (!text) return '';
  return String(text)
    .replace(/\s*\((?:press\s+)?[a-z0-9/\s]+(?:to disembark|lamp|key)\)/gi, '')
    .replace(/\bpress\s+[a-z]\s+or\s+/gi, '')
    .replace(/\bpress\s+e\b/gi, 'Tap')
    .replace(/\bL\s*\/\s*LAMP\b/gi, 'LAMP')
    .replace(/\bSPACE\s+TO\s+LAND\b/gi, 'TAP JUMP TO LAND')
    .trim();
}
