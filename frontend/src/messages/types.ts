// Shared message-bundle shape. Both zh.ts and en.ts implement this.
// Strings are typed as `string` (not literal) so locales can diverge.

export type Messages = {
  app: {
    title: string;
    tagline: string;
  };
  nav: {
    skills: string;
    clients: string;
    manifest: string;
    settings: string;
    langLabel: string;
  };
  common: {
    refresh: string;
    loading: string;
    back: string;
    cancel: string;
    skip: string;
    enabled: string;
    disabled: string;
    installed: string;
    notInstalled: string;
    valid: string;
    invalid: string;
    errors: string;
    warnings: string;
    errorTitle: string;
    notFound: string;
    empty: string;
    yes: string;
    no: string;
    unknown: string;
  };
  home: {
    heading: string;
    vaultLabel: string;
    vaultInitialized: string;
    vaultNotInitialized: string;
    versionLabel: string;
    sectionOwn: string;
    sectionCommunity: string;
    duplicates: string;
    duplicatesHint: string;
    colName: string;
    colDescription: string;
    colValidation: string;
    colEnabled: string;
    emptySkills: string;
    vaultMissingTitle: string;
    vaultMissingBody: string;
    toastOpenForClients: (name: string) => string;
    toastDisabled: (name: string) => string;
  };
  skill: {
    sourceLabel: string;
    pathLabel: string;
    frontmatter: string;
    keyCol: string;
    valueCol: string;
    actions: string;
    targetClients: string;
    pickAtLeastOne: string;
    enable: string;
    resync: string;
    disable: string;
    lastDelivery: string;
    deliveryClient: string;
    deliveryPath: string;
    deliveryCanonical: string;
    deliveryStatus: string;
    deliveryTs: string;
    skillBody: string;
    conflictTitle: string;
    conflictBody: string;
    conflictBackup: string;
    skillNotFound: string;
    toastEnabled: (name: string) => string;
    toastResynced: (name: string) => string;
    toastDisabled: (name: string) => string;
    toastEnableFailed: string;
    toastResyncFailed: string;
    toastDisableFailed: string;
  };
  clients: {
    heading: string;
    cliLabel: string;
    cliNotFound: string;
    appInstalledLabel: string;
    skillDirs: string;
    skillDirsCanonical: string;
    symlinkTitle: string;
    symlinkBody: string;
    notesLabel: string;
    empty: string;
  };
  manifest: {
    heading: string;
    emptyTitle: string;
    emptyBody: string;
    copy: string;
    copied: string;
  };
  settings: {
    heading: string;
    runtime: string;
    vaultPath: string;
    vaultExists: string;
    version: string;
    knownIssue: string;
    knownIssueBody: string;
    reference: string;
    language: string;
    languageHint: string;
  };
  reconcile: {
    bannerTitleStable: string;
    bannerTitleAttention: string;
    allStable: (n: number) => string;
    needsAttention: (n: number) => string;
    toAdopt: string;
    toImport: string;
    conflicts: string;
    pendingDelivery: string;
    drifts: string;
    zombieManifest: string;
    orphanManifest: string;
    extraClient: string;
    doubleSource: string;
    detailsBtn: string;
    detailsTodo: string;
    loading: string;
    scanFailed: string;
  };
};
