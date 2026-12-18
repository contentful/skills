import { skill, type, prompt, act } from '@contentful/skill-kit';
import onboardSkill from './subskills/onboard.js';
import liveDebugSkill from './subskills/live-debug.js';
import doctorSkill from './subskills/doctor.js';
import extendExistingSkill from './subskills/develop.js';
import { VERSION } from './version.js';

// Pre-approve only read-only tools. Writes and page interactions stay available but go through
// the host's normal permission prompt instead of being auto-approved.
const CONTENTFUL_MCP_SERVERS = ['mcp__contentful-mcp', 'mcp__plugin_contentful_contentful-mcp'];
const CONTENTFUL_READ_TOOLS = ['get_*', 'list_*', 'search_*', 'resolve_entry_references'];
const CHROME_DEVTOOLS_SERVERS = ['mcp__chrome-devtools', 'mcp__plugin_chrome-devtools-mcp_chrome-devtools'];
const BROWSER_INSPECTION_TOOLS = [
  'new_page',
  'navigate_page',
  'select_page',
  'list_pages',
  'wait_for',
  'take_snapshot',
  'take_screenshot',
  'list_console_messages',
  'get_console_message',
  'list_network_requests',
  'get_network_request',
];

const SKILL_SYSTEM = [
  'Credentials: read secrets from project env files or the process environment through the',
  'skill actions; never print, repeat, or summarize raw secret values. Prefer asking the user to',
  'add missing values to a local, git-ignored env file and rescanning over pasting them in chat.',
  'Contentful writes: this workflow reads Contentful data; content setup and publishing happen in',
  'the Contentful web app. Do not create, update, publish, or delete Contentful entities unless the',
  'user explicitly asks, and show the exact change for approval first.',
].join(' ');

type InitialIntent = 'onboard' | 'live-debug' | 'doctor' | 'extend-existing' | 'reference' | 'unclear';
type SetupContext = 'explicit-working' | 'explicit-broken' | 'not-established';

export function resolveInitialIntent(intent: InitialIntent, setupContext: SetupContext): InitialIntent {
  if (intent === 'extend-existing' && setupContext !== 'explicit-working') {
    return 'onboard';
  }

  return intent;
}

export default skill({
  name: 'contentful-personalization',
  version: VERSION,
  description:
    'Implement, extend, and debug Contentful personalization. Use onboarding for new, project-wide, ' +
    'or unknown setups; use extend-existing only for scoped work on an explicitly working integration.',
  triggers: [
    'personalization',
    'optimization',
    'ninetailed',
    'A/B test',
    'experiment',
    'multivariate test',
    'targeting',
    'audience targeting',
    'segments',
    'variants',
    'content variants',
    'set up personalization',
    'implement personalization',
    'enable personalization',
    'personalization not working',
    'personalization broken',
    'personalize this component',
    'am I ready for personalization',
    'experience API',
    'Contentful Experiences',
    'Experiences SDK',
    'Studio Experiences',
    'personalization in Next.js',
    '@contentful/optimization',
    '@ninetailed/experience.js',
    'run an experiment',
    'check this URL',
    'debug this live page',
    'inspect network requests',
    'check console errors',
    'experience.ninetailed.co',
  ],
  argumentHint: '[question or topic]',
  system: SKILL_SYSTEM,
  allowedTools: [
    ...CONTENTFUL_READ_TOOLS.flatMap((tool) => CONTENTFUL_MCP_SERVERS.map((server) => `${server}__${tool}`)),
    ...BROWSER_INSPECTION_TOOLS.flatMap((tool) => CHROME_DEVTOOLS_SERVERS.map((server) => `${server}__${tool}`)),
    'mcp__plugin_contentful_contentful-personalization__*',
  ],
  license: 'MIT',
  entry: 'classify',

  package: {
    name: '@contentful/skill-contentful-personalization',
    description:
      'Unified Contentful personalization skill for new setup, existing-integration extensions, diagnostics, and reference documentation',
    license: 'MIT',
    homepage: 'https://github.com/contentful/skills/tree/main/src/skills/contentful-personalization',
    repository: {
      type: 'git',
      url: 'https://github.com/contentful/skills',
      directory: 'src/skills/contentful-personalization',
    },
    files: ['SKILL.md', 'scripts/**', 'bin/**', 'references/**'],
  },
})
  .step('classify', {
    prompt: prompt`
      Classify the user's request into one of the categories below.
      Read only the user's message — do NOT explore files, ask questions, or take any action.
      Your only job is to pick the right category and set your confidence level.

      ## Categories

      🚀 **onboard** — Implement personalization project-wide, or set it up when the current state
      is not explicitly established as working
      "Implement personalization", "set up personalization", "enable personalization",
      "install the SDK", "am I ready?", "get started"

      🌐 **live-debug** — Browser/runtime verification for a live page
      "Check this URL", "debug this live page", "inspect network requests", "check the console"

      🩺 **doctor** — Broken or misconfigured setup
      "Not working", "broken", "debug", "check my setup", "fix my personalization"

      🛠️ **extend-existing** — Make a scoped change to an explicitly existing, working integration
      "Using our existing OptimizationRoot, personalize this component",
      "add an A/B test to our current setup", "wire analytics into the installed SDK"

      Never infer a working setup from verbs such as "implement", "build", "add", or
      "personalize". Choose **extend-existing** only when the user's message itself establishes
      that personalization is already installed and working. If setup state is unstated, a
      project-wide implementation request is **onboard**.

      📖 **reference** — Look something up
      "How does X work?", "show me a pattern", "what's the API for Y?"
      If you can identify the specific topic, set the \`topic\` field.

      If the user includes a live URL for browser inspection, set the \`requestedUrl\` field.

      Set \`setupContext\` from the user's message only:
      - \`explicit-working\` — the user clearly states an existing integration works
      - \`explicit-broken\` — the user clearly describes an existing broken integration
      - \`not-established\` — setup state is absent or only implied

      Set \`userQuery\` to the user's request in their own words — a concise restatement of what
      they asked for. This is threaded into the downstream setup, analysis, and diagnostic steps,
      so preserve the concrete details (component names, framework hints, the specific task). Use
      an empty string only when there is genuinely no request to carry.

      Set \`readinessOnly\` to true ONLY when the user is asking whether their project is *ready*
      for personalization — a pre-check or prerequisite question ("am I ready?", "can my project
      support this?", "what do I need before I start?") — and is NOT asking you to actually set it
      up. Leave it false for any request to implement, install, or enable personalization.

      If the request is otherwise ambiguous, set intent to "unclear" and confidence below 0.6.
    `,
    response: type({
      intent: "'onboard' | 'live-debug' | 'doctor' | 'extend-existing' | 'reference' | 'unclear'",
      setupContext: "'explicit-working' | 'explicit-broken' | 'not-established'",
      confidence: 'number',
      'requestedUrl?': 'string',
      'topic?': 'string',
      'userQuery?': 'string',
      'readinessOnly?': 'boolean',
      reasoning: 'string',
    }),
    next: ({ response }) => {
      const intent = resolveInitialIntent(response.intent, response.setupContext);
      if (response.intent === 'extend-existing' && intent === 'onboard') return 'subskill:onboard';
      if (response.confidence < 0.6 || response.intent === 'unclear') return 'gather-context';
      if (intent === 'live-debug') return 'subskill:live-debug';
      if (intent === 'reference' && response.topic) return `topic:${response.topic}`;
      if (intent === 'reference') return 'pick-topic';
      return `subskill:${intent}`;
    },
  })

  .step('gather-context', {
    prompt: prompt`
      You were not confident enough to classify the user's request.
      Silently explore the project to gather evidence — do NOT ask the user anything.

      Investigate these signals:

      1. **package.json** — Is @ninetailed/experience.js or @contentful/optimization installed?
      2. **Provider** — Search for NinetailedProvider or OptimizationProvider in source files.
      3. **Project structure** — What framework? (Next.js app/ vs pages/, Gatsby, Remix)

      ## Decision logic

      - SDK **not installed** → likely **onboard**
      - User explicitly asks to inspect a live URL, browser traffic, console, or runtime requests
        → **live-debug**
      - SDK **installed** but provider missing or broken config → likely **doctor**
      - SDK **installed** and working (provider present, components wired) and the request is a
        scoped change to that integration → likely **extend-existing**
      - User asking conceptual/reference questions → likely **reference**

      Base your classification on what you find in the code. If evidence is still thin,
      make your best guess — do NOT default to asking the user. Every request fits
      one of these five categories.

      If the user included a live URL for browser inspection, set the \`requestedUrl\` field.
      Set \`userQuery\` to the user's request in their own words so the downstream setup, analysis,
      and diagnostic steps keep the concrete details (component names, framework hints, the task).
    `,
    response: type({
      intent: "'onboard' | 'live-debug' | 'doctor' | 'extend-existing' | 'reference'",
      'requestedUrl?': 'string',
      'topic?': 'string',
      'userQuery?': 'string',
      reasoning: 'string',
    }),
    next: ({ response }) => {
      if (response.intent === 'live-debug') return 'subskill:live-debug';
      if (response.intent === 'reference' && response.topic) return `topic:${response.topic}`;
      if (response.intent === 'reference') return 'pick-topic';
      return `subskill:${response.intent}`;
    },
  })

  .step('pick-topic', {
    prompt: [
      prompt`
        The user wants to look something up about Contentful personalization.
        Ask them what they'd like to know, then match their answer to the closest
        topic key from the list below. Return the exact key string.

        If their answer is ambiguous, pick the closest match — do not ask follow-up questions.

        ## 📖 Available Topics

        | Key | Description |
        |-----|-------------|
        | how-personalization-works | Core concepts, content model, rendering flow |
        | sdk-selection | @contentful/optimization default vs maintenance of existing legacy deployments |
        | provider-patterns | Provider placement, Pages/App Router, hydration |
        | middleware-patterns | Preflight, cookies, edge personalization |
        | component-patterns | ContentTypeMap, BlockRenderer, component isolation |
        | rendering-pipeline | Data fetching, include depth, merge tags |
        | environment-variables | Variable names, runtime matrix, common mistakes |
        | analytics-and-preview | Insights plugin, event tracking, preview mode |
        | common-errors | Failure modes and fixes |
        | ssr-guide | Server-side patterns and anti-patterns |
        | sdk-legacy-guide | @ninetailed/experience.js reference for existing deployments |
        | optimization-overview | Choose the recommended @contentful/optimization runtime and package |
        | optimization-react-web | React Web provider, hooks, entries, and router tracking |
        | optimization-nextjs-app-router | Next.js App Router factory, proxy, server rendering, and browser takeover |
        | optimization-nextjs-pages-router | Next.js Pages Router factories and getServerSideProps handoff |
        | optimization-web | Imperative browser SDK and Web Components |
        | optimization-node | Stateless Node request integration |
        | optimization-react-native | React Native providers, screens, entries, and interactions |
        | sdk-next-guide | Backward-compatible alias for the Optimization runtime chooser |
        | contentful-integration-guide | Content types, ExperienceMapper, publishing |
        | implementation-examples | Real implementation patterns and code |
      `,
      act.askUser({
        type: 'open',
        question: 'What would you like to know about Contentful personalization?',
      }),
    ],
    response: type({ choice: 'string' }),
    next: ({ response }) => `topic:${response.choice}`,
  })

  // --- Topics ---

  .topic('how-personalization-works', {
    label: 'Core concepts: content model, rendering flow, and how personalization works',
    content: ({ refs }) => refs.load('how-personalization-works.md'),
  })
  .topic('sdk-selection', {
    label: 'SDK decision framework: Optimization default vs legacy deployment maintenance',
    content: ({ refs }) => refs.load('sdk-selection.md'),
  })
  .topic('provider-patterns', {
    label: 'Provider placement patterns for Pages Router, App Router, and both SDKs',
    content: ({ refs }) => refs.load('provider-patterns.md'),
  })
  .topic('middleware-patterns', {
    label: 'Middleware and SSR/edge patterns: preflight, cookies, matcher config',
    content: ({ refs }) => refs.load('middleware-patterns.md'),
  })
  .topic('component-patterns', {
    label: 'Component architecture patterns: ContentTypeMap, BlockRenderer, isolation',
    content: ({ refs }) => refs.load('component-patterns.md'),
  })
  .topic('rendering-pipeline', {
    label: 'Rendering pipeline: Contentful client setup, include depth, component mapper',
    content: ({ refs }) => refs.load('rendering-pipeline.md'),
  })
  .topic('environment-variables', {
    label: 'Environment variables: names, runtime matrix, framework prefixes',
    content: ({ refs }) => refs.load('env-var-spec.md'),
  })
  .topic('analytics-and-preview', {
    label: 'Analytics plugins (Insights, GTM, Segment) and preview configuration',
    content: ({ refs }) => refs.load('analytics-and-preview.md'),
  })
  .topic('common-errors', {
    label: 'Common failure modes with root causes and fixes',
    content: ({ refs }) => refs.load('common-errors.md'),
  })
  .topic('ssr-guide', {
    label: 'SSR and edge-side personalization: patterns, anti-patterns, troubleshooting',
    content: ({ refs }) => refs.load('ssr-guide.md'),
  })
  .topic('sdk-legacy-guide', {
    label: '@ninetailed/experience.js reference for debugging or extending existing deployments',
    content: ({ refs }) => refs.load('sdk-legacy-guide.md'),
  })
  .topic('sdk-next-guide', {
    label: '@contentful/optimization SDK runtime chooser',
    content: ({ refs }) => refs.load('optimization-overview.md'),
  })
  .topic('optimization-overview', {
    label: '@contentful/optimization runtime and package chooser',
    content: ({ refs }) => refs.load('optimization-overview.md'),
  })
  .topic('optimization-react-web', {
    label: '@contentful/optimization React Web provider, hooks, entries, and routing',
    content: ({ refs }) => `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-react-web.md')}`,
  })
  .topic('optimization-nextjs-app-router', {
    label: '@contentful/optimization Next.js App Router integration',
    content: ({ refs }) =>
      `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-nextjs-app-router.md')}`,
  })
  .topic('optimization-nextjs-pages-router', {
    label: '@contentful/optimization Next.js Pages Router integration',
    content: ({ refs }) =>
      `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-nextjs-pages-router.md')}`,
  })
  .topic('optimization-web', {
    label: '@contentful/optimization imperative browser and Web Components integration',
    content: ({ refs }) => `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-web.md')}`,
  })
  .topic('optimization-node', {
    label: '@contentful/optimization stateless Node request integration',
    content: ({ refs }) => `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-node.md')}`,
  })
  .topic('optimization-react-native', {
    label: '@contentful/optimization React Native integration',
    content: ({ refs }) => `${refs.load('optimization-shared.md')}\n\n${refs.load('optimization-react-native.md')}`,
  })
  .topic('contentful-integration-guide', {
    label: 'Contentful CMS integration: content types, ExperienceMapper, publishing workflow',
    content: ({ refs }) => refs.load('contentful-integration-guide.md'),
  })
  .topic('implementation-examples', {
    label: 'Real code examples: providers, BlockRenderer, Experience component patterns',
    content: ({ refs }) => refs.load('implementation-examples.md'),
  })
  .topic('source-and-build', {
    label: 'Where the generated bundle comes from and how CI verifies it matches source',
    content: ({ refs }) => refs.load('source-and-build.md'),
  })

  // --- Sub-skills ---

  .subskill('onboard', onboardSkill, {
    params: (output) => {
      const routing = output as { userQuery?: string; readinessOnly?: boolean };
      return {
        userQuery: routing?.userQuery ?? '',
        readinessOnly: routing?.readinessOnly ?? false,
      };
    },
  })
  .subskill('live-debug', liveDebugSkill, {
    params: (output) => ({
      requestedUrl: (output as { requestedUrl?: string })?.requestedUrl,
    }),
  })
  .subskill('doctor', doctorSkill, {
    params: (output) => ({
      userQuery: (output as { userQuery?: string })?.userQuery ?? '',
    }),
  })
  .subskill('extend-existing', extendExistingSkill, {
    params: (output) => ({
      userQuery: (output as { userQuery?: string })?.userQuery ?? '',
    }),
  })

  .build();
