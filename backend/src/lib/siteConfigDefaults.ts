export type CopyPick = 'A' | 'B'
export type CopyVariantMode = CopyPick | 'picked'

export interface CopyChoiceAdmin<T = string> {
  A: T
  B: T
  pick: CopyPick
}

export interface EditorialCopyCmsConfig {
  activeVariant: CopyVariantMode
  introSubtitle: CopyChoiceAdmin<string>
  slides: Array<{
    kickerLabel: CopyChoiceAdmin<string>
    subhead: CopyChoiceAdmin<string>
    fallbackTeaser: CopyChoiceAdmin<string>
  }>
  leadership: {
    kickerLabel: CopyChoiceAdmin<string>
    heading: CopyChoiceAdmin<string>
    subtitle: CopyChoiceAdmin<string>
    counterMode: CopyChoiceAdmin<'role-fraction' | 'plain-count'>
  }
  gallery: {
    kickerPrefix: CopyChoiceAdmin<string>
    heading: CopyChoiceAdmin<string>
    hintMode: CopyChoiceAdmin<'album-first' | 'count-first'>
    ctaLabel: CopyChoiceAdmin<string>
  }
}

export const DEFAULT_EDITORIAL_COPY_CMS: EditorialCopyCmsConfig = {
  activeVariant: 'picked',
  introSubtitle: {
    A: 'Students building things here.',
    B: 'Built by students across campus.',
    pick: 'A',
  },
  slides: [
    {
      kickerLabel: { A: 'About', B: 'Who we are', pick: 'A' },
      subhead: {
        A: "Students who'd rather make things than just attend.",
        B: 'Code, film, design, and campus builds under one roof.',
        pick: 'A',
      },
      fallbackTeaser: {
        A: 'Students making creative work together.',
        B: 'Design, code, film, and campus builds.',
        pick: 'B',
      },
    },
    {
      kickerLabel: { A: 'Mission', B: 'Purpose', pick: 'A' },
      subhead: {
        A: 'Make things worth showing up for.',
        B: 'Real projects, workshops, and nights that ship.',
        pick: 'A',
      },
      fallbackTeaser: {
        A: 'Make things worth showing up for.',
        B: 'Student projects built past theory.',
        pick: 'B',
      },
    },
    {
      kickerLabel: { A: 'Vision', B: 'Direction', pick: 'A' },
      subhead: {
        A: 'Bigger student rooms, louder ideas, fewer limits.',
        B: 'A campus studio open to anyone ready to try.',
        pick: 'B',
      },
      fallbackTeaser: {
        A: 'Open studio space across campus.',
        B: 'Where student builds go live.',
        pick: 'B',
      },
    },
    {
      kickerLabel: { A: 'How it works', B: 'In practice', pick: 'B' },
      subhead: {
        A: 'Workshops, sprints, and showcases students actually run.',
        B: 'Pick an idea, find four people, build it by Friday.',
        pick: 'B',
      },
      fallbackTeaser: {
        A: 'Student-led builds and sprints.',
        B: 'How projects actually happen.',
        pick: 'B',
      },
    },
  ],
  leadership: {
    kickerLabel: { A: 'People', B: 'In their words', pick: 'A' },
    heading: { A: 'Notes from the panel', B: 'From the organizers', pick: 'B' },
    subtitle: {
      A: 'Faculty and student organizers.',
      B: 'Short notes from campus leads.',
      pick: 'B',
    },
    counterMode: { A: 'role-fraction', B: 'plain-count', pick: 'B' },
  },
  gallery: {
    kickerPrefix: { A: 'Photo archive', B: 'Memories', pick: 'B' },
    heading: { A: 'Ready to stalk us?', B: 'Take a look around.', pick: 'A' },
    hintMode: { A: 'album-first', B: 'count-first', pick: 'B' },
    ctaLabel: { A: 'Enter archive', B: 'Keep scrolling', pick: 'B' },
  },
}

export interface SiteFlagsCmsConfig {
  editorialTypeEnabled: boolean
  tunnelFixEnabled: boolean
  editorialGalleryEnabled: boolean
  editorialPanelEnabled: boolean
  eventsNewspaperEnabled: boolean
  scene2Enabled: boolean
  galleryParallaxEnabled: boolean
  tunnelMobileV3: boolean
  nativeTouchScroll: boolean
  scene1HeadlineEnabled: boolean
  scene1FarScreenEnabled: boolean
}

export const DEFAULT_SITE_FLAGS_CMS: SiteFlagsCmsConfig = {
  editorialTypeEnabled: true,
  tunnelFixEnabled: true,
  editorialGalleryEnabled: true,
  editorialPanelEnabled: true,
  eventsNewspaperEnabled: true,
  scene2Enabled: true,
  galleryParallaxEnabled: true,
  tunnelMobileV3: true,
  nativeTouchScroll: true,
  scene1HeadlineEnabled: true,
  scene1FarScreenEnabled: true,
}

export type NavSectionId = 'home' | 'about' | 'events' | 'gallery' | 'panel' | 'feedback'

export interface NavItemCms {
  id: NavSectionId
  label: string
  visible: boolean
}

export interface NavConfigCms {
  items: NavItemCms[]
}

export const DEFAULT_NAV_CONFIG_CMS: NavConfigCms = {
  items: [
    { id: 'home', label: 'Home', visible: true },
    { id: 'about', label: 'About', visible: true },
    { id: 'events', label: 'Events', visible: true },
    { id: 'gallery', label: 'Gallery', visible: true },
    { id: 'panel', label: 'Our Panel', visible: true },
    { id: 'feedback', label: 'Feedback', visible: true },
  ],
}

export interface Scene1RuntimeCmsConfig {
  corridorPosterUrl: string
  fallbackLogoUrl: string
  ribbonOpacityDesktop: number
  ribbonOpacityMobile: number
  grainOpacity: number
  fogDensity: number
  farScreenBrightness: number
  easterEggDismissMs: number
}

export const DEFAULT_SCENE1_RUNTIME_CMS: Scene1RuntimeCmsConfig = {
  corridorPosterUrl: '/scene1/corridor-poster.webp',
  fallbackLogoUrl: '/genzone-fallback.svg',
  ribbonOpacityDesktop: 0.32,
  ribbonOpacityMobile: 0.22,
  grainOpacity: 0.04,
  fogDensity: 0.00024,
  farScreenBrightness: 0.38,
  easterEggDismissMs: 6000,
}

export interface TvChannelCms {
  code: string
  label: string
  filter: string
  tint: string
}

export interface Scene2TvCmsConfig {
  heading: string
  autoplay: boolean
  fluidImageUrl: string
  studioBackdropUrl: string
  offHint: string
  pausedHint: string
  activeHint: string
  reenterButtonLabel: string
  channels: TvChannelCms[]
}

export const DEFAULT_SCENE2_TV_CMS: Scene2TvCmsConfig = {
  heading: 'GenZone Broadcast',
  autoplay: true,
  fluidImageUrl: '/scene2/tv-fluid-bg.jpg',
  studioBackdropUrl: '/scene2/tv-studio-bg.jpg',
  offHint: 'TV off · Press power dial to turn on',
  pausedHint: 'Paused · Press dial to resume or switch channel',
  activeHint: 'Power dial · Pause visual · Switch channel',
  reenterButtonLabel: 'Re-enter Tunnel',
  channels: [
    {
      code: 'CH 01',
      label: 'RGB FLOW',
      filter: 'saturate(1.08) contrast(1.04)',
      tint: 'radial-gradient(circle at 50% 50%, rgba(255,34,154,0.12), rgba(0,217,255,0.12) 55%, transparent 82%)',
    },
    {
      code: 'CH 02',
      label: 'NEON PULSE',
      filter: 'hue-rotate(32deg) saturate(1.22) contrast(1.08)',
      tint: 'radial-gradient(circle at 38% 58%, rgba(255,208,0,0.18), rgba(255,42,148,0.18) 55%, transparent 85%)',
    },
    {
      code: 'CH 03',
      label: 'CYBER STATIC',
      filter: 'hue-rotate(-40deg) saturate(1.16) contrast(1.12)',
      tint: 'radial-gradient(circle at 60% 42%, rgba(0,224,255,0.22), rgba(168,85,247,0.18) 55%, transparent 85%)',
    },
    {
      code: 'CH 04',
      label: 'COLOR BARS',
      filter: 'saturate(0.92) contrast(1.18)',
      tint: 'repeating-linear-gradient(90deg, rgba(255,42,148,0.16) 0 16.66%, rgba(255,212,0,0.12) 16.66% 33.33%, rgba(0,224,255,0.16) 33.33% 50%, rgba(168,85,247,0.14) 50% 66.66%, rgba(255,255,255,0.06) 66.66% 83.33%, rgba(0,0,0,0.18) 83.33% 100%)',
    },
  ],
}

export interface GalleryEditorialCmsConfig {
  tunnelDurationMs: number
  defaultAlbumTitle: string
  backButtonLabel: string
  replayButtonLabel: string
  tiltButtonLabel: string
  closeButtonLabel: string
  emptyAlbumText: string
}

export const DEFAULT_GALLERY_EDITORIAL_CMS: GalleryEditorialCmsConfig = {
  tunnelDurationMs: 3500,
  defaultAlbumTitle: 'Gallery',
  backButtonLabel: '← Tunnel',
  replayButtonLabel: 'Replay Wall',
  tiltButtonLabel: '3D Angle',
  closeButtonLabel: '× Close',
  emptyAlbumText: 'No photos in this album yet',
}

export interface PanelEditorialCmsConfig {
  facultyKicker: string
  facultyCountSuffix: string
  facultyLocationTag: string
  facultyCtaLabel: string
  coreKicker: string
  coreHeading: string
  coreCountSuffix: string
  teamsKicker: string
  teamsHeading: string
  teamsCountSuffix: string
  leadBadgeLabel: string
  coLeadBadgeLabel: string
  wingBadgeLabel: string
}

export const DEFAULT_PANEL_EDITORIAL_CMS: PanelEditorialCmsConfig = {
  facultyKicker: 'FACULTY COORDINATORS',
  facultyCountSuffix: 'ADVISORS',
  facultyLocationTag: 'VIT BHOPAL',
  facultyCtaLabel: 'ID CARD',
  coreKicker: 'EXECUTIVE BOARD',
  coreHeading: 'THE CORE PANEL.',
  coreCountSuffix: 'EXECUTIVES',
  teamsKicker: 'TEAM LEADS',
  teamsHeading: 'THE DOMAIN HEADS.',
  teamsCountSuffix: 'TEAMS',
  leadBadgeLabel: 'LEAD',
  coLeadBadgeLabel: 'CO-LEAD',
  wingBadgeLabel: '3D ID WING',
}

export interface FeedbackFormCmsConfig {
  kinds: string[]
  namePlaceholder: string
  emailPlaceholder: string
  messagePlaceholder: string
  submitLabel: string
  sendingLabel: string
  successTemplate: string
  easterEggFooterHint: string
}

export const DEFAULT_FEEDBACK_FORM_CMS: FeedbackFormCmsConfig = {
  kinds: ['Idea', 'Feedback', 'Collab', 'Other'],
  namePlaceholder: 'Your name *',
  emailPlaceholder: 'Email (optional)',
  messagePlaceholder: 'Your message *',
  submitLabel: 'Send it',
  sendingLabel: 'Sending…',
  successTemplate: 'Thanks {name}! Your {kind} landed in the zone.',
  easterEggFooterHint: 'Click anywhere or press Esc to close',
}
