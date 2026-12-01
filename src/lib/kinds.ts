// The kinds of fraction practice, in the order the New activity menu lists them.
// Each has its own problems, problem settings and student screens. There's one so far.

export type KindName = 'fractionOfWhole'

export type Kind = {
  name: KindName
  /** In the New activity menu, and an untitled activity's name. */
  title: string
  /** Under the title in the New activity menu. */
  tagline: string
}

export const KINDS: Kind[] = [
  {
    name: 'fractionOfWhole',
    title: 'Fraction of a whole',
    tagline: 'Cut a food into equal groups and share its toppings to find ¾ of 24.',
  },
]

export const kind = (name: KindName): Kind => KINDS.find((k) => k.name === name) ?? KINDS[0]
