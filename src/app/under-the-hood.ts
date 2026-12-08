import { NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, Input } from '@angular/core';
import type { ApiBackend } from './api-backend';
import {
  hrefForBackend,
  hrefForNextTwin,
  hrefWithHashAndUpdates,
  openDevtoolsPanel,
} from './devtools';
import { withExperienceParams } from './experience-url';
import { normalizeAudienceId } from './profile';
import type { Theme } from './theme';

const HOOD_HASH = 'under-the-hood';
const GITHUB_ORG = 'https://github.com/bensbuilds';
const COL = { left: 50, right: 150 } as const;
const STROKE = { muted: 1, active: 2 } as const;

/** This host’s frontend twin — Next would set `"next"` on its site. */
const ACTIVE_FRONTEND: 'next' | 'angular' = 'angular';

type GithubRepo = { name: string; href: string };
type DiagramLogo = 'next' | 'angular' | 'go' | 'python' | 'openai' | 'aws';
type PracticeIcon = 'layers' | 'sparkles' | 'shield' | 'workflow';

type DiagramCardModel = {
  title: string;
  subtitle: string;
  logo: DiagramLogo;
  active: boolean;
  href?: string;
  switchLabel?: string;
  repo?: GithubRepo;
  why: string;
};

type TechItem = { label: string; summary: string };
type TechGroup = { title: string; items: TechItem[] };
type SourceRepo = { label: string; repo: GithubRepo };
type BuildPractice = { title: string; icon: PracticeIcon; paragraphs: string[] };

function githubRepo(name: string): GithubRepo {
  return { name, href: `${GITHUB_ORG}/${name}` };
}

function tech(label: string, summary: string): TechItem {
  return { label, summary };
}

const UI_REPO = githubRepo('talktoben.ai');
const ANGULAR_REPO = githubRepo('talktoben-ui-angular');
const OPENAPI_REPO = githubRepo('talktoben-openapi');
const INFRA_REPO = githubRepo('talktoben-infra');
const API_REPOS: Record<ApiBackend, GithubRepo> = {
  go: githubRepo('talktoben-api-go'),
  python: githubRepo('talktoben-api-python'),
};

function frontendLabel(frontend: 'next' | 'angular'): string {
  return frontend === 'next' ? 'Next.js' : 'Angular';
}

function backendLabel(backend: ApiBackend): string {
  return backend === 'go' ? 'Go' : 'Python';
}

/**
 * Architecture overview rendered below the full-page chat (omitted in `/embed`).
 * Keeps visitor copy and diagram behavior aligned with the Next.js Under the Hood section.
 */
@Component({
  selector: 'app-under-the-hood',
  imports: [NgTemplateOutlet],
  templateUrl: './under-the-hood.html',
})
export class UnderTheHood {
  @Input({ required: true }) apiBackend!: ApiBackend;
  /** Live page theme from ChatPage so whoisben.dev links stay in sync with the toggle. */
  @Input() theme: Theme = 'dark';

  readonly openApiRepo = OPENAPI_REPO;
  readonly apiReferenceUrl = 'https://docs.talktoben.ai';
  readonly activeFrontend = ACTIVE_FRONTEND;
  readonly col = COL;
  readonly stroke = STROKE;

  /** Label of the Technology Overview chip whose explanation is open, if any. */
  openTechLabel: string | null = null;

  /** When true, the open tip stays until Escape, outside click, or a second toggle. */
  private stickyTech = false;

  private techCloseTimer: ReturnType<typeof setTimeout> | null = null;

  readonly techGroups: TechGroup[] = [
    {
      title: 'Frontend',
      items: [
        tech(
          'Next.js',
          'Default chat UI at talktoben.ai — React Server Components plus the client transcript.',
        ),
        tech(
          'React 19',
          'UI library for the Next.js frontend, including the streaming chat surface.',
        ),
        tech(
          'Angular',
          'Twin chat UI at angular.talktoben.ai, kept in visitor UX parity with Next.',
        ),
        tech(
          'TypeScript',
          'Shared language across both frontends and the generated OpenAPI client types.',
        ),
      ],
    },
    {
      title: 'Backend & APIs',
      items: [
        tech('Go', 'Reference HTTP API for profile, chat SSE, and Ask Ben.'),
        tech('Python', 'Twin API that implements the same OpenAPI contract as the Go service.'),
        tech('FastAPI', 'Framework behind the Python API twin.'),
        tech('OpenAPI', 'Shared contract that keeps Go, Python, and both UIs aligned.'),
        tech('REST', 'Profile and Ask Ben use ordinary JSON HTTP endpoints.'),
        tech('SSE', 'Chat streams assistant tokens to the browser over Server-Sent Events.'),
      ],
    },
    {
      title: 'AI & Knowledge',
      items: [
        tech('OpenAI', "Generates grounded replies from Ben's private knowledge store."),
        tech(
          'Prompt Grounding',
          'Injects profile and knowledge into prompts so answers stay on-brand.',
        ),
        tech(
          'Markdown',
          'Knowledge files and assistant replies are authored and rendered as Markdown.',
        ),
        tech('JSON', 'Profile payloads, audience overlays, and API request/response bodies.'),
      ],
    },
    {
      title: 'Cloud & Infrastructure',
      items: [
        tech(
          'AWS',
          'Hosts compute, storage, CDN, DNS, certificates, and secrets for the live stack.',
        ),
        tech('Terraform', 'Provisions long-lived AWS resources in talktoben-infra.'),
        tech('ECS Express Mode', 'Runs the Next.js UI and both API containers.'),
        tech('ECR', 'Stores Docker images for UI and API deploys.'),
        tech('S3', 'Holds private knowledge content the APIs reload on revision.'),
        tech('Docker', 'Packages the Next UI and API services for ECS.'),
        tech('CloudFront', 'CDN for the Angular static site and custom-domain edge delivery.'),
        tech('Route 53', 'DNS for talktoben.ai and related hosts.'),
        tech('ACM', 'TLS certificates for HTTPS on the custom domains.'),
        tech('Secrets Manager', 'Holds runtime secrets such as the OpenAI API key.'),
      ],
    },
    {
      title: 'Testing & Quality',
      items: [
        tech('Vitest', 'Unit and coverage tests for the Next.js UI helpers and components.'),
        tech('Playwright', 'Cross-frontend browser tests for layout, appearance, and chat.'),
        tech('pytest', 'Python API test suite with coverage gates.'),
        tech('Go Testing', 'Go API unit and integration tests with coverage gates.'),
        tech('Schemathesis', 'Property-based checks against the shared OpenAPI contract.'),
        tech('Ruff', 'Lint and format the Python API.'),
        tech('ESLint', 'Lint the Next.js UI.'),
        tech('Biome', 'Format the Next.js UI (and related static checks).'),
        tech('Prettier', 'Format the Angular UI.'),
      ],
    },
    {
      title: 'Development & CI/CD',
      items: [
        tech('Cursor', 'AI coding partner used to explore, write, refactor, and ship the stack.'),
        tech(
          'Skills Files',
          'Repo-specific agent guidance for conventions, privacy, and quality bars.',
        ),
        tech('GitHub', 'Source control for the public TalkToBen portfolio repos.'),
        tech('GitHub Actions', 'CI, image builds, and deploy pipelines on merge to main.'),
        tech('pnpm', 'Package manager for the Next.js and Angular UIs.'),
        tech('uv', 'Python tooling and dependency management for the FastAPI twin.'),
      ],
    },
  ];

  readonly buildPractices: BuildPractice[] = [
    {
      title: 'Learning by building',
      icon: 'layers',
      paragraphs: [
        'Why build another throwaway demo every time I want to learn a new language or framework?',
        "I'd rather build the same real application in different ways, compare the tradeoffs, and learn what each technology brings to the table.",
        'Same Ben. Different stacks. Occasionally different opinions about which one I like better.',
      ],
    },
    {
      title: 'AI-assisted development',
      icon: 'sparkles',
      paragraphs: [
        'Cursor is my coding partner. I use it to explore ideas, write code, refactor, generate tests, and work through architectural decisions.',
        'Repository-specific skills files help establish consistent conventions, testing expectations, and architectural boundaries across projects.',
        'AI helps me move faster. Understanding the code and making the engineering decisions are still my responsibility.',
        "And yes, I'm using AI to help build an AI version of myself. Very meta.",
      ],
    },
    {
      title: 'Trust, but verify',
      icon: 'shield',
      paragraphs: [
        'I like AI-assisted coding. I also like knowing the code actually works.',
        'Automated tests, browser testing, accessibility checks, code quality tools, and OpenAPI contract validation help keep the different implementations reliable and compatible.',
        'AI can write code. Tests keep it honest.',
      ],
    },
    {
      title: 'Automate the boring stuff',
      icon: 'workflow',
      paragraphs: [
        'GitHub Actions handles continuous integration, testing, builds, and deployments.',
        'The Next.js frontend and both backend APIs deploy independently on AWS ECS Express Mode. Angular gets its own static CloudFront deployment, while knowledge updates follow a separate publishing pipeline.',
        'Terraform defines the long-lived AWS resources, and GitHub Actions still ships the images and knowledge.',
        'Even my digital twin has a CI/CD pipeline.',
        'Apparently, neither of us gets to skip the tests.',
      ],
    },
  ];

  readonly sourceRepos: SourceRepo[] = [
    { label: 'Next.js Frontend', repo: UI_REPO },
    { label: 'Angular Frontend', repo: ANGULAR_REPO },
    { label: 'Go Backend', repo: API_REPOS.go },
    { label: 'Python / FastAPI Backend', repo: API_REPOS.python },
    { label: 'Shared OpenAPI Contract', repo: OPENAPI_REPO },
    { label: 'AWS Infrastructure', repo: INFRA_REPO },
  ];

  get pythonBackend(): boolean {
    return this.apiBackend === 'python';
  }

  get feX(): number {
    return ACTIVE_FRONTEND === 'next' ? COL.left : COL.right;
  }

  get beX(): number {
    return this.apiBackend === 'go' ? COL.left : COL.right;
  }

  get crossActive(): boolean {
    return this.feX !== this.beX;
  }

  get idleFeX(): number {
    return this.feX === COL.left ? COL.right : COL.left;
  }

  get idleBeX(): number {
    return this.beX === COL.left ? COL.right : COL.left;
  }

  get leftRailActive(): boolean {
    return this.feX === COL.left;
  }

  get rightRailActive(): boolean {
    return this.feX === COL.right;
  }

  get activeStackLabel(): string {
    return `Active stack: ${frontendLabel(ACTIVE_FRONTEND)} → ${backendLabel(this.apiBackend)}`;
  }

  get frontendCards(): DiagramCardModel[] {
    const pageHref = window.location.href;
    const pageHrefForBackend = new URL(hrefForBackend(pageHref, this.apiBackend), pageHref).href;
    return [
      {
        title: 'Next.js',
        subtitle: 'React 19 · TypeScript',
        logo: 'next',
        active: ACTIVE_FRONTEND === 'next',
        href: hrefForNextTwin(pageHrefForBackend),
        switchLabel: 'Open Next.js frontend',
        repo: UI_REPO,
        why: 'My first serious dive into modern React. What better way to learn than to build an AI version of myself?',
      },
      {
        title: 'Angular',
        subtitle: 'TypeScript',
        logo: 'angular',
        active: ACTIVE_FRONTEND === 'angular',
        href: hrefWithHashAndUpdates(pageHref, HOOD_HASH),
        switchLabel: 'Stay on Angular frontend',
        repo: ANGULAR_REPO,
        why: 'I wanted to see how a different frontend framework approaches the same problems. Same product, different perspective.',
      },
    ];
  }

  get backendCards(): DiagramCardModel[] {
    const hoodPageHref = new URL(
      hrefWithHashAndUpdates(window.location.href, HOOD_HASH),
      window.location.href,
    ).href;
    return [
      {
        title: 'Go',
        subtitle: 'HTTP API',
        logo: 'go',
        active: !this.pythonBackend,
        href: hrefForBackend(hoodPageHref, 'go'),
        switchLabel: 'Switch to Go backend',
        repo: API_REPOS.go,
        why: 'Coming from C#/.NET, I wanted to explore a different approach to backend development, particularly simplicity and concurrency.',
      },
      {
        title: 'Python',
        subtitle: 'FastAPI',
        logo: 'python',
        active: this.pythonBackend,
        href: hrefForBackend(hoodPageHref, 'python'),
        switchLabel: 'Switch to Python backend',
        repo: API_REPOS.python,
        why: "A natural opportunity to explore Python's AI ecosystem and see how FastAPI compares to other backend frameworks.",
      },
    ];
  }

  get aiCards(): DiagramCardModel[] {
    return [
      {
        title: 'OpenAI',
        subtitle: 'Response generation',
        logo: 'openai',
        active: false,
        why: "The conversational part of my digital twin. It's given approved information about me, not permission to invent a more impressive résumé.",
      },
      {
        title: 'Amazon S3',
        subtitle: 'Knowledge loading · API memory',
        logo: 'aws',
        active: false,
        why: 'Private Markdown and profile JSON sync into S3, then load into API memory on a content revision — not fetched per chat turn. Sometimes a few files are all you need.',
      },
    ];
  }

  get whoisbenHref(): string {
    return withExperienceParams('https://whoisben.dev', {
      theme: this.theme,
      audienceId: normalizeAudienceId(new URLSearchParams(window.location.search).get('for')),
      backend: this.apiBackend,
      frontend: ACTIVE_FRONTEND,
    });
  }

  openDeveloperTools(): void {
    openDevtoolsPanel();
  }

  techTipId(label: string): string {
    return `hood-tech-tip-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  }

  showTech(label: string): void {
    this.clearTechCloseTimer();
    this.openTechLabel = label;
  }

  hideTechSoon(): void {
    if (this.stickyTech) {
      return;
    }
    this.clearTechCloseTimer();
    this.techCloseTimer = setTimeout(() => {
      // Re-check sticky in case a click made the tip sticky during the delay.
      if (this.stickyTech) {
        this.techCloseTimer = null;
        return;
      }
      this.openTechLabel = null;
      this.techCloseTimer = null;
    }, 100);
  }

  toggleTech(label: string): void {
    this.clearTechCloseTimer();
    if (this.stickyTech && this.openTechLabel === label) {
      this.stickyTech = false;
      this.openTechLabel = null;
      return;
    }
    this.openTechLabel = label;
    this.stickyTech = true;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.clearTechCloseTimer();
    this.stickyTech = false;
    this.openTechLabel = null;
  }

  @HostListener('document:pointerdown', ['$event'])
  onDocumentPointerDown(event: Event): void {
    if (!this.stickyTech || this.openTechLabel == null) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (target.closest('.hood-tech-item')) {
      return;
    }
    this.stickyTech = false;
    this.openTechLabel = null;
  }

  private clearTechCloseTimer(): void {
    if (this.techCloseTimer != null) {
      clearTimeout(this.techCloseTimer);
      this.techCloseTimer = null;
    }
  }
}
