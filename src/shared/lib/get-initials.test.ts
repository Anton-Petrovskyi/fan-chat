import { getInitials } from './get-initials'

describe('getInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(getInitials('Ethan Shoots')).toBe('ES')
    expect(getInitials('mary jane watson')).toBe('MJ')
  })

  it('handles one word, extra spaces and an empty name', () => {
    expect(getInitials('cher')).toBe('C')
    expect(getInitials('  Ethan   Shoots  ')).toBe('ES')
    expect(getInitials('')).toBe('')
  })
})
