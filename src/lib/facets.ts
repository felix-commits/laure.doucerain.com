export const FACET_KEYS = ['periods', 'locations', 'subjects', 'techniques', 'formats'] as const

export type FacetKey = (typeof FACET_KEYS)[number]

export const enumLabels = {
  periods: {
    earlyWorks: 'Premières œuvres',
    late90s: 'Fin des années 90',
    maturity: 'Maturité',
    undetermined: 'Indéterminé',
    early2000s: 'Début 2000',
  },
  locations: {
    villardJulien: 'Villard Julien',
    grenoble: 'Grenoble',
    travels: 'Voyages',
    undetermined: 'Indéterminé',
    oleron: 'Oléron',
  },
  subjects: {
    architecture: 'Architecture',
    animals: 'Animaux',
    landscapes: 'Paysages',
    people: 'Personnes',
    stillLife: 'Nature morte',
  },
  techniques: {
    watercolor: 'Aquarelle',
    charcoal: 'Fusain',
    chalk: 'Craie',
    ink: 'Encre',
    penMarker: 'Stylo/Marqueur',
  },
  formats: {
    sm: 'Petit',
    md: 'Moyen',
    lg: 'Grand',
  },
} as const satisfies Record<FacetKey, Record<string, string>>

export type FacetLabels = Record<FacetKey, Record<string, string>>

export const FACET_VALUE_LISTS = {
  periods: Object.keys(enumLabels.periods),
  locations: Object.keys(enumLabels.locations),
  subjects: Object.keys(enumLabels.subjects),
  techniques: Object.keys(enumLabels.techniques),
  formats: Object.keys(enumLabels.formats),
} as const satisfies Record<FacetKey, string[]>

export const FACET_VALUE_SETS: Record<FacetKey, ReadonlySet<string>> = {
  periods: new Set(FACET_VALUE_LISTS.periods),
  locations: new Set(FACET_VALUE_LISTS.locations),
  subjects: new Set(FACET_VALUE_LISTS.subjects),
  techniques: new Set(FACET_VALUE_LISTS.techniques),
  formats: new Set(FACET_VALUE_LISTS.formats),
}

export type ActiveFilters = Partial<Record<FacetKey, string[]>> & {
  q?: string
}
