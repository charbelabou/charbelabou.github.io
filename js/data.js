// ─────────────────────────────────────────────────────────────────────────────
//  Everything the village shows comes from this file.
//  Edit the text here and reload: the 3D world, the cards and the résumé view
//  all rebuild from it. Nothing else needs to change.
//
//  ⚠  The career and education entries below are MOCK placeholders
//     (Contoso, Fabrikam, Northwind… are Microsoft's sample company names).
//     Replace them with your real history before publishing.
// ─────────────────────────────────────────────────────────────────────────────

export const profile = {
  name: 'Charbel Abou Khalil',
  firstName: 'Charbel',
  initials: 'CA',
  role: 'Software Engineer',
  location: 'Lebanon',
  tagline: 'I build .NET and Angular products by day and Lebanese party games by night.',
  about: [
    "I'm a software engineer who likes tidy backends, fast front ends and shipping things people actually use.",
    'Most days that means C# and .NET services in the cloud with Angular on top. After hours I make games: Kezbe Bayda and Massela are both live on the App Store.',
  ],
  facts: [
    ['Based in', 'Lebanon'],
    ['Focus', '.NET · Angular · Cloud'],
    ['Side quest', 'Mobile party games'],
  ],
  // Shown at the Contact post office and in the résumé. Add LinkedIn or email when you're ready.
  links: [
    { label: 'GitHub', url: 'https://github.com/charbelabou', icon: 'github' },
    { label: 'My apps', url: 'https://charbelabou.github.io/apps/', icon: 'apps' },
    // { label: 'LinkedIn', url: 'https://www.linkedin.com/in/your-handle', icon: 'linkedin' },
    // { label: 'Email', url: 'mailto:you@example.com', icon: 'mail' },
  ],
};

// The career road. Newest first: the road starts in the village today and runs back in time.
// type: 'work' | 'education' | 'origin'
export const timeline = [
  { // MOCK
    type: 'work',
    start: '2025', end: 'Present',
    title: 'Senior Software Engineer',
    org: 'Contoso',
    location: 'Beirut, Lebanon',
    summary: 'Leading the platform team: .NET microservices on Azure behind an Angular front end.',
    highlights: [
      'Split a monolith into nine services with zero downtime',
      'Cut median API latency by 40% with caching and query tuning',
      'Mentor four engineers and run the architecture review',
    ],
    tags: ['.NET 8', 'Azure', 'Angular', 'Kubernetes'],
  },
  { // MOCK
    type: 'work',
    start: '2023', end: '2025',
    title: 'Software Engineer',
    org: 'Fabrikam',
    location: 'Beirut, Lebanon',
    summary: 'Full-stack work on a B2B SaaS product used by more than 200 companies.',
    highlights: [
      'Built the billing and invoicing module end to end',
      'Moved CI from scripts to pipelines; releases went from monthly to weekly',
    ],
    tags: ['ASP.NET Core', 'Angular', 'SQL Server', 'AWS'],
  },
  { // MOCK
    type: 'work',
    start: '2022', end: '2023',
    title: 'Junior .NET Developer',
    org: 'Northwind Traders',
    location: 'Jounieh, Lebanon',
    summary: 'Maintained and extended internal ERP tools for sales and inventory.',
    highlights: [
      'Rewrote the reporting service, turning 10-minute reports into 20-second ones',
      'Wrote the first automated test suite for the order pipeline',
    ],
    tags: ['C#', 'Entity Framework', 'SQL Server'],
  },
  { // MOCK
    type: 'work',
    start: '2021', end: '2021',
    title: 'Software Engineering Intern',
    org: 'Adventure Works',
    location: 'Remote',
    summary: 'Summer internship on the web team.',
    highlights: ['Shipped an Angular dashboard for warehouse stock levels'],
    tags: ['Angular', 'TypeScript', 'REST APIs'],
  },
  { // MOCK
    type: 'education',
    start: '2018', end: '2022',
    title: 'B.E. Computer & Communications Engineering',
    org: 'Contoso University',
    location: 'Lebanon',
    summary: 'Software engineering, networks and machine learning.',
    highlights: ['Graduation project: face and voice identification system'],
    tags: ['Algorithms', 'Networks', 'Machine learning'],
  },
  { // MOCK
    type: 'education',
    start: '2015', end: '2018',
    title: 'Lebanese Baccalaureate, General Sciences',
    org: 'Tailspin High School',
    location: 'Lebanon',
    summary: 'Maths, physics and a first taste of programming.',
    highlights: [],
    tags: [],
  },
  { // MOCK
    type: 'origin',
    start: '2014', end: '',
    title: 'Hello, World!',
    org: 'Where it all started',
    location: '',
    summary: 'The first program: a calculator that could only add. Everything on this road started here.',
    highlights: [],
    tags: [],
  },
];

// Personal projects. Each one becomes a shop on Projects Street.
export const projects = [
  {
    id: 'kezbe-bayda',
    name: 'Kezbe Bayda',
    tagline: 'The game show of lies',
    description: 'A Lebanese party game show built around white lies: bluff your friends and catch theirs.',
    icon: 'img/kezbe-bayda.png',
    font: 'Bowlby One',
    colors: { wall: '#7C1428', accent: '#FFC83D', trim: '#FFF1D6', signBg: '#2A0710', signText: '#FFC83D' },
    tags: ['iOS', 'Android', 'Party game'],
    links: [
      { label: 'App Store', url: 'https://apps.apple.com/app/id6816085585', icon: 'appstore' },
      { label: 'Google Play', url: 'https://play.google.com/store/apps/details?id=com.kezbebayda.app', icon: 'play' },
    ],
  },
  {
    id: 'massela',
    name: 'Massela',
    tagline: 'Lebanese charades',
    description: 'Charades, Lebanese style. A party game for family nights and gatherings.',
    icon: 'img/massela.png',
    font: 'Titan One',
    colors: { wall: '#C8261C', accent: '#0E2B3F', trim: '#FFF8EC', signBg: '#0E2B3F', signText: '#FFFFFF' },
    tags: ['iOS', 'Party game'],
    links: [
      { label: 'App Store', url: 'https://apps.apple.com/app/id6757847836', icon: 'appstore' },
    ],
    note: 'Android coming soon',
  },
  {
    id: 'village',
    name: 'This village',
    tagline: 'A portfolio you can drive through',
    description: 'A low-poly Lebanese village built with three.js: arcade car physics, hand-made buildings and a career road that runs from today back to the first line of code.',
    icon: null,
    font: 'Bowlby One',
    colors: { wall: '#EADCC0', accent: '#C4532F', trim: '#FFF8EC', signBg: '#C4532F', signText: '#FFF8EC', ui: '#C4532F' },
    tags: ['three.js', 'WebGL', 'JavaScript'],
    links: [
      { label: 'Source', url: 'https://github.com/charbelabou/charbelabou.github.io', icon: 'github' },
    ],
  },
];

// Skills. Each group becomes a ring of pillars; a pillar's height is its level (1 to 5).
// Levels are MOCK self-ratings: adjust them.
export const skills = [
  { group: 'Backend', color: '#3F7CAC', items: [
    { name: 'C#', level: 5 }, { name: '.NET / ASP.NET Core', level: 5 }, { name: 'Entity Framework', level: 4 }, { name: 'SQL Server', level: 4 },
  ] },
  { group: 'Frontend', color: '#D0503A', items: [
    { name: 'Angular', level: 5 }, { name: 'TypeScript', level: 5 }, { name: 'RxJS', level: 4 }, { name: 'HTML & CSS', level: 4 },
  ] },
  { group: 'Cloud & DevOps', color: '#E0A33B', items: [
    { name: 'Azure', level: 4 }, { name: 'AWS', level: 3 }, { name: 'Docker', level: 4 }, { name: 'CI/CD', level: 4 },
  ] },
  { group: 'Mobile & Games', color: '#5B9E6E', items: [
    { name: 'iOS & Android apps', level: 4 }, { name: 'Game design', level: 3 }, { name: 'Store releases', level: 4 },
  ] },
  { group: 'Practices', color: '#7A5EA8', items: [
    { name: 'Clean architecture', level: 4 }, { name: 'Testing', level: 4 }, { name: 'Agile', level: 4 },
  ] },
];
