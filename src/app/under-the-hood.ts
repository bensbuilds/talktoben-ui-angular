import { NgTemplateOutlet } from '@angular/common';
import { Component, Input } from '@angular/core';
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

type TechGroup = { title: string; items: string[] };
type SourceRepo = { label: string; repo: GithubRepo };
type BuildPractice = { title: string; icon: PracticeIcon; paragraphs: string[] };

function githubRepo(name: string): GithubRepo {
  return { name, href: `${GITHUB_ORG}/${name}` };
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
  readonly activeFrontend = ACTIVE_FRONTEND;
  readonly col = COL;
  readonly stroke = STROKE;

  readonly techGroups: TechGroup[] = [
    { title: 'Frontend', items: ['Next.js', 'React 19', 'Angular', 'TypeScript'] },
    { title: 'Backend & APIs', items: ['Go', 'Python', 'FastAPI', 'OpenAPI', 'REST', 'SSE'] },
    { title: 'AI & Knowledge', items: ['OpenAI', 'Prompt Grounding', 'Markdown', 'JSON'] },
    {
      title: 'Cloud & Infrastructure',
      items: [
        'AWS',
        'Terraform',
        'ECS Express Mode',
        'ECR',
        'S3',
        'Docker',
        'CloudFront',
        'Route 53',
        'ACM',
        'Secrets Manager',
      ],
    },
    {
      title: 'Testing & Quality',
      items: [
        'Vitest',
        'Playwright',
        'pytest',
        'Go Testing',
        'Schemathesis',
        'Ruff',
        'ESLint',
        'Biome',
        'Prettier',
      ],
    },
    {
      title: 'Development & CI/CD',
      items: ['Cursor', 'Skills Files', 'GitHub', 'GitHub Actions', 'pnpm', 'uv'],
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
}
