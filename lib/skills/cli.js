// quorum-skills-runtime:owned
'use strict';

const { cmdSetup, cmdRoots, cmdHost } = require('./cli-setup');
const { cmdSync } = require('./cli-sync');
const {
  cmdList,
  cmdInspect,
  cmdAdd,
  cmdUpdate,
  cmdToggle,
  cmdRemove,
  cmdEject,
  cmdBackups,
  cmdRecover
} = require('./cli-manage');
const { cmdFind, cmdCheck, cmdSearch, cmdAudit, cmdDoctor, cmdReport, cmdRuntime } = require('./cli-query');
const { fail, refreshEnabledHosts, refreshRuntimeIfFromPackage } = require('./cli-shared');
const {
  parseArgs,
  getVaultRoot,
  getQuorumHome,
  getRuntimeRoot,
  getSourceRoot,
  getRuntimeVersion,
  getHome,
  exists,
  readJson,
  normalizeText,
  validateSkillId,
  isInstalledRuntime,
  removePath,
  warn
} = require('./util');

const HELP = `Quorum Skills — professional local/global skill manager (native-first; vault opt-in)

Usage:
  npx @bhany_24/quorum skills <command> [options]
  node <home>/.quorum/bin/quorum-skills.js <command> [options]

Discovery options (accepted by roots/list/inspect/enable/disable/remove/search/audit/doctor/report):
  --project DIR        Project directory for project-local skill roots (default: cwd)
  --root DIR           Restrict to (or operate in) a specific skill root; repeatable
  --scope S            Filter native skills: global | project | custom
  --host H             Filter native skills: opencode, agents-compat, codex, cursor, ...
  --disabled           Include disabled native skills (list/search)
  --all                Include everything (list/audit)

Commands:
  setup --agent opencode|generic [options]   Preview, then install host files (native-first by default)
      generic options: --skill-dir DIR --instructions-file FILE --rule-file FILE
      setup options:   --vault --native --keep ID[,ID] [--root DIR ...] --dry-run --yes
      Native-first (default): skills stay in their local/global roots and are managed in place.
      --vault: opt in to moving global skills into the local vault.
      --native: explicitly switch back to native-first (eject vaulted skills first).
  roots [list] [--json]                      List discovered local/global/custom skill roots and counts
  roots add <dir> [--host H] [--label L] [--yes]
                                             Register a custom skill root (preview by default)
  roots remove <dir> [--yes]                 Unregister a custom skill root
  list [--scope S] [--host H] [--root DIR] [--disabled] [--native] [--vault] [--json]
                                             Inventory of native discovered skills (in place) and vaulted skills
  inspect <id|path> [--scope S] [--host H] [--root DIR] [--json]
                                             Metadata, origin, files, health and heuristic audit summary
  add <local-path|git-url> [--ref REF] [--path SUBPATH] [--skill ID] [--id ID]
      [--to DIR] [--keep] [--keep-dir DIR] [--scope global|project] [--project DIR] [--host H] [--baseline FILE] [--skip-scan] [--dry-run] [--yes]
                                             SkillSpector-gated install: --to DIR or --scope host root
                                             (native, discoverable now, routing refreshed) or vault (not discoverable)
                                             Sources: owner/repo@skill, owner/repo@ref --skill name, git URLs, local paths; --list previews a source; -g/-a/-s alias --global/--host/--skill
  update [id] [--check] [--yes]              Explicit git-sourced refresh for vaulted or --to-installed skills
  enable <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault] --yes
  disable <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault] --yes
                                             Enable/disable native skill in place (SKILL.md rename)
                                             or toggle a vaulted skill
  remove <id|path> [--scope S] [--host H] [--root DIR] [--native|--vault]
      [--purge --confirm-purge] [--yes]      Back up, move to trash; purge only on second confirmation
  search "<query>" [--limit 5] [--scope S] [--host H] [--root DIR] [--disabled]
      [--native|--vault] [--json]            Local deterministic shortlist across native roots + vault
  find [query] [--owner OWNER] [--json]           Search skills.sh for installable skills (prints quorum install commands)
  check [--json] [--no-probe] [--timeout MS]      Health-check skills, MCPs (live probes), plugins, runtime, and scanner
  audit <id|path>|--all [--scope S] [--host H] [--root DIR] [--json]
                                             Read-only heuristic safety scan (not proof)
  doctor [--scope S] [--host H] [--root DIR] [--json]
                                             Roots, duplicates, schema, locks, hashes, ownership, rule blocks, git, routing coverage, description triggers; --fix repairs descriptions, --strict makes trigger warnings errors
  report [--scope S] [--host H] [--root DIR] [--json]
                                             Rough prompt "x-ray" token and discovery report
  sync [--yes] [--accept-incoming ID] [--root DIR ...]
                                             Refresh routing blocks in detected hosts' instructions files (native-first); vault mode also re-scans/adopts. --fix-descriptions repairs trigger language; --project DIR scopes project routing
  eject [id] [--yes]                         Move vaulted skill(s) back to recorded host origins
  backups [--json]                           List vault snapshots
  recover <snapshot-id> [--yes]              Restore a snapshot (backs up current state first)
  host status [opencode|generic] [--json]    Host mechanism tier, owned files, verification status
  host install opencode|generic [options] [--yes]
  host enable|disable|remove opencode|generic [--yes]
  runtime status | install [--source DIR] [--yes] | remove [--dry-run] [--yes]
                                             Installed runtime under ~/.quorum/bin and ~/.quorum/lib

Safety:
  - Preview is the default. Mutating commands change nothing without --yes.
  - Backups are kept (newest three) before replace/destructive actions.
  - Native-first: global/local skills remain in their host roots and are managed in place.
  - Vaulting is opt-in with --vault (setup) or a vault add.
  - Disabled native skills are renamed to SKILL.md.quorum-disabled so hosts skip them.
  - Never runs scripts inside a skill. Network is used only for explicit git add/update.
`;

function run(argv, options) {
  const args = parseArgs(argv || []);
  const root = options && options.root ? options.root : getVaultRoot();
  if (options && options.projectDir) args.projectDir = options.projectDir;
  const cmd = args._[0];
  if (!cmd || cmd === 'help' || args.flags['--help'] || args.flags['-h']) {
    process.stdout.write(HELP);
    return 0;
  }
  switch (cmd) {
    case 'setup':
      return cmdSetup(root, args);
    case 'roots':
      return cmdRoots(root, args);
    case 'sync':
      return cmdSync(root, args);
    case 'host':
      return cmdHost(root, args);
    case 'list':
      return cmdList(root, args);
    case 'inspect':
      return cmdInspect(root, args);
    case 'add':
      return cmdAdd(root, args);
    case 'update':
      return cmdUpdate(root, args);
    case 'enable':
      return cmdToggle(root, args, true);
    case 'disable':
      return cmdToggle(root, args, false);
    case 'remove':
      return cmdRemove(root, args);
    case 'eject':
      return cmdEject(root, args);
    case 'backups':
      return cmdBackups(root, args);
    case 'recover':
      return cmdRecover(root, args);
    case 'check':
      return cmdCheck(root, args);
    case 'find':
      return cmdFind(root, args);
    case 'search':
      return cmdSearch(root, args);
    case 'audit':
      return cmdAudit(root, args);
    case 'doctor':
      return cmdDoctor(root, args);
    case 'report':
      return cmdReport(root, args);
    case 'runtime':
      return cmdRuntime(root, args);
    default:
      throw new Error(`Unknown command '${cmd}'. Run with --help for usage.`);
  }
}

function main(argv) {
  try {
    const code = run(argv);
    if (code && typeof code.then === 'function') {
      return code
        .then((c) => {
          process.exitCode = c || 0;
        })
        .catch((err) => {
          fail(err && err.message ? err.message : String(err));
          process.exitCode = 1;
        });
    }
    process.exitCode = code || 0;
    return code;
  } catch (err) {
    fail(err && err.message ? err.message : String(err));
    process.exitCode = 1;
    return 1;
  }
}

module.exports = {
  run,
  main,
  HELP,
  cmdSetup,
  cmdRoots,
  cmdSync,
  cmdHost,
  cmdList,
  cmdInspect,
  cmdAdd,
  cmdUpdate,
  cmdToggle,
  cmdRemove,
  cmdEject,
  cmdBackups,
  cmdRecover,
  cmdSearch,
  cmdAudit,
  cmdDoctor,
  cmdReport,
  cmdRuntime,
  refreshEnabledHosts,
  refreshRuntimeIfFromPackage
};
