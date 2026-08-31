import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

import { runModeration, runModerationAndPersist } from '../lib/moderation/engine.js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function runTests() {
  console.log('====================================================');
  console.log('TESTING MODERATION SCENARIOS');
  console.log('====================================================\n');

  const adminId = 'a07f5a9c-4acd-4d1d-b09e-04268af1eba8';

  // -------------------------------------------------------------------------
  // Scenario B: Post containing "FUCK" (Profanity / Offensive Language)
  // -------------------------------------------------------------------------
  console.log('--- TEST B: Testing Profane Post "FUCK" ---');
  const profanePostId = 'test-profane-' + Date.now();
  const resultB = await runModerationAndPersist({
    contentType: 'post',
    contentId: profanePostId,
    authorId: adminId,
    text: 'FUCK this company',
    metadata: { postType: 'discussion' },
  });

  console.log('Result B Flagged:', resultB.flagged);
  console.log('Result B FlagType:', resultB.flagType);
  console.log('Result B Severity:', resultB.severity);
  console.log('Result B Categories:', resultB.categories);
  console.log('Result B Status:', resultB.moderationStatus);

  // Check if saved to database
  const { data: flagB } = await supabase
    .from('moderation_flags')
    .select('*')
    .eq('content_id', profanePostId)
    .single();

  if (flagB) {
    console.log('✅ TEST B PASSED: Row inserted into moderation_flags:', flagB.id, flagB.flag_type, flagB.severity);
    // Cleanup
    await supabase.from('moderation_flags').delete().eq('id', flagB.id);
  } else {
    console.error('❌ TEST B FAILED: No row inserted in moderation_flags for profane post!');
  }

  // -------------------------------------------------------------------------
  // Scenario C: Clean Post
  // -------------------------------------------------------------------------
  console.log('\n--- TEST C: Testing Clean Post ---');
  const cleanPostId = 'test-clean-' + Date.now();
  const resultC = await runModerationAndPersist({
    contentType: 'post',
    contentId: cleanPostId,
    authorId: adminId,
    text: 'Hello everyone, welcome to Wimbee Together! Looking forward to collaborating on our upcoming Q3 milestones.',
    metadata: { postType: 'discussion' },
  });

  console.log('Result C Flagged:', resultC.flagged);
  console.log('Result C Status:', resultC.moderationStatus);

  const { data: flagC } = await supabase
    .from('moderation_flags')
    .select('*')
    .eq('content_id', cleanPostId);

  if (!flagC || flagC.length === 0) {
    console.log('✅ TEST C PASSED: No false flag generated for clean post.');
  } else {
    console.error('❌ TEST C FAILED: Clean post was erroneously flagged!');
  }

  // -------------------------------------------------------------------------
  // Scenario D: AI Unavailable handling (invalid key simulation)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST D: Simulating Unavailable AI ---');
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'invalid_key_for_testing';

  const resultD1 = await runModeration({
    contentType: 'post',
    contentId: 'test-d1',
    authorId: adminId,
    text: 'FUCK',
  });

  console.log('Result D1 (Profane + Bad Key) Flagged:', resultD1.flagged, 'Categories:', resultD1.categories);
  if (resultD1.flagged && resultD1.categories.includes('profanity_offensive')) {
    console.log('✅ TEST D1 PASSED: Deterministic violation preserved despite AI failure.');
  } else {
    console.error('❌ TEST D1 FAILED: Deterministic check failed when AI was unavailable.');
  }

  const resultD2 = await runModeration({
    contentType: 'post',
    contentId: 'test-d2',
    authorId: adminId,
    text: 'Hello team, quick update on the project timeline.',
  });

  console.log('Result D2 (Clean text + Bad Key) Status:', resultD2.moderationStatus);
  if (resultD2.moderationStatus === 'unavailable' && !resultD2.flagged) {
    console.log('✅ TEST D2 PASSED: Correctly returned status="unavailable" without logging MODERATION_PASSED.');
  } else {
    console.error('❌ TEST D2 FAILED: Expected status="unavailable", got:', resultD2.moderationStatus);
  }

  process.env.GEMINI_API_KEY = originalKey;

  console.log('\n====================================================');
  console.log('ALL MODERATION SCENARIO TESTS COMPLETE');
  console.log('====================================================');
}

runTests().catch(console.error);
