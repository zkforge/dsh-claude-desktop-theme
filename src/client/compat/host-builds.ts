/**
 * CSS-module prefix tables for the shipped DSH builds.
 *
 * DSH hashes CSS-module class names per build, and the installers are separate
 * builds even at one version: `0.2.0-rc.2` ships commit `5e9e301d` for macOS and
 * `04f392c9` for Windows, and every class of the pinned UI packages hashes
 * differently between them. This plugin's stylesheets and `HOST` selectors are
 * authored against the macOS build; a build listed below is rewritten through
 * {@link aliasHostClasses} before it reaches the document, so one source styles
 * both installers instead of duplicating every selector.
 *
 * Module prefixes and shared frontend classes are separate contracts. rc22
 * retains the Windows frame/module prefixes while changing Menu, Modal and
 * MarkdownText hashes and line suffixes. aliasHostSelectors handles all
 * verified shared generations independently of frame detection.
 *
 * Keep the authored build stable and register each verified release below.
 * A new release may rehash every prefix; read its tables from `app.asar`.
 * The latest build for each platform is the preload fallback before the frame mounts.
 * Refresh Windows with `node scripts/host-prefixes.mjs --windows <app.asar> --write`.
 */

/** One shipped DSH build and the prefixes it uses for the pinned classes. */
export interface HostBuild {
  /** Stable identity of the build, used for diagnostics and memoized tables. */
  readonly id: string;
  /** The layout frame's own class name, which identifies the build in a document. */
  readonly frameClass: string;
  /** Authored prefix → this build's prefix; empty for the authored build. */
  readonly prefixes: Readonly<Record<string, string>>;
}

/**
 * The build the stylesheets are authored against: DSH `0.2.0-rc.2`, macOS
 * commit `5e9e301d`. An empty table is the identity rewrite.
 */
export const PINNED_BUILD: HostBuild = Object.freeze({
  id: 'dsh-0.2.0-rc.2-5e9e301d',
  frameClass: '_6Qf49G_frame',
  prefixes: Object.freeze({}),
});

/**
 * DSH `0.2.1-rc.3`, Windows commit `be72761e`. Read from that build's
 * `app.asar`: each entry is the same CSS module's class-name map, keyed by the
 * prefix this plugin authored.
 */
export const WINDOWS_BUILD: HostBuild = Object.freeze({
  id: 'dsh-0.2.1-rc.3-be72761e-win32',
  frameClass: 'mP3x-q_frame',
  prefixes: Object.freeze({
    '_2tNPVa_': 'VBK9GG_',
    '_3li69W_': 'dscfja_',
    '_3WPZCG_': 'wtg9ga_',
    '_6Qf49G_': 'mP3x-q_',
    '_7514NG_': 'GAkraW_',
    '-gRAhq_': 'cr4P6W_',
    'bocITq_': 'WOwLGG_',
    'cl2Rlq_': '_9r0rkG_',
    'Da3aKq_': 'K0RNnq_',
    'dVdiKa_': 'yTDIAG_',
    'Dws9Sa_': 'AnXs9G_',
    'gKv1-q_': 'xMeOpW_',
    'HiSsxa_': 'VJlF5q_',
    'icaHSq_': 'V4vHZW_',
    'iq4beG_': 'mOxcpG_',
    'IzP3Va_': 'LOmM4q_',
    'jJkEga_': 'wnFoaW_',
    'OpZ85W_': 'hNGZaa_',
    'Q2dzhW_': 'hKdVjq_',
    'ST7X_W_': 'an3WzG_',
    'wXeviG_': '_86kJGG_',
    'y0jqnG_': 'A6Bq1a_',
    'yhfFVG_': 'GRgSLq_',
    'ZogL4G_': '_5Qcc8a_',
  }),
});

/** DSH `0.2.1-rc.3`, macOS commit `be72761e`, read from its shipped app.asar. */
export const MACOS_BUILD: HostBuild = Object.freeze({
  id: 'dsh-0.2.1-rc.3-be72761e',
  frameClass: 'PIRFFq_frame',
  prefixes: Object.freeze({
    '-gRAhq_': 'BFlR-G_',
    'Da3aKq_': 'sDDavq_',
    'Dws9Sa_': '_77Pn0W_',
    'HiSsxa_': 'ijfCxa_',
    'IzP3Va_': 'AkCqbG_',
    'OpZ85W_': 'TQ0rwa_',
    'Q2dzhW_': 'UHhYua_',
    'ST7X_W_': 'kiGsTW_',
    'ZogL4G_': 'hjANda_',
    '_2tNPVa_': 'XdyUwa_',
    '_3WPZCG_': 'kB3qhq_',
    '_3li69W_': 'nIjNjW_',
    '_6Qf49G_': 'PIRFFq_',
    '_7514NG_': 'Kjh-qa_',
    'bocITq_': '_8tPydW_',
    'cl2Rlq_': 'htuFrW_',
    'dVdiKa_': 'pNt0EW_',
    'gKv1-q_': 'XNZzAa_',
    'icaHSq_': 'tnXGgG_',
    'iq4beG_': 'ga5fXW_',
    'jJkEga_': 'JoiKIa_',
    'wXeviG_': 'SJRB_q_',
    'y0jqnG_': 'X0HXfW_',
    'yhfFVG_': 'JZLxKW_',
  }),
});

/**
 * DSH `0.2.0-rc.2`, Windows commit `04f392c9`. Read from that build's
 * `app.asar`: each entry is the same CSS module's class-name map, keyed by the
 * prefix this plugin authored.
 */
export const WINDOWS_LEGACY_BUILD: HostBuild = Object.freeze({
  id: 'dsh-0.2.0-rc.2-04f392c9',
  frameClass: 'BynINW_frame',
  prefixes: Object.freeze({
    '-gRAhq_': 'ws8cKG_',
    'Da3aKq_': '_4Nnt6q_',
    'Dws9Sa_': 'wCInkW_',
    'HiSsxa_': '_3GBCTG_',
    'IzP3Va_': 'cJsG2q_',
    'OpZ85W_': 'iq1doa_',
    'Q2dzhW_': 'pFy1Ka_',
    'ST7X_W_': 'Dc7zOa_',
    'ZogL4G_': 'ET65mq_',
    '_2tNPVa_': 'EBLgjq_',
    '_3WPZCG_': '_2H3hWW_',
    '_3li69W_': 'b06baG_',
    '_6Qf49G_': 'BynINW_',
    '_7514NG_': '_9lTDKa_',
    'bocITq_': 'Hqq-bq_',
    'cl2Rlq_': 'wq12jW_',
    'dVdiKa_': 'srf2qa_',
    'gKv1-q_': 'v5IAXa_',
    'icaHSq_': 'xz4KEq_',
    'iq4beG_': 'WgQWqa_',
    'jJkEga_': 'hIlkoa_',
    'wXeviG_': 'dlU_AG_',
    'y0jqnG_': '_2WTFBq_',
    'yhfFVG_': 'RlGAzG_',
  }),
});

/** Every build whose class names this plugin knows how to speak. */
export const HOST_BUILDS: readonly HostBuild[] = Object.freeze([PINNED_BUILD, WINDOWS_BUILD, MACOS_BUILD, WINDOWS_LEGACY_BUILD]);

/** Cached layout-prefix family, not an exact frontend version identity. */
const identified = new WeakMap<Document, HostBuild>();

/** How a document's build was decided. */
export type HostBuildState =
  /** The frame named a registered build. */
  | 'identified'
  /** The shell has not rendered its frame yet; the preload's platform decided. */
  | 'pending'
  /** A frame exists and belongs to no registered build: the classes cannot match. */
  | 'unknown';

/** One document's build and how confidently it was recognised. */
export interface HostBuildStatus {
  readonly build: HostBuild;
  readonly state: HostBuildState;
}

/** The frame's class names, or an empty list when there is no frame yet. */
function frameClasses(document: Document): string[] {
  const frame = typeof document.querySelector === 'function'
    ? document.querySelector('[data-slot="root"] > div')
    : null;
  return typeof frame?.className === 'string' ? frame.className.split(/\s+/u) : [];
}

/** The build the preload's `data-platform` suggests; a guess, not evidence. */
function platformBuild(document: Document): HostBuild {
  const platform = document.documentElement?.dataset?.platform;
  return platform === 'win32' ? WINDOWS_BUILD : platform === 'darwin' ? MACOS_BUILD : PINNED_BUILD;
}

/**
 * Identify the build behind one document, and say how it was identified.
 *
 * The frame's own class name is the evidence: it is present from the first
 * paint of the shell and names the build exactly. Before the shell renders,
 * the Electron preload's `data-platform` attribute decides — it is written
 * before any page script runs — so a stylesheet mounted during client boot is
 * already rewritten for the right build.
 *
 * `unknown` is the state worth reporting: the frame is on screen, its classes
 * match no table here, and every host selector in this plugin will therefore
 * miss until the tables are refreshed from that build.
 *
 * @param document - the renderer document to identify.
 * @returns the matching build and whether the document itself confirmed it.
 */
export function hostBuildStatus(document: Document): HostBuildStatus {
  const known = identified.get(document);
  if (known !== undefined) return { build: known, state: 'identified' };
  const names = frameClasses(document);
  if (names.length === 0) return { build: platformBuild(document), state: 'pending' };
  const match = HOST_BUILDS.find(build => names.includes(build.frameClass));
  if (match === undefined) return { build: platformBuild(document), state: 'unknown' };
  identified.set(document, match);
  return { build: match, state: 'identified' };
}

/**
 * Identify the build behind one document.
 * @param document - the renderer document to identify.
 * @returns the matching build, or the authored one when nothing is recognised.
 */
export function detectHostBuild(document: Document): HostBuild {
  return hostBuildStatus(document).build;
}

/**
 * Report the build as soon as the shell's frame settles the question.
 *
 * The frame appears after this plugin's client boots, so a status read at mount
 * time is still `pending`; this watches for the first frame and then stops,
 * which is also the moment an unregistered build becomes visible.
 *
 * @param document - the renderer document to watch.
 * @param settle - receives the first non-pending status, exactly once.
 * @returns disposer that stops the watch.
 */
export function watchHostBuild(document: Document, settle: (status: HostBuildStatus) => void): () => void {
  const status = hostBuildStatus(document);
  if (status.state !== 'pending') {
    settle(status);
    return () => {};
  }
  if (typeof MutationObserver !== 'function' || document.documentElement === null) return () => {};
  let released = false;
  const observer = new MutationObserver(() => {
    if (released) return;
    const next = hostBuildStatus(document);
    if (next.state === 'pending') return;
    released = true;
    observer.disconnect();
    settle(next);
  });
  try {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  } catch {
    observer.disconnect();
    return () => {};
  }
  return () => {
    if (released) return;
    released = true;
    observer.disconnect();
  };
}

/**
 * Rewrite authored host prefixes in one stylesheet or selector.
 *
 * The authored build is returned untouched, and a build without a table for a
 * prefix keeps it, so an unknown class degrades to "the selector does not
 * match" instead of corrupting the rule.
 * @param text - stylesheet text or a selector list using authored prefixes.
 * @param build - build whose prefixes the text should carry.
 * @returns the text as that build names its classes.
 */
export function aliasHostClasses(text: string, build: HostBuild): string {
  let out = text;
  for (const [authored, actual] of Object.entries(build.prefixes)) {
    if (out.includes(authored)) out = out.split(authored).join(actual);
  }
  return out;
}

/** Shared frontend classes read from shipped frontend bundles; independent of frame hashes.
 * DSH 0.3.0-rc.4 (63fc956a) ships ui-primitives per platform. The last two
 * aliases in each row come from the macOS arm64 and Windows x64 archives.
 * Match verified generations before a menu or modal mounts. */
export const SHARED_HOST_CLASSES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  '_primary_1rv3m_36': ['_primary_1ulci_36', 'B-2tda_primary', 'O0EOaW_primary'],
  '_markdown_1ypvv_5': ['_markdown_rve47_5', '_markdown_13jw0_5', '_8_ESW_markdown', 'GRA1Wq_markdown'],
  '_fileMention_1ypvv_85': ['_fileMention_rve47_92', '_fileMention_13jw0_92', '_8_ESW_fileMention', 'GRA1Wq_fileMention'],
  '_linkIcon_1ypvv_94': ['_linkIcon_rve47_101', '_linkIcon_13jw0_101', '_8_ESW_linkIcon', 'GRA1Wq_linkIcon'],
  '_viewport_4ub78_19': ['_viewport_1p5el_19', '_viewport_70kcw_19', 'o7OUJa_viewport', 'i9XceG_viewport'],
  '_footer_4ub78_62': ['_footer_1p5el_67', '_footer_70kcw_158', 'o7OUJa_footer', 'i9XceG_footer'],
  '_separator_4ub78_80': ['_separator_1p5el_89', '_separator_70kcw_157', 'o7OUJa_separator', 'i9XceG_separator'],
  '_itemWrap_4ub78_90': ['_itemWrap_1p5el_105', '_itemWrap_70kcw_173', 'o7OUJa_itemWrap', 'i9XceG_itemWrap'],
  '_item_4ub78_90': ['_item_1p5el_105', '_item_70kcw_173', 'o7OUJa_item', 'i9XceG_item'],
  '_itemIcon_4ub78_148': ['_itemIcon_1p5el_165', '_itemIcon_70kcw_233', 'o7OUJa_itemIcon', 'i9XceG_itemIcon'],
  '_check_4ub78_179': ['_check_1p5el_197', '_check_70kcw_265', 'o7OUJa_check', 'i9XceG_check'],
  '_itemLabel_4ub78_190': ['_itemLabel_1p5el_208', '_itemLabel_70kcw_276', 'o7OUJa_itemLabel', 'i9XceG_itemLabel'],
  '_danger_4ub78_226': ['_danger_1p5el_250', '_danger_70kcw_318', 'o7OUJa_danger', 'i9XceG_danger'],
  '_mask_o6lrb_18': ['_mask_14mp3_18', '_mask_1ytzq_18', 'UClBqW_mask', 'YND1Ca_mask'],
  '_dialog_o6lrb_33': ['_dialog_14mp3_33', '_dialog_1ytzq_33', 'UClBqW_dialog', 'YND1Ca_dialog'],
  '_header_o6lrb_71': ['_header_14mp3_71', '_header_1ytzq_71', 'UClBqW_header', 'YND1Ca_header'],
  '_title_o6lrb_79': ['_title_14mp3_79', '_title_1ytzq_79', 'UClBqW_title', 'YND1Ca_title'],
  '_close_o6lrb_87': ['_close_14mp3_87', '_close_1ytzq_103', 'UClBqW_close', 'YND1Ca_close'],
  '_description_o6lrb_106': ['_description_14mp3_108', '_description_1ytzq_124', 'UClBqW_description', 'YND1Ca_description'],
  '_body_o6lrb_115': ['_body_14mp3_117', '_body_1ytzq_99', 'UClBqW_body', 'YND1Ca_body'],
  '_footer_o6lrb_123': ['_footer_14mp3_125', '_footer_1ytzq_141', 'UClBqW_footer', 'YND1Ca_footer'],
  '_confirmation_cjd8z_1': ['_confirmation_1cz0t_1', 'oeIoNW_confirmation', '_1SBZMG_confirmation'],
  '_warning_cjd8z_19': ['_description_1cz0t_19', 'oeIoNW_description', '_1SBZMG_description'],
  '_warningIcon_cjd8z_32': ['_warningIcon_1ytzq_93', 'UClBqW_warningIcon', 'YND1Ca_warningIcon'],
  '_acknowledgement_cjd8z_38': ['_acknowledgement_1cz0t_26', 'oeIoNW_acknowledgement', '_1SBZMG_acknowledgement'],
  '_modalAction_cjd8z_67': ['_modalAction_1cz0t_41', 'oeIoNW_modalAction', '_1SBZMG_modalAction'],
  '_confirmAction_cjd8z_71': ['_confirmAction_1cz0t_45', 'oeIoNW_confirmAction', '_1SBZMG_confirmAction'],
});

/** Resolve module prefixes and all verified generations of shared frontend selectors. */
export function aliasHostSelectors(text: string, build: HostBuild): string {
  let out = aliasHostClasses(text, build);
  for (const [oldName, aliases] of Object.entries(SHARED_HOST_CLASSES)) {
    out = out.replaceAll(`.${oldName}`, `:is(.${[oldName, ...aliases].join(', .')})`);
  }
  return out;
}
