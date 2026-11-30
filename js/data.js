// ─────────────────────────────────────────────────────────────────────────────
//  Everything the village shows comes from this file.
//  Edit the text here and reload: the 3D world, the cards and the résumé view
//  all rebuild from it. Nothing else needs to change.
// ─────────────────────────────────────────────────────────────────────────────

export const profile = {
  name: 'Charbel Abou Khalil',
  firstName: 'Charbel',
  initials: 'CA',
  role: 'Senior Full Stack Engineer',
  location: 'Kahaleh, Lebanon',
  tagline: 'I build .NET, Angular and cloud systems for telecom and automotive, and Lebanese party games on the side.',
  about: [
    "I'm a senior full stack engineer. I've delivered scalable systems for the telecom and automotive industries with .NET, Angular and cloud architecture on AWS and Azure.",
    'I like owning the whole lifecycle, from architecture to deployment, and keeping production robust and test-driven. I also mentor junior developers, and taught backend development at the inmind.ai Academy.',
  ],
  facts: [
    ['Based in', 'Kahaleh, Lebanon'],
    ['Focus', '.NET · Angular · AWS / Azure'],
    ['Certified', 'AWS Solutions Architect'],
    ['Languages', 'Arabic · English · French'],
  ],
  spoken: [
    ['Arabic', 'Native'],
    ['English', 'Professional'],
    ['French', 'Professional'],
  ],
  // Shown at the Contact post office, on the About card and in the résumé.
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/charbel-aboukhalil/', icon: 'linkedin' },
    { label: 'Email', url: 'mailto:charbel.abou.khalil@outlook.com', icon: 'mail' },
    { label: 'GitHub', url: 'https://github.com/charbelabou', icon: 'github' },
    { label: 'My apps', url: 'https://charbelabou.github.io/apps/', icon: 'apps' },
    // { label: 'Call', url: 'tel:+96171924489', icon: 'phone' },
  ],
};

// The career road. Newest first: the road starts in the village today and runs back in time.
// type: 'work' | 'teaching' | 'certification' | 'education' | 'origin'
// `when` (optional) replaces the dates shown on signs and cards.
export const timeline = [
  {
    type: 'work',
    start: 'Jul 2025', end: 'Present',
    title: 'Senior Full Stack Software Engineer',
    org: 'BMB Group',
    location: 'Kfarshima, Lebanon',
    summary: 'Architecting a CRM and orchestration platform for the telecommunications sector, and leading the team that builds it.',
    highlights: [
      'Architected and engineered a CRM and orchestration solution for telecom using the ABP Framework, .NET and Angular',
      'Designed a high-availability middleware engine integrating systems over REST, SOAP, XML-RPC, SMPP and USSD',
      'Modernised legacy monoliths into a scalable .NET architecture',
      'Deployed a distributed ecosystem of 20+ services across multiple on-premise servers, including containers and networking',
      'Lead a team of junior developers: code reviews, sprint planning and architecture mentoring',
    ],
    tags: ['ABP Framework', '.NET', 'Angular', 'Telecom', 'Docker'],
  },
  {
    type: 'certification',
    start: '2025', end: '',
    title: 'AWS Certified Solutions Architect – Associate',
    org: 'Amazon Web Services',
    location: '',
    summary: 'Designing resilient, cost-aware architectures on AWS.',
    highlights: [],
    tags: ['AWS', 'Cloud architecture'],
  },
  {
    type: 'teaching',
    start: 'Jun 2024', end: 'Jul 2025',
    title: 'Backend Development Instructor',
    org: 'inmind.ai Academy',
    location: 'Mkalles, Lebanon',
    summary: 'Ran backend bootcamps for university students, taking cohorts from an empty repository to a production deployment.',
    highlights: [
      'Designed the curriculum: database design, validation, exception handling, authentication, file storage and message queues',
      'Co-designed the admission assessments used to evaluate candidates',
    ],
    tags: ['Teaching', '.NET', 'Curriculum design'],
  },
  {
    type: 'certification',
    start: '2024', end: '',
    title: 'AWS Certified Cloud Practitioner',
    org: 'Amazon Web Services',
    location: '',
    summary: 'The foundation: core AWS services, security and pricing.',
    highlights: [],
    tags: ['AWS'],
  },
  {
    type: 'education',
    start: '2024', end: '2024', when: 'Graduated 2024',
    title: 'BE in Computer and Communications Engineering',
    org: 'Antonine University',
    location: 'Lebanon',
    summary: 'Software specialization.',
    highlights: [],
    tags: ['Software engineering', 'Networks'],
  },
  {
    type: 'work',
    start: 'Oct 2022', end: 'Jul 2025',
    title: 'Software Engineer',
    org: 'inmind.ai',
    location: 'Mkalles, Lebanon',
    summary: 'Full stack engineer on distributed systems in AWS and Azure, and Scrum Master for the team.',
    highlights: [
      'Maintained and optimised 18+ microservices on AWS with queue-based communication',
      'Migrated 10+ enterprise solutions from on-premise to Microsoft Azure, refactoring them for cloud-native services',
      'Led the full lifecycle of 5+ full stack .NET and Angular applications, from requirements to production',
      'Scrum Master: ran stand-ups and retrospectives and handled communication with international stakeholders',
    ],
    tags: ['AWS', 'Azure', 'Microservices', '.NET', 'Angular', 'Scrum'],
  },
  {
    type: 'work',
    start: 'Apr 2022', end: 'Sep 2022',
    title: 'Software Engineer Intern',
    org: 'BMW Group',
    location: 'Munich, Germany',
    summary: 'Helped build a large-scale logistics solution from scratch.',
    highlights: [
      'Designed the database schema and built RESTful APIs with an Angular front end',
      'Wrote unit tests with xUnit and NUnit, and ran a SpecFlow proof of concept to introduce BDD',
      'Gathered requirements with international stakeholders in an Agile team',
    ],
    tags: ['ASP.NET Core', 'Angular', 'xUnit', 'SpecFlow'],
  },
  {
    type: 'work',
    start: 'Jul 2021', end: 'Dec 2021',
    title: 'Software Engineer Intern',
    org: 'inmind.ai',
    location: 'Mkalles, Lebanon',
    summary: 'Built a universal web scraping tool with a custom Chrome extension for code-free data extraction.',
    highlights: [
      'Benchmarked BeautifulSoup, Scrapy and Selenium to choose the architecture',
      'Engineered high-performance scrapers and spiders for many kinds of websites in Python',
    ],
    tags: ['Python', 'Scrapy', 'Selenium', 'Chrome extension'],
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
    description: 'A low-poly Lebanese village built with three.js: arcade car physics, hand-made buildings and a career road that runs from today back to the first internship.',
    icon: null,
    font: 'Bowlby One',
    colors: { wall: '#EADCC0', accent: '#C4532F', trim: '#FFF8EC', signBg: '#C4532F', signText: '#FFF8EC', ui: '#C4532F' },
    tags: ['three.js', 'WebGL', 'JavaScript'],
    links: [
      { label: 'Source', url: 'https://github.com/charbelabou/charbelabou.github.io', icon: 'github' },
    ],
  },
];

// Skills from the CV. Each group becomes a cluster of pillars in the skills ring;
// a pillar's height is its level (1 to 5). The levels are estimates: adjust them.
export const skills = [
  { group: 'Backend', color: '#3F7CAC', items: [
    { name: 'C#', level: 5 }, { name: '.NET 9 / ASP.NET Core', level: 5 }, { name: 'Entity Framework', level: 5 },
    { name: 'ABP Framework', level: 4 }, { name: 'SignalR', level: 3 },
  ] },
  { group: 'Frontend', color: '#D0503A', items: [
    { name: 'Angular', level: 5 }, { name: 'TypeScript', level: 5 }, { name: 'HTML & CSS', level: 4 },
  ] },
  { group: 'Cloud & DevOps', color: '#E0A33B', items: [
    { name: 'AWS', level: 5 }, { name: 'Azure', level: 4 }, { name: 'Docker', level: 4 },
    { name: 'Kubernetes', level: 3 }, { name: 'RabbitMQ & MassTransit', level: 4 },
  ] },
  { group: 'Data & Integration', color: '#5B9E6E', items: [
    { name: 'SQL', level: 4 }, { name: 'REST, SOAP & XML-RPC', level: 5 }, { name: 'SMPP & USSD', level: 4 }, { name: 'Python', level: 3 },
  ] },
  { group: 'Ways of working', color: '#7A5EA8', items: [
    { name: 'Scrum Master', level: 4 }, { name: 'Code reviews & mentoring', level: 4 }, { name: 'Unit testing & BDD', level: 4 }, { name: 'Teaching', level: 4 },
  ] },
  { group: 'Platforms', color: '#4E8C9E', items: [
    { name: 'Linux', level: 4 }, { name: 'Windows', level: 4 }, { name: 'macOS', level: 3 },
  ] },
];
