// IPC channel names

export const IPC_CHANNELS = {
  // Projects (multiproject support)
  PROJECT_LIST: 'project:list',
  PROJECT_GET: 'project:get',
  PROJECT_CREATE: 'project:create',
  PROJECT_UPDATE: 'project:update',
  PROJECT_DELETE: 'project:delete',
  PROJECT_TOGGLE_STATUS: 'project:toggleStatus',
  PROJECT_GET_STATS: 'project:getStats',
  PROJECT_IMPORT_FEATURES: 'project:importFeatures',
  PROJECT_EXPORT_CONFIG: 'project:exportConfig',
  PROJECT_GENERATE_SUMMARY: 'project:generateSummary',
  PROJECT_SUMMARY_CHUNK: 'project:summaryChunk',

  // Pipeline
  PIPELINE_RUN: 'pipeline:run',
  PIPELINE_STATUS: 'pipeline:status',
  PIPELINE_CANCEL: 'pipeline:cancel',
  PIPELINE_RUN_STAGE: 'pipeline:runStage',

  // Config
  CONFIG_GET: 'config:get',
  CONFIG_SET: 'config:set',
  CONFIG_GET_APP: 'config:getApp',
  CONFIG_SET_APP: 'config:setApp',

  // Repos (legacy - use PROJECT_* for new code)
  REPOS_LIST: 'repos:list',
  REPOS_GET: 'repos:get',
  REPOS_ADD: 'repos:add',
  REPOS_UPDATE: 'repos:update',
  REPOS_DELETE: 'repos:delete',
  REPOS_TOGGLE: 'repos:toggle',

  // Feature Mapping
  MAPPING_GET: 'mapping:get',
  MAPPING_SAVE: 'mapping:save',
  MAPPING_PREVIEW: 'mapping:preview',

  // Git Operations
  GIT_STATUS: 'git:status',
  GIT_LOG: 'git:log',
  GIT_BRANCHES: 'git:branches',
  GIT_FILE_TREE: 'git:fileTree',
  GIT_REMOTE_INFO: 'git:remoteInfo',

  // GitHub Integration
  GITHUB_TEST: 'github:test',
  GITHUB_REPO_INFO: 'github:repoInfo',
  GITHUB_ISSUES: 'github:issues',
  GITHUB_ISSUE: 'github:issue',
  GITHUB_CREATE_ISSUE: 'github:createIssue',
  GITHUB_UPDATE_ISSUE: 'github:updateIssue',
  GITHUB_SEARCH_ISSUES: 'github:searchIssues',
  GITHUB_PULL_REQUESTS: 'github:pullRequests',
  GITHUB_PULL_REQUEST: 'github:pullRequest',
  GITHUB_LABELS: 'github:labels',
  GITHUB_BRANCHES: 'github:branches',

  // GitHub Mappings (feature → issue)
  GITHUB_MAPPING_GET: 'githubMapping:get',
  GITHUB_MAPPING_LIST: 'githubMapping:list',
  GITHUB_MAPPING_SAVE: 'githubMapping:save',
  GITHUB_MAPPING_DELETE: 'githubMapping:delete',

  // Sync Hub
  SYNC_HUB_GET_STATE: 'syncHub:getState',
  SYNC_HUB_REFRESH: 'syncHub:refresh',
  SYNC_HUB_LINK: 'syncHub:link',
  SYNC_HUB_UNLINK: 'syncHub:unlink',
  SYNC_HUB_SYNC_ITEM: 'syncHub:syncItem',
  SYNC_HUB_SYNC_ALL: 'syncHub:syncAll',
  SYNC_HUB_CREATE_ITEM: 'syncHub:createItem',
  SYNC_HUB_AI_SUGGESTIONS: 'syncHub:aiSuggestions',
  SYNC_HUB_RESOLVE_CONFLICT: 'syncHub:resolveConflict',
  SYNC_HUB_GET_EVENTS: 'syncHub:getEvents',

  // HITL (Human-in-the-Loop)
  HITL_GET_QUEUE: 'hitl:getQueue',
  HITL_GET_SETTINGS: 'hitl:getSettings',
  HITL_UPDATE_SETTINGS: 'hitl:updateSettings',
  HITL_APPROVE: 'hitl:approve',
  HITL_REJECT: 'hitl:reject',
  HITL_APPROVE_ALL: 'hitl:approveAll',
  HITL_REJECT_ALL: 'hitl:rejectAll',
  HITL_CLEAR: 'hitl:clear',
  HITL_EXECUTE_APPROVED: 'hitl:executeApproved',
  HITL_PENDING_NOTIFICATION: 'hitl:pendingNotification',

  // Features (local feature mapping)
  FEATURE_LIST: 'feature:list',
  FEATURE_GET: 'feature:get',
  FEATURE_CREATE: 'feature:create',
  FEATURE_UPDATE: 'feature:update',
  FEATURE_DELETE: 'feature:delete',
  FEATURE_MOVE: 'feature:move',
  FEATURE_MATCH_COMMITS: 'feature:matchCommits',
  FEATURE_PREVIEW_MATCH: 'feature:previewMatch',
  FEATURE_LINK_MONDAY: 'feature:linkMonday',
  FEATURE_UNLINK_MONDAY: 'feature:unlinkMonday',
  FEATURE_RECALCULATE: 'feature:recalculate',
  FEATURE_CALCULATE_AI_PROGRESS: 'feature:calculateAIProgress',
  FEATURE_CALCULATE_ALL_AI_PROGRESS: 'feature:calculateAllAIProgress',
  FEATURE_GENERATE_KEYWORDS: 'feature:generateKeywords',
  FEATURE_GENERATE_DESCRIPTION: 'feature:generateDescription',
  FEATURE_EXPORT_SAMPLE: 'feature:exportSample',

  // Monday Integration
  MONDAY_TEST: 'monday:test',
  MONDAY_BOARDS: 'monday:boards',
  MONDAY_BOARD: 'monday:board',
  MONDAY_COLUMNS: 'monday:columns',
  MONDAY_ITEMS: 'monday:items',

  // History
  HISTORY_LIST: 'history:list',
  HISTORY_GET: 'history:get',
  HISTORY_DELETE: 'history:delete',

  // System
  SYSTEM_OPEN_PATH: 'system:openPath',
  SYSTEM_SELECT_FOLDER: 'system:selectFolder',
  SYSTEM_SELECT_FILE: 'system:selectFile',
  SYSTEM_GET_VERSION: 'system:getVersion',

  // Import Features
  IMPORT_PARSE: 'import:parse',
  IMPORT_PARSE_WITH_CONFIG: 'import:parseWithConfig',
  IMPORT_EXECUTE: 'import:execute',
  IMPORT_PROGRESS: 'import:progress',
  IMPORT_REGENERATE_PREVIEW: 'import:regeneratePreview',
  IMPORT_ANALYZE_CSV: 'import:analyzeCsv',
  IMPORT_ANALYSIS_STAGE: 'import:analysisStage',
  IMPORT_INFER_NATURES: 'import:inferNatures',
  IMPORT_INFER_NATURES_PROGRESS: 'import:inferNaturesProgress',
  IMPORT_CANCEL: 'import:cancel',
  IMPORT_DISCARD: 'import:discard',

  // Export
  EXPORT_PROJECT: 'export:project',

  // Classifiers
  CLASSIFIER_LIST: 'classifier:list',
  CLASSIFIER_CREATE: 'classifier:create',
  CLASSIFIER_UPDATE: 'classifier:update',
  CLASSIFIER_DELETE: 'classifier:delete',
  CLASSIFIER_SYNC: 'classifier:sync',

  // AI Configuration
  AI_GET_CONFIG: 'ai:getConfig',
  AI_SET_CONFIG: 'ai:setConfig',
  AI_TEST_CONNECTION: 'ai:testConnection',
  AI_DEEP_TEST: 'ai:deepTest',
  AI_DEEP_TEST_STEP: 'ai:deepTestStep',
  AI_GET_AVAILABLE_MODELS: 'ai:getAvailableModels',

  // Code Analysis (AI-powered)
  CODE_ANALYSIS_ANALYZE_COMMIT: 'codeAnalysis:analyzeCommit',
  CODE_ANALYSIS_ANALYZE_RANGE: 'codeAnalysis:analyzeRange',
  CODE_ANALYSIS_ESTIMATE_PROGRESS: 'codeAnalysis:estimateProgress',
  CODE_ANALYSIS_GET_CACHE: 'codeAnalysis:getCache',
  CODE_ANALYSIS_CLEAR_CACHE: 'codeAnalysis:clearCache',

  // Feature Decomposition (AI-powered)
  FEATURE_DECOMPOSE: 'feature:decompose',
  FEATURE_CREATE_SUBTASKS: 'feature:createSubtasks',
  FEATURE_GET_RELATIONSHIPS: 'feature:getRelationships',
  FEATURE_LINK_PARENT: 'feature:linkParent',
  FEATURE_UNLINK_PARENT: 'feature:unlinkParent',

  // Homologation (AI-powered matching)
  HOMOLOGATION_ANALYZE: 'homologation:analyze',
  HOMOLOGATION_APPLY: 'homologation:apply',
  HOMOLOGATION_BULK_APPLY: 'homologation:bulkApply',
  HOMOLOGATION_GET_REPORT: 'homologation:getReport',

  // Bidirectional Sync
  SYNC_PULL_FROM_MONDAY: 'sync:pullFromMonday',
  SYNC_PUSH_TO_MONDAY: 'sync:pushToMonday',
  SYNC_DETECT_CONFLICTS: 'sync:detectConflicts',
  SYNC_GET_CONFLICTS: 'sync:getConflicts',
  SYNC_DETECT_ALL_CONFLICTS: 'sync:detectAllConflicts',

  // App Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  // Tutorial
  TUTORIAL_CREATE: 'tutorial:create',

  // Activity Feed
  ACTIVITY_GET_BY_PROJECT: 'activity:getByProject',
  ACTIVITY_GET_BY_FEATURE: 'activity:getByFeature',

  // Changelog
  CHANGELOG_GENERATE: 'changelog:generate',
  CHANGELOG_DOWNLOAD: 'changelog:download',

  // Comments
  COMMENT_LIST: 'comment:list',
  COMMENT_CREATE: 'comment:create',
  COMMENT_UPDATE: 'comment:update',
  COMMENT_DELETE: 'comment:delete',
  COMMENT_COUNTS: 'comment:counts',

  // Feature Notes (renderer access)
  FEATURE_NOTES_LIST: 'featureNotes:list',
  FEATURE_NOTES_CREATE: 'featureNotes:create',
  FEATURE_NOTES_UPDATE: 'featureNotes:update',
  FEATURE_NOTES_DELETE: 'featureNotes:delete',

  // Repo Sync (auto-clone de repos remotos)
  REPO_SYNC_CLONE: 'repoSync:clone',
  REPO_SYNC_FETCH: 'repoSync:fetch',
  REPO_SYNC_STATUS: 'repoSync:status',
  REPO_SYNC_GET_PATH: 'repoSync:getPath',
  REPO_SYNC_REMOVE: 'repoSync:remove',
  REPO_SYNC_GET_INFO: 'repoSync:getInfo',
  REPO_SYNC_LIST_CLONES: 'repoSync:listClones',
  REPO_SYNC_CLEANUP: 'repoSync:cleanup',
  REPO_SYNC_GET_SIZE: 'repoSync:getSize',
  REPO_SYNC_GET_TOTAL_SIZE: 'repoSync:getTotalSize',

  // Gap Analysis (AI Intelligence)
  GAP_ANALYSIS_RUN: 'gapAnalysis:run',

  // Risk Analysis (AI Intelligence)
  RISK_ANALYSIS_RUN: 'riskAnalysis:run',

  // Dependency Analysis (AI Intelligence)
  DEPENDENCY_ANALYSIS_RUN: 'dependencyAnalysis:run',

  // Feature Brief (AI Intelligence)
  FEATURE_BRIEF_GENERATE: 'featureBrief:generate',
  FEATURE_BRIEF_DOWNLOAD: 'featureBrief:download',

  // Executive Summary (AI Intelligence)
  EXECUTIVE_SUMMARY_GENERATE: 'executiveSummary:generate',
  EXECUTIVE_SUMMARY_DOWNLOAD: 'executiveSummary:download',

  // Project Folder
  FOLDER_SET: 'folder:set',
  FOLDER_CREATE: 'folder:create',
  FOLDER_LIST_FILES: 'folder:listFiles',
  FOLDER_OPEN_FILE: 'folder:openFile',
  FOLDER_OPEN_IN_EDITOR: 'folder:openInEditor',
  FOLDER_GENERATE_DOC: 'folder:generateDoc',
  FOLDER_IMPORT_MOCKUP: 'folder:importMockup',
  FOLDER_CHECK_STALENESS: 'folder:checkStaleness',

  // Mockup Analysis
  MOCKUP_ANALYZE: 'mockup:analyze',
  MOCKUP_CREATE_FROM_ANALYSIS: 'mockup:createFromAnalysis',

  // Copilot (AI assistant)
  COPILOT_SEND_MESSAGE: 'copilot:sendMessage',
  COPILOT_STREAM_CHUNK: 'copilot:streamChunk',
  COPILOT_STOP_GENERATION: 'copilot:stopGeneration',
  COPILOT_CLEAR_HISTORY: 'copilot:clearHistory',
  COPILOT_GET_HISTORY: 'copilot:getHistory',
  COPILOT_DATA_CHANGED: 'copilot:dataChanged',
  COPILOT_CONFIRM_ACTION: 'copilot:confirmAction',
  COPILOT_MULTI_TOOL_ACTION: 'copilot:multiToolAction',
} as const

export type IPCChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS]
