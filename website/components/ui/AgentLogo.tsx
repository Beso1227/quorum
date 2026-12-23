import { asset, cn } from "@/lib/utils";

interface LogoSpec {
  file: string;
  /** "mono" = single-colour mark drawn as a mask in theme ink; "color" = full-colour mark. */
  kind: "mono" | "color";
  /** RGB triplet used for the soft brand glow behind the showcase. */
  glow: string;
  /** Mark size (% of the showcase mark box). */
  fit?: number;
}

/**
 * Official brand marks for every supported agent, collected from LobeHub Icons
 * (MIT), SVGL, and each project's own repository/website. All trademarks and
 * logos belong to their respective owners; shown here to identify the agents
 * Quorum can install into.
 */
export const AGENT_LOGOS: Record<string, LogoSpec> = {
  opencode: { file: "opencode.svg", kind: "mono", glow: "14, 165, 233", fit: 70 },
  codex: { file: "codex.svg", kind: "color", glow: "99, 102, 241", fit: 78 },
  "claude-code": { file: "claude-code.svg", kind: "color", glow: "255, 106, 43", fit: 68 },
  cursor: { file: "cursor.svg", kind: "mono", glow: "96, 165, 250", fit: 68 },
  windsurf: { file: "windsurf.svg", kind: "mono", glow: "34, 211, 238", fit: 72 },
  "gemini-cli": { file: "gemini-cli.svg", kind: "color", glow: "139, 92, 246", fit: 76 },
  "github-copilot": { file: "github-copilot.svg", kind: "mono", glow: "125, 211, 252", fit: 68 },
  cline: { file: "cline.svg", kind: "mono", glow: "6, 182, 212", fit: 68 },
  "roo-code": { file: "roo-code.svg", kind: "mono", glow: "251, 146, 60", fit: 74 },
  continue: { file: "continue.svg", kind: "mono", glow: "16, 185, 129", fit: 92 },
  "amazon-q": { file: "amazon-q.svg", kind: "color", glow: "139, 92, 246", fit: 116 },
  kiro: { file: "kiro.svg", kind: "color", glow: "168, 85, 247", fit: 96 },
  "augment-code": { file: "augment-code.svg", kind: "mono", glow: "192, 132, 252", fit: 68 },
  goose: { file: "goose.svg", kind: "mono", glow: "245, 158, 11", fit: 70 },
  aider: { file: "aider.svg", kind: "mono", glow: "34, 197, 94", fit: 108 },
  "sourcegraph-cody": { file: "sourcegraph-cody.svg", kind: "color", glow: "168, 85, 247", fit: 72 },
  tabnine: { file: "tabnine.png", kind: "color", glow: "239, 68, 68", fit: 74 },
  "jetbrains-junie": { file: "jetbrains-junie.svg", kind: "color", glow: "71, 224, 84", fit: 68 },
  trae: { file: "trae.svg", kind: "color", glow: "50, 240, 140", fit: 72 },
  "qwen-code": { file: "qwen-code.svg", kind: "color", glow: "79, 110, 255", fit: 74 },
  openhands: { file: "openhands.svg", kind: "color", glow: "255, 214, 102", fit: 76 },
  devin: { file: "devin.svg", kind: "color", glow: "57, 105, 202", fit: 70 },
  zed: { file: "zed.svg", kind: "mono", glow: "148, 163, 184", fit: 64 },
  void: { file: "void.png", kind: "color", glow: "148, 163, 184", fit: 76 },
  "kilo-code": { file: "kilo-code.svg", kind: "mono", glow: "248, 246, 118", fit: 94 },
  crush: { file: "crush.png", kind: "color", glow: "236, 72, 153", fit: 78 },
  amp: { file: "amp.svg", kind: "color", glow: "243, 78, 63", fit: 76 },
  droid: { file: "droid.svg", kind: "mono", glow: "249, 115, 22", fit: 88 },
  replit: { file: "replit.svg", kind: "color", glow: "253, 84, 2", fit: 74 },
  antigravity: { file: "antigravity.svg", kind: "color", glow: "49, 134, 255", fit: 74 },
  codebuddy: { file: "codebuddy.svg", kind: "color", glow: "108, 77, 255", fit: 70 },
  "iflow-cli": { file: "iflow-cli.png", kind: "color", glow: "56, 189, 248", fit: 82 },
  codebuff: { file: "codebuff.svg", kind: "mono", glow: "125, 125, 135", fit: 68 },
};

const FALLBACK_GLOW = "168, 162, 158";

/** Brand glow colour for the showcase background. */
export function agentGlow(id: string) {
  return AGENT_LOGOS[id]?.glow ?? FALLBACK_GLOW;
}

/**
 * Renders a supported agent's real mark inside the showcase brand plate. Colour
 * marks keep their brand colours; single-colour marks are masked in theme ink
 * so they stay crisp in both dark and light themes.
 */
export function AgentLogo({ id, className }: { id: string; className?: string }) {
  const spec = AGENT_LOGOS[id];
  const markClass = cn("relative grid shrink-0 place-items-center text-ink", className);

  // Generic fallback ("Any other CLI agent") has no brand: neutral terminal glyph.
  if (!spec) {
    return (
      <span
        aria-hidden="true"
        className={markClass}
      >
        <svg
          viewBox="0 0 48 48"
          className="size-[68%] select-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="7" y="10" width="34" height="28" rx="7.5" strokeWidth={3} />
          <path d="M17 21l6 5-6 5M26 31h6" />
        </svg>
      </span>
    );
  }

  const src = asset(`/logos/${spec.file}`);
  const fit = spec.fit ?? (spec.kind === "mono" ? 68 : 72);

  if (spec.kind === "mono") {
    return (
      <span
        aria-hidden="true"
        className={markClass}
      >
        <span
          className="agent-glyph block select-none"
          style={{
            width: `${fit}%`,
            height: `${fit}%`,
            backgroundColor: "currentColor",
            WebkitMaskImage: `url("${src}")`,
            maskImage: `url("${src}")`,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskPosition: "center",
            maskPosition: "center",
          }}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={markClass}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        loading="eager"
        decoding="async"
        className="select-none object-contain"
        style={{ width: `${fit}%`, height: `${fit}%` }}
      />
    </span>
  );
}
