import { supabase } from '@/lib/supabase';
import {
  ModerationTarget,
  ModerationViolation,
  ModerationResult,
  ModerationSeverity,
  ModerationFlagType,
} from './types';
import { scanDeterministicPatterns } from './patterns';
import { runGeminiModeration } from './gemini-moderator';

const SEVERITY_WEIGHTS: Record<ModerationSeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Checks if the author has recently created identical content
 * within the last 15 minutes to detect duplicate spam.
 */
async function checkDuplicateContent(
  target: ModerationTarget
): Promise<ModerationViolation | null> {
  try {
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const cleanText = target.text.trim();

    if (cleanText.length < 10) return null;

    if (target.contentType === 'post') {
      const { data: duplicates, error } = await supabase
        .from('Post')
        .select('id, content, createdAt')
        .eq('authorId', target.authorId)
        .gte('createdAt', fifteenMinsAgo)
        .limit(5);

      if (error) {
        console.error('[checkDuplicateContent Post Error]', error.message);
        return null;
      }

      if (
        duplicates &&
        duplicates.some(
          (d) => typeof d.content === 'string' && d.content.trim() === cleanText
        )
      ) {
        return {
          category: 'duplicate_post',
          severity: 'medium',
          confidence: 0.95,
          reason: 'Identical post content posted multiple times within a short time window.',
          source: 'pattern_heuristic',
        };
      }
    } else if (target.contentType === 'comment') {
      const { data: duplicates, error } = await supabase
        .from('Comment')
        .select('id, content, createdAt')
        .eq('authorId', target.authorId)
        .gte('createdAt', fifteenMinsAgo)
        .limit(5);

      if (error) {
        console.error('[checkDuplicateContent Comment Error]', error.message);
        return null;
      }

      if (
        duplicates &&
        duplicates.some(
          (d) => typeof d.content === 'string' && d.content.trim() === cleanText
        )
      ) {
        return {
          category: 'duplicate_comment',
          severity: 'medium',
          confidence: 0.95,
          reason: 'Identical comment posted multiple times in rapid succession.',
          source: 'pattern_heuristic',
        };
      }
    }
  } catch (err) {
    console.error('[checkDuplicateContent Error]', err);
  }

  return null;
}

/**
 * Core moderation analysis function.
 *
 * moderationStatus:
 * - 'passed'      = all required moderation checks completed and no violations found.
 * - 'flagged'     = one or more violations were detected.
 * - 'unavailable' = external AI moderation failed and no deterministic violations exist.
 */
export async function runModeration(
  target: ModerationTarget
): Promise<ModerationResult> {
  console.log(`[MODERATION_START] Scanning ${target.contentType} (id: ${target.contentId})`);

  const violations: ModerationViolation[] = [];
  const moderationErrors: string[] = [];
  let geminiAvailable = false;

  // Build full text payload including title or poll options if present
  let fullScanText = target.text || '';
  if (target.metadata?.title) {
    fullScanText = `${target.metadata.title}\n\n${fullScanText}`;
  }
  if (target.metadata?.pollOptions && target.metadata.pollOptions.length > 0) {
    fullScanText = `${fullScanText}\nPoll Options:\n${target.metadata.pollOptions.join('\n')}`;
  }

  // 1. Deterministic Heuristic & Profanity Scan
  try {
    const patternViolations = scanDeterministicPatterns(fullScanText);
    violations.push(...patternViolations);
    console.log(
      `[MODERATION_PATTERN_RESULT] ${target.contentType} (${target.contentId}): found ${patternViolations.length} pattern violations.`
    );
  } catch (err: any) {
    console.error('[MODERATION_PATTERN_SCAN_ERROR]', err);
  }

  // 2. Duplicate Content Check
  try {
    const duplicateViolation = await checkDuplicateContent(target);
    if (duplicateViolation) {
      violations.push(duplicateViolation);
    }
  } catch (err: any) {
    console.error('[MODERATION_DUPLICATE_SCAN_ERROR]', err);
  }

  // 3. Gemini AI Moderation (if GEMINI_API_KEY is available and text is provided)
  const hasCritical = violations.some((v) => v.severity === 'critical');
  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (geminiApiKey && fullScanText.trim().length > 0 && !hasCritical) {
    console.log(`[MODERATION_GEMINI_START] Invoking Gemini moderation for ${target.contentType} (${target.contentId})`);
    try {
      const geminiResult = await runGeminiModeration(fullScanText);
      violations.push(...geminiResult.violations);
      geminiAvailable = true;
      console.log(
        `[MODERATION_GEMINI_RESULT] Gemini returned ${geminiResult.violations.length} violations.`
      );
    } catch (err: any) {
      geminiAvailable = false;
      const errorMsg = err?.message || 'GEMINI_MODERATION_FAILED';
      moderationErrors.push(errorMsg);
      console.error(`[MODERATION_UNAVAILABLE] Gemini moderation call failed:`, errorMsg);
    }
  } else if (!geminiApiKey) {
    geminiAvailable = false;
    moderationErrors.push('GEMINI_API_KEY_NOT_CONFIGURED');
    console.warn(`[MODERATION_UNAVAILABLE] GEMINI_API_KEY is not configured.`);
  } else {
    // If skipped because already critical or empty, AI is considered satisfied
    geminiAvailable = true;
  }

  // 4. Aggregate findings
  const flagged = violations.length > 0;

  // If no violations found but Gemini was unavailable, mark as 'unavailable'
  if (!flagged && !geminiAvailable) {
    console.log(
      `[MODERATION_UNAVAILABLE] ${target.contentType} (id: ${target.contentId}) could not be fully verified by AI moderation.`
    );
    return {
      flagged: false,
      flagType: 'general',
      severity: 'low',
      confidence: 0,
      categories: [],
      explanation:
        'Automated moderation could not be fully completed because AI moderation service was unavailable.',
      details: {
        violations: [],
        scannedAt: new Date().toISOString(),
        moderation_errors: moderationErrors,
      },
      moderationStatus: 'unavailable',
      moderationErrors,
    };
  }

  // If clean and all checks passed
  if (!flagged) {
    console.log(`[MODERATION_PASSED] ${target.contentType} (id: ${target.contentId}) is clean.`);
    return {
      flagged: false,
      flagType: 'general',
      severity: 'low',
      confidence: 0,
      categories: [],
      explanation: 'Content passed automated safety checks.',
      details: {
        violations: [],
        scannedAt: new Date().toISOString(),
      },
      moderationStatus: 'passed',
    };
  }

  // Determine highest severity
  let maxSeverity: ModerationSeverity = 'low';
  for (const v of violations) {
    if (SEVERITY_WEIGHTS[v.severity] > SEVERITY_WEIGHTS[maxSeverity]) {
      maxSeverity = v.severity;
    }
  }

  // Determine primary flag type
  const hasSensitive = violations.some(
    (v) =>
      v.category.includes('api_key') ||
      v.category.includes('credential') ||
      v.category.includes('financial') ||
      v.category.includes('jwt') ||
      v.category.includes('db_connection') ||
      v.category.includes('private_key') ||
      v.category.includes('pii') ||
      v.category.includes('sensitive')
  );

  const hasSpam = violations.some(
    (v) =>
      v.category.includes('spam') ||
      v.category.includes('promo') ||
      v.category.includes('excessive_links') ||
      v.category.includes('crypto_scam') ||
      v.category.includes('scam') ||
      v.category.includes('phishing')
  );

  const hasOffensive = violations.some(
    (v) =>
      v.category.includes('profanity') ||
      v.category.includes('hate') ||
      v.category.includes('harassment') ||
      v.category.includes('violence') ||
      v.category.includes('sexual') ||
      v.category.includes('self-harm') ||
      v.category.includes('offensive') ||
      v.category.includes('threat')
  );

  const hasDuplicate = violations.some((v) => v.category.includes('duplicate'));

  const violationCount = [hasSensitive, hasSpam, hasOffensive, hasDuplicate].filter(Boolean).length;

  let primaryFlagType: ModerationFlagType = 'general';
  if (violationCount > 1) {
    primaryFlagType = 'multi_violation';
  } else if (hasSensitive) {
    primaryFlagType = 'sensitive_info';
  } else if (hasSpam) {
    primaryFlagType = 'spam';
  } else if (hasOffensive) {
    primaryFlagType = 'offensive';
  } else if (hasDuplicate) {
    primaryFlagType = 'duplicate';
  }

  const maxConfidence = Math.max(...violations.map((v) => v.confidence));
  const distinctCategories = Array.from(new Set(violations.map((v) => v.category)));
  const explanation = violations.map((v) => v.reason).join(' | ');

  console.warn(
    `[MODERATION_FLAGGED] ${target.contentType} (id: ${target.contentId}) flagged as "${primaryFlagType}" (Severity: ${maxSeverity}, Confidence: ${(maxConfidence * 100).toFixed(0)}%). Categories: ${distinctCategories.join(', ')}`
  );

  return {
    flagged: true,
    flagType: primaryFlagType,
    severity: maxSeverity,
    confidence: maxConfidence,
    categories: distinctCategories,
    explanation,
    details: {
      violations,
      detectedTokens: violations.filter((v) => v.snippet).map((v) => v.snippet!),
      scannedAt: new Date().toISOString(),
      moderation_errors: moderationErrors.length > 0 ? moderationErrors : undefined,
    },
    moderationStatus: 'flagged',
    moderationErrors: moderationErrors.length > 0 ? moderationErrors : undefined,
  };
}

/**
 * Runs moderation and reliably persists the flag in public.moderation_flags if flagged.
 */
export async function runModerationAndPersist(
  target: ModerationTarget
): Promise<ModerationResult> {
  try {
    const result = await runModeration(target);

    if (result.flagged) {
      const { error } = await supabase.from('moderation_flags').insert({
        content_type: target.contentType,
        content_id: target.contentId,
        author_id: target.authorId,
        flag_type: result.flagType,
        severity: result.severity,
        confidence: result.confidence,
        categories: result.categories,
        details: {
          ...result.details,
          explanation: result.explanation,
          target_metadata: target.metadata,
        },
        status: 'pending',
        action_taken: 'none',
      });

      if (error) {
        console.error('[MODERATION_DB_SAVE_ERROR]', error.message);
      } else {
        console.log(
          `[MODERATION_FLAG_SAVED] Recorded moderation flag for ${target.contentType} #${target.contentId} in moderation_flags table.`
        );
      }
    }

    return result;
  } catch (err) {
    console.error('[MODERATION_PERSIST_ERROR]', err);
    return {
      flagged: false,
      flagType: 'general',
      severity: 'low',
      confidence: 0,
      categories: [],
      explanation: 'Moderation persistence failed.',
      details: { violations: [], scannedAt: new Date().toISOString() },
      moderationStatus: 'unavailable',
    };
  }
}

/**
 * Convenience wrapper for callers.
 */
export function processModerationAsync(target: ModerationTarget): void {
  // Directly invoke the async runner
  runModerationAndPersist(target).catch((err) => {
    console.error('[MODERATION_ASYNC_EXCEPTION]', err);
  });
}