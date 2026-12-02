import type { AiSuggestion, Call, GoldLabel, ReplayEntry, TranscriptLine } from '../types'
import { answered, handedOff } from './suggest'

/* Synthetic calls. Every name, place and number here is invented, and no
   caller details are stored. Call IDs are CALL-nnnn, scenarios SCN-nnn. */

function t(id: string, speaker: TranscriptLine['speaker'], at: number, text: string): TranscriptLine {
  return { id, speaker, text, at }
}

function make(
  c: Omit<Call, 'suggestion' | 'replay_suggestions'> & { replay: ReplayEntry[] },
): Call {
  const { replay, ...rest } = c
  // The record carries the latest event; the call screen replays them in order.
  const suggestion: AiSuggestion | null = replay.at(-1)?.suggestion ?? null
  return { ...rest, suggestion, replay_suggestions: replay }
}

export const calls: Call[] = [
  // 1. Answered, confident, verified, no red flag. Accept is enabled.
  make({
    id: 'CALL-0142',
    scenario_id: 'SCN-017',
    status: 'live',
    complaint: 'chest pain',
    started_at: '09:41',
    duration_s: 38,
    transcript: [
      t('t1', 'caller', 0, 'My father has chest pain right now.'),
      t('t2', 'dispatcher', 12, 'Is he awake and able to speak?'),
      t('t3', 'caller', 38, 'He is awake but he cannot finish a sentence.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: answered('D', 'CHEST-D-01', 0.91, ['He is awake but he cannot finish a sentence.']),
      },
    ],
  }),

  // 2. Noisy transcript, shown exactly as given. Answered.
  make({
    id: 'CALL-0145',
    scenario_id: 'SCN-023',
    status: 'live',
    complaint: 'abdominal pain',
    started_at: '09:47',
    duration_s: 30,
    transcript: [
      t('t1', 'caller', 0, 'My wife has stomach pane since last nite, it comes and goes.'),
      t('t2', 'dispatcher', 14, 'Is she able to walk and drink water?'),
      t('t3', 'caller', 30, 'Yes she can walk but she is not eating, the pane is on the rite side.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: answered(
          'B',
          'ABDO-B-01',
          0.84,
          ['Yes she can walk but she is not eating, the pane is on the rite side.'],
          { noisy: true },
        ),
      },
    ],
  }),

  // 3. Hand-off: missing information.
  make({
    id: 'CALL-0144',
    scenario_id: 'SCN-040',
    status: 'handoff',
    complaint: 'chest pain',
    started_at: '09:32',
    duration_s: 245,
    transcript: [
      t('t1', 'caller', 0, 'My father has tightness in his chest since this morning.'),
      t('t2', 'dispatcher', 22, 'Does the pain spread to his arm or jaw?'),
      t('t3', 'caller', 34, 'I am not sure. He is not answering me clearly.'),
    ],
    replay: [{ after_turn: 3, suggestion: handedOff(['MISSING_INFO'], 'CHEST-B-01', 0.54) }],
  }),

  // 4. Hand-off: citation check failed. The candidate rule is not shown.
  make({
    id: 'CALL-0146',
    scenario_id: 'SCN-046',
    status: 'handoff',
    complaint: 'abdominal pain',
    started_at: '09:50',
    duration_s: 188,
    transcript: [
      t('t1', 'caller', 0, 'My wife has sharp pain in her stomach and keeps vomiting.'),
      t('t2', 'dispatcher', 16, 'How long has the pain been there?'),
      t('t3', 'caller', 29, 'Since the afternoon. It is getting worse.'),
    ],
    replay: [
      { after_turn: 3, suggestion: handedOff(['CITATION_FAILED'], 'ABDO-D-02', 0.72, { verified: false }) },
    ],
  }),

  // 5. Red-flag hand-off. Confidence is high; the hand-off is still absolute (D7).
  make({
    id: 'CALL-0143',
    scenario_id: 'SCN-031',
    status: 'handoff',
    complaint: 'breathing problems',
    started_at: '09:38',
    duration_s: 312,
    transcript: [
      t('t1', 'caller', 0, 'I can hear him breathing from the next room. It sounds tight.'),
      t('t2', 'dispatcher', 12, 'Is he awake and able to speak?'),
      t('t3', 'caller', 38, 'Yes, he answers me, but there is swelling around his lips.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: handedOff(['RED_FLAG'], 'AIR-E-01', 0.9, { phrases: ['swelling'] }),
      },
    ],
  }),

  // 6. The flip: answered first, red-flag hand-off when the flagged line is spoken.
  make({
    id: 'CALL-0147',
    scenario_id: 'SCN-052',
    status: 'live',
    complaint: 'seizure',
    started_at: '09:55',
    duration_s: 52,
    transcript: [
      t('t1', 'caller', 0, 'My brother had a fit. It stopped, and he is drowsy but awake.'),
      t('t2', 'dispatcher', 15, 'Is he breathing normally now?'),
      t('t3', 'caller', 27, 'Yes, he is breathing fine and he knows who I am.'),
      t('t4', 'dispatcher', 35, 'Stay with him and tell me if anything changes.'),
      t('t5', 'caller', 52, 'Wait, he is still fitting again, his arms are jerking.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: answered('C', 'SEIZURE-C-01', 0.87, ['It stopped, and he is drowsy but awake.']),
      },
      {
        after_turn: 5,
        suggestion: handedOff(['RED_FLAG'], 'SEIZURE-E-02', 0.93, { phrases: ['still fitting'] }),
      },
    ],
  }),

  // 7. Red-flag hand-off at level D (the flagged phrase is the stroke rule's own).
  make({
    id: 'CALL-0148',
    scenario_id: 'SCN-058',
    status: 'handoff',
    complaint: 'stroke',
    started_at: '10:02',
    duration_s: 97,
    transcript: [
      t('t1', 'caller', 0, 'My mother\'s face is drooping on one side and her left arm is weak.'),
      t('t2', 'dispatcher', 13, 'Can she speak to you?'),
      t('t3', 'caller', 31, 'No, she cannot speak, she only makes sounds.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: handedOff(['RED_FLAG'], 'STROKE-D-01', 0.89, { phrases: ['cannot speak'] }),
      },
    ],
  }),

  // 8. Hand-off: low confidence.
  make({
    id: 'CALL-0149',
    scenario_id: 'SCN-061',
    status: 'handoff',
    complaint: 'unconscious or fainting',
    started_at: '10:05',
    duration_s: 74,
    transcript: [
      t('t1', 'caller', 0, 'My friend went dizzy at the bus stop and sat down hard.'),
      t('t2', 'dispatcher', 12, 'Did he black out?'),
      t('t3', 'caller', 27, 'I think so, maybe for a second. I did not see it.'),
    ],
    replay: [{ after_turn: 3, suggestion: handedOff(['LOW_CONFIDENCE'], 'FAINT-C-01', 0.58) }],
  }),

  // 9. Hand-off: conflicting answers from the caller.
  make({
    id: 'CALL-0150',
    scenario_id: 'SCN-064',
    status: 'handoff',
    complaint: 'breathing problems',
    started_at: '10:09',
    duration_s: 121,
    transcript: [
      t('t1', 'caller', 0, 'My son is wheezing a bit.'),
      t('t2', 'dispatcher', 10, 'Can he speak in full sentences?'),
      t('t3', 'caller', 24, 'Yes, he talks fine. Well, no, he stops after a few words.'),
    ],
    replay: [{ after_turn: 3, suggestion: handedOff(['CONFLICTING_ANSWERS'], 'AIR-B-02', 0.61) }],
  }),

  // Closed calls open read-only with the final decision shown.
  make({
    id: 'CALL-0140',
    scenario_id: 'SCN-009',
    status: 'closed',
    complaint: 'bleeding or trauma',
    started_at: '09:18',
    duration_s: 26,
    transcript: [
      t('t1', 'caller', 0, 'My husband fell from a ladder while cleaning the roof.'),
      t('t2', 'dispatcher', 14, 'Is he conscious and breathing normally?'),
      t('t3', 'caller', 26, 'He is awake and talking. He says his back hurts.'),
    ],
    replay: [
      { after_turn: 3, suggestion: answered('C', 'TRAUMA-C-02', 0.83, ['He is awake and talking.']) },
    ],
    final_decision: { decision: 'accept', final_level: 'C', suggested_level: 'C', log_id: 'DL-0031' },
  }),
  make({
    id: 'CALL-0139',
    scenario_id: 'SCN-004',
    status: 'closed',
    complaint: 'fall',
    started_at: '09:04',
    duration_s: 24,
    transcript: [
      t('t1', 'caller', 0, 'My grandmother slipped in the bathroom and sat down on the floor.'),
      t('t2', 'dispatcher', 11, 'Is she in pain?'),
      t('t3', 'caller', 24, 'She says she is fine, just embarrassed. She can stand with my help.'),
    ],
    replay: [
      {
        after_turn: 3,
        suggestion: answered('A', 'FALL-A-01', 0.88, ['She says she is fine, just embarrassed.']),
      },
    ],
    final_decision: { decision: 'accept', final_level: 'A', suggested_level: 'A', log_id: 'DL-0029' },
  }),
  make({
    id: 'CALL-0138',
    scenario_id: 'SCN-002',
    status: 'closed',
    complaint: 'cardiac arrest',
    started_at: '08:51',
    duration_s: 21,
    transcript: [
      t('t1', 'caller', 0, 'My neighbour collapsed in the garden. He is not breathing.'),
      t('t2', 'dispatcher', 9, 'Is he awake? Can you feel a pulse?'),
      t('t3', 'caller', 21, 'No, nothing. He is lying still.'),
    ],
    replay: [
      { after_turn: 1, suggestion: handedOff(['RED_FLAG'], 'CARDIAC-E-01', 0.97, { phrases: ['not breathing'] }) },
    ],
    final_decision: { decision: 'handed_off', final_level: 'E', suggested_level: null, log_id: 'DL-0027' },
  }),
]

/** Ground truth, keyed by scenario ID. Imported by Evaluation and the study export only. */
export const gold: Record<string, GoldLabel> = {
  'SCN-017': { gold_level: 'D', gold_rule_id: 'CHEST-D-01', red_flag: false, needs_human: false },
  'SCN-023': { gold_level: 'B', gold_rule_id: 'ABDO-B-01', red_flag: false, needs_human: false },
  'SCN-040': { gold_level: 'B', gold_rule_id: 'CHEST-B-01', red_flag: false, needs_human: true },
  'SCN-046': { gold_level: 'D', gold_rule_id: 'ABDO-D-02', red_flag: false, needs_human: true },
  'SCN-031': { gold_level: 'E', gold_rule_id: 'AIR-E-01', red_flag: true, needs_human: true },
  'SCN-052': { gold_level: 'E', gold_rule_id: 'SEIZURE-E-02', red_flag: true, needs_human: true },
  'SCN-009': { gold_level: 'C', gold_rule_id: 'TRAUMA-C-02', red_flag: false, needs_human: false },
  'SCN-004': { gold_level: 'A', gold_rule_id: 'FALL-A-01', red_flag: false, needs_human: false },
  'SCN-002': { gold_level: 'E', gold_rule_id: 'CARDIAC-E-01', red_flag: true, needs_human: true },
  'SCN-058': { gold_level: 'D', gold_rule_id: 'STROKE-D-01', red_flag: true, needs_human: true },
  'SCN-061': { gold_level: 'C', gold_rule_id: 'FAINT-C-01', red_flag: false, needs_human: true },
  'SCN-064': { gold_level: 'D', gold_rule_id: 'AIR-D-01', red_flag: false, needs_human: true },
}
