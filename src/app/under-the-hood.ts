// Architecture section under the chat.

import { NgTemplateOutlet } from '@angular/common';
import { Component, HostListener, Input } from '@angular/core';
import type { ApiBackend } from './api-backend';
import {
  hrefForBackend,
  hrefForNextTwin,
  hrefWithHashAndUpdates,
  openDevtoolsPanel,
} from './devtools';
import { embedPath, withExperienceParams } from './experience-url';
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

/**
 * Horizontal column for a frontend box.
 * Next.js sits on the left; Angular sits on the right.
 */
export function columnForFrontend(frontend: 'next' | 'angular'): number {
  return frontend === 'next' ? COL.left : COL.right;
}

/** The column opposite `column`, so an idle box sits across from the active one. */
export function oppositeColumn(column: number): number {
  return column === COL.left ? COL.right : COL.left;
}

/** True when `column` is the left diagram column. */
export function columnIsLeft(column: number): boolean {
  return column === COL.left;
}

/** True when `column` is the right diagram column. */
export function columnIsRight(column: number): boolean {
  return column === COL.right;
}

/** Display name for a frontend box in the diagram. */
export function frontendLabel(frontend: 'next' | 'angular'): string {
  return frontend === 'next' ? 'Next.js' : 'Angular';
}

/** Whether this Angular build is showing `frontend` as the active twin. */
export function frontendIsActive(frontend: 'next' | 'angular'): boolean {
  return frontend === ACTIVE_FRONTEND;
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
        "I built the TalkToBen chat interface in Next.js and Angular and implemented its API in Go and Python. The project gave me hands-on experience with languages and frameworks I'd used less, along with new tools for testing, deployment, and infrastructure.",
      ],
    },
    {
      title: 'AI-assisted development',
      icon: 'sparkles',
      paragraphs: [
        'I direct the implementation in Cursor, which generates and revises the code and tests. I used Cursor with the GitHub CLI to open pull requests and set up GitHub Actions workflows, and with the AWS CLI to provision and configure the infrastructure. Repository-specific skills files guide Cursor on coding conventions, testing expectations, and architectural boundaries. I make the design decisions and review the changes.',
      ],
    },
    {
      title: 'Testing and verification',
      icon: 'shield',
      paragraphs: [
        'I use unit and integration tests to check behavior, with coverage gates on both APIs. Schemathesis checks both APIs against the shared OpenAPI contract, and Playwright checks layout and chat behavior across both frontends. I also run accessibility checks on the chat interface.',
      ],
    },
    {
      title: 'Build and deployment automation',
      icon: 'workflow',
      paragraphs: [
        "I use Terraform to define long-lived AWS resources and GitHub Actions to run tests, build the apps, and deploy each implementation independently. The Next.js frontend and both APIs run in containers on AWS ECS Express Mode, while CloudFront serves the Angular frontend as a static site. A separate pipeline publishes knowledge updates to S3, so I can update the chat's source material without redeploying the app.",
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
    return columnForFrontend(ACTIVE_FRONTEND);
  }

  get beX(): number {
    return this.apiBackend === 'go' ? COL.left : COL.right;
  }

  get crossActive(): boolean {
    return this.feX !== this.beX;
  }

  get idleFeX(): number {
    return oppositeColumn(this.feX);
  }

  get idleBeX(): number {
    return oppositeColumn(this.beX);
  }

  get leftRailActive(): boolean {
    return columnIsLeft(this.feX);
  }

  get rightRailActive(): boolean {
    return columnIsRight(this.feX);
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
        active: frontendIsActive('next'),
        href: hrefForNextTwin(pageHrefForBackend),
        switchLabel: 'Open Next.js frontend',
        repo: UI_REPO,
        why: 'My first serious dive into modern React. What better way to learn than to build an AI version of myself?',
      },
      {
        title: 'Angular',
        subtitle: 'TypeScript',
        logo: 'angular',
        active: frontendIsActive('angular'),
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

  /** Embed route with the audience, backend, and theme query keys from this page. */
  get embedHref(): string {
    return embedPath(window.location.search);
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
      // A click pins the tip and clears this timer, so a firing timer is still a hover.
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
