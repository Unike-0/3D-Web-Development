export interface ArtifactItem {
  id: string;
  index: string;
  title: string;
  story: string;
}

export const SITE_COPY = {
  brand: 'THE UNKNOWN',
  skipIntro: 'Skip intro',
  soundOn: 'Sound on',
  soundOff: 'Sound off',
  loading: {
    label: 'Awakening the vault',
    ready: 'Enter',
  },
  entrance: {
    eyebrow: '01 — The Entrance',
    headline: 'Everything you know is only half the story.',
    instruction: 'Drag the sphere to inspect its golden fractures.',
    cta: 'Break the seal',
    ctaActivated: 'Seal fractured',
    sphereAriaLabel:
      'Interactive sealed obsidian sphere with glowing golden cracks. Use arrow keys to rotate, or press Enter to awaken the seal.',
  },
  discovery: {
    label: '02 — The Discovery Room',
    objects: [
      {
        id: 'brass-key',
        index: '01',
        title: 'The Brass Key',
        story: 'It opens a door that was removed from every map.',
      },
      {
        id: 'still-clock',
        index: '02',
        title: 'The Still Clock',
        story: 'It stopped one minute before something nobody recorded.',
      },
      {
        id: 'glass-seed',
        index: '03',
        title: 'The Glass Seed',
        story: 'Plant it in darkness. It grows only when unwatched.',
      },
      {
        id: 'blank-map',
        index: '04',
        title: 'The Blank Map',
        story: 'The coastline appears when you stop looking for it.',
      },
      {
        id: 'black-mirror',
        index: '05',
        title: 'The Black Mirror',
        story: 'It shows the room exactly as it was yesterday.',
      },
    ] as ArtifactItem[],
  },
  revelation: {
    line: 'The other half was you.',
    cta: 'Begin again',
  },
  fallback: {
    note: 'Interactive 2D exhibition view.',
  },
} as const;
