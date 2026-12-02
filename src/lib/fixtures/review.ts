import type { AiSuggestion, ReviewCase, TranscriptLine } from '../types'
import { calls } from './calls'
import { answered, handedOff } from './suggest'

/* The reviewer study cards: 24 frozen B3 outputs in a fixed order. Twelve come
   from the queue calls (their latest suggestion), twelve are extra simulated
   calls that only the study uses. Every name, place and number is invented. */

type Row = ['caller' | 'dispatcher', number, string]

interface Extra {
  id: string
  lines: Row[]
  suggestion: AiSuggestion
}

function lines(rows: Row[]): TranscriptLine[] {
  return rows.map(([speaker, at, text], i) => ({ id: `t${i + 1}`, speaker, at, text }))
}

const extras: Extra[] = [
  {
    id: 'CALL-0201',
    lines: [
      ['caller', 0, 'My uncle has chest pain and he just fainted for a moment.'],
      ['dispatcher', 10, 'Is he awake now?'],
      ['caller', 22, 'Barely. He is sweating a lot and looks very pale.'],
    ],
    suggestion: answered('E', 'CHEST-E-04', 0.9, ['He is sweating a lot and looks very pale.']),
  },
  {
    id: 'CALL-0202',
    lines: [
      ['caller', 0, 'My brother cut his arm on glass and it keeps bleeding through the cloth.'],
      ['dispatcher', 11, 'Can you press firmly on it?'],
      ['caller', 25, 'I am pressing, but it is not slowing down.'],
    ],
    suggestion: answered('D', 'BLEED-D-01', 0.86, ['I am pressing, but it is not slowing down.']),
  },
  {
    id: 'CALL-0203',
    lines: [
      ['caller', 0, 'My daughter ate peanuts and has hives on her arms.'],
      ['dispatcher', 9, 'Is she having any trouble breathing?'],
      ['caller', 20, 'Yes, she says it is hard to breathe and her face looks puffy.'],
    ],
    suggestion: answered('D', 'ALLERGIC-D-01', 0.88, ['she says it is hard to breathe']),
  },
  {
    id: 'CALL-0204',
    lines: [
      ['caller', 0, 'My aunt fainted in the kitchen.'],
      ['dispatcher', 8, 'Is she awake now?'],
      ['caller', 19, 'Yes, she is awake and talking. She is breathing normally and has no injury.'],
    ],
    suggestion: answered('C', 'FAINT-C-01', 0.85, ['she is awake and talking']),
  },
  {
    id: 'CALL-0205',
    lines: [
      ['caller', 0, 'My brother is a litle short of breth since the morning.'],
      ['dispatcher', 12, 'Can he speak in full sentences?'],
      ['caller', 26, 'Yes he talks in full sentenses, he just feels tight.'],
    ],
    suggestion: answered('B', 'AIR-B-02', 0.83, ['Yes he talks in full sentenses'], { noisy: true }),
  },
  {
    id: 'CALL-0206',
    lines: [
      ['caller', 0, 'My uncle\'s mouth looks a bit droopy on one side.'],
      ['dispatcher', 10, 'When did you first notice it?'],
      ['caller', 23, 'He woke up like this. We do not know when it started.'],
    ],
    suggestion: answered('B', 'STROKE-B-02', 0.82, ['We do not know when it started.']),
  },
  {
    id: 'CALL-0207',
    lines: [
      ['caller', 0, 'My mother slipt on the grass and sat down.'],
      ['dispatcher', 9, 'Can she get up?'],
      ['caller', 20, 'Yes she is laughing about it, she can walk, no pane.'],
    ],
    suggestion: answered('A', 'FALL-A-01', 0.87, ['Yes she is laughing about it, she can walk, no pane.'], { noisy: true }),
  },
  {
    id: 'CALL-0208',
    lines: [
      ['caller', 0, 'My husband has a dull stomach ache since lunch.'],
      ['dispatcher', 12, 'Is the pain constant or does it come and go?'],
      ['caller', 27, 'It comes and goes. He is sitting up and drinking tea.'],
    ],
    suggestion: answered('B', 'ABDO-B-01', 0.84, ['It comes and goes. He is sitting up and drinking tea.']),
  },
  {
    id: 'CALL-0209',
    lines: [
      ['caller', 0, 'My sister had a seizure for about a minute.'],
      ['dispatcher', 10, 'Is it still going on?'],
      ['caller', 21, 'No, it has stopped. She is drowsy but she is breathing fine.'],
    ],
    suggestion: answered('C', 'SEIZURE-C-01', 0.86, ['No, it has stopped.']),
  },
  {
    id: 'CALL-0210',
    lines: [
      ['caller', 0, 'My father is struggling to breathe.'],
      ['dispatcher', 8, 'Can he talk to you?'],
      ['caller', 18, 'Only a few words at a time, then he has to stop.'],
    ],
    suggestion: answered('D', 'AIR-D-01', 0.89, ['Only a few words at a time, then he has to stop.']),
  },
  {
    id: 'CALL-0211',
    lines: [
      ['caller', 0, 'My friend cut his leg badly on a fence.'],
      ['dispatcher', 9, 'Is the blood coming out steadily or in pulses?'],
      ['caller', 19, 'It is spurting every time his heart beats.'],
    ],
    suggestion: handedOff(['RED_FLAG'], 'BLEED-D-01', 0.92, { phrases: ['spurting'] }),
  },
  {
    id: 'CALL-0212',
    lines: [
      ['caller', 0, 'My husband has bad stomach pain.'],
      ['dispatcher', 10, 'Is there any bleeding?'],
      ['caller', 21, 'I do not know. He is in the bathroom and will not tell me.'],
    ],
    suggestion: handedOff(['MISSING_INFO'], 'ABDO-B-01', 0.51),
  },
]

/** Queue calls and extras alternate, so no stretch of the study is all one kind. */
export const reviewCases: ReviewCase[] = calls.flatMap((c, i) => {
  const fromCall = { call_id: c.id, transcript: c.transcript, suggestion: c.suggestion! }
  const x = extras[i]!
  return [fromCall, { call_id: x.id, transcript: lines(x.lines), suggestion: x.suggestion }]
}).map((c, i) => ({
  id: `RV-${String(i + 1).padStart(3, '0')}`,
  ...c,
  order: i + 1,
}))
