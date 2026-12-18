// Architecture section under the chat.

import { NgTemplateOutlet } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  inject,
  Input,
  NgZone,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import type { ApiBackend } from './api-backend';
import { ClampTechTip } from './clamp-tech-tip';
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

/** This host’s frontend twin — Next would set `"next"` on its site. */
const ACTIVE_FRONTEND: 'next' | 'angular' = 'angular';

/** Length of every short vertical leg, matching the Next diagram. */
const ROUTE_LEG = 26;
/** Junction ring radius. The stem grows by this so the line meets the ring at the same length as the other legs. */
const ROUTE_RING = 4;
/** Arrowhead height. The stroke stops at the base so the tip ends the leg. */
const ROUTE_ARROW = 7;
/** Diagram grid gap (`gap-2` / 0.5rem). */
const COLUMN_GAP = 8;
/** How far a corner eases off the sharp turn. Small next to the 26px legs. */
const ROUTE_CORNER = 6;
/** Gap between Python's dashed drop and the start of the timing label. */
const PYTHON_LABEL_GAP = 12;
/** Keep the timing label this far inside the route box. */
const PYTHON_LABEL_EDGE = 8;
/** Rendered width of "Startup load · Background refresh" at 0.65rem. */
const PYTHON_LABEL_WIDTH = 160;
/** Widest line of the wrapped label ("Background refresh") at 0.65rem. */
const PYTHON_LABEL_WRAP_WIDTH = 96;
/** Keep Python's drop at least this far inside the right-hand card. */
const PYTHON_CARD_INSET = 12;

function columnX(width: number, onLeft: boolean): number {
  const span = (width - COLUMN_GAP) / 4;
  return onLeft ? span : width - span;
}

/**
 * Desktop routes from the active backend to OpenAI (solid) and S3 (dashed).
 * For Go, `s3X` is the right column center. For Python the stem and the S3 drop share that x.
 */
function knowledgeRoutePoints(
  leftX: number,
  rightX: number,
  s3X: number,
  top: number,
  leg: number,
  backendOnLeft: boolean,
): { solid: string; dashed: string; jointY: number; tipY: number } {
  const jointY = top + leg + ROUTE_RING;
  const tipY = jointY + leg;
  const base = tipY - ROUTE_ARROW;
  const solid = backendOnLeft
    ? `${leftX},${top} ${leftX},${base}`
    : `${s3X},${top} ${s3X},${jointY} ${leftX},${jointY} ${leftX},${base}`;
  const dashed = backendOnLeft
    ? `${leftX},${jointY} ${rightX},${jointY} ${rightX},${base}`
    : `${s3X},${jointY} ${s3X},${base}`;
  return { solid, dashed, jointY, tipY };
}

/** Python's timing label stays on one line when that line fits in the route. */
function pythonLabelFitsOnOneLine(width: number, rightX: number): boolean {
  return rightX + PYTHON_LABEL_GAP + PYTHON_LABEL_WIDTH <= width - PYTHON_LABEL_EDGE;
}

/**
 * X of Python's straight drop into S3.
 * Uses the column center when the timing label fits beside it, and steps left only as far as the label needs.
 * On a row too narrow for one line, the drop stays on the card and the label wraps.
 */
function pythonDropX(width: number, columnCenter: number): number {
  const minX = (width + COLUMN_GAP) / 2 + PYTHON_CARD_INSET;
  // One pixel of slack, so device-pixel snapping cannot push the label past the edge.
  const roomFor = (labelWidth: number) =>
    width - PYTHON_LABEL_EDGE - PYTHON_LABEL_GAP - labelWidth - 1;
  const oneLineX = roomFor(PYTHON_LABEL_WIDTH);
  if (oneLineX >= minX) {
    return Math.min(columnCenter, oneLineX);
  }
  return Math.min(columnCenter, Math.max(minX, roomFor(PYTHON_LABEL_WRAP_WIDTH)));
}

/** Next.js draws its route down the left side. This Angular host draws it down the right. */
export function routeOnLeftFor(frontend: 'next' | 'angular'): boolean {
  return frontend === 'next';
}

/** Outer rail x, on the active frontend's side and inside the stroke. */
export function outerRailX(width: number, onLeft: boolean): number {
  return onLeft ? 1 : Math.max(1, width - 1);
}

/** A bit under 2 CSS pixels, in whole device pixels, so every segment paints the same width. */
function deviceStrokeWidth(): { stroke: number; device: number; dpr: number } {
  const dpr = window.devicePixelRatio || 1;
  const device = Math.max(2, Math.round(1.5 * dpr));
  return { stroke: device / dpr, device, dpr };
}

function snapToDevice(origin: number, css: number, dpr: number, deviceStroke: number): number {
  const device = (origin + css) * dpr;
  const aligned = deviceStroke % 2 === 0 ? Math.round(device) : Math.floor(device) + 0.5;
  return Math.round(((aligned - origin * dpr) / dpr) * 1000) / 1000;
}

function routeCoord(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

type CssBox = { left: number; top: number; width: number; height: number };

/** Drawn phone routes, in diagram coordinates. */
export type PhoneDiagramRoutes = {
  stack: string;
  /** Arrowhead polygon. Points left into the active backend. */
  stackArrow: string;
  stackArrowX: number;
  stackArrowTip: number;
  solid: string;
  dashed: string;
  solidArrowX: number;
  solidArrowTip: number;
  dashedArrowX: number;
  dashedArrowTip: number;
  junctionX: number;
  junctionY: number;
  timingX: number;
  timingY: number;
  /** Python drops straight into S3. The timing label sits to the right of that drop. */
  straightS3: boolean;
  /** The straight-drop label fits on one line. */
  timingOneLine: boolean;
};

/** Room for the arrow shaft between the knowledge fork and the AI cards. */
const PHONE_FORK_CLEARANCE = 20;
/** Keep the timing label to the right of the junction ring and clear of the side rail. */
const PHONE_TIMING_INSET = 8;
/** Go's incoming arrow stays in the upper part of the card, above the side exit. */
const PHONE_SIDE_ENTER = 0.3;
/** Python has no side exit, so the incoming arrow meets the vertical middle. */
const PHONE_PYTHON_SIDE_ENTER = 0.5;
/** Rail inset from the diagram's right edge, so the line clears the border. */
const PHONE_RAIL_INSET = 12;
/** Outgoing line meets the card this far above the bottom, clear of the rounded corner. */
const PHONE_CORNER_CLEAR = 20;
/** Phone Python drop sits this far left of the widest label-fit position. */
const PHONE_S3_NUDGE = 24;

/**
 * Phone routes for one measured diagram.
 * The stack rail sits in the right padding. It arrows into the right side of the active backend.
 * Go's arrow stays above that card's side exit. Python's arrow meets the vertical middle.
 * Go's knowledge line leaves that card's lower right side and forks to OpenAI and S3.
 * Python drops straight into S3 from the bottom of the card, as close to center as the label allows.
 * Returns null when the boxes are not laid out yet.
 */
export function phoneDiagramRoutes(
  origin: CssBox,
  gutter: number,
  frontend: CssBox,
  backend: CssBox,
  openai: CssBox,
  s3: CssBox,
  straightIntoS3 = false,
): PhoneDiagramRoutes | null {
  if (
    origin.width < 1 ||
    frontend.height < 1 ||
    backend.height < 1 ||
    openai.height < 1 ||
    s3.height < 1
  ) {
    return null;
  }
  const xAt = (box: CssBox, fraction: number) => box.left - origin.left + box.width * fraction;
  const yAt = (box: CssBox, fraction: number) => box.top - origin.top + box.height * fraction;
  const railX = origin.width - gutter;
  const startX = xAt(frontend, 1);
  const startY = yAt(frontend, 0.5);
  const tipY = yAt(backend, 0);
  const baseY = tipY - ROUTE_ARROW;
  const aiTop = Math.min(yAt(openai, 0), yAt(s3, 0));
  const jointY = aiTop - ROUTE_ARROW - PHONE_FORK_CLEARANCE;
  const beBottom = yAt(backend, 1);
  if (baseY <= startY || jointY <= beBottom) {
    return null;
  }
  const beX = xAt(backend, 0.5);
  const openaiX = xAt(openai, 0.5);
  const s3X = xAt(s3, 0.5);
  const solidBase = yAt(openai, 0) - ROUTE_ARROW;
  const dashedBase = yAt(s3, 0) - ROUTE_ARROW;
  const cardRight = Math.round(xAt(backend, 1));
  const enterFraction = straightIntoS3 ? PHONE_PYTHON_SIDE_ENTER : PHONE_SIDE_ENTER;
  const enterY = Math.round(yAt(backend, enterFraction));
  const leaveY = Math.round(
    Math.min(beBottom - 2, Math.max(enterY + 12, beBottom - PHONE_CORNER_CLEAR)),
  );
  const sideTipX = Math.min(cardRight, railX - ROUTE_ARROW);
  const neckX = sideTipX + ROUTE_ARROW;
  const stack = `${startX},${startY} ${railX},${startY} ${railX},${enterY}${neckX < railX ? ` ${neckX},${enterY}` : ''}`;
  const dropX = straightIntoS3
    ? Math.min(
        s3X,
        Math.max(
          xAt(s3, 0) + PYTHON_CARD_INSET,
          openaiX + ROUTE_LEG,
          pythonDropX(origin.width, s3X) - PHONE_S3_NUDGE,
        ),
      )
    : s3X;
  const solid = straightIntoS3
    ? `${dropX},${beBottom} ${dropX},${jointY} ${openaiX},${jointY} ${openaiX},${solidBase}`
    : `${cardRight},${leaveY} ${railX},${leaveY} ${railX},${jointY} ${beX},${jointY} ${openaiX},${jointY} ${openaiX},${solidBase}`;
  const dashed = straightIntoS3
    ? `${dropX},${jointY} ${dropX},${dashedBase}`
    : `${beX},${jointY} ${s3X},${jointY} ${s3X},${dashedBase}`;
  return {
    stack,
    stackArrow: arrowPointsLeft(sideTipX, enterY),
    stackArrowX: sideTipX,
    stackArrowTip: enterY,
    solid,
    dashed,
    solidArrowX: openaiX,
    solidArrowTip: yAt(openai, 0),
    dashedArrowX: straightIntoS3 ? dropX : s3X,
    dashedArrowTip: yAt(s3, 0),
    junctionX: straightIntoS3 ? dropX : beX,
    junctionY: jointY,
    timingX: straightIntoS3 ? dropX : beX + PHONE_TIMING_INSET,
    timingY: jointY,
    straightS3: straightIntoS3,
    timingOneLine: straightIntoS3 && pythonLabelFitsOnOneLine(origin.width, dropX),
  };
}

function cardBox(diagram: HTMLElement, name: string): CssBox | null {
  const el = diagram.querySelector(`[data-diagram-card="${name}"]`);
  if (!el) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/** True while the diagram is the one-column phone layout. */
export function isPhoneDiagram(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches;
}

/** Measure the phone routes from the cards currently in `diagram`. */
export function readPhoneRoutes(
  diagram: HTMLElement | null,
  narrow: boolean,
  frontend: 'next' | 'angular',
  backend: ApiBackend,
): PhoneDiagramRoutes | null {
  if (!diagram || !narrow) {
    return null;
  }
  const frontendBox = cardBox(diagram, frontend);
  const backendBox = cardBox(diagram, backend);
  const openai = cardBox(diagram, 'openai');
  const s3 = cardBox(diagram, 's3');
  if (!frontendBox || !backendBox || !openai || !s3) {
    return null;
  }
  const rect = diagram.getBoundingClientRect();
  return phoneDiagramRoutes(
    { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    PHONE_RAIL_INSET,
    frontendBox,
    backendBox,
    openai,
    s3,
    backend === 'python',
  );
}

/** Orthogonal route as an SVG path, with a short curve at each corner. */
export function roundedRoutePath(points: string): string {
  const coords = points
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((pair) => {
      const [x, y] = pair.split(',').map(Number);
      return { x, y };
    });
  if (coords.length < 2) {
    return '';
  }
  const parts = [`M ${routeCoord(coords[0].x)} ${routeCoord(coords[0].y)}`];
  for (let index = 1; index < coords.length - 1; index++) {
    const prev = coords[index - 1];
    const curr = coords[index];
    const next = coords[index + 1];
    const inX = curr.x - prev.x;
    const inY = curr.y - prev.y;
    const outX = next.x - curr.x;
    const outY = next.y - curr.y;
    const inLen = Math.hypot(inX, inY);
    const outLen = Math.hypot(outX, outY);
    const radius = Math.min(ROUTE_CORNER, inLen / 2, outLen / 2);
    if (radius < 0.5) {
      parts.push(`L ${routeCoord(curr.x)} ${routeCoord(curr.y)}`);
      continue;
    }
    const startX = curr.x - (inX / inLen) * radius;
    const startY = curr.y - (inY / inLen) * radius;
    const endX = curr.x + (outX / outLen) * radius;
    const endY = curr.y + (outY / outLen) * radius;
    parts.push(
      `L ${routeCoord(startX)} ${routeCoord(startY)} Q ${routeCoord(curr.x)} ${routeCoord(curr.y)} ${routeCoord(endX)} ${routeCoord(endY)}`,
    );
  }
  const last = coords[coords.length - 1];
  parts.push(`L ${routeCoord(last.x)} ${routeCoord(last.y)}`);
  return parts.join(' ');
}

function arrowPoints(x: number, tipY: number): string {
  const base = tipY - ROUTE_ARROW;
  return `${x - 5},${base} ${x + 5},${base} ${x},${tipY}`;
}

/** Arrowhead pointing left, with the tip at `tipX`. */
function arrowPointsLeft(tipX: number, y: number): string {
  const base = tipX + ROUTE_ARROW;
  return `${base},${y - 5} ${base},${y + 5} ${tipX},${y}`;
}

type GithubRepo = { name: string; href: string };
type DiagramLogo = 'next' | 'angular' | 'go' | 'python' | 'openai' | 'aws';
type PracticeIcon = 'layers' | 'sparkles' | 'shield' | 'workflow';

type DiagramCardModel = {
  node: string;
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
  imports: [NgTemplateOutlet, ClampTechTip],
  templateUrl: './under-the-hood.html',
})
export class UnderTheHood implements AfterViewInit, OnDestroy {
  private readonly zone = inject(NgZone);
  private readonly changeDetector = inject(ChangeDetectorRef);

  @ViewChild('diagramRoot') private diagramRoot?: ElementRef<HTMLElement>;
  @ViewChild('routeLines') private routeLines?: ElementRef<HTMLElement>;
  @ViewChild('aiLines') private aiLines?: ElementRef<HTMLElement>;

  @Input({ required: true }) apiBackend!: ApiBackend;
  /** Live page theme from ChatPage so whoisben.dev links stay in sync with the toggle. */
  @Input() theme: Theme = 'dark';

  readonly openApiRepo = OPENAPI_REPO;
  readonly apiReferenceUrl = 'https://docs.talktoben.ai';
  readonly activeFrontend = ACTIVE_FRONTEND;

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
        tech(
          'DynamoDB',
          'Shared per-address counters for chat and Ask Ben. Keys expire; it is not a transcript database.',
        ),
        tech('Docker', 'Packages the Next UI and API services for ECS.'),
        tech('CloudFront', 'CDN for the Angular static site and custom-domain edge delivery.'),
        tech(
          'AWS WAF',
          'Rate-based rules on the API load balancer that blunt request bursts before they reach the apps.',
        ),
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

  /** Active frontend card is the left column on the Next.js host and the right column here. */
  get routeOnLeft(): boolean {
    return routeOnLeftFor(ACTIVE_FRONTEND);
  }

  /** Go is the left backend card. Python is the right one. */
  get backendOnLeft(): boolean {
    return this.apiBackend === 'go';
  }

  /** Pixel size of the active-stack route, measured so one stroke can own every corner. */
  stackWidth = 0;
  stackHeight = 0;
  /** Pixel width of the knowledge route. Its height is the stem plus one leg. */
  aiWidth = 0;
  aiHeight = 0;
  /** Shared stroke width, in CSS pixels, aligned to the screen grid. */
  routeStroke = 2;
  /** Shared length of every short vertical leg, in CSS pixels. */
  routeLeg = ROUTE_LEG;
  /** Phone routes. Null on the wide layout and before the cards are measured. */
  phoneRoute: PhoneDiagramRoutes | null = null;

  private stackOrigin = { left: 0, top: 0 };
  private aiOrigin = { left: 0, top: 0 };
  private routeDpr = 1;
  private routeDeviceStroke = 2;

  private routeObserver?: ResizeObserver;
  private scrollFrame = 0;

  ngAfterViewInit(): void {
    const paint = () => {
      this.measureRoutes();
      this.changeDetector.detectChanges();
    };
    const observe = () => {
      this.routeObserver?.disconnect();
      window.removeEventListener('scroll', this.onRouteScroll, true);
      window.addEventListener('scroll', this.onRouteScroll, true);
      if (typeof ResizeObserver === 'undefined') {
        paint();
        return;
      }
      this.routeObserver = new ResizeObserver(() => {
        this.zone.run(paint);
      });
      if (this.diagramRoot) {
        this.routeObserver.observe(this.diagramRoot.nativeElement);
      }
      if (this.routeLines) {
        this.routeObserver.observe(this.routeLines.nativeElement);
      }
      if (this.aiLines) {
        this.routeObserver.observe(this.aiLines.nativeElement);
      }
      paint();
    };
    observe();
  }

  ngOnDestroy(): void {
    this.routeObserver?.disconnect();
    window.removeEventListener('scroll', this.onRouteScroll, true);
    if (this.scrollFrame) {
      cancelAnimationFrame(this.scrollFrame);
    }
  }

  private onRouteScroll = (): void => {
    if (this.scrollFrame) {
      return;
    }
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      this.zone.run(() => {
        this.measureRoutes();
        this.changeDetector.detectChanges();
      });
    });
  };

  /** One polyline for the active frontend → backend route. Empty until the box is measured. */
  get stackPoints(): string {
    const { stackWidth: width, stackHeight: height } = this;
    if (width === 0 || height === 0) {
      return '';
    }
    const feX = this.snapStackX(columnX(width, this.routeOnLeft));
    const beX = this.snapStackX(columnX(width, this.backendOnLeft));
    const railX = this.snapStackX(outerRailX(width, this.routeOnLeft));
    const top = this.snapStackY(0);
    const legY = top + this.routeLeg;
    const tipY = this.snapStackY(height - 4);
    const turnY = tipY - this.routeLeg;
    if (turnY <= legY) {
      return '';
    }
    return `${feX},${top} ${feX},${legY} ${railX},${legY} ${railX},${turnY} ${beX},${turnY} ${beX},${tipY - ROUTE_ARROW}`;
  }

  get stackArrow(): string {
    if (!this.stackPoints) {
      return '';
    }
    return arrowPoints(
      this.snapStackX(columnX(this.stackWidth, this.backendOnLeft)),
      this.snapStackY(this.stackHeight - 4),
    );
  }

  /** Solid OpenAI route. The active backend is where it starts. */
  get aiSolidPoints(): string {
    return this.knowledgePoints()?.solid ?? '';
  }

  /** Dashed S3 route, same stroke width as the solid route. */
  get aiDashedPoints(): string {
    return this.knowledgePoints()?.dashed ?? '';
  }

  /** Curved SVG path for one measured route. */
  routePath(points: string): string {
    return roundedRoutePath(points);
  }

  /** Arrowhead for one phone route, with the tip at `tipY`. */
  arrowFor(x: number, tipY: number): string {
    return arrowPoints(x, tipY);
  }

  /**
   * Anchor for the timing label. Go centers it on the dashed run.
   * Python anchors it on the dashed drop, and the label sits to the right of that drop.
   */
  get aiTimingAnchor(): { x: number; y: number } | null {
    const points = this.knowledgePoints();
    if (!points) {
      return null;
    }
    return {
      x: this.backendOnLeft ? (points.leftX + points.rightX) / 2 : points.s3X,
      y: points.jointY,
    };
  }

  /** True when Python's timing label fits on one line to the right of the dashed drop. */
  get aiTimingOnOneLine(): boolean {
    const points = this.knowledgePoints();
    if (!points || this.backendOnLeft) {
      return false;
    }
    return pythonLabelFitsOnOneLine(this.aiWidth, points.s3X);
  }

  /** Junction ring. Go uses the column center. Python uses the straight drop into S3. */
  get aiJunction(): { x: number; y: number } | null {
    const points = this.knowledgePoints();
    if (!points) {
      return null;
    }
    return {
      x: this.backendOnLeft ? points.leftX : points.s3X,
      y: points.jointY,
    };
  }

  /** Arrow into the OpenAI card. */
  get aiLeftArrow(): string {
    const points = this.knowledgePoints();
    return points ? arrowPoints(points.leftX, points.tipY) : '';
  }

  /** Arrow into the S3 card. Python's tip is the straight drop. */
  get aiRightArrow(): string {
    const points = this.knowledgePoints();
    return points ? arrowPoints(points.s3X, points.tipY) : '';
  }

  /** Measured desktop knowledge routes, or null before the row has a size. */
  private knowledgePoints(): {
    solid: string;
    dashed: string;
    jointY: number;
    tipY: number;
    leftX: number;
    rightX: number;
    s3X: number;
  } | null {
    const { aiWidth: width, aiHeight: height } = this;
    if (width === 0 || height <= ROUTE_LEG) {
      return null;
    }
    const leftX = this.snapAiX(columnX(width, true));
    const rightCol = columnX(width, false);
    const rightX = this.snapAiX(rightCol);
    const s3X = this.backendOnLeft ? rightX : this.snapAiX(pythonDropX(width, rightCol));
    const top = this.snapAiY(0);
    return {
      ...knowledgeRoutePoints(leftX, rightX, s3X, top, this.routeLeg, this.backendOnLeft),
      leftX,
      rightX,
      s3X,
    };
  }

  get activeStackLabel(): string {
    return `Active stack: ${frontendLabel(ACTIVE_FRONTEND)} → ${backendLabel(this.apiBackend)}`;
  }

  get frontendCards(): DiagramCardModel[] {
    const pageHref = window.location.href;
    const pageHrefForBackend = new URL(hrefForBackend(pageHref, this.apiBackend), pageHref).href;
    return [
      {
        node: 'next',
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
        node: 'angular',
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
        node: 'go',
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
        node: 'python',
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
        node: 'openai',
        title: 'OpenAI',
        subtitle: 'Response generation',
        logo: 'openai',
        active: false,
        why: "The conversational part of my digital twin. It's given approved information about me, not permission to invent a more impressive résumé.",
      },
      {
        node: 's3',
        title: 'Amazon S3',
        subtitle: 'Knowledge bundle storage',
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

  /** Absolute embed URL with this page's audience, backend, and theme query keys. */
  get embedHref(): string {
    return new URL(embedPath(window.location.search), window.location.href).href;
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
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    if (this.stickyTech && this.openTechLabel != null && !target.closest('.hood-tech-item')) {
      this.stickyTech = false;
      this.openTechLabel = null;
    }
  }

  private snapStackX(css: number): number {
    return snapToDevice(this.stackOrigin.left, css, this.routeDpr, this.routeDeviceStroke);
  }

  private snapStackY(css: number): number {
    return snapToDevice(this.stackOrigin.top, css, this.routeDpr, this.routeDeviceStroke);
  }

  private snapAiX(css: number): number {
    return snapToDevice(this.aiOrigin.left, css, this.routeDpr, this.routeDeviceStroke);
  }

  private snapAiY(css: number): number {
    return snapToDevice(this.aiOrigin.top, css, this.routeDpr, this.routeDeviceStroke);
  }

  private measureRoutes(): void {
    const route = this.routeLines?.nativeElement;
    const ai = this.aiLines?.nativeElement;
    const { stroke, device, dpr } = deviceStrokeWidth();
    this.routeStroke = stroke;
    this.routeLeg = Math.round(ROUTE_LEG * dpr) / dpr;
    this.routeDpr = dpr;
    this.routeDeviceStroke = device;
    if (route) {
      const rect = route.getBoundingClientRect();
      this.stackOrigin = { left: rect.left, top: rect.top };
      this.stackWidth = route.clientWidth;
      this.stackHeight = route.clientHeight;
    }
    if (ai) {
      const rect = ai.getBoundingClientRect();
      this.aiOrigin = { left: rect.left, top: rect.top };
      this.aiWidth = ai.clientWidth;
      this.aiHeight = ai.clientHeight;
    }
    this.phoneRoute = readPhoneRoutes(
      this.diagramRoot?.nativeElement ?? null,
      isPhoneDiagram(),
      ACTIVE_FRONTEND,
      this.pythonBackend ? 'python' : 'go',
    );
  }

  private clearTechCloseTimer(): void {
    if (this.techCloseTimer != null) {
      clearTimeout(this.techCloseTimer);
      this.techCloseTimer = null;
    }
  }
}
