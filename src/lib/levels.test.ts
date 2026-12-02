import { describe, expect, it } from 'vitest'
import { isSevereMiss } from './levels'

describe('isSevereMiss', () => {
  it('is gold D or E answered A or B', () => {
    expect(isSevereMiss('A', 'E')).toBe(true)
    expect(isSevereMiss('B', 'D')).toBe(true)
    expect(isSevereMiss('C', 'E')).toBe(false)
    expect(isSevereMiss('B', 'C')).toBe(false)
    expect(isSevereMiss('E', 'A')).toBe(false)
  })
})
