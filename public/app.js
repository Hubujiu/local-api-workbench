import { protocolOrganization, directoryResourceList } from "./protocol-organization.js";
import { writeWorkbenchClipboard } from "./workbench-clipboard.js";
import { uiHTML, uiText, applyWorkbenchLanguage, workbenchLanguageKey } from "./workbench-language.js";
import { bindDesktopClose } from "./desktop-close.js";
import {
  formFileRepresentation,
  unsupportedURLencodedForm,
  prepareFormTypeChange,
  formTextExample,
} from "./form-field-types.js";
import {
  compactHTTPBodySelector,
  httpBodyFamily,
  httpBodyModesHTML,
  httpBodyRadios,
} from "./http-body-modes.js";
import {
  debugMultipartEditor,
  isDebugMultipart,
  newMultipartTextRow,
  syncMultipartAll,
} from "./debug-multipart-editor.js";
import {
  debugURLencodedEditor,
  isDebugURLencoded,
} from "./debug-urlencoded-editor.js";
import { readNewHTTPRedirect, readNewHTTPTimeout, readMockRecognition } from "./send-settings.js";
import { endpointMethods, readWorkbenchSettings } from "./workbench-settings.js";
import { restoreWorkbenchStorage } from "./workbench-storage.js";
import { bindSidebarResize } from "./sidebar-resize.js";
import { bindWorkspaceTabTools, workspaceTabTools } from "./workspace-tab-tools.js";
import {
  createManualResponseView,
  readAfterSendPresentation,
  readAfterSendExample,
  readAfterSendResponse,
} from "./after-send-settings.js";
import { productBuild, updateProductVersion } from "./product-version.js";
import { projectTopMenu, bindProjectTopMenu } from "./project-top-menu.js";
import { projectCreateForm } from "./project-create-form.js";
import {
  bindProjectCreationForm,
  createProjectCreationFlow,
} from "./project-create-settlement.js";
const projectCreationFlow = createProjectCreationFlow(sessionStorage);
import { apiCreateMenu, bindApiCreateMenu } from "./api-create-menu.js";
import {
  directoryOptions,
  renderDirectoryTab,
  renderWireTab,
  wireMessage,
  wireResponse,
  wireStatus,
  wireTabBadges,
  wireTabTitles,
  wireTarget,
} from "./api-wire-tab.js";
import {
  applyDirectoryChanges,
  bindDirectoryDescription,
  bindDirectoryList,
  bindDirectoryParameters,
  bindDirectoryPicker,
  directoryExportHTML,
  directoryPickerHTML,
} from "./directory-workspace.js";
import { createGraphQLSchemaDirectory } from "./graphql-schema-directory.js";
import { newGraphQLEditorRequest } from "./graphql-editor.js";
import {
  prepareGraphQLNamedQueryChange,
  readGraphQLNamedQueries,
  readGraphQLNamedResponse,
} from "./graphql-named-queries.js";
import {
  createGraphQLResponseFence,
  defaultNamedQuery,
} from "./graphql-named-workspace.js";
import {
  bindGraphQLWorkspace,
  createGraphQLWorkspaceDrafts,
  graphqlWorkspaceHTML,
  unappliedGraphQL,
} from "./graphql-workspace.js";
import { confirmDirtyProjectSwitch } from "./project-switch-confirmation.js";
import { apiWelcome } from "./api-welcome.js";
import {
  applyFontScale,
  fontScaleKey,
  readFontScale,
} from "./appearance-font-scale.js";
import {
  appearanceTheme,
  activeAppearanceTheme,
  applyAppearanceTheme,
  openAppearanceSettings,
} from "./appearance-settings.js";
import {
  bindProjectSwitcher,
  projectSwitcherHTML,
  selectableProjects,
} from "./project-switcher.js";
import { openRecycleBin, recycleBinEntries } from "./empty-trash.js";
import {
  databaseConnectionHTML,
  loadDatabaseSSHKey,
  readDatabaseSSH,
  updateDatabaseSSH,
} from "./database-connection-view.js";
import {
  databaseManagerHTML,
  bindDatabaseManager,
} from "./database-manager.js";
import { selectedSSEWorkbench } from "./sse-workbench.js";
import { createSSECaptureOwner, sseCaptureView } from "./sse-capture-owner.js";
import { protocolDefinitionEdit } from "./protocol-definition-edit.js";
import { renderWorkspaceTree } from "./api-sidebar-tree.js";
import { bindApiRowMenu, bindFolderRowMenu } from "./api-row-menu.js";
import {
  directoryClipboardField,
  directoryClipboardFields,
  directoryClipboardProtocolFields,
  directoryClipboardFormat,
  directoryProtocolMaps,
  isApipostClipboardNode,
} from "./directory-clipboard.js";
import { bindPlanPickerTree } from "./plan-step-picker.js";
import { unsentResponseData } from "./http-response-empty.js";
import {
  bindUnsentActualRequest,
  unsentActualRequestHTML,
} from "./http-unsent-actual-request.js";
import {
  httpResponseHeaderRows,
  httpResponseHeadersHTML,
} from "./http-response-headers.js";
import {
  httpResponseTabs,
  readResponseTabsPosition,
  restoreResponseTabsPosition,
} from "./http-response-tabs.js";
import {
  bindHTTPResponseLayout,
  effectiveResponseLayout,
  httpResponseLayoutHTML,
  responseLayoutMedia,
} from "./http-response-layout.js";
import {
  bindHTTPSuccessResponse,
  httpSuccessResponseHTML,
  isPopulatedHTTPResponse,
} from "./http-success-response.js";
import {
  namedFormRows,
  requestParameterTabs,
  revealParameterTab,
} from "./http-request-parameter-tabs.js";
import {
  bindHTTPRequestParameterOverflow,
  requestParameterOverflowHTML,
} from "./http-request-parameter-overflow.js";
import {
  bindHTTPPostActions,
  httpPostActionsHTML,
} from "./http-post-actions.js";
import { bindHTTPPreActions, httpPreActionsHTML } from "./http-pre-actions.js";
import {
  bindHTTPScriptSnippets,
  httpScriptSnippetWorkspaceHTML,
} from "./http-script-snippets.js";
import {
  addHTTPPreWait,
  createHTTPPreWaitDrafts,
  httpPreWaitHTML,
  isHTTPPreWait,
  supportsHTTPPreWait,
  validateHTTPPreWaits,
  waitDraftError,
} from "./http-pre-wait.js";
import {
  debugHeaderNameListHTML,
  debugPairSelection,
  debugPairComposer,
  debugPairFromKey,
  debugQueryEquality,
  debugQueryEqualityLabel,
  ownsDebugPairComposer,
} from "./debug-pair-composer.js";
import {
  bindDebugURLQuery,
  debugURLQueryContents,
  expireLiteralURLQueryRows,
  pruneLiteralURLQueryRows,
} from "./debug-url-query.js";
import {
  canComposeDesignPair,
  designPairComposer,
  isDesignPairKind,
} from "./design-pair-composer.js";
import {
  bindDesignQueryTypeMenu,
  designQueryMetadataHTML,
  designQueryTypeMenuHTML,
  prepareDesignQueryType,
} from "./design-query-metadata.js";
import {
  changedProvisionalQuery,
  createProvisionalQuery,
  provisionalQueryDefaults,
  provisionalQueryEnabled,
  provisionalQueryNotice,
  provisionalQueryRow,
} from "./design-query-provisional.js";
import {
  httpRequestActions,
  requestCurlAction,
} from "./http-request-actions.js";
import {
  designResponsePanel,
  responseSelection,
  editDesignResponseHeader,
  addDesignResponseStringHeader,
  editDesignResponseRoot,
  responseRootTypeFields,
  headerEditorFields,
  exampleMedia,
  scopedResponseExamples,
  designExampleTarget,
  prepareDesignExampleBody,
  supportsDesignExamples,
} from "./design-response.js";
import {
  createDesignResponseSettingsDrafts,
  unappliedDesignResponseSettings,
  unappliedDesignResponseHeader,
  unappliedDesignResponseExample,
  unchangedResponseDefinitions,
} from "./design-response-settings-draft.js";
import {
  documentCounts,
  documentWorkspaceTabs,
  prepareWorkspaceDocumentLinks,
  workspaceDocumentById,
  workspaceDocumentHTML,
} from "./workspace-document.js";
import { bindWorkspaceDocumentScroll } from "./workspace-document-scroll.js";
import { markdownEdit, markdownTools } from "./design-markdown.js";
import { insertTextareaText } from "./textarea-edit-history.js";
import { emptyCasePanel, populatedCasePanel } from "./case-empty-view.js";
import {
  cookieManagerHTML,
  environmentDialogHTML,
  environmentDialogShell,
  mountEnvironmentDialog,
} from "./environment-dialog.js";
import { bindMCPDatabase } from "./mcp-database-view.js";
import {
  isMCPActivityReceipt,
  mcpTopStatusButton,
  updateMCPTopStatus,
} from "./mcp-top-status.js";
import {
  loadDatabasePreviewCapabilities,
  isPreviewDatabase,
  readDatabasePreviewConnection,
} from "./sqlserver-preview-ui.js";
import {
  capturePlanHistoryFocus,
  restorePlanHistoryFocus,
} from "./plan-history-focus.js";
import {
  protocolHistoryView,
  applyProtocolHistoryFilters,
  protocolHistoryDetail,
  prepareProtocolHistoryExport,
} from "./protocol-history-view.js";
import {
  bindRecentHistoryFilter,
  recentHistoryPage,
} from "./recent-history-view.js";
import {
  openRecentPreview,
  savedPreviewContent,
  sentPreviewContent,
} from "./recent-preview.js";
import {
  recentSavedTrashAvailable,
  recentSavedTrashTargets,
} from "./recent-saved-trash.js";
import {
  createGrpcStreamState,
  renderGrpcStream,
  bindGrpcStream,
  invalidateGrpcStream,
} from "./grpc-stream-workbench.js";
import {
  createSocketIOState,
  createSocketIOController,
  selectSocketIO,
  socketIOCanSendTabMessage,
  syncSocketIOTabPayloadControls,
  invalidateSocketIO,
  socketIOResponseExampleBody,
  renderSocketIO,
  bindSocketIO,
} from "./socketio-workbench.js";
import { socketIOListenerRows } from "./socketio-listeners.js";
import {
  socketIOSchemaHasModels,
  validateSocketIOExampleSchema,
} from "./socketio-example-schema.js";
import { bindSocketIOSchemaTable } from "./socketio-schema-table.js";
import {
  createGrpcUnaryState,
  createGrpcUnaryController,
  renderGrpcUnary,
  bindGrpcUnary,
  prepareGrpcProtoSelection,
  selectGrpcUnary,
  invalidateGrpcUnary,
} from "./grpc-unary-workbench.js";
import {
  scopedExportResources,
  scopedExportSelectionHTML,
  bindScopedExportSelection,
  readScopedExportInput,
  assertScopedExportPreview,
  scopedExportConfirmationHTML,
  scopedExportRequest,
  assertScopedExportResult,
} from "./scoped-export-view.js";
import {
  bindGraphQLExportNotice,
  graphqlExportNoticeHTML,
} from "./graphql-export-notice.js";
import { createProtocolSessionController } from "./protocol-session-controller.js";
import {
  planStructureEditor,
  bindPlanStructureEditor,
} from "./plan-structure-editor.js";
import { createProjectImportGuard } from "./project-import-guard.js";
const projectImports = createProjectImportGuard();
import { createNativeRequestLifecycle } from "./native-request-lifecycle.js";
const nativeRequestLifecycle = createNativeRequestLifecycle();
// All admitted reads compete; a canceled picker read does not replace the mounted workspace.
let projectOpenRequestSequence = 0;
let projectOpenSequence = 0;
let bodyGenerationSequence = 0;
import { mysqlPortInput, mongoPortInput } from "./mysql-port-input.js";
import { parseDatabaseParameterJSON } from "./database-parameter-json.js";
import {
  parseApipostFunctionTemplate,
  isApipostFunctionSource,
  apipostFunctionSourceGroups,
} from "./apipost-function-template.js";
import {
  bindLocalProjectImport,
  localProjectImportMarkup,
} from "./local-project-import.js";
import {
  assertOpenAPIApplyReceipt,
  assertOpenAPIReview,
  openAPIReviewMarkup,
  readDefinitionFileReviewInput,
} from "./openapi-file-review.js";
import {
  assertOpenAPISubsetPlan,
  bindOpenAPISelection,
  apipostFileSelectionScope,
  openAPISelectionScope,
  scopedOpenAPIInput,
} from "./openapi-file-selection.js";
import { selectedDirectoryDocument } from "./apipost-directory-input.js";
import { createCaseResultStore } from "./case-result-store.js";
import { runCaseBatch, caseEvidence } from "./case-batch.js";
import { moveSelectedCases, deleteSelectedCases } from "./case-selection.js";
import {
  caseCards,
  caseRunOrder,
  caseFolderPath,
  saveCaseFolder,
  removeEmptyCaseFolder,
} from "./case-folders.js";
import {
  validateParameterDescriptions,
  parameterDescriptionChoices,
} from "./parameter-descriptions.js";
import { importedScriptTasksHTML } from "./imported-script-tasks.js";
import {
  scriptURLModeOptions,
  scriptURLModeNotice,
} from "./script-url-mode.js";
import { assertionCounts } from "./assertion-state.js";
import { createScriptDraft, applyScriptDraft } from "./script-draft.js";
import { mockURL, mockDebugTarget } from "./mock-target.js";
import { editResponseExample } from "./response-example.js";
import {
  captureAfterSendExample,
  createDebugExampleDrafts,
  debugExampleChoices,
  debugExamplesHTML,
  editableDebugExample,
  prepareDebugExampleMetadata,
} from "./http-debug-examples.js";
import { applySelectedFormFile } from "./form-file-selection.js";
import {
  binaryBodyHTML,
  bindBinaryBodyEditor,
  prepareBinaryBodyChange,
} from "./binary-body-editor.js";
import { variableRows } from "./variable-definitions.js";
import {
  globalParameterWorkspaceIssue,
  mountWorkspaceGlobalParameters,
  workspaceGlobalParametersHTML,
} from "./workspace-global-parameters.js";
import { mountVariableEditor } from "./variable-editor.js";
import {
  mountWorkspaceGlobalVariables,
  workspaceGlobalVariablesHTML,
} from "./workspace-global-variables.js";
import {
  inferSchemaFromJSON,
  inferSchemaFromMySQL,
  inferSchemaFromXML,
} from "./schema-inference.js";
import {
  saveModelFolder,
  removeEmptyModelFolder,
} from "./model-folder-actions.js";
import { saveModel } from "./model-edit.js";
import { setWorkspaceModelFieldRequired } from "./model-workspace-required.js";
import {
  bindModelFieldTypeMenu,
  changeWorkspaceModelFieldType,
} from "./model-workspace-type.js";
import {
  WorkspaceModelDrafts,
  modelDraftPanel,
  modelDraftTab,
} from "./model-workspace.js";
import { modelCards, modelFolderPath } from "./model-folders.js";
import { bindMCPSettings } from "./mcp-settings-view.js";
import { scriptDialectOptions, scriptDialectNotice } from "./script-dialect.js";
import { mountVisualization } from "./visualizer-view.js";
import { bindLocalDocumentImage } from "./document-local-image.js";
import {
  allocateFolderPath,
  folderDisplayName,
  folderDisplayPath,
  folderSettingMaps,
  reservedFolderPaths,
  setFolderDisplayName,
  moveFolderTree,
  validateFolderPath,
} from "./folder-tree.js";
import { loadTiming } from "./load-timing.js";
import { loadWorkspace } from "./load-workspace.js";
import { parseLoadCSV } from "./load-data.js";
import { builtinVariableNames } from "./builtin-variable-catalog.js";
import {
  schemaEditor,
  bindSchemaEditor,
  editRequestResponseDefinition,
  editRequestResponseSettings,
} from "./schema-editor.js";
import { httpAuthPane, httpRequestAuthPane } from "./auth-view.js";
import {
  createDesignPathDrafts,
  designPathTabLabel,
  designPathTable,
  usesDesignPathDraft,
} from "./design-path-draft.js";
import {
  captureDebugAuthOperation,
  debugAuthChoice,
  updateDebugAuthChoice,
  usesDebugAuthChoice,
} from "./debug-auth-choice.js";
import { renderMarkdown } from "./vendor/markdown-renderer.js";
import { attributeFields, attributeChooser } from "./attribute-view.js";
import {
  attributeInputValue,
  validateAttributeDefinitions,
  validateAttributeValues,
  attributeTypes,
} from "./attribute-model.js";
import {
  createDocumentShareWorkspace,
  documentSharePage,
  projectDocumentationPreview,
} from "./document-share-view.js";
import { settingsPanel } from "./settings-view.js";
import { adoptVariableWrites } from "./variable-write-receipt.js";
import { stepEditor, bindStepEditor } from "./step-editor.js";
import {
  dictionaryPanel,
  dictionaryEntryEditor,
  dictionarySidebar,
  dictionaryViewPosition,
  bindDictionaryView,
  bindDictionaryEntryEditor,
  dictionaryValue,
  insertDictionaryField,
  effectiveParameterDictionary,
} from "./dictionary-view.js";
import { renderPlans, renderRuns } from "./plan-view.js";
import { bindPlanInspection } from "./plan-inspection.js";
import {
  bindRawHelper,
  bindRawHelperFixedChooser,
  bindRawHelperMockChooser,
  bindRawHelperVariableChooser,
  bodyDynamicToken,
  rawHelperFixedChooser,
  rawHelperMockChooser,
  rawHelperTabs,
  rawHelperVariableChooser,
  rawHelperVariableNames,
} from "./raw-helper-view.js";
import { createPlanHistoryRefresh } from "./plan-history-refresh.js";
const refreshPlanHistory = createPlanHistoryRefresh();
import {
  bindInterfaceStatusDraft,
  defaultInterfaceStatuses,
  interfaceDefaultStatus,
  interfaceStatuses,
  normalizeInterfaceTags,
  requestStatusOptions,
  resources,
  settingsSidebar,
} from "./resource-view.js";
import { highlightJSON } from "./code-format.js";
import {
  bindModelRawEditor,
  modelRawEditorMarkup,
} from "./model-raw-editor.js";
import { snapshotInterfaceForPlan } from "./plan-snapshots.js";
import {
  exportDocumentation,
  requestDocumentationHTML,
} from "./document-export.js";
import { createCurlPreview } from "./http-curl-preview.js";
import { icon as lineIcon } from "./icons.js";
import { workspaceMarkdownIcon } from "./workspace-markdown-icons.js";
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const uid = () => crypto.randomUUID();
const responses = new Map();
const debugExampleSelections = new WeakMap();
const debugExampleDrafts = createDebugExampleDrafts();
const graphqlResponseFence = createGraphQLResponseFence();
const openDesignDescriptions = new WeakMap();
const designPathDrafts = createDesignPathDrafts();
const designDescriptionScroll = new WeakMap();
let rememberDesignDescriptionScroll;
const designParameterTabs = [
  ["headers", "Header"],
  ["query", "Query"],
  ["path", "Path"],
  ["body", "Body"],
  ["auth", "认证"],
];
let designParameter = "headers";
const designResponseSelections = new Map();
const collapsedDesignResponseRoots = new WeakMap();
const debugAuthDrafts = new WeakMap();
const provisionalQuery = createProvisionalQuery();
const graphqlDrafts = createGraphQLWorkspaceDrafts();
const graphqlSchemaDirectory = createGraphQLSchemaDirectory();
let debugParameterOwner = "";
const designResponseKey = (r) => JSON.stringify([project?.id, r.id]);
const designResponseSettingsDrafts = createDesignResponseSettingsDrafts();
const caseResults = createCaseResultStore();
const sseCaptures = createSSECaptureOwner();
const caseSelections = new Map();
let caseBatch = null;
let singleCaseRun = null;
let genericProtocolCapture = null;
function caseCancellationOwner() {
  return caseBatch?.running ? caseBatch : singleCaseRun;
}
function canCancelCurrentCase() {
  const owner = caseCancellationOwner();
  return (
    mode === "cases" &&
    owner?.projectId === project.id &&
    owner?.sourceRequestId === current
  );
}
function selectedInterfaceCases() {
  const key = project.id + ":" + current;
  const eligible = new Set(
    (project.cases || [])
      .filter((c) => c.sourceRequestId === current)
      .map((c) => c.id),
  );
  const selected = new Set(
    [...(caseSelections.get(key) || [])].filter((id) => eligible.has(id)),
  );
  caseSelections.set(key, selected);
  return selected;
}
function caseSelectionToolbar() {
  const selected = selectedInterfaceCases(),
    all = (project.cases || []).filter((c) => c.sourceRequestId === current);
  return uiHTML`<div class="toolbar case-selection"><div class="case-batch-selection"><label><input type="checkbox" id="select-all-cases" ${all.length && selected.size === all.length ? "checked" : ""} ${busy || !all.length ? "disabled" : ""}> 全选</label><span role="status" data-case-selection-count${selected.size ? "" : " data-empty"}>已选 ${selected.size} 项</span><div class="case-selected-actions"${selected.size ? "" : " hidden"}><button id="run-selected-cases" ${busy || !selected.size ? "disabled" : ""}>运行所选</button><button id="move-selected-cases" ${busy || !selected.size ? "disabled" : ""}>移动所选</button><button id="delete-selected-cases" class="danger" ${busy || !selected.size ? "disabled" : ""}>删除所选</button></div></div><div class="case-list-actions"><button id="new-case-folder" ${busy ? "disabled" : ""}>添加分组</button><button id="new-interface-case" ${busy ? "disabled" : ""}>添加用例</button><button id="run-all-cases" class="primary" ${busy || !all.length ? "disabled" : ""}>全部运行</button>${canCancelCurrentCase() ? uiHTML('<button type="button" id="cancel-case-run">取消运行</button>') : ""}</div></div>${caseBatch?.projectId === project.id && caseBatch?.sourceRequestId === current ? `<p id="case-batch-status" role="status">${uiText(caseBatch.running ? "运行中" : caseBatch.cancelled ? "已取消" : caseBatch.stoppedOnError ? "已停止（调用错误）" : "已完成")} ${caseBatch.completed} / ${caseBatch.total} · 通过 ${caseBatch.passed} · 未通过 ${caseBatch.failed}${caseBatch.currentName ? " · " + esc(caseBatch.currentName) : ""}</p>` : ""}`;
}
const temporaryParameters = new Map();
const workspaceModelDrafts = new WorkspaceModelDrafts();
const collapsedFolders = new Set();
const loadOptions = new Map();
const parameterScopes = new Map();
const pendingOAuth1 = new Set();
let openedDocuments = [];
let activeDocumentId = null;
const extraTabs = new Map();
let activeExtraTab = null;
let protocolServiceInstance;
let workspaceTabOrder = [];
const unlistedWorkspaceDrafts = new WeakSet();
const documentModes = new Map();
let modalRevision = 0;
const curlPreview = createCurlPreview();
let modalFocusHandlers;
let opened = [],
  token = "",
  projects = [],
  project = null,
  current = null,
  page = "apis",
  mode = "debug",
  param = "body",
  responseTab = "body",
  response = null,
  dirty = false,
  saving = false,
  editVersion = 0,
  busy = false,
  runId = "",
  search = "",
  searchType = "all",
  selectedProtocolId = "",
  planId = "",
  planTab = "plans",
  lastRun = null,
  loadResult = null,
  activeSession = null,
  sessionController = null,
  sessionState = {
    phase: "idle",
    warning: "",
    canConnect: false,
    canSend: false,
    canStop: false,
  },
  mcpState = { enabled: false, activities: [] },
  mcpTopStatusUnavailable = false,
  mcpTopStatusKnown = false,
  updateMCPPanel = null,
  mcpPollSequence = 0,
  helperOpen = false,
  bodyExpanded = false,
  responseLayout = "stacked",
  compactUI = false,
  settingsSection = "settings-basic";
const collapsedSettingsGroups = new Set();
const projectLocations = new Map();
let documentPreview = false;
let updateWorkspaceTabScroll;
window.addEventListener("resize", () => updateWorkspaceTabScroll?.());
const httpResponseLayoutMedia = globalThis.matchMedia?.(responseLayoutMedia);
let releaseHTTPResponseLayout,
  releaseHTTPRequestOverflow,
  releaseHTTPPostActions,
  releaseHTTPPreActions;
const httpPreEditors = new WeakMap();
const httpSnippetEditors = new WeakMap();
const httpPreWaitDrafts = createHTTPPreWaitDrafts();
let httpPreOwner;
const httpPostAdvanced = new Set();
const httpPostAdvancedKey = (r) => JSON.stringify([project?.id, r.id]);
const activeHTTPResponseLayout = () =>
  effectiveResponseLayout(
    responseLayout,
    httpResponseLayoutMedia?.matches ?? true,
  );
const rawHelperMedia = globalThis.matchMedia?.(
  "(min-width: 1000px) and (min-height: 720px)",
);
let currentBuild = productBuild();
const manualResponseView = createManualResponseView();
const HTTPModes = new Map();
const HTTPResponseFormats = new Map();
const HTTPResponseEncodings = new Map();
const planDrafts = new Map();
const visiblePlanDraft = () => {
  const draft = planDrafts.get(project?.id);
  return draft?.id === planId ? draft : undefined;
};
const currentPlan = () => visiblePlanDraft() || project?.plans.find((plan) => plan.id === planId);
let rawHelperOwner = null;
let rawHelperState = { tab: "dictionary", query: "" };
const useTabbedRawHelper = () =>
  rawHelperMedia?.matches &&
  activeHTTPResponseLayout() !== "split" &&
  !bodyExpanded &&
  !document.body.classList.contains("dark");
function bodyHelperState(owner) {
  if (rawHelperOwner !== owner) {
    rawHelperOwner = owner;
    rawHelperState = { tab: "dictionary", query: "" };
  }
  return rawHelperState;
}
function refreshResponsiveRawHelper() {
  if (!helperOpen || !$(".debug-raw-helper")) return;
  const before = $(".raw-helper-open");
  if (Boolean(before) === Boolean(useTabbedRawHelper())) return;
  const restoreToggle = before?.contains(document.activeElement);
  collect();
  render(true);
  if (restoreToggle)
    $("#toggle-parameter-helper")?.focus({ preventScroll: true });
}
rawHelperMedia?.addEventListener("change", refreshResponsiveRawHelper);
let socketioWorkbenchState = null,
  socketioWorkbenchProject = "",
  socketioNavigationGeneration = 0,
  socketioWasVisible = false,
  socketioBusyToken = null;
const socketioProjectStates = new Map();
const socketioActiveOperations = new Map();
function socketioEvidenceKey(id) {
  return "socketio-evidence-v1:" + id;
}
function persistSocketIOEvidence(id, state) {
  sessionStorage.setItem(
    socketioEvidenceKey(id),
    JSON.stringify({
      version: 1,
      pendingAckRecovery: state.pendingAckRecovery || null,
      pendingSendRecovery: state.pendingSendRecovery || null,
      creationIntent: state.creationIntent || null,
      uncertainStart: !!state.uncertainStart,
      uncertainSessions: state.uncertainSessions,
      stopProblems: state.stopProblems,
      sessionId: state.session?.id || null,
      sessionClosed:
        state.session?.state === "closed" || state.session?.state === "error",
    }),
  );
  return true;
}
function restoreSocketIOEvidence(id, state) {
  try {
    const raw = sessionStorage.getItem(socketioEvidenceKey(id));
    if (!raw) return;
    const value = JSON.parse(raw);
    const boundedId = (id) =>
      typeof id === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(id);
    const uuid = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
    if (
      value.version !== 1 ||
      (value.creationIntent != null &&
        (!uuid(value.creationIntent.instanceId) ||
          !uuid(value.creationIntent.intentId) ||
          !boundedId(value.creationIntent.definitionId))) ||
      (value.pendingSendRecovery != null &&
        (!uuid(value.pendingSendRecovery.id) ||
          !boundedId(value.pendingSendRecovery.sessionId) ||
          !Number.isSafeInteger(value.pendingSendRecovery.sequence) ||
          value.pendingSendRecovery.sequence < 1)) ||
      (value.pendingAckRecovery != null &&
        (typeof value.pendingAckRecovery !== "object" ||
          [
            value.pendingAckRecovery.sessionId,
            value.pendingAckRecovery.ackId,
          ].some(
            (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
          ))) ||
      typeof value.uncertainStart !== "boolean" ||
      !Array.isArray(value.uncertainSessions) ||
      value.uncertainSessions.some(
        (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
      ) ||
      value.uncertainSessions.length > 100 ||
      !Array.isArray(value.stopProblems) ||
      value.stopProblems.length > 100 ||
      value.stopProblems.some(
        (x) => typeof x !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(x),
      ) ||
      (value.sessionId !== null &&
        (typeof value.sessionId !== "string" ||
          !/^[A-Za-z0-9_-]{1,200}$/.test(value.sessionId)))
    )
      throw Error("无效恢复记录");
    if (value.creationIntent) {
      const { instanceId, intentId, definitionId } = value.creationIntent;
      state.creationIntent = { instanceId, intentId, definitionId };
    }
    if (value.pendingSendRecovery) {
      const { id, sequence, sessionId } = value.pendingSendRecovery;
      state.pendingSendRecovery = { id, sequence, sessionId };
    }
    state.pendingAckRecovery = value.pendingAckRecovery
      ? {
          sessionId: value.pendingAckRecovery.sessionId,
          ackId: value.pendingAckRecovery.ackId,
        }
      : null;
    state.uncertainStart = value.uncertainStart;
    state.uncertainSessions = value.uncertainSessions;
    state.stopProblems = value.stopProblems;
    if (value.sessionId)
      state.session = {
        id: value.sessionId,
        type: "socketio",
        state: value.sessionClosed ? "closed" : "connecting",
        events: [],
        definition: {},
      };
    state.notice =
      "已恢复本页操作标记；状态尚未核实，请只读刷新或列出会话。不会自动重连或重发。";
  } catch {
    state.uncertainStart = true;
    state.notice =
      "无法读取操作恢复标记，新连接已阻止。请核对原服务会话，不会自动重试。";
  }
}
function syncSocketIOWorkbench() {
  const tab = visibleExtraTab();
  const tabState = tab?.type === "socketio" ? tab.state : null;
  if (tabState && socketioWorkbenchState !== tabState) {
    if (socketioWorkbenchState) invalidateSocketIO(socketioWorkbenchState);
    if (!tab.recovered) {
      restoreSocketIOEvidence(project.id + ":" + tab.id, tabState);
      tab.recovered = true;
    }
    socketioWorkbenchState = tabState;
    socketioWorkbenchProject = project.id;
    socketioNavigationGeneration++;
  } else if (
    !tabState &&
    (socketioWorkbenchProject !== project?.id ||
      (page === "socketio" &&
        socketioWorkbenchState !==
          socketioProjectStates.get(project?.id || "")))
  ) {
    if (socketioWorkbenchState) invalidateSocketIO(socketioWorkbenchState);
    socketioWorkbenchProject = project?.id || "";
    socketioWorkbenchState = socketioProjectStates.get(
      socketioWorkbenchProject,
    );
    if (!socketioWorkbenchState) {
      socketioWorkbenchState = createSocketIOState();
      restoreSocketIOEvidence(socketioWorkbenchProject, socketioWorkbenchState);
      socketioProjectStates.set(
        socketioWorkbenchProject,
        socketioWorkbenchState,
      );
    }
    socketioNavigationGeneration++;
  }
  if (socketioWasVisible && page !== "socketio") {
    invalidateSocketIO(socketioWorkbenchState);
    socketioNavigationGeneration++;
  }
  socketioWasVisible = page === "socketio";
}
async function persistProtocolDefinition(owner, tab, field, definition) {
  const previous = owner.settings?.[field];
  const previousEditors = owner.settings?.wireTabEditors;
  const existing = previous?.find((item) => item.id === definition.id);
  const editor = tab && (tab.dirty || previousEditors?.[definition.id])
    ? protocolMessageEditor(tab)
    : null;
  owner.settings ??= {};
  owner.settings[field] = [
    ...(previous || []).filter((item) => item.id !== definition.id),
    {
      ...structuredClone(definition),
      ...protocolOrganization(existing || (tab?.folder ? { folder: tab.folder } : {})),
    },
  ];
  if (editor) {
    owner.settings.wireTabEditors = {
      ...previousEditors,
      [definition.id]: editor,
    };
  }
  mark();
  try {
    const receipt = await save();
    if (receipt?.owner !== owner || receipt.applied !== project)
      throw Error("项目或编辑已变化，请核对定义保存结果");
    const saved = receipt.applied.settings[field].find((item) => item.id === definition.id);
    if (tab && saved) {
      tab.definition = saved;
      tab.dirty = false;
    }
    return saved;
  } catch (error) {
    rollbackProjectSave(error, () => {
      if (previous === undefined) delete owner.settings[field];
      else owner.settings[field] = previous;
      if (editor) {
        if (previousEditors === undefined) delete owner.settings.wireTabEditors;
        else owner.settings.wireTabEditors = previousEditors;
      }
    });
    throw error;
  }
}

function bindSocketIOWorkbench() {
  const root = $("#socketio-workbench");
  if (!root) return;
  const tab = root.classList?.contains("api-wire-tab")
    ? visibleExtraTab()
    : null;
  const state = socketioWorkbenchState,
    navigation = socketioNavigationGeneration;
  let owner = project,
    version = editVersion,
    ownBusy = null;
  const current = () => {
    if (
      project !== owner ||
      editVersion !== version ||
      page !== "socketio" ||
      socketioWorkbenchState !== state ||
      socketioNavigationGeneration !== navigation
    )
      throw Error("项目或面板已变化，未应用迟到结果");
  };
  const rebindSaved = () => {
    if (project?.id === owner.id && socketioWorkbenchState === state) {
      owner = project;
      version = editVersion;
    }
  };
  const controller = bindSocketIO(root, {
    ownerReceipts: true,
    draftId: tab?.id,
    liveListeners: Boolean(tab),
    state,
    definitions: project.settings?.socketioDefinitions || [],
    uid,
    onMessageEdit: tab ? () => {
      const message = tab.messages[tab.messageIndex];
      message.body = state.tabPayload;
      message.format = state.tabPayloadFormat;
      markProtocolMessageDraft(tab);
    } : undefined,
    onListenerEdit: tab ? () => markProtocolMessageDraft(tab) : undefined,
    confirmDiscard: () =>
      confirm("当前Socket.IO定义草稿未保存，确定切换定义？"),
    assertCurrent: current,
    persistEvidence: (value) =>
      persistSocketIOEvidence(tab ? owner.id + ":" + tab.id : owner.id, value),
    onChange: (preserveEditingFocus = false) => {
      if (
        page === "socketio" &&
        socketioWorkbenchState === state &&
        socketioNavigationGeneration === navigation
      ) {
        const active = tab ? document.activeElement : null;
        const editorFocus = active?.closest("#socketio-listeners,#socketio-example-editor,#socketio-payload-schema,#socketio-payload-generate") ? active.id : "";
        render(preserveEditingFocus);
        if (editorFocus && document.activeElement === document.body)
          document.getElementById(editorFocus)?.focus({ preventScroll: true });
      }
    },
    setBusy: (value, kind) => {
      if (value) {
        current();
        if (busy || saving) throw Error("请等待当前请求或保存结束");
        if (["connect", "send", "ack", "save"].includes(kind)) {
          if (state.stopProblems.length)
            throw Error(
              "前次停止或记录保存仍需核对；请先只读刷新或显式停止保存，未开始新操作",
            );
          nativeRequestLifecycle.assertCanSave(owner.id);
          projectImports.assertCanSave(owner.id);
          if (dirty && !tab)
            throw Error("项目有未保存修改；请先保存，未自动保存");
        }
        ownBusy = { state };
        socketioBusyToken = ownBusy;
        busy = true;
      } else if (
        socketioBusyToken?.state === state &&
        !state.pending &&
        !state.stopPending
      ) {
        socketioBusyToken = null;
        ownBusy = null;
        busy = false;
      }
    },
    get: (action) => {
      current();
      if (
        !/^socketio-sessions(?:\/[A-Za-z0-9_-]+)?$/.test(action) &&
        !/^socketio-creation-intents\/[a-f0-9-]{36}\/[a-f0-9-]{36}$/.test(
          action,
        )
      )
        throw Error("未知Socket.IO读取");
      return api("/projects/" + owner.id + "/" + action);
    },
    post: async (action, body) => {
      current();
      if (action === "socketio-creation-intents")
        return api("/projects/" + owner.id + "/" + action, "POST", body);
      if (
        !/^socketio-sessions(?:\/[A-Za-z0-9_-]+\/(?:send|ack|stop|watch))?$/.test(
          action,
        )
      )
        throw Error("未知Socket.IO操作");
      if (action.endsWith("/watch"))
        return api("/projects/" + owner.id + "/" + action, "POST", body);
      const stopping = action.endsWith("/stop");
      // A stop must remain possible while send is pending, or after uncertainty.
      const sharedOperation = stopping
        ? socketioActiveOperations.get(owner.id)
        : null;
      const operation =
        sharedOperation ||
        (stopping
          ? projectImports.beginRecovery(owner.id)
          : projectImports.begin(owner.id, "execution"));
      if (!stopping) socketioActiveOperations.set(owner.id, operation);
      try {
        const result = await api(
          "/projects/" + owner.id + "/" + action,
          "POST",
          body,
        );
        if (stopping && result?.recordSaved !== true)
          operation?.requireReconciliation();
        return result;
      } catch (error) {
        operation?.requireReconciliation();
        throw error;
      } finally {
        if (!sharedOperation) {
          operation.finish();
          if (socketioActiveOperations.get(owner.id) === operation)
            socketioActiveOperations.delete(owner.id);
        }
      }
    },
    saveDefinition: async (definition) => {
      current();
      if (dirty && !tab) throw Error("项目有未保存修改；未自动保存其他草稿");
      try {
        return await persistProtocolDefinition(owner, tab, "socketioDefinitions", definition);
      } finally {
        rebindSaved();
      }
    },
  });
  if (tab) {
    bindTabbedProtocolControls(tab, root, "#socketio-name");
    bindProtocolMessageList(tab, root);
    const session = state.session;
    if (
      !state.pending &&
      !state.stopPending &&
      session &&
      ["connecting", "open"].includes(session.state)
    ) {
      const pollWhenIdle = () => {
        if (!root.isConnected) return;
        if (document.activeElement?.matches('textarea, input:not([type="checkbox"]), select'))
          setTimeout(pollWhenIdle, 900);
        else controller.poll({ background: true }).catch(() => {});
      };
      setTimeout(pollWhenIdle, 900);
    }
  }
}

let grpcWorkbenchState = null,
  grpcWorkbenchProject = "",
  grpcNavigationGeneration = 0,
  grpcWasVisible = false,
  grpcBusyToken = null;
function syncGrpcWorkbench() {
  const tab = visibleExtraTab();
  const tabState = tab?.type === "grpc" ? tab.state : null;
  if (tabState && grpcWorkbenchState !== tabState) {
    if (grpcWorkbenchState) invalidateGrpcUnary(grpcWorkbenchState);
    grpcWorkbenchState = tabState;
    grpcWorkbenchProject = project.id;
    grpcNavigationGeneration++;
  } else if (
    !tabState &&
    (grpcWorkbenchProject !== project?.id ||
      (page === "grpc" && grpcWorkbenchState === activeExtraTab?.state))
  ) {
    if (grpcWorkbenchState) invalidateGrpcUnary(grpcWorkbenchState);
    grpcWorkbenchState = createGrpcUnaryState();
    grpcWorkbenchProject = project?.id || "";
    grpcNavigationGeneration++;
  }
  if (grpcWasVisible && page !== "grpc") {
    invalidateGrpcUnary(grpcWorkbenchState);
    grpcNavigationGeneration++;
  }
  grpcWasVisible = page === "grpc";
}
function bindGrpcWorkbench() {
  const root = $("#grpc-unary-workbench");
  if (!root) return;
  const tab = root.classList?.contains("api-wire-tab")
    ? visibleExtraTab()
    : null;
  const state = grpcWorkbenchState,
    navigation = grpcNavigationGeneration;
  let owner = project,
    version = editVersion,
    ownBusy = null;
  const current = () => {
    if (
      project !== owner ||
      editVersion !== version ||
      page !== "grpc" ||
      grpcWorkbenchState !== state ||
      grpcNavigationGeneration !== navigation
    )
      throw Error("项目或面板已变化，未应用迟到结果");
  };
  const assertCanStart = () => {
    current();
    if (saving) throw Error("请等待项目保存结束");
    nativeRequestLifecycle.assertCanSave(owner.id);
    projectImports.assertCanSave(owner.id);
  };
  const rebindSaved = () => {
    if (project?.id === owner.id && grpcWorkbenchState === state) {
      owner = project;
      version = editVersion;
    }
  };
  const controller = bindGrpcUnary(root, {
    allowDraft: Boolean(tab),
    draftId: tab?.id,
    state,
    definitions: project.settings?.grpcDefinitions || [],
    uid,
    onMessageEdit: tab ? () => {
      tab.messages[tab.messageIndex].body = state.message;
      markProtocolMessageDraft(tab);
    } : undefined,
    onMetadataEdit: tab ? (rows) => {
      tab.grpcMessageGroup.metadataRows = rows;
      markProtocolMessageDraft(tab);
    } : undefined,
    confirmDiscard: () => confirm("当前gRPC定义草稿未保存，确定切换定义？"),
    assertCurrent: current,
    onChange: (preserveEditingFocus = false) => {
      if (
        page === "grpc" &&
        grpcWorkbenchState === state &&
        grpcNavigationGeneration === navigation
      )
        render(preserveEditingFocus);
    },
    setBusy: (value) => {
      if (value) {
        assertCanStart();
        if (busy || saving) throw Error("请等待当前请求或保存结束");
        if (dirty && !tab)
          throw Error("项目有未保存修改；请先保存后重新操作，未自动保存");
        ownBusy = {};
        grpcBusyToken = ownBusy;
        busy = true;
      } else if (ownBusy && grpcBusyToken === ownBusy) {
        grpcBusyToken = null;
        ownBusy = null;
        busy = false;
      }
    },
    post: async (action, body) => {
      current();
      if (
        ![
          "grpc-schema",
          "grpc-request-example",
          "grpc-reflection",
          "grpc-run",
          "grpc-draft-run",
        ].includes(action)
      )
        throw Error("未知gRPC操作");
      const call = action === "grpc-run" || action === "grpc-draft-run";
      const network = call || action === "grpc-reflection";
      const operation = network
        ? projectImports.begin(owner.id, "execution")
        : null;
      try {
        const result = await api(
          "/projects/" + owner.id + "/" + action,
          "POST",
          body,
        );
        if (call && result?.recordSaved !== true)
          operation.requireReconciliation();
        return result;
      } catch (error) {
        if (call) operation.requireReconciliation();
        throw error;
      } finally {
        operation?.finish();
      }
    },
    cancelRun: (runId) => api("/cancel", "POST", { id: runId }),
    saveDefinition: async (definition) => {
      current();
      if (dirty && !tab) throw Error("项目有未保存修改；未自动保存其他草稿");
      try {
        return await persistProtocolDefinition(owner, tab, "grpcDefinitions", definition);
      } finally {
        rebindSaved();
      }
    },
  });
  if (tab) {
    bindTabbedProtocolControls(tab, root, "#grpc-name");
    bindProtocolMessageList(tab, root);
    const shouldReflect = tab.reflectOnOpen;
    const shouldInspect = tab.inspectOnOpen;
    tab.reflectOnOpen = false;
    tab.inspectOnOpen = false;
    if (shouldReflect || shouldInspect)
      queueMicrotask(async () => {
        if (!root.isConnected || visibleExtraTab() !== tab) return;
        if (shouldReflect) {
          await controller.reflect();
          if (visibleExtraTab() !== tab) return;
          const service = state.reflectedServices.find(
            (item) => !item.name.startsWith("grpc.reflection."),
          );
          if (service) await controller.reflect(service.name);
          else {
            tab.protoOpen = true;
            render();
          }
        } else await controller.inspect();
      });
  }
}

function selectProtocolMessage(tab, index) {
  const message = tab.messages[index];
  tab.messageIndex = index;
  if (tab.type === "socketio") {
    tab.state.tabPayload = message.body;
    tab.state.tabPayloadFormat = message.format;
  } else {
    tab.grpcMessageGroup.activeMessage = index;
    tab.state.message = message.body;
  }
}

function showGrpcMessageGroup(tab) {
  const { service, method } = tab.state.definition;
  const key = JSON.stringify([service, method]);
  let group = tab.grpcMessageGroups.get(key);
  if (!group) {
    group = {
      service,
      method,
      messages: [{ name: uiText("自定义参数"), body: "" }],
      activeMessage: 0,
    };
    tab.grpcMessageGroups.set(key, group);
  }
  if (tab.grpcMessageGroup === group) return;
  tab.grpcMessageGroup = group;
  const saved = tab.state.saved;
  if (
    !group.metadataRows && saved?.requiredMetadata?.length &&
    saved.service === service && saved.method === method
  ) {
    group.metadataRows = saved.requiredMetadata.map((key) => ({ key, description: "", enabled: true }));
    group.stored = true;
  }
  tab.state.metadataRows = structuredClone(group.metadataRows ?? []);
  tab.messages = group.messages;
  selectProtocolMessage(tab, group.activeMessage);
}

function protocolMessageEditor(tab) {
  if (tab.type === "socketio")
    return structuredClone({
      messages: tab.messages,
      activeMessage: tab.messageIndex,
      event: tab.state.event,
      expectAck: tab.state.expectAck,
      ...(tab.state.listenerRows.length ? { listenerRows: tab.state.listenerRows } : {}),
    });
  const grpcMessages = [...tab.grpcMessageGroups.values()]
    .filter(({ service, method, stored }) =>
      stored && tab.state.services.some((item) =>
        item.name === service && item.methods.some((entry) => entry.name === method),
      ),
    )
    .map(({ service, method, messages, metadataRows }) => ({
      service, method, messages, ...(metadataRows !== undefined ? { metadataRows } : {}),
    }));
  return structuredClone({ grpcMessages });
}

function markProtocolMessageDraft(tab) {
  tab.dirty = true;
  if (tab.grpcMessageGroup) tab.grpcMessageGroup.stored = true;
  if (visibleExtraTab() === tab)
    $(".tab.selected")?.setAttribute("data-draft-tab", "");
}

function bindProtocolMessageList(tab, root) {
  const row = (index) => `[data-protocol-message="${index}"]`;
  const exampleEditor = root.querySelector("#socketio-example-editor");
  const exampleFormat = root.querySelector("#socketio-example-format");
  const exampleBody = root.querySelector("#socketio-example-body");
  const exampleSchema = root.querySelector("#socketio-example-schema");
  const exampleGenerate = root.querySelector("#socketio-example-generate");
  const payload = root.querySelector("#socketio-payload");
  const payloadFormat = root.querySelector("#socketio-payload-format");
  const payloadSchema = root.querySelector("#socketio-payload-schema");
  const payloadGenerate = root.querySelector("#socketio-payload-generate");
  const payloadSend = root.querySelector("#socketio-send");
  const updateRequestActions = () => {
    payloadSchema.disabled = payloadGenerate.disabled = payloadFormat.value !== "JSON";
    payloadSend.disabled = !socketIOCanSendTabMessage(tab.state);
  };
  payloadFormat?.addEventListener("change", updateRequestActions);
  if (exampleEditor) {
    exampleEditor.ontoggle = () => {
      if (exampleEditor.isConnected) tab.responseExampleOpen = exampleEditor.open;
    };
    const editExample = (event) => {
      const message = tab.messages[tab.messageIndex];
      const format = exampleFormat.value;
      const changingFormat = event.target === exampleFormat;
      const body = changingFormat ? (message.response?.body ?? "") : exampleBody.value;
      const schema = message.response?.schema;
      if (body || format !== "Text" || schema)
        message.response = { format, body, ...(schema ? { schema } : {}) };
      else delete message.response;
      if (changingFormat) {
        exampleBody.value = socketIOResponseExampleBody(message.response);
        exampleSchema.disabled = format !== "JSON";
        exampleGenerate.disabled = format !== "JSON";
      }
      markProtocolMessageDraft(tab);
    };
    exampleFormat.onchange = editExample;
    exampleBody.oninput = editExample;
  }
  const owner = project.id;
  const owns = () => project.id === owner && visibleExtraTab() === tab;
  const focus = (selector) => {
    if (owns()) $(".api-wire-tab")?.querySelector(selector)?.focus();
  };
  for (const request of [true, false]) {
    const schemaButton = request ? payloadSchema : exampleSchema;
    const generateButton = request ? payloadGenerate : exampleGenerate;
    if (!schemaButton || !generateButton) continue;
    const format = request ? payloadFormat : exampleFormat;
    const read = (message) => request
      ? { format: message.format, body: message.body, schema: message.requestSchema }
      : message.response;
    let generating = false;
    generateButton.onclick = async () => {
      const message = tab.messages[tab.messageIndex], previous = read(message);
      if (previous?.format !== "JSON" || generating) return;
      const schema = structuredClone(previous.schema ?? { type: "object" });
      const receipt = JSON.stringify(previous);
      const current = () => owns() && tab.messages[tab.messageIndex] === message && JSON.stringify(read(message)) === receipt;
      generating = true;
      generateButton.disabled = true;
      try {
        const { sample } = await api("/projects/" + owner + "/sample", "POST", { schema, socketioExample: true });
        if (!current() || !root.isConnected || $("#dialog").open) return;
        const body = JSON.stringify(sample, null, 4);
        if (request) {
          message.body = tab.state.tabPayload = payload.value = body;
          payloadSend.disabled = !socketIOCanSendTabMessage(tab.state);
          markProtocolMessageDraft(tab);
          return;
        }
        modal(
          "生成响应示例",
          uiHTML`<p>应用后替换当前消息的响应示例。</p><pre>${esc(body)}</pre>`,
          () => {
            if (!current()) throw Error("消息已变化，请重新选择");
            message.response = { ...previous, body };
            // A session poll can replace the editor while the preview is open.
            const editor = $(".api-wire-tab #socketio-example-body");
            if (editor) editor.value = body;
            markProtocolMessageDraft(tab);
          },
          "应用到示例",
          () => focus("#socketio-example-generate"),
        );
      } catch (error) {
        if (current()) toast(uiText(error.message));
      } finally {
        generating = false;
        if (generateButton.isConnected) {
          generateButton.disabled = format.value !== "JSON";
          if (request && owns() && document.activeElement === document.body)
            focus("#socketio-payload-generate");
        }
      }
    };
    schemaButton.onclick = () => {
      const message = tab.messages[tab.messageIndex];
      const initial = read(message)?.schema ?? { type: "object" };
      let view = "fields", readFields;
      const feedback = (message) => {
        const error = $("#socketio-example-schema-error");
        error.textContent = uiText(message);
        error.hidden = !message;
      };
      const readRaw = () => {
        let schema;
        try { schema = JSON.parse($("#socketio-example-schema-raw").value); }
        catch { throw Error("请输入有效的 JSON 数据结构"); }
        validateSocketIOExampleSchema(schema);
        return schema;
      };
      modal(
        request ? "请求数据结构" : "响应数据结构",
        uiHTML`<section class="socketio-schema-modal">
          <div class="wire-panel-tabs" role="group" aria-label="${esc(uiText(request ? "请求结构视图" : "响应结构视图"))}">
            <button type="button" id="socketio-schema-fields-view" class="ghost">字段表</button>
            <button type="button" id="socketio-schema-raw-view" class="ghost">Raw 编辑</button>
          </div>
          <div id="socketio-schema-fields"></div>
          <label id="socketio-schema-raw-pane" class="wire-code" hidden>${esc(uiText(request ? "请求数据结构 JSON" : "响应数据结构 JSON"))}<textarea id="socketio-example-schema-raw" spellcheck="false">\n${esc(JSON.stringify(initial, null, 4))}</textarea></label>
          <p class="muted">支持当前项目的基础对象模型。Mock 支持 JSON 字面量和内置函数。</p>
          <p id="socketio-example-schema-error" class="field-error" role="alert" hidden></p>
        </section>`,
        () => {
          if (!owns() || tab.messages[tab.messageIndex] !== message || read(message)?.format !== "JSON")
            throw Error("消息已变化，请重新选择");
          const schema = view === "fields" ? readFields() : readRaw();
          validateSocketIOExampleSchema(schema);
          const editable = request ? message : message.response;
          const key = request ? "requestSchema" : "schema";
          if (schema.type === "object" && Object.keys(schema).length === 1)
            delete editable[key];
          else editable[key] = schema;
          markProtocolMessageDraft(tab);
        },
        "确定",
        () => focus("#" + schemaButton.id),
        (message) => {
          feedback(message);
          if (view === "raw") $("#socketio-example-schema-raw").focus({ preventScroll: true });
        },
      );
      const fieldPanel = $("#socketio-schema-fields"), rawPanel = $("#socketio-schema-raw-pane");
      const fieldsView = $("#socketio-schema-fields-view"), rawView = $("#socketio-schema-raw-view");
      const rawInput = $("#socketio-example-schema-raw");
      const show = (next) => {
        view = next;
        fieldPanel.hidden = view !== "fields";
        rawPanel.hidden = view !== "raw";
        fieldsView.setAttribute("aria-pressed", String(view === "fields"));
        rawView.setAttribute("aria-pressed", String(view === "raw"));
        (view === "fields" ? fieldsView : rawInput).focus({ preventScroll: true });
      };
      const showFields = (schema) => {
        readFields = bindSocketIOSchemaTable(fieldPanel, schema, {
          esc,
          feedback,
          tableLabel: request ? "请求字段" : "响应字段",
          models: new Map((project.dictionary ?? []).map((model) => [model.id, model])),
        });
        show("fields");
      };
      fieldsView.onclick = () => {
        if (view === "fields") return;
        try { showFields(readRaw()); feedback(""); }
        catch (error) { feedback(error.message); }
      };
      rawView.onclick = () => {
        if (view === "raw") return;
        try {
          rawInput.value = JSON.stringify(readFields(), null, 4);
          show("raw");
          feedback("");
        } catch (error) { feedback(error.message); }
      };
      try { showFields(initial); }
      catch (error) { show("raw"); feedback(error.message); }
    };
  }
  const choose = (index) => {
    selectProtocolMessage(tab, index);
    for (const button of root.querySelectorAll("[data-protocol-message]")) {
      const selected = Number(button.dataset.protocolMessage) === index;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", selected);
    }
    const body = root.querySelector(tab.type === "grpc" ? "#grpc-message" : "#socketio-payload");
    body.value = tab.messages[index].body;
    if (payloadFormat) {
      syncSocketIOTabPayloadControls(root, tab.state);
      updateRequestActions();
    }
    if (exampleEditor) {
      const example = tab.messages[index].response;
      exampleFormat.value = example?.format || "Text";
      exampleBody.value = socketIOResponseExampleBody(example);
      exampleSchema.disabled = exampleFormat.value !== "JSON";
      exampleGenerate.disabled = exampleFormat.value !== "JSON";
    }
  };
  const rename = (button) => {
    const index = Number(button.dataset.protocolMessage);
    choose(index);
    const message = tab.messages[index];
    const input = document.createElement("input");
    input.setAttribute("aria-label", uiText("消息名称"));
    input.maxLength = 200;
    input.value = message.name;
    button.replaceWith(input);
    let finished = false;
    const finish = (restoreFocus) => {
      if (finished || !input.isConnected) return;
      finished = true;
      const name = input.value.trim();
      if (name && name !== message.name) {
        message.name = name;
        button.textContent = button.title = name;
        const remove = input.parentElement.querySelector("[data-protocol-message-remove]");
        if (remove) {
          remove.title = uiText("删除消息 {name}", { name });
          remove.setAttribute("aria-label", remove.title);
        }
        markProtocolMessageDraft(tab);
      }
      input.replaceWith(button);
      if (restoreFocus) button.focus();
    };
    input.addEventListener("blur", () => finish(false), { once: true });
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      event.stopPropagation();
      finish(true);
    });
    input.focus();
    input.select();
  };
  on("[data-protocol-message]", "click", (_, button) => {
    choose(Number(button.dataset.protocolMessage));
  }, root);
  on("[data-protocol-message]", "dblclick", (_, button) => rename(button), root);
  on("[data-protocol-message]", "keydown", (event, button) => {
    if (event.key !== "F2") return;
    event.preventDefault();
    rename(button);
  }, root);
  on("[data-protocol-message-add]", "click", () => {
    const message = tab.type === "grpc"
      ? { name: uiText("新参数"), body: "" }
      : { name: uiText("消息"), body: "", format: "Text" };
    tab.messages.push(message);
    selectProtocolMessage(tab, tab.messages.length - 1);
    markProtocolMessageDraft(tab);
    render();
    focus("[data-protocol-message-add]");
  }, root);
  on("[data-protocol-message-remove]", "click", (_, button) => {
    const index = Number(button.dataset.protocolMessageRemove);
    const message = tab.messages[index];
    let removed = false;
    modal(
      "删除消息",
      "<p>" + esc(uiText("删除消息 {name}？", { name: message.name })) + "</p>",
      () => {
        if (!owns() || tab.messages[index] !== message)
          throw Error("消息已变化，请重新选择");
        tab.messages.splice(index, 1);
        const previous = tab.messageIndex;
        selectProtocolMessage(tab, previous >= index ? Math.max(0, previous - 1) : previous);
        markProtocolMessageDraft(tab);
        removed = true;
        render();
      },
      "确定",
      () => focus(removed ? row(tab.messageIndex) : `[data-protocol-message-remove="${index}"]`),
    );
    $('#dialog footer button[value="cancel"]').focus();
  }, root);
}

function bindTabbedProtocolControls(tab, root, nameSelector) {
  on(
    nameSelector,
    "input",
    () => {
      $(".tab.selected [data-extra-tab-name]").textContent = extraTabName(tab);
    },
    root,
  );
  on(
    "[data-tabbed-protocol-panel]",
    "click",
    (_, button) => {
      tab.param = button.dataset.tabbedProtocolPanel;
      render();
    },
    root,
  );
  on(
    "[data-tabbed-protocol-response]",
    "click",
    (_, button) => {
      tab.response = button.dataset.tabbedProtocolResponse;
      render();
    },
    root,
  );
  on(
    "#grpc-proto-source",
    "toggle",
    (_, details) => {
      tab.protoOpen = details.open;
    },
    root,
  );
}

function openNewGrpcDialog(folder = "") {
  modal(
    "新建gRPC",
    uiHTML('<label for="new-grpc-name">gRPC名称</label><input id="new-grpc-name" placeholder="新建gRPC"><label for="new-grpc-address">服务器地址</label><input id="new-grpc-address" placeholder="127.0.0.1:50051（支持服务端反射）">'),
    () => {
      const name = $("#new-grpc-name").value.trim() || wireTabTitles.grpc;
      const supplied = $("#new-grpc-address").value.trim();
      const target =
        supplied &&
        (supplied.includes("://") ? supplied : "grpc://" + supplied);
      if (target) {
        selectExtraTab(
          makeExtraTab("grpc", undefined, {
            name,
            target,
            folder,
            reflectOnOpen: true,
          }),
        );
        return;
      }
      modal(
        "导入Proto文件",
        uiHTML`<label for="new-grpc-proto">.proto 文件</label><input id="new-grpc-proto" type="file" accept=".proto"><label for="new-grpc-dependency-files">依赖文件</label><input id="new-grpc-dependency-files" type="file" accept=".proto" multiple><label for="new-grpc-dependency-directory">依赖目录</label><input id="new-grpc-dependency-directory" type="file" webkitdirectory>`,
        async () => {
          const input = $("#new-grpc-proto");
          const read = prepareGrpcProtoSelection(
            input.files[0],
            Array.from($("#new-grpc-dependency-files").files),
            Array.from($("#new-grpc-dependency-directory").files),
          );
          const source = await read();
          if (!input.isConnected) return;
          const tab = makeExtraTab("grpc", undefined, {
            name,
            folder,
            inspectOnOpen: true,
          });
          Object.assign(tab.state.definition, source);
          selectExtraTab(tab);
        },
      );
    },
  );
}
let grpcStreamState = null,
  grpcStreamProject = "",
  grpcStreamOwner = null,
  grpcStreamGeneration = 0,
  grpcStreamVisible = false,
  grpcStreamBusyToken = null;
const grpcStreamProjectStates = new Map();
const grpcStreamOperations = new Map();
function persistGrpcStreamEvidence(id, state) {
  sessionStorage.setItem(
    "grpc-stream-evidence-v1:" + id,
    JSON.stringify({
      version: 1,
      definitionId: state.definitionId || "",
      sessionId: state.sessionId || "",
      sessionIdKnown: !!state.sessionIdKnown,
      uncertainStart: !!state.uncertainStart,
      startRecoveryId: state.startRecoveryId || "",
      creationIntentId: state.creationIntentId || "",
      creationInstanceId: state.creationInstanceId || "",
      pendingOwnerOperation: state.pendingOwnerOperation || null,
      uncertainSessions: state.uncertainSessions,
      persistenceProblems: state.persistenceProblems,
    }),
  );
  return true;
}
function restoreGrpcStreamEvidence(id, state) {
  try {
    const raw = sessionStorage.getItem("grpc-stream-evidence-v1:" + id);
    if (!raw) return;
    const value = JSON.parse(raw),
      validId = (x) =>
        typeof x === "string" && /^[A-Za-z0-9_-]{0,200}$/.test(x);
    if (
      value.version !== 1 ||
      !validId(value.definitionId) ||
      !validId(value.sessionId) ||
      (value.startRecoveryId !== undefined &&
        !validId(value.startRecoveryId)) ||
      [value.creationIntentId, value.creationInstanceId].some(
        (x) => x !== undefined && !validId(x),
      ) ||
      (value.pendingOwnerOperation != null &&
        (!validId(value.pendingOwnerOperation.sessionId) ||
          !validId(value.pendingOwnerOperation.instanceId) ||
          typeof value.pendingOwnerOperation.operationId !== "string" ||
          !/^[1-9][0-9]{0,15}:[a-f0-9-]{36}$/.test(
            value.pendingOwnerOperation.operationId,
          ) ||
          !["send", "half-close"].includes(
            value.pendingOwnerOperation.kind,
          ))) ||
      typeof value.sessionIdKnown !== "boolean" ||
      typeof value.uncertainStart !== "boolean" ||
      [value.uncertainSessions, value.persistenceProblems].some(
        (xs) =>
          !Array.isArray(xs) ||
          xs.length > 100 ||
          xs.some((x) => !validId(x) || !x),
      )
    )
      throw Error("无效恢复记录");
    for (const key of [
      "definitionId",
      "sessionId",
      "sessionIdKnown",
      "uncertainStart",
      "uncertainSessions",
      "persistenceProblems",
    ])
      state[key] = value[key];
    state.startRecoveryId = value.startRecoveryId || "";
    state.creationIntentId = value.creationIntentId || "";
    state.creationInstanceId = value.creationInstanceId || "";
    state.pendingOwnerOperation = value.pendingOwnerOperation || null;
    state.notice = "已恢复操作标记；请显式读取会话核对，不会自动连接或重发。";
  } catch {
    state.uncertainStart = true;
    state.notice =
      "无法读取恢复标记，新连接已阻止；请核对原会话，不会自动重试。";
  }
}
function syncGrpcStreamWorkbench() {
  if (grpcStreamOwner !== project || (grpcStreamVisible && page !== "grpc")) {
    if (grpcStreamState) invalidateGrpcStream(grpcStreamState);
    grpcStreamGeneration++;
  }
  if (grpcStreamProject !== project?.id) {
    grpcStreamProject = project?.id || "";
    grpcStreamState = grpcStreamProjectStates.get(grpcStreamProject);
    if (!grpcStreamState) {
      grpcStreamState = createGrpcStreamState();
      restoreGrpcStreamEvidence(grpcStreamProject, grpcStreamState);
      grpcStreamProjectStates.set(grpcStreamProject, grpcStreamState);
    }
  }
  grpcStreamOwner = project;
  grpcStreamVisible = page === "grpc";
}
function bindGrpcStreamWorkbench() {
  const root = $("#grpc-stream-workbench");
  if (!root) return;
  const state = grpcStreamState,
    owner = project,
    version = editVersion,
    generation = grpcStreamGeneration;
  const current = () => {
    if (
      project !== owner ||
      editVersion !== version ||
      page !== "grpc" ||
      grpcStreamState !== state ||
      grpcStreamGeneration !== generation
    )
      throw Error("项目或面板已变化，未应用迟到结果");
  };
  bindGrpcStream(root, {
    creationIntents: true,
    ownerOperationReceipts: true,
    state,
    definitions: owner.settings?.grpcDefinitions || [],
    assertCurrent: current,
    persistEvidence: (value) => persistGrpcStreamEvidence(owner.id, value),
    onChange: () => {
      if (
        page === "grpc" &&
        grpcStreamState === state &&
        grpcStreamGeneration === generation
      )
        render();
    },
    setBusy: (value, kind) => {
      if (value) {
        current();
        if (busy || saving) throw Error("请等待当前操作或保存结束");
        if (!["refresh", "cancel", "reconcile"].includes(kind)) {
          nativeRequestLifecycle.assertCanSave(owner.id);
          projectImports.assertCanSave(owner.id);
          if (dirty) throw Error("项目有未保存修改，请先保存；未自动保存");
        }
        grpcStreamBusyToken = { state };
        busy = true;
      } else if (
        grpcStreamBusyToken?.state === state &&
        !state.pending &&
        !state.cancelPending
      ) {
        grpcStreamBusyToken = null;
        busy = false;
      }
    },
    inspectDefinition: (definition) => {
      current();
      const source = Object.fromEntries(
        ["proto", "protoName", "files", "schema"]
          .filter((k) => definition[k] !== undefined)
          .map((k) => [k, structuredClone(definition[k])]),
      );
      return api("/projects/" + owner.id + "/grpc-schema", "POST", source);
    },
    get: (action) => {
      current();
      if (
        !/^(?:grpc-sessions\/[A-Za-z0-9_-]+|grpc-creation-intents\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+)$/.test(
          action,
        )
      )
        throw Error("未知gRPC会话读取");
      return api("/projects/" + owner.id + "/" + action);
    },
    post: async (action, body) => {
      current();
      if (action === "grpc-creation-intents")
        return api("/projects/" + owner.id + "/" + action, "POST", body);
      if (
        !/^grpc-sessions(?:\/[A-Za-z0-9_-]+\/(?:send|half-close|cancel|reconcile))?$/.test(
          action,
        )
      )
        throw Error("未知gRPC会话操作");
      const recovery = /\/(cancel|reconcile)$/.test(action),
        shared = recovery ? grpcStreamOperations.get(owner.id) : null;
      const operation =
        shared ||
        (recovery
          ? projectImports.beginRecovery(owner.id)
          : projectImports.begin(owner.id, "execution"));
      if (!recovery) grpcStreamOperations.set(owner.id, operation);
      try {
        const result = await api(
          "/projects/" + owner.id + "/" + action,
          "POST",
          body,
        );
        if (["failed", "unknown"].includes(result?.receiptState))
          operation.requireReconciliation();
        return result;
      } catch (error) {
        operation.requireReconciliation();
        throw error;
      } finally {
        if (!shared) {
          operation.finish();
          if (grpcStreamOperations.get(owner.id) === operation)
            grpcStreamOperations.delete(owner.id);
        }
      }
    },
  });
}

const methodOptions = endpointMethods;
let workbenchStorage = localStorage;
const httpWorkspaceKey = (id = current) => project.id + ":" + id;
const preferredRequestMode = (id) =>
  HTTPModes.get(httpWorkspaceKey(id)) || readWorkbenchSettings(workbenchStorage).requestMode;
const env = () => {
  const selected = project?.currentEnvironmentId;
  return project?.environments.some((e) => e.id === selected)
    ? selected
    : project?.environments[0]?.id;
};
async function api(
  path,
  method = "GET",
  data,
  { signal, expectedStatus, protocolReceiptRunId } = {},
) {
  const r = await fetch("/api" + path, {
    method,
    headers: { "content-type": "application/json", "x-local-token": token },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal,
  });
  const b = await r.json();
  if (!r.ok) {
    if (protocolReceiptRunId && b?.runId === protocolReceiptRunId) return b;
    const error = Error(b.error || r.statusText);
    error.importRejected = b.import_rejected === true;
    error.projectCommitOutcome = {
      project_id: b.project_id,
      commit_outcome: b.commit_outcome,
      retry_safe: b.retry_safe,
    };
    throw error;
  }
  if (expectedStatus && r.status !== expectedStatus)
    throw Error("服务未返回预期回执");
  return b;
}
function toast(s) {
  $("#toast").textContent = s;
  $("#toast").style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($("#toast").style.display = "none"), 3500);
}
function importFeedback(message) {
  const feedback = $("#import-feedback");
  feedback.textContent = message;
  if (!feedback.matches(":popover-open")) feedback.showPopover();
  clearTimeout(importFeedback.timer);
  importFeedback.timer = setTimeout(() => feedback.hidePopover(), 4200);
}

function readClipboardText() {
  return window.desktop?.readClipboardText
    ? window.desktop.readClipboardText()
    : navigator.clipboard.readText();
}

function isDirectoryClipboard(text) {
  const value = text?.trimStart();
  if (value?.startsWith("[")) return true;
  if (!value?.startsWith("{")) return false;
  if (value.includes('"' + directoryClipboardFormat + '"')) return true;
  if (!value.includes('"target_id"') || !value.includes('"target_type"')) return false;
  try {
    return isApipostClipboardNode(JSON.parse(value));
  } catch {
    return false;
  }
}

function request() {
  return project?.requests.find((r) => r.id === current);
}
function workspaceDocument() {
  return page === "apis"
    ? workspaceDocumentById(project, activeDocumentId)
    : null;
}
function openWorkspaceDocument(id) {
  collect();
  activeExtraTab = null;
  if (!workspaceDocumentById(project, id))
    throw Error("文档标识不存在或重复，请从文档总览查看");
  if (!openedDocuments.includes(id)) openedDocuments.push(id);
  activeDocumentId = id;
  page = "apis";
  render();
}

function openMarkdownDraft(title = "未命名Markdown文档", content = "", folder = "") {
  collect();
  const doc = { id: uid(), title, content, folder };
  project.documents.push(doc);
  unlistedWorkspaceDrafts.add(doc);
  documentModes.set(doc.id, { view: "edit" });
  mark();
  openWorkspaceDocument(doc.id);
  $("#workspace-document-text")?.focus();
}

function projectExtraTabs() {
  if (!extraTabs.has(project.id)) extraTabs.set(project.id, new Map());
  return extraTabs.get(project.id);
}

function extraTabPage(tab) {
  return ["grpc", "socketio"].includes(tab?.type) ? tab.type : "apis";
}

function visibleExtraTab() {
  return activeExtraTab && page === extraTabPage(activeExtraTab)
    ? activeExtraTab
    : null;
}

function apiWorkspaceVisible() {
  return page === "apis" || Boolean(visibleExtraTab());
}

function makeExtraTab(type, definition, fields = {}) {
  const name = definition?.name || wireTabTitles[type];
  const defaultMessage = definition?.message;
  const tab = {
    id: definition?.id || uid(),
    type,
    definition,
    name,
    address: definition?.url || "",
    folder: definition?.folder || "",
    method: definition ? definition.method || "GET" : "POST",
    param: { sse: "body", folder: "settings" }[type] || "message",
    response: "result",
    bodyType:
      definition?.bodyType ||
      (definition?.body === undefined ? "none" : "text"),
    body: definition?.body || "",
    headers: "",
    query: "",
    path: type === "folder" ? undefined : "",
    cookies: "",
    before: "",
    after: "",
    examples: [],
    authType: "none",
    authValue: "",
    subprotocols: "",
    timeout: definition?.duration ? definition.duration / 1000 : 10,
    completion: definition?.completion || (definition ? "end" : "first-data"),
    delimiterHex: definition?.delimiterHex || "",
    children: [],
    messages: [
      {
        name: "消息",
        format:
          defaultMessage?.format ||
          { hex: "Hex", base64: "Base64" }[defaultMessage?.encoding] ||
          (type === "tcp-method" ? "XML" : "Text"),
        body:
          typeof defaultMessage === "string"
            ? defaultMessage
            : defaultMessage?.format === "fixed"
              ? JSON.stringify(defaultMessage.fields, null, 2)
              : defaultMessage?.format
                ? JSON.stringify(
                    Object.fromEntries(
                      Object.entries(defaultMessage).filter(
                        ([key]) => key !== "format",
                      ),
                    ),
                    null,
                    2,
                  )
                : defaultMessage?.data || "",
      },
    ],
    messageIndex: 0,
    dirty: !definition && !["grpc", "socketio"].includes(type),
    ...fields,
  };
  if (definition?.bodyType === "form-data") {
    try {
      tab.body = JSON.parse(definition.body)
        .map(([key, value]) => key + "=" + value)
        .join("\n");
    } catch {}
  }
  if (definition?.bodyType === "urlencoded")
    tab.body = [...new URLSearchParams(definition.body)]
      .map(([key, value]) => key + "=" + value)
      .join("\n");
  if (definition?.type === "tcp") {
    const host = definition.url.includes(":")
      ? "[" + definition.url + "]"
      : definition.url;
    tab.address = host + ":" + definition.port;
  }
  if (type === "socketio" || type === "grpc") {
    const editor = project.settings?.wireTabEditors?.[tab.id];
    tab.state =
      type === "socketio" ? createSocketIOState() : createGrpcUnaryState();
    if (definition) {
      if (type === "socketio") selectSocketIO(tab.state, definition);
      else selectGrpcUnary(tab.state, definition);
    } else {
      tab.state.definition.name = tab.name;
      if (type === "socketio") {
        tab.state.definition.url = "";
        tab.state.definition.events = [];
        tab.state.eventsText = "[]";
      } else tab.state.definition.target = fields.target || "";
    }
    if (type === "socketio") {
      tab.state.listenerRows = socketIOListenerRows(tab.state.definition.events, editor?.listenerRows);
      if (editor?.messages?.length) tab.messages = structuredClone(editor.messages);
      tab.state.event = editor?.event || "";
      tab.state.expectAck = editor?.expectAck === true;
      selectProtocolMessage(tab, editor?.activeMessage || 0);
    } else {
      tab.grpcMessageGroups = new Map(
        (editor?.grpcMessages || [])
          .filter((group) => group.messages.length || group.metadataRows?.length)
          .map((saved) => {
            const group = structuredClone(saved);
            if (!group.messages.length)
              group.messages.push({ name: uiText("自定义参数"), body: "" });
            return [
              JSON.stringify([group.service, group.method]),
              { ...group, activeMessage: 0, stored: true },
            ];
          }),
      );
      showGrpcMessageGroup(tab);
    }
  }
  projectExtraTabs().set(tab.id, tab);
  return tab;
}

function selectExtraTab(tab) {
  collect();
  activeDocumentId = null;
  activeExtraTab = tab;
  page = extraTabPage(tab);
  render();
}

function openExistingFolder(path) {
  const tab = [...projectExtraTabs().values()].find((item) => item.type === "folder" && item.path === path);
  const parts = path.split("/");
  selectExtraTab(tab || makeExtraTab("folder", undefined, {
    path, name: folderDisplayName(path, project.settings), folder: parts.slice(0, -1).join("/"), dirty: false,
    serviceId: project.settings?.folderServices?.[path] || "",
    description: project.settings?.folderDescriptions?.[path] || "",
  }));
}

function extraTabName(tab) {
  return tab.state?.definition.name || tab.name || wireTabTitles[tab.type];
}

function workspaceTabsHTML(doc, extra) {
  const entries = new Map();
  for (const id of opened) {
    const item = project.requests.find(
      (request) => request.id === id && !request.deletedAt,
    );
    if (!item) continue;
    const graphql = item.graphqlEditorVersion === 1;
    const graphqlName = graphql ? esc("GraphQL " + item.name) : "";
    entries.set(
      "http:" + id,
      uiHTML`<div class="tab ${!doc && !extra && current === id ? "selected" : ""}"${unlistedWorkspaceDrafts.has(item) ? ' data-draft-tab' : ""}><button class="ghost tab-switch" data-open-tab="${esc(id)}"${graphql ? ` title="${graphqlName}" aria-label="${graphqlName}"` : ""}><span class="method ${graphql ? "graphql-badge" : item.method}"${graphql ? ' aria-hidden="true" title="GraphQL"' : ""}>${graphql ? "GQL" : item.method}</span> <span data-tab-name="${esc(id)}">${esc(item.name)}</span></button><button class="ghost tab-close" data-close-tab="${esc(id)}" aria-label="关闭 ${esc(item.name)}">${lineIcon("close")}</button></div>`,
    );
  }
  for (const id of openedDocuments) {
    const html = documentWorkspaceTabs(project, [id], doc?.id, unlistedWorkspaceDrafts);
    if (html) entries.set("doc:" + id, html);
  }
  for (const item of projectExtraTabs().values()) {
    const name = esc(extraTabName(item));
    entries.set(
      "extra:" + item.id,
      uiHTML`<div class="tab${extra === item ? " selected" : ""}"${item.dirty || item.state?.draftDirty ? ' data-draft-tab' : ""}><button type="button" class="ghost tab-switch" data-open-extra-tab="${esc(item.id)}"${extra === item ? ' aria-current="page"' : ""}><span class="method">${wireTabBadges[item.type]}</span> <span data-extra-tab-name>${name}</span></button><button type="button" class="ghost tab-close" data-close-extra-tab="${esc(item.id)}" aria-label="关闭 ${name}">${lineIcon("close")}</button></div>`,
    );
  }
  workspaceTabOrder = workspaceTabOrder.filter((key) => entries.has(key));
  workspaceTabOrder = [...new Set([...workspaceTabOrder, ...entries.keys()])];
  return workspaceTabOrder.map((key) => entries.get(key)).join("");
}

function legacyProtocolTools() {
  return uiHTML`<details class="workspace-protocol-tools"><summary title="协议工具" aria-label="协议工具">${lineIcon("helper-variable")}</summary><div class="workspace-protocol-options">
    <button type="button" data-advanced-protocol="protocols">单次采集与会话核对</button>
    <button type="button" data-advanced-protocol="socketio">Socket.IO 会话管理</button>
    <button type="button" data-advanced-protocol="grpc">gRPC 调用与会话管理</button>
  </div></details>`;
}

async function actOnWorkspaceTabs(action) {
  if (!project || busy || saving) throw Error("请等待当前请求或保存完成");
  collect();
  const owner = project.id;
  const tabs = projectExtraTabs();
  if (action === "save") {
    if ([...tabs.values()].some((tab) => tab.state && (tab.dirty || tab.state.draftDirty)))
      throw Error("请先在各协议标签保存 gRPC 或 Socket.IO 定义");
    if (dirty) await save();
    for (const tab of tabs.values()) {
      if (project.id !== owner) throw Error("已切换项目，停止保存其他标签");
      if (tab.dirty) await saveExtraTab(tab);
    }
    toast("已保存打开的标签");
    return;
  }
  const doc = workspaceDocument();
  const extra = visibleExtraTab();
  const selected = extra ? "extra:" + extra.id : doc ? "doc:" + doc.id : current ? "http:" + current : "";
  const keep = action.endsWith("others") ? selected : "";
  if (action.endsWith("others") && !selected) return;
  const keys = workspaceTabOrder.filter((key) => key !== keep);
  const requestIds = new Set(keys.filter((key) => key.startsWith("http:")).map((key) => key.slice(5)));
  const documentIds = new Set(keys.filter((key) => key.startsWith("doc:")).map((key) => key.slice(4)));
  const extraTargets = keys.filter((key) => key.startsWith("extra:")).map((key) => tabs.get(key.slice(6))).filter(Boolean);
  if (extraTargets.some((tab) => tab.running || tab.state?.pending || tab.state?.stopPending ||
      tab.session?.canStop || tab.session?.phase?.startsWith("uncertain") ||
      ["open", "connecting"].includes(tab.state?.session?.state)))
    throw Error("请先结束发送、断开连接并核对结果，再关闭涉及的标签");
  const requests = project.requests.filter(({ id }) => requestIds.has(id));
  const documents = project.documents.filter(({ id }) => documentIds.has(id));
  const force = action.startsWith("force");
  if (!force && requests.some((item) => graphqlDrafts.pending(item)))
    throw Error(unappliedGraphQL);
  if (debugExampleDrafts.pending(requests) && requests.some((item) => !unlistedWorkspaceDrafts.has(item)))
    throw Error("请先修正或撤回无效的响应示例正文");
  const unlisted = [...requests, ...documents].filter((item) => unlistedWorkspaceDrafts.has(item));
  const hasDraft = unlisted.length || extraTargets.some((tab) => tab.dirty || tab.state?.draftDirty);
  if (!force && hasDraft && !confirm("关闭并丢弃这些标签中的未保存草稿？")) return;
  if (force) for (const item of requests) graphqlDrafts.discard(item);
  const removed = new Set(unlisted);
  for (const item of unlisted) unlistedWorkspaceDrafts.delete(item);
  if (removed.size) {
    project.requests = project.requests.filter((item) => !removed.has(item));
    project.documents = project.documents.filter((item) => !removed.has(item));
    mark();
  }
  opened = opened.filter((id) => !requestIds.has(id));
  openedDocuments = openedDocuments.filter((id) => !documentIds.has(id));
  for (const id of requestIds) {
    HTTPModes.delete(httpWorkspaceKey(id));
    HTTPResponseFormats.delete(httpWorkspaceKey(id));
    HTTPResponseEncodings.delete(httpWorkspaceKey(id));
  }
  for (const id of documentIds) documentModes.delete(id);
  for (const tab of extraTargets) {
    sessionStorage.removeItem("local-api-workspace-session:" + owner + ":" + tab.id);
    tabs.delete(tab.id);
  }
  if (!keep) {
    activeExtraTab = null;
    activeDocumentId = null;
    current = null;
    response = null;
    page = "apis";
  } else if (requestIds.has(current)) {
    current = null;
    response = null;
  }
  render();
  ($(".tab.selected .tab-switch") || $("#tab-add"))?.focus({ preventScroll: true });
}

function renderExtraTab(tab) {
  if (tab.type === "socketio")
    return renderSocketIO(
      tab.state,
      project.settings?.socketioDefinitions || [],
      { tab },
    );
  if (tab.type === "grpc") {
    showGrpcMessageGroup(tab);
    const definitions = project.settings?.grpcDefinitions || [];
    return (
      renderGrpcUnary(tab.state, definitions, { tab }) +
      (tab.state.definition.id &&
      tab.state.services.some((service) =>
        service.methods.some(
          (method) => method.requestStream || method.responseStream,
        ),
      )
        ? uiHTML`<details class="page"><summary>交互流式会话</summary>${renderGrpcStream(grpcStreamState, definitions)}</details>`
        : "")
    );
  }
  if (tab.type === "folder") return renderDirectoryTab(tab, project);
  return renderWireTab(tab, wireConnectionTarget(tab), project);
}

function wireConnectionTarget(tab) {
  return tab.parent
    ? {
        ...tab,
        folder: tab.parent.folder,
        address: tab.address || tab.parent.address,
      }
    : tab;
}

function openSavedWireTab(definition) {
  const tabs = projectExtraTabs();
  const metadata = project.settings?.tcpWorkspaces?.[definition.id];
  let tab = tabs.get(definition.id);
  if (!tab) {
    const editor = project.settings?.wireTabEditors?.[definition.id];
    const parentDefinition =
      metadata?.parentId &&
      project.protocols.find((item) => item.id === metadata.parentId);
    const parent =
      parentDefinition &&
      (tabs.get(parentDefinition.id) ||
        makeExtraTab("tcp", parentDefinition, {
          description:
            project.settings?.tcpWorkspaces?.[parentDefinition.id]
              ?.description || "",
        }));
    tab = makeExtraTab(
      definition.type === "tcp" && (metadata?.parentId || !metadata)
        ? "tcp-method"
        : definition.type,
      definition,
      {
        parent,
        description: metadata?.description || "",
        before: typeof editor?.before === "string" ? editor.before : "",
        after: typeof editor?.after === "string" ? editor.after : "",
        examples: Array.isArray(editor?.examples)
          ? editor.examples.filter((value) => typeof value === "string")
          : [],
      },
    );
    if (tab.type === "websocket" && Array.isArray(editor?.messages)) {
      const messages = editor.messages.filter(
        (item) =>
          item &&
          ["Text", "JSON", "Hex", "Base64"].includes(item.format) &&
          typeof item.name === "string" &&
          typeof item.body === "string",
      );
      if (messages.length) tab.messages = structuredClone(messages);
    }
    if (tab.type === "websocket" && typeof editor?.subprotocols === "string")
      tab.subprotocols = editor.subprotocols;
    if (parent && !parent.children.includes(tab)) parent.children.push(tab);
    if (tab.type === "tcp")
      for (const child of project.protocols.filter(
        (item) =>
          project.settings?.tcpWorkspaces?.[item.id]?.parentId === tab.id,
      ))
        if (!tab.children.some((item) => item.id === child.id))
          tab.children.push(tabs.get(child.id) || child);
  }
  selectExtraTab(tab);
}

async function saveExtraTab(tab) {
  if (busy || saving) throw Error("请等待当前操作结束");
  nativeRequestLifecycle.assertCanSave(project.id);
  projectImports.assertCanSave(project.id);
  const owner = project;
  const originalName = tab.name;
  tab.name = tab.name.trim() || wireTabTitles[tab.type];
  if (tab.type === "folder") {
    const edit = tab.directoryEditVersion;
    if (tab.name.includes("/")) throw Error("目录名称不能包含 /");
    const previousPath = tab.path;
    const path = folderPathForWrite(owner, tab.folder, tab.name, previousPath);
    if (owner.settings.nativeInheritance && tab.path) {
      if (tab.serviceId) throw Error("原生继承目录使用项目服务");
      const settings = structuredClone(owner.settings);
      applyDirectoryChanges(settings, tab.path, tab.directoryChanges);
      const source = settings.nativeInheritance.folders.find((item) => item.path === tab.path);
      if (!source) throw Error("原生目录已变化，请刷新核对");
      await editRetainedFolder(owner, source, tab.folder, tab.name, {
        layer: source.layer, description: tab.description || "",
      });
      if (tab.directoryEditVersion === edit) {
        tab.directoryChanges = undefined;
        tab.dirty = false;
      }
      if (visibleExtraTab() === tab) render();
      toast(uiText("已保存到本地"));
      return;
    }
    const draft =
      tab.path && tab.path !== path
        ? moveFolderTree(project, tab.path, path)
        : structuredClone(project);
    if (!draft.folders.includes(path)) draft.folders.push(path);
    setFolderDisplayName(draft.settings, path, tab.name);
    const services = (draft.settings.folderServices ??= {});
    const descriptions = (draft.settings.folderDescriptions ??= {});
    if (tab.serviceId) services[path] = tab.serviceId;
    else delete services[path];
    if (tab.description) descriptions[path] = tab.description;
    else delete descriptions[path];
    applyDirectoryChanges(draft.settings, path, tab.directoryChanges);
    project = draft;
    mark();
    try {
      const receipt = await save();
      if (receipt) {
        if (previousPath && previousPath !== path)
          for (const open of projectExtraTabs().values()) {
            if (insideDirectory(open.path, previousPath))
              open.path = path + open.path.slice(previousPath.length);
            if (insideDirectory(open.folder, previousPath))
              open.folder = path + open.folder.slice(previousPath.length);
          }
        tab.path = path;
        if (tab.directoryEditVersion === edit) {
          tab.directoryChanges = undefined;
          tab.dirty = false;
        }
      }
    } catch (error) {
      if (project === draft && error.projectSaveRollback?.owner === draft) {
        project = owner;
        if (tab.directoryEditVersion === edit) tab.name = originalName;
      }
      throw error;
    } finally {
      if (visibleExtraTab() === tab) render();
    }
    return;
  }
  const target = wireConnectionTarget(tab);
  const input = wireTarget(tab, target, true);
  const previousProtocols = owner.protocols;
  const previousSettings = owner.settings;
  if (tab.before.length > 100000 || tab.after.length > 100000)
    throw Error("协议脚本最多支持 100000 字符");
  const definition = {
    ...tab.definition,
    ...protocolOrganization(owner.protocols.find(({ id }) => id === tab.id)),
    ...input,
    id: tab.id,
    name: tab.name,
    folder: target.folder,
    url: input.host || input.url,
  };
  delete definition.host;
  if (tab.type === "sse" && input.body === undefined) delete definition.body;
  if (tab.type === "sse" && input.bodyType === undefined)
    delete definition.bodyType;
  if (input.completion !== "delimiter") delete definition.delimiterHex;
  const protocols = [...(previousProtocols || [])];
  const write = (item) => {
    const index = protocols.findIndex(({ id }) => id === item.id);
    if (index < 0) protocols.push(item);
    else protocols[index] = item;
  };
  write(definition);
  if (tab.type.startsWith("tcp")) {
    const tcpWorkspaces = { ...previousSettings?.tcpWorkspaces };
    const parent = tab.parent;
    if (parent?.address && !protocols.some((item) => item.id === parent.id)) {
      const { host, ...settings } = wireTarget(parent, parent, true);
      write({
        ...settings,
        url: host,
        id: parent.id,
        name: parent.name,
        folder: parent.folder,
      });
      tcpWorkspaces[parent.id] = { description: parent.description || "" };
    }
    tcpWorkspaces[tab.id] = parent
      ? { parentId: parent.id }
      : { description: tab.description || "" };
    owner.settings = { ...previousSettings, tcpWorkspaces };
  }
  const editor = {};
  for (const key of ["before", "after", "examples"])
    if (tab[key]?.length) editor[key] = structuredClone(tab[key]);
  if (tab.type === "websocket") {
    if (tab.messages.some((message) => message.body))
      editor.messages = structuredClone(tab.messages);
    if (tab.subprotocols) editor.subprotocols = tab.subprotocols;
  }
  if (
    Object.keys(editor).length ||
    previousSettings?.wireTabEditors?.[tab.id]
  ) {
    const wireTabEditors = { ...previousSettings?.wireTabEditors };
    if (Object.keys(editor).length) wireTabEditors[tab.id] = editor;
    else delete wireTabEditors[tab.id];
    owner.settings = { ...owner.settings, wireTabEditors };
  }
  owner.protocols = protocols;
  mark();
  try {
    const receipt = await save();
    if (receipt) {
      tab.definition = project.protocols.find(({ id }) => id === tab.id);
      tab.dirty = false;
      if (tab.parent && !tab.parent.definition) {
        tab.parent.definition = project.protocols.find(
          ({ id }) => id === tab.parent.id,
        );
        if (tab.parent.definition) tab.parent.dirty = false;
      }
    }
  } catch (error) {
    rollbackProjectSave(error, () => {
      owner.protocols = previousProtocols;
      owner.settings = previousSettings;
    });
    throw error;
  } finally {
    if (visibleExtraTab() === tab) render();
  }
}

const wirePaint = new WeakMap();

function paintWireTab(tab) {
  if (visibleExtraTab() !== tab) return;
  const status = $("#wire-status");
  if (!status) return;
  const state = tab.session;
  const summary = wireStatus(tab);
  if (wirePaint.get(status) !== summary) {
    status.innerHTML = summary;
    wirePaint.set(status, summary);
  }
  const notice = $("#wire-session-notice");
  const warning = state?.phase.startsWith("uncertain") ? state.warning : "";
  notice.hidden = !warning;
  if (notice.textContent !== warning) notice.textContent = warning;
  for (const button of status.parentElement.querySelectorAll(
    "[data-wire-response]",
  )) {
    const selected = tab.response === button.dataset.wireResponse;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  const sendButton = $("#wire-send");
  if (state && sendButton) {
    sendButton.textContent = uiText(state.canStop
      ? tab.type === "sse"
        ? "关闭连接"
        : "断开连接"
      : tab.type === "sse"
        ? "发送"
        : "连接");
    sendButton.disabled = !state.canStop && !state.canConnect;
    $('[data-wire-field="address"]').disabled = state.canStop;
    if ($("#wire-message-send"))
      $("#wire-message-send").disabled = !state.canSend;
  }
  const result = $("#wire-result");
  const markup = wireResponse(tab);
  if (wirePaint.get(result) === markup) return;
  const focus = result.contains(document.activeElement)
    ? document.activeElement
    : null;
  const scrollPositions = [".wire-event-list", ".wire-event-code"].map(
    (selector) => {
      const previous = result.querySelector(selector);
      return {
        selector,
        scroll: previous?.scrollTop || 0,
        focused: focus && focus === previous,
        follow:
          selector === ".wire-event-list" &&
          tab.selectedWireEvent === undefined &&
          (!previous ||
            previous.scrollHeight - previous.scrollTop - previous.clientHeight <
              3),
      };
    },
  );
  result.innerHTML = markup;
  wirePaint.set(result, markup);
  for (const { selector, scroll, focused, follow } of scrollPositions) {
    const next = result.querySelector(selector);
    if (!next) continue;
    next.scrollTop = follow ? next.scrollHeight : scroll;
    if (focused) next.focus({ preventScroll: true });
  }
  for (const key of ["wireEventId", "wireLiveView"]) {
    if (!focus?.dataset[key]) continue;
    const selector =
      key === "wireEventId" ? "[data-wire-event-id]" : "[data-wire-live-view]";
    Array.from(result.querySelectorAll(selector))
      .find((button) => button.dataset[key] === focus.dataset[key])
      ?.focus({ preventScroll: true });
  }
}

function wireTabController(tab) {
  tab.controller ??= createProtocolSessionController({
    api,
    instanceId: protocolServiceInstance,
    storage: sessionStorage,
    storageKey: "local-api-workspace-session:" + project.id + ":" + tab.id,
    onChange(state) {
      tab.session = state;
      paintWireTab(tab);
    },
  });
  return tab.controller;
}

async function sendExtraWire(tab) {
  if (tab.running) return;
  if (tab.session?.canStop) return tab.controller.stop();
  assertExecutionReady();
  const input = wireTarget(tab, wireConnectionTarget(tab));
  if (tab.before.trim() || tab.after.trim()) {
    if (tab.before.length > 100000 || tab.after.length > 100000)
      throw Error("协议脚本最多支持 100000 字符");
    input.protocolScripts = {
      version: 1,
      before: tab.before,
      after: tab.after,
    };
  }
  if (
    input.type === "sse" &&
    new TextEncoder().encode(input.body || "").length > 65536
  )
    throw Error("事件流正文最多支持 64 KiB");
  tab.actual = input;
  tab.response = "result";
  tab.selectedWireEvent = undefined;
  if (input.type !== "tcp") {
    const controller = wireTabController(tab);
    if (!tab.recovered) {
      tab.recovered = true;
      await controller.restore();
      if (visibleExtraTab() !== tab) return;
      if (!controller.status().canConnect) return;
    }
    return controller.connect(input);
  }
  const ownerId = project.id;
  const id = uid();
  tab.running = id;
  tab.result = null;
  render();
  try {
    tab.result = await api(
      "/projects/" + ownerId + "/protocol",
      "POST",
      {
        ...input,
        name: tab.name,
        runId: id,
      },
      { protocolReceiptRunId: id },
    );
  } catch (error) {
    tab.result = { error: error.message };
  } finally {
    tab.running = null;
    if (visibleExtraTab() === tab) render();
  }
}

function bindExtraWireTab(tab) {
  const root = $(".api-wire-tab");
  if (!root || !tab || tab.state) return;
  const markTabDirty = () => {
    tab.dirty = true;
    if (tab.type === "folder")
      tab.directoryEditVersion = (tab.directoryEditVersion || 0) + 1;
    $(".tab.selected")?.setAttribute("data-draft-tab", "");
  };
  for (const control of root.querySelectorAll("[data-wire-field]")) {
    const key = control.dataset.wireField;
    const update = () => {
      if (["message", "messageFormat"].includes(key))
        tab.messages[tab.messageIndex][key === "message" ? "body" : "format"] =
          control.value;
      else tab[key] = control.value;
      markTabDirty();
      if (key === "name")
        $(".tab.selected [data-extra-tab-name]").textContent =
          extraTabName(tab);
      if (["authType", "bodyType", "completion", "messageFormat"].includes(key))
        render();
    };
    control.addEventListener(
      control.tagName === "SELECT" ? "change" : "input",
      update,
    );
  }
  for (const [selector, key, property] of [
    ["[data-wire-param]", "wireParam", "param"],
    ["[data-wire-response]", "wireResponse", "response"],
    ["[data-wire-message]", "wireMessage", "messageIndex"],
  ])
    on(
      selector,
      "click",
      (_, button) => {
        tab[property] =
          property === "messageIndex"
            ? Number(button.dataset[key])
            : button.dataset[key];
        if (property === "response") paintWireTab(tab);
        else render();
      },
      root,
    );
  on("#wire-save", "click", () => saveExtraTab(tab), root);
  on("#wire-share", "click", () => {
    const isFolder = tab.type === "folder";
    const kind = isFolder ? "folder" : tab.definition?.type;
    const id = isFolder ? tab.path : tab.definition?.id;
    if (id && kind) documentSharesWorkspace.edit("#wire-share", null, {
      kind, ref: kind + ":" + id, name: tab.name,
    });
  }, root);
  const description = root.querySelector(".directory-description");
  if (description)
    bindDirectoryDescription(description, tab, {
      prepareLinks: prepareWorkspaceDocumentLinks,
      notify: toast,
    });
  if (tab.type === "folder") {
    const parameters = root.querySelector(".directory-parameters");
    const list = root.querySelector(".directory-list");
    if (parameters)
      bindDirectoryParameters(parameters, project, tab, { render, markDirty: markTabDirty });
    if (list)
      bindDirectoryList(list, tab, project, {
        drafts: unlistedWorkspaceDrafts,
        refresh: (opener) => readDirectoryList(tab, list, opener),
        notify: toast,
        openItem: (item) => {
          if (item.kind === "http") openWorkspaceHTTP(item.id);
          else if (["grpc", "socketio"].includes(item.kind))
            openWorkspaceAdvancedProtocol(item.kind, item.id);
          else {
            const definition = project.protocols.find(({ id }) => id === item.id);
            if (definition) openSavedWireTab(definition);
          }
        },
        shareItems: (items) =>
          documentSharesWorkspace.edit('[data-directory-command="share"]', null, {
            kind: "custom",
            refs: items.map(({ rowKey, graphqlEditorVersion, id }) =>
              graphqlEditorVersion === 1 ? "graphql:" + id : rowKey,
            ),
          }),
        batchAction: (action, items, opener) => {
          try {
            openDirectoryBatchAction(action, items, opener);
          } catch (error) {
            toast(error.message);
          }
        },
      });
    return;
  }
  on(
    "#wire-result",
    "click",
    (event) => {
      const streamEvent = event.target.closest("[data-wire-event-id]");
      const streamView = event.target.closest("[data-wire-live-view]");
      if (streamEvent || streamView) {
        if (streamEvent)
          tab.selectedWireEvent = streamEvent.dataset.wireEventId;
        tab.aggregate = streamView?.dataset.wireLiveView === "aggregate";
        paintWireTab(tab);
        $("#wire-result .wire-event-code")?.scrollTo(0, 0);
        return;
      }
      if (event.target.closest("#wire-add-example")) {
        const result = tab.session?.snapshot || tab.result;
        const example =
          result?.body ??
          result?.events
            ?.filter((item) => item.direction === "received")
            .map((item) => item.data)
            .join("\n\n");
        if (example === undefined) return;
        if (
          tab.examples.length >= 10 ||
          new TextEncoder().encode(example).length > 65536
        )
          throw Error("最多保存 10 个、每个不超过 64 KiB 的响应示例");
        tab.examples.push(example);
      } else {
        const remove = event.target.closest("[data-wire-remove-example]");
        if (!remove) return;
        tab.examples.splice(Number(remove.dataset.wireRemoveExample), 1);
      }
      tab.dirty = true;
      paintWireTab(tab);
    },
    root,
  );
  on("#wire-send", "click", () => sendExtraWire(tab), root);
  on(
    "#wire-cancel",
    "click",
    () => api("/cancel", "POST", { id: tab.running }),
    root,
  );
  on(
    "#wire-message-send",
    "click",
    () => tab.controller.send(wireMessage(tab.messages[tab.messageIndex])),
    root,
  );
  on(
    "#wire-add-message",
    "click",
    () => {
      tab.messageIndex = tab.messages.length;
      tab.messages.push({
        name: "消息 " + (tab.messageIndex + 1),
        format: "Text",
        body: "",
      });
      tab.dirty = true;
      render();
    },
    root,
  );
  on(
    "#wire-new-method",
    "click",
    () => {
      const child = makeExtraTab("tcp-method", undefined, {
        parent: tab,
        timeout: tab.timeout,
        completion: tab.completion,
        delimiterHex: tab.delimiterHex,
      });
      tab.children.push(child);
      selectExtraTab(child);
    },
    root,
  );
  paintWireTab(tab);
}
function defaultRequest(name = "新建接口") {
  return {
    id: uid(),
    name,
    folder: "",
    method: "GET",
    url: "{{baseUrl}}",
    query: [],
    path: [],
    headers: [],
    cookies: [],
    auth: { type: "none" },
    bodyType: "none",
    body: "",
    form: [],
    assertions: [],
    extract: [],
    before: [],
    after: [],
    examples: [],
    schema: {},
    description: "",
    timeout: 15000,
  };
}
function mark() {
  editVersion++;
  dirty = true;
  $("#save")?.classList.add("primary");
  $("#save-project")?.classList.add("primary");
  const s = $("#saved-state");
  if (s) s.textContent = uiText("● 未保存");
}
async function save() {
  if (project) nativeRequestLifecycle.assertCanSave(project.id);
  if (project) projectImports.assertCanSave(project.id);
  if (!project) return;
  if (saving) throw Error("保存尚未完成，请等待");
  if (debugExampleDrafts.pending(project.requests))
    throw Error("请修正或撤回无效的响应示例正文后再保存");
  if (httpPreWaitDrafts.pending(project.requests)) throw Error(waitDraftError);
  if (changedProvisionalQuery(provisionalQuery.read(project, request())))
    throw Error(
      "待命名 Query 参数选项未保存：请返回设计 Query 填写参数名，或重置待命名选项。",
    );
  if (
    project.requests.some((r) => r.graphqlEditorVersion === 1) &&
    graphqlDrafts.hasProject(project)
  )
    throw Error(unappliedGraphQL);
  collect();
  if (project.literalQueryEditor) pruneLiteralURLQueryRows(project);
  const owner = project,
    snapshot = structuredClone(project),
    version = editVersion,
    operation = projectImports.beginSave(project.id);
  const exampleReceipt = debugExampleDrafts.pinSave(owner, snapshot);
  let applied = null;
  snapshot.history = [];
  snapshot.runs = [];
  saving = true;
  for (const button of document.querySelectorAll("#save,#save-project"))
    button.disabled = true;
  try {
    const saved = await api("/projects/" + snapshot.id, "PUT", snapshot);
    assertProjectSaveReceipt(saved, snapshot);
    exampleReceipt.confirm(saved);
    const metadata = projects.find((item) => item.id === saved.id);
    if (metadata)
      Object.assign(metadata, {
        name: saved.name,
        archived: !!saved.archived,
        updatedAt: saved.updatedAt,
      });
    if (project === owner) {
      if (editVersion === version) {
        const previousRequests = new Map(owner.requests.map((r) => [r.id, r]));
        for (const savedRequest of saved.requests) {
          const previous = previousRequests.get(savedRequest.id);
          const drafts = debugAuthDrafts.get(previous);
          if (
            drafts &&
            JSON.stringify(savedRequest.auth) === JSON.stringify(previous.auth)
          )
            debugAuthDrafts.set(savedRequest, drafts);
        }
        project = saved;
        dirty = false;
        applied = saved;
      } else {
        project.revision = saved.revision;
        project.configRevision = saved.configRevision;
        project._diskFingerprint = saved._diskFingerprint;
        project.history = saved.history;
        project.runs = saved.runs;
      }
    }
    toast(uiText(dirty ? "已保存本次快照，后续修改仍未保存" : "已保存到本地"));
    return applied && { owner, applied, version };
  } catch (error) {
    const outcome = error?.projectCommitOutcome;
    const rejected =
      outcome?.project_id === snapshot.id &&
      outcome.commit_outcome === "not_committed" &&
      outcome.retry_safe === false;
    if (rejected) {
      exampleReceipt.reject();
      error.projectSaveRollback = { owner, version };
      throw error;
    }
    operation.requireReconciliation();
    throw Error(
      "保存结果尚未确认；不会自动重试。请重新加载原项目核对，当前草稿仍保留，请先复制需要保留的修改。",
      { cause: error },
    );
  } finally {
    operation.finish();
    saving = false;
    render();
  }
}

function assertProjectSaveReceipt(saved, snapshot) {
  const object = (value) =>
    value && typeof value === "object" && !Array.isArray(value);
  const fail = () => {
    throw Error("保存回执不完整或版本不匹配");
  };
  if (
    !object(saved) ||
    saved.id !== snapshot.id ||
    !Number.isSafeInteger(saved.revision) ||
    saved.revision <= (snapshot.revision ?? 0) ||
    !Number.isSafeInteger(saved.configRevision) ||
    saved.configRevision > saved.revision ||
    saved.configRevision !==
      (snapshot.configRevision ?? snapshot.revision ?? 0) + 1 ||
    typeof saved._diskFingerprint !== "string" ||
    !saved._diskFingerprint ||
    typeof saved.name !== "string" ||
    typeof saved.updatedAt !== "string" ||
    !object(saved.settings)
  )
    fail();
  for (const key of [
    "requests",
    "documents",
    "dictionary",
    "environments",
    "plans",
    "cases",
    "history",
    "runs",
  ])
    if (!Array.isArray(saved[key])) fail();
  // Only these internal histories are intentionally omitted by the owner response.
  const omitted = new Set(["requestDefinitionHistory", "loadRuns"]);
  for (const [key, value] of Object.entries(
    JSON.parse(JSON.stringify(snapshot)),
  )) {
    if (omitted.has(key)) continue;
    if (key === "literalQueryEditor") {
      if (!value.entries?.length && saved[key] === undefined) continue;
      if (JSON.stringify(saved[key]) !== JSON.stringify(value)) fail();
      continue;
    }
    if (
      !Object.hasOwn(saved, key) ||
      (Array.isArray(value) && !Array.isArray(saved[key])) ||
      (object(value) && !object(saved[key]))
    )
      fail();
  }
}

function rollbackProjectSave(error, rollback) {
  const receipt = error?.projectSaveRollback;
  if (receipt?.owner !== project || receipt?.version !== editVersion)
    return false;
  rollback();
  mark();
  render();
  return true;
}

function collect() {
  const r = request();
  if (!r || page !== "apis" || workspaceDocument() || activeExtraTab) return;
  const responseDraftNotice = designResponseSettingsDrafts.notice(project);
  if (responseDraftNotice) throw Error(responseDraftNotice);
  for (const [selector, key] of [
    ["#request-name", "name"],
    ["#url", "url"],
    ["#method", "method"],
    ["#body-code", "body"],
    ["#description", "description"],
  ]) {
    if ($(selector)) r[key] = $(selector).value;
  }
  const bodySelection = $('input[name="body-type"]:checked');
  if (bodySelection)
    r.bodyType =
      bodySelection.value === "raw"
        ? $("#raw-format")?.value || "raw"
        : bodySelection.value;
  if ($("#request-service")) r.serviceId = $("#request-service").value;
  if ($("#response-definitions")) {
    try {
      r.responses = JSON.parse($("#response-definitions").value);
      if (!Array.isArray(r.responses)) throw Error("必须为数组");
    } catch {
      throw Error("响应定义必须是有效JSON数组");
    }
  }
  if ($("#schema")) {
    try {
      r.schema = JSON.parse($("#schema").value);
    } catch {
      throw Error("JSON Schema 格式无效，请修正后再保存或切换");
    }
  }
}
async function changeNativeRequestLifecycle(requestId, restore) {
  projectImports.assertCanStart(project.id, "interfaces");
  return nativeRequestLifecycle.run({
    requestId,
    restore,
    getState: () => ({ project, dirty, editVersion, busy, saving }),
    collect,
    confirm,
    save,
    post: api,
    apply: (saved) => {
      project = saved;
      dirty = false;
      if (!project.requests.some((r) => r.id === current && !r.deletedAt))
        current = project.requests.find((r) => !r.deletedAt)?.id;
      response = responses.get(project.id + ":" + current) || null;
      render();
      toast(restore ? "接口已恢复" : "接口已移到回收站");
    },
  });
}
async function openProject(
  id,
  { fromPicker = false, pickerGuard, targetSignal, creationSelection } = {},
) {
  if (
    targetSignal?.aborted ||
    (pickerGuard && !pickerGuard()) ||
    (creationSelection && !creationSelection.current())
  )
    return false;
  if (
    socketioWorkbenchState?.draftDirty &&
    socketioWorkbenchProject === project?.id &&
    !confirm(
      "Socket.IO定义编辑尚未保存，重新加载或切换项目会丢弃此草稿，确定继续？",
    )
  )
    return false;
  if (
    grpcWorkbenchState?.draftDirty &&
    grpcWorkbenchProject === project?.id &&
    !confirm("gRPC定义编辑尚未保存，重新加载或切换项目会丢弃此草稿，确定继续？")
  )
    return false;
  if (busy || saving) throw Error("请先结束当前请求或保存，再切换项目");
  if (project && debugExampleDrafts.pending(project.requests))
    throw Error("请先修正或撤回无效的响应示例正文，再切换或重新加载项目");
  if (
    project?.requests?.some((r) => r.graphqlEditorVersion === 1) &&
    graphqlDrafts.hasProject(project)
  )
    throw Error(unappliedGraphQL);
  if (dirty && !pickerGuard && !confirm("当前修改尚未保存，确定切换项目？"))
    return;
  const reloadCheckpoint = nativeRequestLifecycle.reloadCheckpoint();
  const importCheckpoint = projectImports.reloadCheckpoint();
  const intent = ++projectOpenRequestSequence,
    sequence = targetSignal ? projectOpenSequence : ++projectOpenSequence,
    previousProject = project,
    version = editVersion,
    previousDirty = dirty;
  const path = "/projects/" + id;
  const loaded = targetSignal
    ? await api(path, "GET", undefined, { signal: targetSignal })
    : await api(path);
  if (
    targetSignal?.aborted ||
    intent !== projectOpenRequestSequence ||
    sequence !== projectOpenSequence
  )
    return false;
  if (
    project !== previousProject ||
    editVersion !== version ||
    dirty !== previousDirty ||
    (pickerGuard && !pickerGuard()) ||
    (creationSelection && !creationSelection.current()) ||
    busy ||
    saving
  )
    throw Error("加载期间项目或草稿已变化，未替换当前内容；请重新操作");
  if (loaded?.id !== id) throw Error("返回项目身份不匹配，未替换当前内容");
  nativeRequestLifecycle.assertReloadCurrent(reloadCheckpoint);
  projectImports.assertReloadCurrent(importCheckpoint);
  if (grpcWorkbenchState) invalidateGrpcUnary(grpcWorkbenchState);
  grpcWorkbenchState = null;
  grpcWorkbenchProject = "";
  grpcNavigationGeneration++;
  if (socketioWorkbenchState) {
    invalidateSocketIO(socketioWorkbenchState);
    // Preserve in-memory uncertainty across reload; only discard the confirmed definition draft.
    selectSocketIO(
      socketioWorkbenchState,
      (loaded.id === project?.id
        ? loaded
        : project
      ).settings?.socketioDefinitions?.find(
        (item) => item.id === socketioWorkbenchState.selectedId,
      ),
    );
  }
  socketioNavigationGeneration++;
  const resetWorkspace =
    fromPicker && previousProject && previousProject.id !== id;
  if (targetSignal) projectOpenSequence++;
  if (creationSelection) projects = creationSelection.registry;
  project = loaded;
  nativeRequestLifecycle.acknowledgeReload(id, reloadCheckpoint);
  projectImports.acknowledgeReload(id, importCheckpoint);
  if (resetWorkspace) {
    page = "apis";
    search = "";
    searchType = "all";
    mode = readWorkbenchSettings(workbenchStorage).requestMode;
    param = "body";
    responseTab = "body";
    helperOpen = false;
    bodyExpanded = false;
    rawHelperOwner = null;
    planTab = "plans";
    designParameter = "headers";
  }
  current = resetWorkspace
    ? null
    : project.requests.find((r) => !r.deletedAt)?.id;
  opened = current ? [current] : [];
  openedDocuments = [];
  activeDocumentId = null;
  activeExtraTab = null;
  workspaceTabOrder = [];
  documentModes.clear();
  dirty = false;
  response = null;
  lastRun = null;
  loadResult = null;
  planId = "";
  selectedProtocolId = "";
  sessionStorage.setItem("project", id);
  render();
  return true;
}
// A preview is read-only; its result may write only the draft and dialog that
// requested it. Rebind only when synchronously advancing to confirmation.
function previewDraftOwner() {
  collect();
  const owner = project,
    version = editVersion;
  let dialogVersion;
  return {
    owner,
    bindDialog() {
      dialogVersion = modalRevision;
    },
    assertCurrent() {
      if (
        project !== owner ||
        editVersion !== version ||
        modalRevision !== dialogVersion ||
        !$("#dialog").open
      )
        throw Error("项目、草稿或导入窗口已变化，请重新预览；未写入任何内容");
      if (busy || saving) throw Error("请先结束当前请求或保存，再导入");
      nativeRequestLifecycle.assertCanSave(owner.id);
      projectImports.assertCanSave(owner.id);
    },
  };
}
// A review consumes the chosen file and keeps the source and destination bound
// until confirmation. The classic import modes remain independent.
function bindDefinitionFileReview(shell) {
  const openapiButton = shell.querySelector("#local-import-preview-file");
  const apipostButton = shell.querySelector("#local-import-preview-apipost");
  const file = shell.querySelector("#import-file");
  const mode = shell.querySelector("#import-mode");
  const status = shell.querySelector("#local-import-preview-status");
  const inDialog = Boolean(shell.closest("#dialog"));
  let sourceGeneration = 0;
  for (const name of ["input", "change"])
    shell.addEventListener(name, () => sourceGeneration++);
  const previewFile = async (format, button) => {
    const selected = file.files[0];
    const inputMode = mode.value, apipost = format === "apipost";
    if (button.disabled || !selected || (inputMode !== "interfaces" && !(apipost && inputMode === "apipost-file"))) return;
    const source = sourceGeneration;
    const originalRevision = modalRevision;
    const classicApply = $(inDialog ? "#dialog-save" : "#manual-import-submit");
    button.disabled = true;
    classicApply.disabled = true;
    status.textContent = uiText("正在读取并预览所选文件…");
    const isOriginal = () =>
      shell.isConnected &&
      $("#dialog").open === inDialog &&
      modalRevision === originalRevision;
    try {
      collect();
      const owner = project;
      const configRevision = owner.configRevision ?? owner.revision;
      const version = editVersion;
      const opening = projectOpenRequestSequence;
      const importCheckpoint = projectImports.reloadCheckpoint();
      const nativeCheckpoint = nativeRequestLifecycle.reloadCheckpoint();
      const assertOwner = (
        dialogRevision,
        beforeApply = true,
        expectsDialog = true,
      ) => {
        if (
          project !== owner ||
          (project.configRevision ?? project.revision) !== configRevision ||
          editVersion !== version ||
          projectOpenRequestSequence !== opening ||
          modalRevision !== dialogRevision ||
          $("#dialog").open !== expectsDialog
        )
          throw Error("项目、草稿或导入窗口已变化，请重新预览");
        if (dirty || busy || saving)
          throw Error("请先结束请求并另行保存草稿，再预览或导入；未自动保存");
        nativeRequestLifecycle.assertReloadCurrent(nativeCheckpoint);
        nativeRequestLifecycle.assertCanSave(owner.id);
        if (beforeApply) {
          projectImports.assertReloadCurrent(importCheckpoint);
          projectImports.assertCanStart(owner.id, "interfaces");
        }
      };
      const assertSource = () => {
        assertOwner(originalRevision, true, inDialog);
        if (
          !isOriginal() ||
          source !== sourceGeneration ||
          mode.value !== inputMode ||
          file.files[0] !== selected
        )
          throw Error("所选文件或导入方式已变化，请重新预览");
      };
      assertSource();
      const input = await readDefinitionFileReviewInput(selected, format);
      assertSource();
      const route = "/projects/" + owner.id;
      const preview = await api(route + "/import-preview", "POST", input);
      assertSource();
      const allowed = assertOpenAPIReview(preview, configRevision, undefined, apipost);
      const scope = apipost
        ? apipostFileSelectionScope(preview)
        : allowed
        ? openAPISelectionScope(input.document, preview)
        : null;
      const initialKeys = scope ? [...scope.labels.keys()] : null;
      const canApply =
        allowed &&
        (!scope ||
          scope.selectedClosure(initialKeys).size === scope.inventory.size);
      let pending = canApply ? { input, preview, keys: initialKeys } : null;
      let reviewRevision, choices;
      modal(
        apipost ? "预览 Apipost" : "预览 Swagger / OpenAPI",
        openAPIReviewMarkup({
          projectName: owner.name,
          fileName: selected.name,
          preview,
          input,
          canApply,
          scope,
        }),
        async () => {
          const alert = $("#openapi-file-review-error");
          try {
            assertOwner(reviewRevision);
            if (
              !pending ||
              pending.preview.expiresAt <= Date.now() ||
              (choices && !choices.matches(pending.keys))
            )
              throw Error("预览已失效，请关闭后重新选择文件并预览");
            const accept = pending;
            pending = null; // Never replay the attempted write or use its token again.
            choices?.lock();
            const operation = projectImports.begin(owner.id, "interfaces");
            try {
              const receipt = await api(route + "/import-apply", "POST", {
                input: accept.input,
                token: accept.preview.token,
              });
              assertOpenAPIApplyReceipt(receipt, accept.preview);
              assertOwner(reviewRevision, false);
              const loaded = await api(route);
              assertOwner(reviewRevision, false);
              assertProjectSaveReceipt(loaded, owner);
              if (
                loaded.configRevision !== receipt.configRevision ||
                loaded.revision !== receipt.revision
              )
                throw Error("导入后的项目版本已变化");
              project = loaded;
              if (!current) {
                current = project.requests.find((item) => !item.deletedAt)?.id;
                if (current && !opened.includes(current)) opened.push(current);
              }
              render();
              toast("导入完成");
            } catch {
              operation.requireReconciliation();
              throw Error(
                "导入结果未能核对。请重新加载原项目核对，勿重复导入；当前草稿仍保留。",
              );
            } finally {
              operation.finish();
            }
          } catch (error) {
            pending = null;
            if (
              $("#dialog").open &&
              modalRevision === reviewRevision &&
              alert?.isConnected
            ) {
              alert.textContent = uiText(error.message);
              // The shared modal resets the button after its callback rejects.
              setTimeout(() => {
                if (
                  $("#dialog").open &&
                  modalRevision === reviewRevision &&
                  !pending
                )
                  $("#dialog-save").disabled = true;
              }, 0);
            }
            throw error;
          }
        },
        "确认导入",
        () => {
          pending = null;
          choices?.lock();
          if (inDialog) $("#import")?.focus();
          else if (shell.isConnected) {
            button.disabled = false;
            classicApply.disabled = false;
            button.focus();
          }
        },
      );
      reviewRevision = modalRevision;
      $("#dialog-save").disabled = !canApply;
      if (scope) {
        choices = bindOpenAPISelection($(".openapi-file-review"), canApply, {
          apipost,
          invalidate() {
            pending = null;
            $("#dialog-save").disabled = true;
          },
          async preview(keys) {
            assertOwner(reviewRevision);
            const scoped = scopedOpenAPIInput(input, keys);
            const plan = await api(route + "/import-preview", "POST", scoped);
            assertOwner(reviewRevision);
            const excluded = assertOpenAPISubsetPlan(scope, keys, plan);
            if (!assertOpenAPIReview(plan, configRevision, excluded, apipost))
              throw Error("所选范围包含不可导入的变更；未导入任何内容");
            return { input: scoped, preview: plan, keys };
          },
          accept(current) {
            pending = current;
            $("#dialog-save").disabled = false;
          },
        });
      }
      $(".openapi-file-review").focus();
    } catch (error) {
      if (isOriginal()) status.textContent = uiText(error.message);
    } finally {
      if (isOriginal()) {
        button.disabled = false;
        classicApply.disabled = false;
      }
    }
  };
  openapiButton.onclick = () => previewFile("openapi", openapiButton);
  apipostButton.onclick = () => previewFile("apipost", apipostButton);
  return () => previewFile("apipost", $("#manual-import-submit"));
}
function openScopedDefinitionExport() {
  const context = previewDraftOwner();
  const resources = scopedExportResources(context.owner);
  const errorRegion = '<p class="field-error" id="scoped-export-error" role="alert" hidden></p>';
  const feedback = (message) => {
    const panel = $("#scoped-export-error");
    if (!panel) return;
    panel.textContent = message;
    panel.hidden = !message;
  };
  const assertCurrent = () => {
    context.assertCurrent();
    if (dirty)
      throw Error("当前有未保存修改；未自动保存或导出，请先保存后重新打开");
  };
  modal(
    "选择定义导出（不是完整备份）",
    scopedExportSelectionHTML(resources) + errorRegion,
    async () => {
      feedback("");
      assertCurrent();
      const input = readScopedExportInput($("#dialog-content"), resources);
      const fingerprint = JSON.stringify(input);
      const preview = await api(
        "/projects/" + context.owner.id + "/export-preview",
        "POST",
        input,
      );
      assertCurrent();
      if (
        JSON.stringify(
          readScopedExportInput($("#dialog-content"), resources),
        ) !== fingerprint
      )
        throw Error("选择或格式已变化，请重新预览；未触发下载");
      assertScopedExportPreview(preview, input, context.owner);
      let attempted = false;
      modal(
        "确认导出范围与依赖",
        scopedExportConfirmationHTML(preview, resources) + errorRegion,
        async () => {
          feedback("");
          assertCurrent();
          if (!$("#scoped-export-accept").checked)
            throw Error("请先明确接受范围、依赖及敏感信息警告");
          if (attempted)
            throw Error(
              "本次下载结果尚未确认，请关闭后重新预览；不会自动重复下载",
            );
          attempted = true;
          const result = await api(
            "/projects/" + context.owner.id + "/export-selection",
            "POST",
            scopedExportRequest(input, preview),
          );
          assertCurrent();
          if (!$("#scoped-export-accept").checked)
            throw Error("已撤回确认；未触发下载，请重新预览");
          const document = assertScopedExportResult(result, preview);
          download(
            context.owner.name + ".selected." + input.format + ".json",
            document,
          );
        },
        "下载所选定义",
        undefined,
        feedback,
      );
      context.bindDialog();
    },
    "预览范围",
    undefined,
    feedback,
  );
  context.bindDialog();
  bindScopedExportSelection($("#dialog-content"));
}
function modal(
  title,
  html,
  onSave,
  label = "确定",
  afterClose,
  onError = toast,
  alternate,
) {
  curlPreview.dismiss();
  const d = $("#dialog"),
    revision = ++modalRevision;
  let submitting = false;
  modalFocusHandlers?.abort();
  modalFocusHandlers = undefined;
  let handlers;
  const closeThisModal = (returnValue) => {
    if (modalRevision !== revision || !d.open) return;
    handlers?.abort();
    if (returnValue === undefined) d.close();
    else d.close(returnValue);
    if (modalRevision === revision && !d.open) afterClose?.();
  };
  if (afterClose) {
    // Native "close" is queued and can belong to the previous invocation of
    // this shared element. Deliver focus only from this invocation's close.
    handlers = modalFocusHandlers = new AbortController();
    const options = { signal: handlers.signal };
    d.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        if (!alternate || !submitting) closeThisModal();
      },
      options,
    );
    d.querySelector(":scope > form").addEventListener(
      "submit",
      (event) => {
        event.preventDefault();
        if (!alternate || !submitting) closeThisModal(event.submitter?.value);
      },
      options,
    );
  }
  const saveButton = $("#dialog-save"), alternateButton = $("#dialog-alternate");
  saveButton.disabled = false;
  alternateButton.hidden = !alternate;
  alternateButton.disabled = false;
  alternateButton.textContent = alternate ? uiText(alternate.label) : "";
  $("#dialog-title").textContent = uiText(title);
  $("#dialog-content").innerHTML = html;
  for (const button of $("#dialog-content").querySelectorAll("button"))
    button.type = "button";
  saveButton.textContent = uiText(label);
  d.querySelector('footer [value="cancel"]').textContent = uiText("取消");
  d.querySelector('header [value="cancel"]').setAttribute("aria-label", uiText("关闭"));
  const submit = async (action) => {
    if (submitting) return;
    submitting = true;
    saveButton.disabled = true;
    alternateButton.disabled = true;
    try {
      await action();
      closeThisModal();
    } catch (e) {
      if (modalRevision === revision) onError(e.message);
    } finally {
      submitting = false;
      if (modalRevision === revision) {
        saveButton.disabled = false;
        alternateButton.disabled = false;
      }
    }
  };
  saveButton.onclick = () => submit(onSave);
  alternateButton.onclick = alternate ? () => submit(alternate.action) : null;
  d.showModal();
  $("#dialog-content input")?.focus();
}
const jsonEditor = (value, id = "modal-json") =>
  `<textarea id="${id}" spellcheck="false">${esc(JSON.stringify(value, null, 2))}</textarea>`;
function nav() {
  const section = ["grpc", "socketio", "protocols"].includes(page)
    ? "apis"
    : page === "database-manager"
      ? "dictionary"
      : page;
  return [
    ["history", "◷", "最近"],
    ["apis", "▤", "APIs"],
    ["docs", "▧", "文档"],
    ["dictionary", "♧", "字典"],
    ["settings", "⚙", "配置"],
    ["git", "⑂", "Git"],
  ]
    .map(([key, icon, title]) => {
      const active = section === key;
      return `<button data-page="${key}" class="${active ? "active" : ""}" ${active ? 'aria-current="page"' : ""} title="${uiText(key === "git" ? "在项目位置打开终端" : title)}"><span class="icon">${lineIcon(icon)}</span>${uiText(title)}</button>`;
    })
    .join("");
}
function tree() {
  return renderWorkspaceTree({
    project,
    search,
    searchType,
    page: apiWorkspaceVisible() ? "apis" : page,
    current,
    activeDocumentId: workspaceDocument()?.id,
    activeExtraTab: visibleExtraTab() && {
      kind:
        visibleExtraTab().type === "tcp-method"
          ? "tcp"
          : visibleExtraTab().type,
      id: visibleExtraTab().state?.selectedId || visibleExtraTab().id,
      path: visibleExtraTab().path,
    },
    selectedProtocolId,
    unlistedWorkspaceDrafts,
    collapsedFolders,
  });
}

function projectRefreshButton() {
  const history = page === "history";
  const label = uiText(history ? "重新加载项目记录" : "刷新数据");
  return `<button type="button" id="${history ? "history-project-reload" : "project-reload"}" class="ghost project-reload" aria-label="${label}" title="${label}"${busy || saving || !project ? " disabled" : ""}>${lineIcon("restart")}</button>`;
}

const compactModeLabel = () => uiText(compactUI ? "普通模式" : "精简模式");
function syncDesktopOverlay(theme) {
  if (!window.desktop?.windowsOverlay) return;
  document.documentElement.classList.add("desktop-window-controls");
  window.desktop.setWindowOverlayTheme(theme).catch(() => {});
}

function adoptProjectSaveMetadata(owner, saved) {
  for (const field of [
    "revision",
    "configRevision",
    "_diskFingerprint",
    "updatedAt",
    "history",
    "runs",
  ])
    owner[field] = saved[field];
  const summary = projects.find(({ id }) => id === saved.id);
  if (summary)
    Object.assign(summary, { name: saved.name, updatedAt: saved.updatedAt });
}

async function writeProjectPreference(projectId, key, produce, { adopt, verify, changed, redraw = true } = {}) {
  if (project?.id !== projectId || saving || busy)
    throw Error("请等待当前操作结束，再保存此设置");
  nativeRequestLifecycle.assertCanSave(projectId);
  collect();
  const owner = project;
  const operation = projectImports.beginSave(projectId);
  const version = editVersion;
  const path = "/projects/" + projectId;
  const configVersion = (item) => item.configRevision ?? item.revision ?? 0;
  const fieldOwner = (item) => ["documentShares", "statuses"].includes(key) ? item.settings : item;
  let committing = false;
  saving = true;
  try {
    const snapshot = await api(path);
    if (
      project !== owner ||
      editVersion !== version ||
      configVersion(snapshot) !== configVersion(owner) ||
      snapshot._diskFingerprint !== owner._diskFingerprint
    )
      throw Error("项目已有其他修改，请刷新项目后重试");
    const target = fieldOwner(snapshot);
    const before = JSON.stringify(target[key]);
    const next = produce(snapshot);
    if (JSON.stringify(next) === before && !changed?.()) {
      adopt?.(next, owner, snapshot);
      return;
    }
    target[key] = next;
    snapshot.history = [];
    snapshot.runs = [];
    committing = true;
    const persisted = await api(path, "PUT", snapshot);
    assertProjectSaveReceipt(persisted, snapshot);
    const value = fieldOwner(persisted)[key];
    const matches = verify?.(value, persisted) ?? (JSON.stringify(value) === JSON.stringify(next));
    if (project !== owner || !matches)
      throw Error("项目设置的保存回执不完整");
    if (adopt) adopt(value, owner, persisted);
    else fieldOwner(owner)[key] = value;
    adoptProjectSaveMetadata(owner, persisted);
  } catch (error) {
    if (committing && error.projectCommitOutcome?.commit_outcome !== "not_committed") {
      operation.requireReconciliation();
      throw Error(uiText("设置保存结果未确认，请刷新项目核对。 {detail}", { detail: uiText(error.message) }));
    }
    throw error;
  } finally {
    operation.finish();
    saving = false;
    if (redraw) render(true);
  }
}

async function changeProjectStatus(owner, action, id, data) {
  if (project !== owner) throw Error("项目已变化，请重新选择状态");
  let replacement;
  const reassign = (snapshot) => {
    if (action !== "remove") return;
    for (const item of [...snapshot.requests, ...snapshot.documents, ...(snapshot.protocols || []), ...(snapshot.settings?.grpcDefinitions || []), ...(snapshot.settings?.socketioDefinitions || [])])
      if (!item.deletedAt && item.statusId === id) item.statusId = replacement;
  };
  await writeProjectPreference(
    owner.id,
    "statuses",
    (snapshot) => {
      const statuses = interfaceStatuses(snapshot.settings);
      const defaultStatus = interfaceDefaultStatus(statuses);
      if (action === "add") {
        if (statuses.length >= 100) throw Error("接口状态最多可保存 100 个");
        return [
          ...statuses,
          { id, ...data, ...(statuses.length ? {} : { isDefault: true }) },
        ];
      }
      if (!statuses.some((item) => item.id === id))
        throw Error("状态已变化，请重新选择");
      if (action === "default")
        return statuses.map(({ isDefault, ...item }) =>
          item.id === id ? { ...item, isDefault: true } : item,
        );
      if (id === defaultStatus?.id) throw Error("默认状态不能删除");
      replacement = defaultStatus?.id || "";
      reassign(snapshot);
      return statuses.filter((item) => item.id !== id);
    },
    {
      redraw: false,
      adopt(statuses, draft) {
        draft.settings.statuses = statuses;
        reassign(draft);
      },
    },
  );
  render(true);
  $("#interface-status-add")?.focus({ preventScroll: true });
}

function directoryDestination(owner, except) {
  return directoryOptions(owner)
    .filter(
      ([path]) =>
        !except || (path !== except && !path.startsWith(except + "/")),
    )
    .map(([path, name]) => `<option value="${esc(path)}">${esc(name)}</option>`)
    .join("");
}

function restoreDirectoryControl(opener) {
  const selector = opener.dataset.directoryCommand
    ? `[data-directory-command="${opener.dataset.directoryCommand}"]`
    : `[data-folder-menu="${CSS.escape(opener.dataset.folderMenu)}"]`;
  const control = opener.isConnected ? opener : $(selector);
  if (control && !control.closest("[hidden]"))
    control.focus({ preventScroll: true });
  else
    (
      $('[data-directory-command="refresh"]') || $(".tab.selected .tab-switch")
    )?.focus({ preventScroll: true });
}

async function readDirectoryList(tab, list, opener) {
  const owner = project;
  const intent = projectOpenRequestSequence;
  const saved = await api("/projects/" + owner.id);
  if (
    !list.isConnected ||
    visibleExtraTab() !== tab ||
    project !== owner ||
    intent !== projectOpenRequestSequence
  )
    return;
  if (
    saved?.id !== owner.id ||
    !Number.isSafeInteger(saved.configRevision) ||
    typeof saved._diskFingerprint !== "string" ||
    !Array.isArray(saved.requests) ||
    !Array.isArray(saved.folders)
  )
    throw Error("接口列表刷新失败，返回数据不完整");
  if (saved.archived) throw Error("项目已归档，请重新加载项目");
  if (
    saved.configRevision === owner.configRevision &&
    saved._diskFingerprint === owner._diskFingerprint
  )
    return saved;
  const tabs = [...projectExtraTabs().values()];
  const folders = new Set(directoryOptions(saved).map(([path]) => path));
  const changedFolderDraft = tabs.some(
    (entry) =>
      entry.type === "folder" &&
      entry.dirty &&
      entry.path &&
      (!folders.has(entry.path) ||
        folderSettingMaps.some(
          (key) =>
            JSON.stringify(owner.settings?.[key]?.[entry.path]) !==
            JSON.stringify(saved.settings?.[key]?.[entry.path]),
        )),
  );
  if (
    busy ||
    saving ||
    dirty ||
    changedFolderDraft ||
    graphqlDrafts.hasProject(owner) ||
    debugExampleDrafts.pending(owner.requests) ||
    httpPreWaitDrafts.pending(owner.requests) ||
    tabs.some(
      (entry) =>
        entry.type !== "folder" &&
        (entry.running || entry.dirty || entry.state?.draftDirty),
    )
  )
    throw Error("项目已有其他修改，当前草稿已保留。请处理草稿后再刷新接口列表");
  nativeRequestLifecycle.assertCanSave(owner.id);
  projectImports.assertCanSave(owner.id);
  const focus = document.activeElement === opener;
  const scroll = list.querySelector(".directory-table-wrap").scrollLeft;
  const previousRequests = new Map(
    owner.requests.map((request) => [request.id, request]),
  );
  saved.requests = saved.requests.map((request) => {
    const previous = previousRequests.get(request.id);
    return JSON.stringify(previous) === JSON.stringify(request)
      ? previous
      : request;
  });
  project = saved;
  for (const entry of tabs) {
    if (entry.type !== "folder" || entry.dirty || !entry.path) continue;
    entry.name = folderDisplayName(entry.path, saved.settings);
    entry.serviceId = saved.settings?.folderServices?.[entry.path] || "";
    entry.description = saved.settings?.folderDescriptions?.[entry.path] || "";
  }
  render(true);
  const table = $(".directory-table-wrap");
  if (table) table.scrollLeft = scroll;
  if (focus) restoreDirectoryControl(opener);
}

async function saveDirectoryRowField(
  owner,
  items,
  field,
  value,
  { redraw = true } = {},
) {
  const expected = new Map();
  let changed = false;
  const find = (project, row) =>
    directoryResourceList(project, row.kind).find(
      (item) => item.id === row.id && !item.deletedAt,
    );
  await writeProjectPreference(
    owner.id,
    "requests",
    (snapshot) => {
      if (field === "statusId") {
        snapshot.settings.statuses ??= structuredClone(
          defaultInterfaceStatuses,
        );
        if (!snapshot.settings.statuses.some(({ id }) => id === value))
          throw Error("选中的状态尚未保存或已删除");
      } else if (
        field === "folder" &&
        value &&
        !directoryOptions(snapshot).some(([path]) => path === value)
      ) {
        throw Error("目标目录已变化，请重新选择");
      }
      for (const row of items) {
        const target = find(snapshot, row);
        if (!target) throw Error("勾选的接口已变化，请重新选择");
        const next = typeof value === "function" ? value(target[field]) : value;
        if (JSON.stringify(next) !== JSON.stringify(target[field]))
          changed = true;
        target[field] = next;
        expected.set(row.rowKey, next);
      }
      return snapshot.requests;
    },
    {
      redraw,
      changed: () => changed,
      verify: (_, saved) =>
        items.every((row) => {
          const target = find(saved, row);
          return (
            target &&
            JSON.stringify(target[field]) ===
              JSON.stringify(expected.get(row.rowKey))
          );
        }),
      adopt: (_, draft, saved) => {
        for (const row of items) {
          const target = find(draft, row);
          if (target) target[field] = expected.get(row.rowKey);
        }
        if (field === "statusId" && draft.settings.statuses === undefined)
          draft.settings.statuses = saved.settings.statuses;
      },
    },
  );
}

async function commitDirectoryOperation(
  owner,
  commit,
  verify,
  apply,
  { preserveDraft = false } = {},
) {
  if (project !== owner || busy || saving)
    throw Error("项目或操作已变化，请重新选择");
  collect();
  if (!preserveDraft) {
    if (dirty) throw Error("请先保存当前项目草稿，再操作目录资源");
    if (graphqlDrafts.hasProject(owner)) throw Error(unappliedGraphQL);
    if (debugExampleDrafts.pending(owner.requests))
      throw Error("请先修正或撤回无效的响应示例正文");
    if (httpPreWaitDrafts.pending(owner.requests)) throw Error(waitDraftError);
  }
  nativeRequestLifecycle.assertCanSave(owner.id);
  const operation = projectImports.beginSave(owner.id);
  const version = editVersion;
  const path = "/projects/" + owner.id;
  const configRevision = owner.configRevision ?? owner.revision ?? 0;
  saving = true;
  try {
    const persisted = await commit(path, configRevision);
    assertProjectSaveReceipt(
      persisted,
      preserveDraft
        ? { id: owner.id, revision: owner.revision, configRevision }
        : owner,
    );
    if (
      project !== owner ||
      (!preserveDraft && editVersion !== version) ||
      !verify(persisted)
    )
      throw Error("目录操作回执不完整或草稿已变化");
    if (preserveDraft) {
      apply?.(persisted);
      adoptProjectSaveMetadata(owner, persisted);
    } else {
      const currentRequests = new Map(
        owner.requests.map((item) => [item.id, item]),
      );
      for (const request of persisted.requests) {
        const previous = currentRequests.get(request.id);
        const auth = debugAuthDrafts.get(previous);
        if (
          auth &&
          JSON.stringify(request.auth) === JSON.stringify(previous.auth)
        )
          debugAuthDrafts.set(request, auth);
      }
      project = persisted;
      apply?.(persisted);
    }
  } catch (error) {
    if (
      !error.projectCommitOutcome ||
      error.projectCommitOutcome.commit_outcome === "unknown" ||
      (preserveDraft && error.projectCommitOutcome.commit_outcome !== "not_committed")
    ) {
      operation.requireReconciliation();
      throw Error("目录操作结果未确认，请刷新项目核对。 " + error.message);
    }
    throw error;
  } finally {
    operation.finish();
    saving = false;
    render(true);
  }
}

async function pasteDirectoryInto(owner, folder, text) {
  let added;
  await commitDirectoryOperation(
    owner,
    async (path, configRevision) => {
      const receipt = await api(path + "/directory-clipboard", "POST", {
        folder,
        text,
        configRevision,
        fingerprint: owner._diskFingerprint,
      });
      added = receipt.added;
      return receipt.project;
    },
    (saved) =>
      Array.isArray(added?.folders) &&
      Array.isArray(added.renamed) &&
      added.folders.every(
        (path) =>
          saved.folders.includes(path) &&
          (!folder || path.startsWith(folder + "/")),
      ) &&
      added.renamed.every((path) => added.folders.includes(path)) &&
      directoryClipboardFields.every(
        (key) =>
          Array.isArray(added[key]) &&
          added[key].every((id) =>
            directoryClipboardField(saved, key)?.[key]?.some(
              (item) =>
                item.id === id &&
                (!folder || insideDirectory(item.folder, folder)),
            ),
          ),
      ),
    (saved) => {
      for (const path of added.folders)
        collapsedFolders.add(owner.id + ":" + path);
      owner.folders = [...new Set([...owner.folders, ...added.folders])];
      const paths = new Set(added.folders);
      for (const key of folderSettingMaps) {
        const entries = Object.entries(saved.settings?.[key] || {}).filter(
          ([path]) => paths.has(path),
        );
        if (entries.length)
          owner.settings[key] = {
            ...owner.settings[key],
            ...Object.fromEntries(entries),
          };
      }
      for (const key of directoryClipboardFields) {
        if (!added[key].length) continue;
        const ids = new Set(added[key]);
        const field = directoryClipboardField(owner, key);
        field[key] = [
          ...(field[key] || []),
          ...directoryClipboardField(saved, key)[key].filter(({ id }) =>
            ids.has(id),
          ),
        ];
      }
      const copiedProtocolIds = new Set(
        directoryClipboardProtocolFields.flatMap((key) => added[key]),
      );
      for (const key of directoryProtocolMaps) {
        const entries = Object.entries(saved.settings?.[key] || {}).filter(
          ([id]) => copiedProtocolIds.has(id),
        );
        if (entries.length)
          owner.settings[key] = {
            ...owner.settings[key],
            ...Object.fromEntries(entries),
          };
      }
      const copiedRequestIds = new Set(added.requests);
      if (owner.settings.nativeInheritance && saved.settings.nativeInheritance) {
        const graph = saved.settings.nativeInheritance;
        owner.settings.nativeInheritance.folders.push(...graph.folders.filter((f) => paths.has(f.path)));
        owner.settings.nativeInheritance.bindings.push(...graph.bindings.filter((b) => copiedRequestIds.has(b.requestId)));
      }
      const queryEntries = saved.literalQueryEditor?.entries.filter(
        ({ requestId }) => copiedRequestIds.has(requestId),
      );
      if (queryEntries?.length)
        owner.literalQueryEditor = {
          version: 1,
          projectId: owner.id,
          entries: [
            ...(owner.literalQueryEditor?.entries || []),
            ...queryEntries,
          ],
        };
    },
    { preserveDraft: true },
  );
  toast(uiText("粘贴成功"));
}

function openDirectoryPastePrompt(owner, folder, restoreFocus) {
  const revision = modalRevision + 1;
  modal(
    "粘贴接口/文本",
    uiHTML('<p class="muted">浏览器限制了读取剪贴板。请在下方粘贴目录或接口数据。</p><label for="directory-paste-text">剪贴板内容</label><textarea id="directory-paste-text" rows="6" spellcheck="false"></textarea><p id="directory-paste-error" class="field-error" role="alert" hidden></p>'),
    () => {
      if (project !== owner || modalRevision !== revision || !$("#dialog").open)
        throw Error("目录或项目已变化，请重新打开菜单");
      const text = $("#directory-paste-text").value;
      if (!isDirectoryClipboard(text)) throw Error("剪贴板中暂无目录信息");
      return pasteDirectoryInto(owner, folder, text);
    },
    "粘贴",
    restoreFocus,
    (message) => {
      const feedback = $("#directory-paste-error");
      if (!feedback) return;
      feedback.textContent = uiText(message);
      feedback.hidden = false;
    },
  );
  const field = $("#directory-paste-text");
  field.addEventListener("input", () => { $("#directory-paste-error").hidden = true; });
  field.focus();
}

async function moveDirectoryRows(owner, items, folder) {
  if (items.every((item) => item.folder === folder)) return;
  if (
    !items.some((item) => item.nativeInheritance) &&
    items.every(({ kind }) => kind === "http")
  ) {
    await saveDirectoryRowField(owner, items, "folder", folder);
    return;
  }
  if (folder && !directoryOptions(owner).some(([path]) => path === folder))
    throw Error("目标目录已变化，请重新选择");
  const find = (snapshot, item) =>
    directoryResourceList(snapshot, item.kind).find(
      (candidate) => candidate.id === item.id && !candidate.deletedAt,
    );
  if (!items.every((item) => find(owner, item)))
    throw Error("勾选的接口已变化，请重新选择");
  const movedProtocols = new Set(
    items.filter(({ kind }) => kind !== "http").map(({ id }) => id),
  );
  const openProtocols = [...movedProtocols]
    .map((id) => projectExtraTabs().get(id))
    .filter(Boolean);
  if (openProtocols.some((tab) => tab.dirty || tab.running))
    throw Error("请先保存或结束所选协议标签的当前操作");
  const binding = items[0].nativeInheritance;
  const parentId =
    !binding || !folder
      ? "0"
      : owner.settings.nativeInheritance.folders.find(
          ({ path }) => path === folder,
        )?.sourceId;
  if (!parentId) throw Error("目标目录不属于原生继承图");
  await commitDirectoryOperation(
    owner,
    (path, configRevision) => {
      if (binding) {
        return api(path + "/native-inheritance-edit", "POST", {
          configRevision,
          operation: { type: "move-request", requestId: items[0].id, parentId },
        });
      }
      const next = structuredClone(owner);
      for (const item of items) {
        find(next, item).folder = folder;
        if (item.kind === "tcp")
          for (const child of next.protocols)
            if (next.settings?.tcpWorkspaces?.[child.id]?.parentId === item.id)
              child.folder = folder;
      }
      return api(path, "PUT", { ...next, history: [], runs: [] });
    },
    (saved) => items.every((item) => find(saved, item)?.folder === folder),
    () => {
      for (const tab of openProtocols) {
        tab.folder = folder;
        const saved = directoryResourceList(
          project,
          tab.type === "tcp-method" ? "tcp" : tab.type,
        ).find(({ id }) => id === (tab.state?.selectedId || tab.id));
        if (saved) tab.definition = saved;
      }
    },
  );
}

async function trashDirectoryResources(
  owner,
  targetIds,
  nativeOperation,
  afterCommit,
  separateRows = false,
) {
  const usesBatch = nativeOperation?.type !== "recycle-requests";
  const existing = new Set(owner.apiResourceTrash?.batches.map(({ id }) => id));
  const verify = (saved) => {
    if (!usesBatch)
      return targetIds.every((target) =>
        saved.requests.some(({ id, deletedAt }) => id === target && deletedAt),
      );
    const added = (saved.apiResourceTrash?.batches || []).filter(
      ({ id }) => !existing.has(id),
    );
    const selected = new Set(added.flatMap((batch) => batch.selectedTargetIds));
    if (separateRows) {
      for (const batch of added)
        for (const entry of batch.protocolDefinitions || [])
          if (targetIds.includes(entry.definition.id))
            selected.add(entry.definition.id);
    }
    return (
      selected.size === targetIds.length &&
      targetIds.every((id) => selected.has(id))
    );
  };
  await commitDirectoryOperation(
    owner,
    (path, configRevision) =>
      nativeOperation
        ? api(path + "/native-inheritance-edit", "POST", {
            configRevision,
            operation: nativeOperation,
          })
        : api(path + "/api-resource-trash", "POST", {
            configRevision,
            targetIds,
            ...(separateRows ? { separateRows: true } : {}),
          }),
    verify,
    () => {
      if (
        !project.requests.some(
          ({ id, deletedAt }) => id === current && !deletedAt,
        )
      )
        current = project.requests.find(({ deletedAt }) => !deletedAt)?.id;
      response = responses.get(project.id + ":" + current) || null;
      afterCommit?.();
    },
  );
  toast("已移到回收站");
}

function openDirectoryBatchAction(action, items, opener) {
  if (!items.length || $("#dialog").open) return;
  const owner = project;
  const listing = visibleExtraTab()?.directoryList;
  const restoreFocus = () => {
    if (project?.id === owner.id) restoreDirectoryControl(opener);
  };
  const ids = new Set(items.map(({ id }) => id));
  const httpOnly = items.every(({ kind }) => kind === "http");
  const graph = owner.settings?.nativeInheritance;
  const bound = items.filter(({ nativeInheritance }) => nativeInheritance);
  const dialogRevision = modalRevision + 1;
  const assertCurrent = () => {
    if (
      project !== owner ||
      modalRevision !== dialogRevision ||
      !$("#dialog").open
    )
      throw Error("目录或项目已变化，请重新选择");
  };
  if (action === "export") return openDirectoryExport(items, restoreFocus);
  if (action === "move") {
    const movable = new Set(
      graph || owner.settings?.apipostProtocolSources?.length
        ? []
        : items
            .filter(({ kind }) => kind !== "http")
            .map(({ rowKey }) => rowKey),
    );
    const supported = bound.length
      ? items.length === 1 && httpOnly
      : items.every(
          ({ kind, rowKey }) => kind === "http" || movable.has(rowKey),
        );
    modal(
      "移动",
      uiHTML`<select id="directory-batch-destination" aria-label="目标目录">${directoryDestination(owner)}</select>${supported ? "" : uiHTML('<p class="muted">所选资源的批量移动尚未接入。</p>')}`,
      async () => {
        assertCurrent();
        const folder = $("#directory-batch-destination").value;
        await moveDirectoryRows(owner, items, folder);
        for (const { rowKey } of items) listing?.selected.delete(rowKey);
        render(true);
        toast("已移动接口");
      },
      "确定",
      restoreFocus,
    );
    $("#dialog-save").disabled = !supported;
    $("#directory-batch-destination").focus();
    return;
  }
  if (action === "trash") {
    const supported = !graph || (httpOnly && bound.length === items.length);
    modal(
      "删除接口",
      `<p>确定将选中的 ${items.length} 个接口移到回收站？</p>${supported ? "" : uiHTML('<p class="muted">所选资源的批量回收尚未接入。</p>')}`,
      () => {
        assertCurrent();
        const requestIds = [...ids];
        const tabs = projectExtraTabs();
        const closing = [...tabs.values()].filter(
          (tab) =>
            tab.type !== "folder" &&
            (ids.has(tab.id) ||
              ids.has(tab.parent?.id) ||
              ids.has(tab.state?.selectedId)),
        );
        if (
          closing.some(
            (tab) =>
              tab.dirty ||
              tab.state?.draftDirty ||
              tab.running ||
              tab.state?.pending ||
              tab.state?.stopPending ||
              tab.session?.canStop ||
              tab.session?.phase?.startsWith("uncertain") ||
              ["connecting", "open"].includes(tab.state?.session?.state),
          )
        )
          throw Error("请先保存协议草稿并结束相关连接，再移到回收站");
        return trashDirectoryResources(
          owner,
          requestIds,
          graph ? { type: "recycle-requests", requestIds } : undefined,
          () => {
            for (const tab of closing) {
              tabs.delete(tab.id);
              sessionStorage.removeItem(
                "local-api-workspace-session:" + owner.id + ":" + tab.id,
              );
            }
            opened = opened.filter((id) => !ids.has(id));
          },
          !graph && requestIds.length > 1,
        );
      },
      "确定",
      restoreFocus,
    );
    $("#dialog-save").disabled = !supported;
    $('#dialog footer button[value="cancel"]').focus();
    return;
  }
  const status = action === "status";
  const addingTags = action === "tag-add";
  const choices = status
    ? interfaceStatuses(owner.settings).map(({ id, name }) => ({
        value: id,
        name,
      }))
    : [
        ...new Set(
          (addingTags
            ? [
                ...owner.requests.filter(({ deletedAt }) => !deletedAt),
                ...(owner.protocols || []),
                ...(owner.settings?.grpcDefinitions || []),
                ...(owner.settings?.socketioDefinitions || []),
              ]
            : items
          )
            .flatMap(({ tags }) => (Array.isArray(tags) ? tags : []))
            .filter((tag) => typeof tag === "string"),
        ),
      ]
        .sort((a, b) => a.localeCompare(b, "zh-CN"))
        .map((name) => ({ value: name, name }));
  const label = status ? "状态" : "标签";
  const title = {
    status: "修改状态",
    "tag-add": "增加标签",
    "tag-remove": "删除标签",
  }[action];
  let selection = [];
  modal(
    title,
    directoryPickerHTML(label, choices, {
      multiple: !status,
      creatable: addingTags,
    }),
    async () => {
      assertCurrent();
      if (!selection.length) throw Error("请选择可用的" + label);
      if (status) {
        await saveDirectoryRowField(owner, items, "statusId", selection[0], {
          redraw: false,
        });
      } else {
        const chosen = new Set(selection);
        await saveDirectoryRowField(
          owner,
          items,
          "tags",
          (current = []) =>
            normalizeInterfaceTags(
              addingTags
                ? [...new Set([...current, ...chosen])]
                : current.filter((tag) => !chosen.has(tag)),
            ),
          { redraw: false },
        );
      }
      for (const { rowKey } of items) listing?.selected.delete(rowKey);
      render(true);
      toast(status ? "已修改状态" : addingTags ? "已增加标签" : "已删除标签");
    },
    "确定",
    restoreFocus,
  );
  $("#dialog-save").disabled = true;
  bindDirectoryPicker($(".directory-picker"), (values) => {
    selection = values;
    $("#dialog-save").disabled = !values.length;
  });
}

function openDirectoryExport(items, restoreFocus) {
  const context = previewDraftOwner();
  const resources = scopedExportResources(context.owner);
  const selectedFormat = () => {
    const format = $('input[name="directory-export-format"]:checked').value;
    return format === "openapi"
      ? $('input[name="directory-swagger-version"]:checked').value
      : format;
  };
  const http = items.filter(({ kind }) => kind === "http");
  const only = items.length === 1 ? items[0] : undefined;
  const clipboardKind = only && context.owner.requests.some((request) => request.id === only.id && request.graphqlEditorVersion === 1)
    ? "graphql"
    : ["grpc", "socketio"].includes(only?.kind) ? only.kind : null;
  const exportKind = (row) =>
    row.kind === "http"
      ? "api"
      : ["grpc", "socketio"].includes(row.kind)
        ? row.kind
        : "protocol";
  for (const row of items.filter((item) => item.kind !== "http"))
    resources.push({ kind: exportKind(row), id: row.id, name: row.name });
  const errorRegion =
    '<p data-directory-dialog-error class="field-error" role="alert" hidden></p>';
  const report = (message) => {
    const field = $("[data-directory-dialog-error]");
    if (!field) return;
    field.textContent = message;
    field.hidden = !message;
  };
  const assertCurrent = () => {
    context.assertCurrent();
    if (dirty) throw Error("请先保存项目草稿，再导出选中的定义");
  };
  modal(
    "导出",
    directoryExportHTML(http.length, items.length, Boolean(clipboardKind)),
    async () => {
      report("");
      assertCurrent();
      const selected = selectedFormat();
      const copy = selected === "apipost-clipboard";
      const path = "/projects/" + context.owner.id;
      if (copy && clipboardKind === "graphql") {
        const read = async () => {
          const { text } = await api(path + "/directory-clipboard?" + new URLSearchParams({ graphql: only.id }));
          const node = JSON.parse(text);
          if (node?.target_type !== "graphql" || node.name !== only.name)
            throw Error("剪贴板内容与所选接口不一致");
          return text;
        };
        const text = await read();
        assertCurrent();
        modal(
          "复制 GraphQL 接口",
          uiHTML`<p>${esc(uiText("将 {name} 的查询、变量、响应示例及 Schema 复制到系统剪贴板。", { name: only.name }))}</p><p class="muted">在 Apipost 中打开目标目录，选择「粘贴接口/文本」。</p>` + errorRegion,
          async () => {
            assertCurrent();
            const current = await read();
            assertCurrent();
            if (current !== text) throw Error("所选定义已经变化，请重新打开导出确认");
            await writeWorkbenchClipboard(current);
            toast("复制成功");
          },
          "确定复制",
          restoreFocus,
          report,
        );
        context.bindDialog();
        return;
      }
      const format = copy ? "apipost" : selected;
      const input = {
        format,
        selection: {
          mode: "explicit",
          resources: (format !== "apipost" ? http : items).map((row) => ({
            kind: exportKind(row),
            id: row.id,
          })),
        },
      };
      const preview = assertScopedExportPreview(
        await api(path + "/export-preview", "POST", input),
        input,
        context.owner,
      );
      assertCurrent();
      if (selectedFormat() !== selected)
        throw Error("导出格式已改变，请重新确认");
      const finish = async () => {
        assertCurrent();
        const result = await api(
          path + "/export-selection",
          "POST",
          scopedExportRequest(input, preview),
        );
        assertCurrent();
        const accept = $("#scoped-export-accept");
        if (accept && !accept.checked) throw Error("请确认导出范围与依赖");
        const document = assertScopedExportResult(result, preview);
        if (copy) {
          const nodes = Array.isArray(document.apis)
            ? document.apis.filter((node) => node?.target_type === clipboardKind)
            : [];
          if (!clipboardKind || nodes.length !== 1 || nodes[0].name !== items[0].name)
            throw Error("剪贴板内容与所选接口不一致");
          await writeWorkbenchClipboard(JSON.stringify(nodes[0]));
          toast("复制成功");
        } else {
          download(context.owner.name + ".selected." + format + ".json", document);
        }
      };
      if (copy) {
        const grpc = clipboardKind === "grpc";
        const grpcDefinition = grpc
          ? context.owner.settings?.grpcDefinitions?.find(({ id }) => id === only.id)
          : undefined;
        const grpcBundle = Object.keys(grpcDefinition?.files ?? {}).length > 0;
        const messageSchemas = grpc
          ? []
          : (context.owner.settings?.wireTabEditors?.[only.id]?.messages.flatMap(
              (message) => [message.requestSchema, message.response?.schema],
            ) ?? []);
        const socketIOModels = messageSchemas.some((schema) =>
          socketIOSchemaHasModels(schema),
        );
        const socketIOOverrides = messageSchemas.some((schema) =>
          socketIOSchemaHasModels(schema, true),
        );
        const summary = uiText(
          grpc
            ? "将 {name} 所选方法的 Proto、请求示例及 Metadata 行复制到系统剪贴板。Metadata 值留空。"
            : "将 {name} 的已保存定义复制到系统剪贴板，包含监听事件、消息与响应示例，以及 Ack 设置。",
          { name: items[0].name },
        );
        modal(
          grpc ? "复制 gRPC 接口" : "复制 Socket.IO 接口",
          uiHTML`<p>${esc(summary)}</p><p class="muted">在 Apipost 中打开目标目录，选择「粘贴接口/文本」。</p>${grpcBundle ? uiHTML`<p class="muted">支持把同包、同语法的本地依赖合并为一个 Proto。</p>` : ""}${socketIOModels ? uiHTML`<p class="muted">剪贴板只携带模型引用。目标项目需要同 ID 的模型。</p>` : ""}${socketIOOverrides ? uiHTML`<p class="muted">Apipost 2.0.1 重新粘贴后可能隐藏有覆盖设置的字段。定义仍保留覆盖数据。</p>` : ""}` + errorRegion,
          finish,
          "确定复制",
          restoreFocus,
          report,
        );
        context.bindDialog();
      } else if (preview.scope.dependencies.length) {
        modal(
          "确认导出范围与依赖",
          scopedExportConfirmationHTML(preview, resources) + errorRegion,
          () => {
            if (!$("#scoped-export-accept").checked)
              throw Error("请确认导出范围与依赖");
            return finish();
          },
          "确定导出",
          restoreFocus,
          report,
        );
        context.bindDialog();
      } else await finish();
    },
    "确定导出",
    restoreFocus,
    report,
  );
  context.bindDialog();
  const versions = $("#directory-swagger-options");
  const update = () => {
    versions.hidden = !$(
      'input[name="directory-export-format"][value="openapi"]',
    ).checked;
    $("#dialog-save").textContent = uiText(
      selectedFormat() === "apipost-clipboard" ? "确定复制" : "确定导出",
    );
  };
  for (const choice of document.querySelectorAll(
    'input[name="directory-export-format"]',
  ))
    choice.addEventListener("change", update);
  update();
}

const insideDirectory = (path, root) =>
  path === root || path?.startsWith(root + "/");

function folderPathForWrite(owner, parent, name, previous) {
  const previousParent = previous?.split("/").slice(0, -1).join("/");
  if (
    previous &&
    parent === previousParent &&
    name === folderDisplayName(previous, owner.settings)
  )
    return previous;
  const occupied = reservedFolderPaths(owner);
  occupied.delete(previous);
  return allocateFolderPath(occupied, parent, name);
}

async function editRetainedFolder(owner, source, parent, name, changes = {}) {
  const destination = folderPathForWrite(owner, parent, name, source.path);
  const storedName = destination.split("/").at(-1);
  const parentId = parent ? owner.settings.nativeInheritance.folders.find((f) => f.path === parent)?.sourceId : "0";
  if (!parentId) throw Error("目标目录不属于活动继承图");
  const tabs = projectExtraTabs();
  const rebase = (path) => insideDirectory(path, source.path) ? destination + path.slice(source.path.length) : path;
  await commitDirectoryOperation(owner, (path, configRevision) =>
    api(path + "/native-inheritance-edit", "POST", {configRevision, operation:{
      type:"edit-folder", sourceId:source.sourceId, parentId, name: storedName,
      displayName: name, ...changes,
    }}),
    (saved) => saved.settings?.nativeInheritance?.folders.some((f) =>
      f.sourceId === source.sourceId && f.path === destination && f.parentId === parentId),
    () => {
      for (const tab of tabs.values()) {
        if (tab.type === "folder" && tab.path === source.path && (!tab.dirty || tab.name === folderDisplayName(source.path, owner.settings)))
          tab.name = name;
        tab.path = rebase(tab.path);
        tab.folder = rebase(tab.folder);
      }
      const scope = parameterScopes.get(owner.id);
      if (scope) parameterScopes.set(owner.id,rebase(scope));
      const prefix = owner.id + ":";
      for (const key of [...collapsedFolders]) {
        if (!key.startsWith(prefix) || !insideDirectory(key.slice(prefix.length), source.path)) continue;
        collapsedFolders.delete(key);
        collapsedFolders.add(prefix + rebase(key.slice(prefix.length)));
      }
    });
}

function openFolderLifecycle(action, root, opener) {
  const owner = project;
  const graph = owner.settings?.nativeInheritance;
  const node = graph?.folders.find(({ path }) => path === root);
  const displayName = folderDisplayName(root, owner.settings);
  const isMove = action === "move";
  const dialogRevision = modalRevision + 1;
  const supported = !graph || Boolean(node);
  modal(
    isMove ? "移动" : "删除目录",
    (isMove
      ? uiHTML`<select id="folder-move-destination" aria-label="目标目录">${directoryDestination(owner, root)}</select>`
      : `<p>确定将「${esc(displayName)}」及其内容移到回收站？</p>`) +
      (supported ? "" : uiHTML('<p class="muted">当前目录缺少原生继承绑定，请刷新项目核对。</p>')),
    async () => {
      if (project !== owner || modalRevision !== dialogRevision)
        throw Error("目录或项目已变化，请重新打开菜单");
      const tabs = projectExtraTabs();
      if (isMove) {
        const parent = $("#folder-move-destination").value;
        const destination = folderPathForWrite(owner, parent, displayName, root);
        if (destination === root) return;
        const parentId = parent
          ? graph?.folders.find(({ path }) => path === parent)?.sourceId
          : "0";
        if (graph && !parentId) throw Error("目标目录不属于原生继承图");
        const next = graph ? null : moveFolderTree(owner, root, destination);
        if (next) setFolderDisplayName(next.settings, destination, displayName);
        const rebase = (value) =>
          insideDirectory(value, root)
            ? destination + value.slice(root.length)
            : value;
        await commitDirectoryOperation(
          owner,
          (path, configRevision) =>
            graph
              ? api(path + "/native-inheritance-edit", "POST", {
                  configRevision,
                  operation: {
                    type: "edit-folder",
                    sourceId: node.sourceId,
                    parentId,
                    name: destination.split("/").at(-1),
                    displayName,
                  },
                })
              : api(path, "PUT", { ...next, history: [], runs: [] }),
          (saved) =>
            saved.folders.includes(destination) &&
            !saved.folders.includes(root),
          () => {
            for (const tab of tabs.values()) {
              tab.path = rebase(tab.path);
              tab.folder = rebase(tab.folder);
              if (
                tab.definition &&
                insideDirectory(tab.definition.folder, root)
              )
                tab.definition =
                  project.protocols.find(
                    ({ id }) => id === tab.definition.id,
                  ) || tab.definition;
            }
            const scope = parameterScopes.get(owner.id);
            if (insideDirectory(scope, root))
              parameterScopes.set(owner.id, rebase(scope));
            const prefix = owner.id + ":";
            for (const key of [...collapsedFolders]) {
              if (
                !key.startsWith(prefix) ||
                !insideDirectory(key.slice(prefix.length), root)
              )
                continue;
              collapsedFolders.delete(key);
              collapsedFolders.add(prefix + rebase(key.slice(prefix.length)));
            }
            const ancestors = parent ? parent.split("/") : [];
            for (let length = 1; length <= ancestors.length; length++)
              collapsedFolders.delete(
                prefix + ancestors.slice(0, length).join("/"),
              );
          },
        );
        toast("已移动目录");
        return;
      }
      const closing = [...tabs.values()].filter(
        (tab) =>
          tab.type === "folder" &&
          insideDirectory(tab.path || tab.folder, root),
      );
      if (closing.some((tab) => tab.dirty))
        throw Error("请先保存涉及的目录标签，再移到回收站");
      await trashDirectoryResources(
        owner,
        ["folder:" + root],
        node ? { type: "recycle-folder", sourceId: node.sourceId } : undefined,
        () => {
          for (const tab of closing) {
            tabs.delete(tab.id);
            if (activeExtraTab === tab) activeExtraTab = null;
          }
          if (insideDirectory(parameterScopes.get(owner.id), root))
            parameterScopes.delete(owner.id);
          const active = new Set(
            project.requests
              .filter(({ deletedAt }) => !deletedAt)
              .map(({ id }) => id),
          );
          opened = opened.filter((id) => active.has(id));
          openedDocuments = openedDocuments.filter((id) =>
            project.documents.some((item) => item.id === id),
          );
          if (!openedDocuments.includes(activeDocumentId))
            activeDocumentId = null;
        },
      );
    },
    "确定",
    () => {
      if (project?.id === owner.id) restoreDirectoryControl(opener);
    },
  );
  $("#dialog-save").disabled = !supported;
  if (isMove) $("#folder-move-destination").focus();
  else $('#dialog footer button[value="cancel"]').focus();
}

const documentSharesWorkspace = createDocumentShareWorkspace({
  getProject: () => project,
  getDrafts: () => unlistedWorkspaceDrafts,
  persist: (id, update) => writeProjectPreference(id, "documentShares", update),
  passwordAPI: (projectId, shareId, password) => {
    const path = "/projects/" + projectId + "/document-share-password/" + shareId;
    return password === undefined ? api(path) : api(path, "POST", { password });
  },
  download,
  notify: toast,
  confirmRemove: (count, remove) => modal(
    "删除文档分享",
    `<p>删除选中的 ${count} 条分享后，对应链接将失效。</p>`,
    remove,
    "删除",
    () => $("#create-document-share")?.focus({ preventScroll: true }),
  ),
});

async function purgeRecycleBinEntries(projectId, entries) {
  if (project?.id !== projectId || busy || saving)
    throw Error("请等待当前操作结束，再删除资源");
  nativeRequestLifecycle.assertCanSave(projectId);
  collect();
  const owner = project;
  const revision = owner.configRevision ?? owner.revision ?? 0;
  const version = editVersion;
  const operation = projectImports.beginSave(projectId);
  const targets = entries.map(({ kind, id }) => ({ kind, id }));
  saving = true;
  try {
    const saved = await api("/projects/" + projectId + "/api-resource-purge", "POST", {
      configRevision: revision, fingerprint: owner._diskFingerprint, targets,
    });
    if (project !== owner || version !== editVersion || saved?.id !== projectId ||
        saved.configRevision !== revision + 1 || typeof saved._diskFingerprint !== "string" ||
        !Array.isArray(saved.requests) || (owner.apiResourceTrash && !Array.isArray(saved.apiResourceTrash?.batches)) ||
        targets.some(({kind, id}) => kind === "batch"
          ? saved.apiResourceTrash?.batches.some((batch) => batch.id === id)
          : saved.requests.some((request) => request.id === id)))
      throw Error("删除回执不完整或当前草稿已变化");
    // Adopt only server-owned history and the confirmed tombstone removals.
    // Active request objects may contain an unsaved editor draft.
    const remaining = new Set(saved.requests.map((item) => item.id));
    owner.requests = owner.requests.filter((item) => !item.deletedAt || remaining.has(item.id));
    if (saved.apiResourceTrash) owner.apiResourceTrash = saved.apiResourceTrash;
    if (saved.requestDefinitionHistory) owner.requestDefinitionHistory = saved.requestDefinitionHistory;
    const graph = owner.settings?.nativeInheritance;
    if (graph) {
      const updated = saved.settings.nativeInheritance;
      const folders = new Set(updated.folders.map((item) => item.sourceId));
      graph.folders = graph.folders.filter((item) => folders.has(item.sourceId));
      graph.bindings = graph.bindings.filter((item) => remaining.has(item.requestId));
      if (updated.folderLifecycle) graph.folderLifecycle = updated.folderLifecycle;
      else delete graph.folderLifecycle;
    }
    adoptProjectSaveMetadata(owner, saved);
  } catch (error) {
    if (error.projectCommitOutcome?.commit_outcome !== "not_committed") {
      operation.requireReconciliation();
      throw Error("删除结果未确认，请刷新项目核对。 " + error.message);
    }
    throw error;
  } finally {
    operation.finish();
    saving = false;
    render(true);
  }
}

async function restoreRecycleBinEntry(projectId, entry) {
  if (project?.id !== projectId || busy || saving)
    throw Error("请等待当前操作完成，再恢复资源");
  if (entry.kind === "project") {
    const restored = await api("/projects/" + entry.id);
    if (!restored.archived) throw Error("此项目已恢复，请重新加载项目列表");
    restored.archived = false;
    await api("/projects/" + entry.id, "PUT", restored);
    projects = await api("/projects");
    render(true);
    toast("项目已恢复");
    return;
  }
  if (entry.kind === "request") {
    const target = project.requests.find(({ id }) => id === entry.id);
    if (!target?.deletedAt) throw Error("此接口已恢复，请重新打开回收站");
    if (target.nativeInheritance) {
      await changeNativeRequestLifecycle(target.id, true);
      return;
    }
    await writeProjectPreference(projectId, "requests", (saved) => {
      const row = saved.requests.find(({ id }) => id === entry.id);
      if (!row) throw Error("接口不存在，请刷新项目后核对");
      delete row.deletedAt;
      return saved.requests;
    }, {
      verify: (requests) => requests.some(({ id, deletedAt }) => id === entry.id && !deletedAt),
      adopt: () => { delete target.deletedAt; },
    });
    toast("接口已恢复");
    return;
  }
  collect();
  if (dirty) {
    if (!confirm("当前有未保存修改，先保存再恢复？")) return;
    await save();
  }
  if (project.id !== projectId || dirty || busy || saving)
    throw Error("项目或草稿已变化，请重新打开回收站");
  const owner = project;
  const batch = owner.apiResourceTrash?.batches.find(({ id }) => id === entry.id);
  if (!batch || batch.restoredAt) throw Error("此批次已恢复，请重新打开回收站");
  const configRevision = owner.configRevision ?? owner.revision ?? 0;
  const native = Boolean(owner.settings?.nativeInheritance);
  const operation = projectImports.beginSave(projectId);
  const version = editVersion;
  saving = true;
  try {
    const path = native ? "native-inheritance-edit" : "api-resource-restore";
    const restored = await api("/projects/" + projectId + "/" + path, "POST", native
      ? { configRevision, operation: { type: "restore-folder", batchId: entry.id } }
      : { configRevision, batchId: entry.id });
    const restoredBatch = native
      ? restored?.settings?.nativeInheritance?.folderLifecycle?.records.some(
          (record) => record.batchId === entry.id && record.state === "restored",
        )
      : restored?.apiResourceTrash?.batches.some(({ id, restoredAt }) => id === entry.id && restoredAt);
    if (project !== owner || version !== editVersion || restored?.id !== projectId ||
        restored.configRevision !== configRevision + 1 ||
        !restoredBatch)
      throw Error("恢复回执不完整或当前草稿已变化");
    project = restored;
    toast("已恢复到 APIs");
  } catch (error) {
    const outcome = error.projectCommitOutcome;
    if (outcome?.commit_outcome !== "not_committed") operation.requireReconciliation();
    throw Error("恢复未确认，请刷新项目后核对。 " + error.message);
  } finally {
    operation.finish();
    saving = false;
    render(true);
  }
}

function render(preserveEditingFocus = false) {
  if (page !== "apis") HTTPResponseEncodings.clear();
  curlPreview.dismiss();
  const extra = visibleExtraTab();
  provisionalQuery.observe(
    project,
    page === "apis" && mode === "design" && !workspaceDocument() && !extra
      ? request()
      : null,
  );
  releaseHTTPResponseLayout?.();
  releaseHTTPResponseLayout = undefined;
  releaseHTTPRequestOverflow?.();
  releaseHTTPRequestOverflow = undefined;
  releaseHTTPPostActions?.();
  releaseHTTPPostActions = undefined;
  releaseHTTPPreActions?.();
  releaseHTTPPreActions = undefined;
  rememberDesignDescriptionScroll?.();
  rememberDesignDescriptionScroll = undefined;
  const namedDelete = $("#graphql-named-delete-confirm");
  if (namedDelete?.matches(":popover-open")) namedDelete.hidePopover();
  manualResponseView.observe(
    page === "apis" && mode === "debug" && !workspaceDocument() && !extra
      ? project
      : null,
    current,
  );
  syncGrpcWorkbench();
  syncSocketIOWorkbench();
  syncGrpcStreamWorkbench();
  const active = document.activeElement;
  const responseTabsPosition = readResponseTabsPosition(
    $(".response-tabs"),
    active,
  );
  const parameterStrip = $(".param-tabs");
  const oldParameterScroll = parameterStrip?.scrollLeft || 0;
  const oldParameterFocus =
    active?.closest(".param-tabs") && active.dataset.param;
  const oldParameterSelection =
    parameterStrip?.querySelector(".active")?.dataset.param;
  const oldTabs = $(".tab-scroll");
  const oldTabScroll = oldTabs?.scrollLeft || 0;
  const tabIdentity = (button) =>
    button?.dataset.openExtraTab !== undefined
      ? "extra:" + button.dataset.openExtraTab
      : button?.dataset.openDocumentTab !== undefined
        ? "doc:" + button.dataset.openDocumentTab
        : button?.dataset.openTab !== undefined
          ? "http:" + button.dataset.openTab
          : null;
  const oldSelectedTab = tabIdentity(
    oldTabs?.querySelector(".selected .tab-switch"),
  );
  const editing =
    preserveEditingFocus &&
    active &&
    active.matches(
      'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea',
    ) &&
    active.closest("#app");
  const focusKey =
    editing &&
    (active.id
      ? { id: active.id }
      : Object.entries(active.dataset).find(
          ([key]) => !key.startsWith("playwright"),
        ));
  const focusState = focusKey
    ? {
        value: active.value,
        start: active.selectionStart,
        end: active.selectionEnd,
        direction: active.selectionDirection,
        scrollTop: active.scrollTop,
        scrollLeft: active.scrollLeft,
      }
    : null;
  const r = request();
  const doc = workspaceDocument();
  const nextPreOwner = page === "apis" && !doc && !extra ? r : undefined;
  if (httpPreOwner && httpPreOwner !== nextPreOwner)
    httpPreEditors.delete(httpPreOwner);
  httpPreOwner = nextPreOwner;
  if (page === "apis" && !doc && !extra && r) {
    const nextOwner = JSON.stringify([project.id, r.id]);
    const switched = debugParameterOwner !== nextOwner;
    debugParameterOwner = nextOwner;
    if (r.graphqlEditorVersion === 1 && (switched || param === "body")) {
      param = "graphql";
      bodyExpanded = false;
    } else if (r.graphqlEditorVersion !== 1 && param === "graphql") {
      param = "body";
      bodyExpanded = false;
    }
  }
  const dictionaryPosition = dictionaryViewPosition(
    $(".dictionary-page"),
    project?.id,
  );
  document.body.classList.toggle("compact-ui", compactUI);
  $("#app").innerHTML =
    uiHTML`<header class="top"><div class="top-group"><div class="brand"><span class="logo" aria-hidden="true">${lineIcon("brand")}</span><span class="brand-name">Local API</span> <span class="subtle">单机版</span></div>${projectTopMenu(busy || saving)}</div><div class="top-group project-group"><select id="project-select" ${busy || saving ? "disabled" : ""} aria-hidden="true" tabindex="-1">${selectableProjects(
      projects,
    )
      .map(
        (p) =>
          `<option value="${p.id}" ${p.id === project?.id ? "selected" : ""}>${esc(p.name)}</option>`,
      )
      .join(
        "",
      )}</select>${projectSwitcherHTML(busy || saving, project?.name)}<button id="open-location" class="ghost">打开位置</button>${projectRefreshButton()}<button id="save-project" ${saving ? "disabled" : ""} class="${dirty ? "primary" : "ghost"}">保存项目</button></div><div class="top-group top-actions"><button data-page="plans" aria-label="执行计划" class="ghost top-plan ${page === "plans" ? "active" : ""}"><span class="icon">${lineIcon("plan-play")}</span><span class="top-plan-caption">AI执行计划</span></button>${mcpTopStatusButton(mcpTopStatusKnown ? mcpState : null, mcpTopStatusUnavailable)}<button id="theme" class="ghost" title="切换主题" aria-label="切换主题"><span class="theme-icon-moon" aria-hidden="true">${lineIcon("theme-moon")}</span><span class="theme-icon-sun" aria-hidden="true">${lineIcon("theme-sun")}</span></button></div></header><div class="shell"><nav id="workspace-nav" class="rail" aria-label="工作区导航">${nav()}<button data-page="trash" class="bottom" aria-haspopup="dialog"><span class="icon">${lineIcon("♲")}</span>回收站</button></nav><aside class="sidebar" data-sidebar-page="${apiWorkspaceVisible() ? "apis" : page}">${
      page === "settings"
        ? settingsSidebar(settingsSection, collapsedSettingsGroups)
        : page === "docs"
          ? ""
          : page === "dictionary" || page === "database-manager"
          ? dictionarySidebar(page === "database-manager")
          : uiHTML`<div class="search"><div class="search-filter"><span class="search-filter-icon" aria-hidden="true">${lineIcon("search")}</span><input id="search" placeholder="关键字 / URL" aria-label="搜索接口" value="${esc(search)}"><select id="tree-type" aria-label="内容类型">${[
              ["all", "全部"],
              ["http", "HTTP"],
              ["sse", "SSE"],
              ["websocket", "WebSocket"],
              ["tcp", "TCP"],
              ["grpc", "gRPC"],
              ["socketio", "Socket.IO"],
              ["document", "文档"],
            ]
              .map(
                ([value, label]) =>
                  `<option value="${value}" ${value === searchType ? "selected" : ""}>${uiText(label)}</option>`,
              )
              .join(
                "",
              )}</select></div><button id="add-request" type="button" class="primary" aria-label="新建或导入" aria-expanded="false" aria-controls="api-create-menu" popovertarget="api-create-menu">${lineIcon("add")}</button></div><div class="section-label"><span>全部接口</span><div><button id="locate-request" class="ghost" title="${uiText(doc ? "定位当前文档" : "定位当前接口")}" aria-label="${uiText(doc ? "定位当前文档" : "定位当前接口")}">${lineIcon("search")}</button><button id="import" class="ghost" title="导入项目" aria-label="导入项目">${lineIcon("arrow-up")}</button><button id="export" class="ghost" title="导出项目" aria-label="导出项目">${lineIcon("arrow-down")}</button></div></div><div id="tree">${tree()}</div>${apiCreateMenu()}`
    }</aside>${page === "apis" || extra ? uiHTML('<div id="workspace-sidebar-resize" role="separator" aria-orientation="vertical" aria-controls="workspace-sidebar" aria-label="调整接口树宽度" tabindex="0"></div>') : ""}<main class="workspace">${
      page === "apis" || extra
        ? uiHTML`<div class="tabs"><div class="tab-scroll">${workspaceTabsHTML(doc, extra)}</div><div class="tools">${workspaceTabTools()}${legacyProtocolTools()}<select id="env" aria-label="执行环境">${project?.environments.map((e) => `<option value="${e.id}" ${e.id === env() ? "selected" : ""}>${esc(e.name)}</option>`).join("") || ""}</select><button id="open-environment-settings" type="button" class="ghost" title="环境设置" aria-label="环境设置" aria-haspopup="dialog">${lineIcon("env-settings")}</button></div></div>${extra ? renderExtraTab(extra) : doc ? workspaceDocumentHTML(doc, { editing: documentModes.get(doc.id)?.view === "edit", saving, shareable: !unlistedWorkspaceDrafts.has(doc), synchronized: documentModes.get(doc.id)?.synchronized !== false, status: (project.settings?.statuses || []).find((item) => item.id === doc.statusId)?.name }) : r ? editor(r) : apiWelcome()}`
        : renderPage()
    }</main></div><footer class="statusbar"><div class="status-meta"><button type="button" id="compact-ui" aria-controls="workspace-nav" aria-pressed="${compactUI}" title="收起或展开工作区导航">${lineIcon("helper-rail-left")}<span>${compactModeLabel()}</span></button><span class="status-project">◈ ${uiText("本地工作空间")} &nbsp; / &nbsp; ${esc(project?.name || "")} &nbsp; <span id="saved-state">${uiText(dirty ? "● 未保存" : "✓ 已保存")}</span></span></div><span class="status-actions">${page === "apis" && !doc && !extra && mode === "debug" ? `<button id="response-layout" aria-pressed="${responseLayout === "split"}">${uiText(responseLayout === "split" ? "上下布局" : "左右布局")}</button>` : ""}<span id="product-version-footer"></span><button type="button" id="appearance-settings" class="ghost" title="全局应用设置" aria-label="全局外观设置" aria-haspopup="dialog">${lineIcon("⚙")}设置</button></span></footer>`;
  const sidebarSeparator = $("#workspace-sidebar-resize");
  if (sidebarSeparator)
    bindSidebarResize($(".sidebar"), sidebarSeparator, workbenchStorage);
  updateProductVersion(document, currentBuild);
  bind();
  if (page === "dictionary")
    bindDictionaryView($(".dictionary-page"), dictionaryPosition);
  if (page === "dictionary") bindWorkspaceModel();
  if (page === "database-manager" && project) {
    const owner = project;
    bindDatabaseManager($(".database-manager"), {
      owns: () => project === owner && page === "database-manager",
      list: () => api("/projects/" + owner.id + "/database-connections"),
    });
  }
  const tabScroll = $(".tab-scroll");
  updateWorkspaceTabScroll = undefined;
  if (tabScroll) {
    tabScroll.scrollLeft = oldTabScroll;
    const selectedTab = tabScroll.querySelector(".selected .tab-switch");
    if (selectedTab && tabIdentity(selectedTab) !== oldSelectedTab)
      selectedTab.parentElement.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    updateWorkspaceTabScroll = bindWorkspaceTabTools($(".tabs .tools"), tabScroll, (action) =>
      actOnWorkspaceTabs(action).catch((error) => toast(error.message)),
    );
    updateWorkspaceTabScroll?.();
  }
  restoreResponseTabsPosition($(".response-tabs"), responseTabsPosition);
  const nextParameterStrip = $(".param-tabs");
  if (nextParameterStrip) {
    nextParameterStrip.scrollLeft = oldParameterScroll;
    const restored =
      oldParameterFocus &&
      [...nextParameterStrip.querySelectorAll("[data-param]")].find(
        (item) => item.dataset.param === oldParameterFocus,
      );
    const selected = nextParameterStrip.querySelector(".active");
    if (restored) {
      restored.focus({ preventScroll: true });
      revealParameterTab(nextParameterStrip, restored);
    } else if (selected && selected.dataset.param !== oldParameterSelection) {
      revealParameterTab(nextParameterStrip, selected);
    }
  }
  if (focusState) {
    const replacement = focusKey.id
      ? document.getElementById(focusKey.id)
      : [...document.querySelectorAll("#app input, #app textarea")].find(
          (node) => node.dataset[focusKey[0]] === focusKey[1],
        );
    if (
      replacement &&
      replacement.tagName === active.tagName &&
      replacement.type === active.type &&
      replacement.closest("[data-graphql-owner]")?.dataset.graphqlOwner ===
        active.closest("[data-graphql-owner]")?.dataset.graphqlOwner &&
      !replacement.disabled
    ) {
      replacement.value = focusState.value;
      replacement.focus({ preventScroll: true });
      if (focusState.start !== null && focusState.end !== null)
        replacement.setSelectionRange(
          focusState.start,
          focusState.end,
          focusState.direction,
        );
      replacement.scrollTop = focusState.scrollTop;
      replacement.scrollLeft = focusState.scrollLeft;
    }
  }
}
function editor(r) {
  const httpLayout = mode === "debug" && r.graphqlEditorVersion !== 1;
  const responseHeaders = httpLayout ? httpResponseHeaderRows(response) : null;
  return uiHTML`<section data-editor-mode="${esc(mode)}"${httpLayout ? " data-http-response-layout" : ""} class="editor ${mode === "debug" && (httpLayout ? activeHTTPResponseLayout() : responseLayout) === "split" ? "split-layout" : ""}"><div class="subnav"><div class="request-modes" role="group" aria-label="接口工作模式">${[
    ["design", "设计"],
    ["debug", "调试"],
    ["cases", "接口用例"],
    ["load", "一键压测"],
    ["mock", "Mock"],
  ]
    .map(
      ([key, label]) =>
        `<button data-mode="${key}" class="${mode === key ? "active" : ""}" aria-pressed="${mode === key}">${uiText(label)}</button>`,
    )
    .join(
      "",
    )}</div><select id="request-status" aria-label="接口状态">${requestStatusOptions(project.settings, r.statusId)}</select><input id="request-name" class="request-name" aria-label="接口名称" value="${esc(r.name)}"><button id="share-api" title="分享接口">${lineIcon("share")}<span>分享</span></button>${requestCurlAction(mode === "debug")}<button id="duplicate" title="复制接口" aria-label="复制接口">${lineIcon("copy-request")}</button><button id="delete" title="删除接口" aria-label="删除接口" class="danger">${lineIcon("♲")}</button></div><div class="urlbar"><div class="url-input"><select id="method" aria-label="请求方法"${r.graphqlEditorVersion === 1 ? " disabled" : ""}>${methodOptions.map((m) => `<option ${r.method === m ? "selected" : ""}>${m}</option>`).join("")}</select><input id="url" aria-label="请求 URL" placeholder="输入请求地址，支持 {{变量}}" value="${esc(r.url)}"><select id="http-version" aria-label="HTTP协议版本"><option value="1.1" ${r.httpVersion !== "2" ? "selected" : ""}>http/1.1</option><option value="2" ${r.httpVersion === "2" ? "selected" : ""}>http/2</option></select></div>${mode === "design" ? uiHTML`<button id="request-design-preview">预 览</button><button id="save" class="primary">保 存</button>${busy && !caseCancellationOwner() ? uiHTML('<button id="cancel">取消</button>') : ""}` : httpRequestActions({ debug: mode === "debug", busy, cancel: busy && mode !== "cases" && !caseCancellationOwner(), dirty })}</div>${
    mode === "debug"
      ? `${requestParameterTabs(r, param, usesDesignPathDraft(project, r))}${httpLayout ? requestParameterOverflowHTML() : ""}<div class="request-panel ${["headers", "query", "path", "cookies"].includes(param) ? "request-pairs-panel" : ""} ${bodyExpanded && param === "body" && r.bodyType !== "binary" ? "body-expanded" : ""} ${param === "body" && !["none", "form-data", "urlencoded", "binary"].includes(r.bodyType) ? "body-panel" : ""}">${paramPanel(r, param)}</div><div class="response${responseTab === "body" && isPopulatedHTTPResponse(response) ? " http-success-response-active" : ""}"><div class="response-top">${httpResponseTabs(responseTab, response?.subrequests?.length, responseHeaders?.length)}<div class="metrics">${response && !(httpLayout && responseTab === "examples") ? `<span class="${response.status < 400 ? "success" : "failed"}">${response.status || "ERROR"} ${esc(project.settings?.statusCodes?.find((item) => item.httpHint === true && String(item.code) === String(response.status))?.label || "")}</span><span>${response.duration ?? 0} ms</span><span>${response.size ?? 0} B</span>` : ""}</div></div><div class="response-body">${responseContent(responseHeaders)}</div>${httpLayout ? httpResponseLayoutHTML(!busy && !response && responseTab === "body") : ""}</div>`
      : modePanel(r)
  }</section>`;
}
function pairs(rows, key, designOptions, debugOptions, formBodyType) {
  const debugComposer = Boolean(debugOptions);
  const debugCookie = debugComposer && key === "cookies";
  const debugHeader = key === "headers" && debugOptions?.ordinaryHeader;
  const compactDebug = debugCookie || debugHeader;
  const debugGroup = debugHeader ? "header" : "cookie";
  const debugLabel = debugHeader ? "Header" : "Cookie";
  const design = Boolean(designOptions);
  const metadataColumn = ["headers", "query", "path", "cookies"].includes(key);
  const queryEquality =
    key !== "query"
      ? ""
      : debugComposer
        ? debugQueryEquality(debugOptions.queryAddEqual)
        : design
          ? uiHTML`<label class="design-query-equality" title="空值 Query 参数添加等号（仅参数表）"><input id="query-add-equal" type="checkbox" ${designOptions.queryAddEqual !== false ? "checked" : ""} aria-label="空值 Query 参数添加等号"><span aria-hidden="true">=</span></label>`
          : "";
  const valueHeading =
    debugComposer && key === "query"
      ? uiHTML`<span class="debug-query-value-heading">${queryEquality}参数值</span>`
      : queryEquality + "参数值";
  if (debugComposer && !compactDebug && !rows.length)
    return uiHTML`<table class="pairs-table request-pairs-table debug-pairs-table debug-pairs-empty"><colgroup><col span="3"></colgroup><thead><tr><th scope="col" class="debug-pair-name-heading">参数名</th><th scope="col">${valueHeading}</th><th scope="col">描述</th></tr></thead><tbody>${debugPairComposer(key, true)}</tbody></table>`;
  const designComposer = design && isDesignPairKind(key);
  const compactEmpty = designComposer && !rows.length;
  const queryMetadata = design && key === "query";
  const inlineQuery =
    queryMetadata &&
    rows.some((row) => typeof row.key === "string" && row.key.trim());
  const queryDraft =
    compactEmpty && queryMetadata
      ? provisionalQuery.read(project, request())
      : null;
  const rowsHTML = rows
    .map((p, i) => {
      const form = key === "form";
      const fileLike = form ? formFileRepresentation(p) : p.type === "file";
      const allowFile = form && formBodyType === "form-data";
      const selector =
        form && (allowFile || fileLike)
          ? uiHTML`<select data-field-type="${i}" aria-label="字段类型"><option value="text" ${fileLike ? "" : "selected"}>文本</option><option value="file" ${fileLike ? "selected" : ""} ${allowFile ? "" : "disabled"}>文件</option></select>`
          : "";
      const value =
        fileLike && (!allowFile || p.type !== "file")
          ? uiHTML('<span class="muted">文件数据未作为文本显示；请转换字段或保留为 multipart 文件。</span>')
          : fileLike
            ? `<span class="pair-file"><input type="file" data-field-file="${i}"><small title="${esc(p.filename || "未选择文件")}">${esc(p.filename || "未选择文件")}</small></span>`
            : `<input data-pair="${key}:${i}:value" placeholder="参数值 / {{变量}}" value="${esc(p.value)}">`;
      const name = uiHTML`<input data-pair="${key}:${i}:key" placeholder="参数名" value="${esc(p.key)}"${debugHeader ? ' list="debug-header-names" autocomplete="off" spellcheck="false"' : ""}>`;
      const metadata = inlineQuery ? designQueryMetadataHTML(p, i, esc) : "";
      const enabled = uiHTML`<input type="checkbox" data-pair-enabled="${key}:${i}" ${p.enabled !== false ? "checked" : ""} aria-label="启用参数">`;
      const actions = uiHTML`<div class="pair-row-actions"><button data-dynamic-pair="${key}:${i}">${p.dynamic ? "动态✓" : "动态"}</button><button data-dictionary-pair="${key}:${i}">字典</button><button data-define-pair="${key}:${i}" title="参数类型、必填与说明">定义</button><button data-remove-pair="${key}:${i}" aria-label="删除参数">×</button></div>`;
      const description = esc(p.description || "");
      if (compactDebug)
        return `<tr><td><div class="debug-${debugGroup}-name">${enabled}${name}</div></td><td>${value}</td><td class="pair-description" title="${description}">${description}${actions}</td></tr>`;
      return `<tr><td>${enabled}</td><td>${metadata ? `<div class="design-query-name">${name}${metadata}</div>` : name}</td><td><div class="pair-value">${selector}${value}</div></td>${metadataColumn ? `<td class="pair-description" title="${description}">${description}</td>` : ""}<td>${actions}</td></tr>`;
    })
    .join("");
  if (compactDebug) {
    const { checked, disabled } = debugPairSelection(rows);
    return uiHTML`<table class="pairs-table request-pairs-table debug-pairs-table debug-${debugGroup}-pairs" aria-label="${debugLabel} 请求参数"><colgroup><col span="3"></colgroup><thead><tr><th scope="col"><div class="debug-${debugGroup}-name"><input type="checkbox" id="debug-${debugGroup}-enable-all" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""} aria-label="启用全部 ${debugLabel} 参数（仅参数表）"><span>参数名</span></div></th><th scope="col">参数值</th><th scope="col">描述</th></tr></thead><tbody>${rowsHTML}${debugPairComposer(key, false, debugHeader)}</tbody></table>${debugHeader ? debugHeaderNameListHTML() : ""}`;
  }
  return uiHTML`<table class="pairs-table ${metadataColumn ? "request-pairs-table" : ""}${debugComposer ? " debug-pairs-table" : ""}${compactEmpty ? " design-pairs-empty" : ""}${compactEmpty && queryMetadata ? " design-pairs-query-empty" : ""}${inlineQuery ? " design-query-metadata-table" : ""}">${compactEmpty ? '<colgroup class="design-empty-pair-columns"><col><col><col><col></colgroup>' : ""}<thead><tr><th class="pair-enabled-heading" aria-label="启用">${queryDraft ? provisionalQueryEnabled(queryDraft, true) : ""}</th><th class="pair-name-heading">参数名</th><th>${valueHeading}</th>${metadataColumn ? uiHTML('<th class="pair-description-heading">描述</th>') : ""}${compactEmpty ? "" : uiHTML('<th class="pair-actions-heading">操作</th>')}</tr></thead><tbody>${rowsHTML}${debugComposer ? debugPairComposer(key, false) : designComposer ? designPairComposer(key, compactEmpty, queryDraft) : ""}</tbody></table>${inlineQuery || queryDraft ? designQueryTypeMenuHTML() : ""}${queryDraft ? provisionalQueryNotice(queryDraft) : ""}${designComposer || debugComposer ? "" : uiHTML`<div class="pair-actions"><button data-add-pair="${key}">＋ 添加参数</button></div>`}`;
}
function bindBodyParameterHelper() {
  const panel = $("#body-parameter-helper");
  if (!panel) return;
  const onHelper = (selector, event, fn) =>
    on("#body-parameter-helper " + selector, event, fn);
  if (panel.classList.contains("raw-helper-open"))
    bindRawHelper(panel, bodyHelperState(request()));
  onHelper("#raw-helper-reference-variable", "click", () =>
    openRawHelperVariableChooser(),
  );
  onHelper("#raw-helper-insert-fixed", "click", openRawHelperFixedChooser);
  onHelper("#raw-helper-insert-mock", "click", openRawHelperMockChooser);
  onHelper("#new-body-dynamic", "click", () => editDynamicValue("body"));
  onHelper("[data-edit-body-dynamic]", "click", (_, element) =>
    editDynamicValue("body", element.dataset.editBodyDynamic),
  );
  onHelper("#insert-builtin-variable", "click", () => {
    const name = $("#builtin-variable").value;
    insertVariable(name);
    if ($("#builtin-variable")) $("#builtin-variable").value = name;
  });
  onHelper("[data-insert-variable]", "click", (_, element) => {
    insertVariable(element.dataset.insertVariable);
  });
  onHelper("[data-insert-dictionary]", "click", (_, element) => {
    if (!element.isConnected || request()?.bodyType === "binary") return;
    collect();
    const entry = effectiveParameterDictionary(project).find(
      (item) => item.id === element.dataset.insertDictionary,
    );
    if (!entry) throw Error("字典参数已不存在");
    request().body = insertDictionaryField(request().body, entry);
    request().bodyType = "json";
    mark();
    render();
  });
}

function refreshHTTPLayoutRawHelper() {
  const toggle = $("#toggle-parameter-helper.debug-raw-helper");
  const panel = $("#body-parameter-helper");
  if (!toggle || !panel) return;
  const tabbed = Boolean(useTabbedRawHelper());
  if (panel.classList.contains("raw-helper-open") === tabbed) return;

  // This helper has two presentations. Keep its owner/filter/tab state and do
  // not replace the request textarea, response, or live layout menu.
  const restoreFocus = panel.contains(document.activeElement);
  panel.outerHTML = bodyParameterHelper(request(), tabbed);
  const marker = toggle.querySelector(".helper-pane-chevron");
  if (tabbed && !marker)
    toggle
      .querySelector(".helper-rail-chevron")
      .insertAdjacentHTML(
        "afterend",
        `<span class="helper-pane-chevron">${lineIcon("helper-pane-right")}</span>`,
      );
  else if (!tabbed) marker?.remove();
  bindBodyParameterHelper();
  if (restoreFocus) toggle.focus({ preventScroll: true });
}

function bodyParameterHelper(r, tabbed) {
  const reference = uiHTML`<button type="button" class="raw-helper-action-card" id="raw-helper-reference-variable" aria-label="引用变量"><span class="raw-helper-variable-icon">${lineIcon("helper-variable")}</span><span><strong>引用变量</strong><small>引用已配置的环境、集合或全局变量</small></span><span class="raw-helper-variable-next">${lineIcon("helper-pane-right")}</span></button>`;
  const fixed = uiHTML`<button type="button" class="raw-helper-action-card" id="raw-helper-insert-fixed" aria-label="固定值"><span class="raw-helper-fixed-icon">${lineIcon("helper-fixed")}</span><span><strong>固定值</strong><small>插入固定文本</small></span><span class="raw-helper-variable-next">${lineIcon("helper-pane-right")}</span></button>`;
  const mock = uiHTML`<button type="button" class="raw-helper-action-card" id="raw-helper-insert-mock" aria-label="Mock数据"><span class="raw-helper-mock-icon">${lineIcon("helper-mock")}</span><span><strong>Mock数据</strong><small>选择 Workbench 内置生成规则</small></span><span class="raw-helper-variable-next">${lineIcon("helper-pane-right")}</span></button>`;
  const dynamic = uiHTML`${tabbed ? reference + mock + fixed : ""}<h4>动态值</h4><button id="new-body-dynamic">插入动态值</button>${Object.keys(
    r.bodyDynamic || {},
  )
    .map(
      (id) =>
        uiHTML`<button data-edit-body-dynamic="${esc(id)}">编辑 ${esc(id.slice(0, 8))}</button>`,
    )
    .join("")}${
    tabbed
      ? ""
      : uiHTML`<h4>插入环境变量</h4>${
          Object.keys({
            ...project.globalVariables,
            ...project.environments.find((item) => item.id === env())
              ?.variables,
          })
            .map(
              (key) =>
                `<button data-insert-variable="${esc(key)}">{{${esc(key)}}}</button>`,
            )
            .join("") || uiHTML("<p>暂无变量</p>")
        }`
  }<h4>内置动态变量</h4><select id="builtin-variable" aria-label="内置动态变量">${builtinVariableNames.map((name) => `<option value="${esc(name)}">${esc(name)}</option>`).join("")}</select><button id="insert-builtin-variable">插入占位符</button><small>每次发送生成；JSON字符串值须加引号。</small>`;
  const more = uiHTML`<h4>共享函数</h4><p class="muted">供前后置脚本调用</p>${(project.settings?.functions || []).map((fn) => `<code>utils.${esc(fn.name)}(...)</code>`).join("<br>")}<h4>请求结构</h4><pre>${esc(JSON.stringify(r.schema, null, 2))}</pre>`;
  const contents = tabbed
    ? rawHelperTabs(
        effectiveParameterDictionary(project),
        dynamic + more,
        bodyHelperState(r),
      )
    : dynamic +
      uiHTML`<h4>参数字典 · 插入 JSON 字段</h4>${
        effectiveParameterDictionary(project)
          .map(
            (entry) =>
              `<button data-insert-dictionary="${esc(entry.id)}" title="${esc(entry.description)}">${esc(entry.key)} · ${esc(entry.type)}</button>`,
          )
          .join("") || uiHTML("<p>暂无字典参数</p>")
      }` +
      more;
  return `<aside id="body-parameter-helper" class="parameter-helper${tabbed ? " raw-helper-open" : ""}">${contents}</aside>`;
}
function paramPanel(r, param, design = false) {
  if (
    (design || mode === "debug") &&
    param === "path" &&
    usesDesignPathDraft(project, r)
  )
    return designPathTable(
      r.path,
      (row) => designPathDrafts.isLinked(project, r, row),
      esc,
      { debug: !design },
    );
  if (r.graphqlEditorVersion === 1 && param === "graphql" && !design)
    return graphqlWorkspaceHTML(r, graphqlDrafts, esc, project.id);
  if (r.graphqlEditorVersion === 1 && param === "body")
    return uiHTML('<p class="notice">此接口使用 GraphQL 请求编辑器。切到调试可编辑 Query / Variables，或保留完整正文并打开原始 HTTP 编辑器。</p><button type="button" id="graphql-design-debug" class="ghost">打开 GraphQL 调试</button>');
  if (["headers", "query", "path", "cookies"].includes(param))
    return (
      (param === "headers"
        ? uiHTML`<div class="header-common-parameters"><button type="button" class="ghost" data-page="settings" data-settings-target="settings-global-parameters" title="管理项目及目录公共请求参数">${lineIcon("⚙")}公共参数（Header）</button></div>`
        : "") +
      (!design &&
      mode === "debug" &&
      param === "query" &&
      r.graphqlEditorVersion !== 1
        ? (() => {
            const contents = debugURLQueryContents(project, r, esc);
            return `<section class="debug-literal-query-origin" ${contents ? "" : "hidden"}>${contents}</section>`;
          })()
        : "") +
      pairs(
        r[param],
        param,
        design ? { queryAddEqual: r.queryAddEqual } : null,
        !design && ownsDebugPairComposer(param, page, mode, param, r)
          ? {
              queryAddEqual: r.queryAddEqual,
              ordinaryHeader:
                param === "headers" && r.graphqlEditorVersion !== 1,
            }
          : null,
      ) +
      (param === "cookies"
        ? uiHTML`<div class="cookie-toolbar"><div class="cookie-manager-row"><button id="cookie-manager">Cookie管理器</button><span class="muted">按项目与环境隔离，默认关闭</span></div><label class="cookie-encoding-field">参数表 Cookie 编码<select id="cookie-encoding">${[
            ["raw", "保持原值"],
            ["apipost", "名称和值：避免重复编码"],
            ["apipost-name", "仅名称：避免重复编码"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}" ${(r.cookieEncoding || "raw") === value ? "selected" : ""}>${label}</option>`,
            )
            .join(
              "",
            )}</select></label></div><p class="muted">只作用于参数表，不重写显式 Cookie 请求头或 Cookie 管理器内容。</p>`
        : "")
    );
  if (param === "body") {
    const debugRawJSON = !design && r.bodyType === "json";
    const multipart =
      !design && isDebugMultipart(page, mode, param, r.bodyType);
    const urlencoded = !design && isDebugURLencoded(page, mode, param, r);
    const binary = r.bodyType === "binary";
    const expandLabel = bodyExpanded ? "收起编辑器" : "展开编辑器";
    const tabbedHelper = helperOpen && debugRawJSON && useTabbedRawHelper();
    const helperLabel = uiText("参数助手");
    const helperCaption =
      document.documentElement.lang === "en"
        ? `<span class="helper-caption">${esc(helperLabel)}</span>`
        : "<span>参</span><span>数</span><span>助</span><span>手</span>";
    return `${httpBodyModesHTML(r.bodyType, {
      polish:
        !design &&
        (r.bodyType === "none" ||
          debugRawJSON ||
          multipart ||
          urlencoded ||
          binary),
      compact: !design && mode === "debug" && r.graphqlEditorVersion !== 1,
    })}${r.bodyType === "none" || multipart || urlencoded || binary ? "" : uiHTML`<div class="body-actions${debugRawJSON ? " http-debug-raw-actions" : ""}"><button id="generate-body" class="ghost">基于数据结构生成</button><span class="grow">请求体 · 保存在本地</span><button id="format-json" class="ghost"${debugRawJSON ? ' aria-label="格式化 JSON"' : ""}>${uiText(debugRawJSON ? "美化" : "格式化 JSON")}</button>${design ? "" : uiHTML`<button id="expand-body" class="ghost" ${["none", "form-data", "urlencoded"].includes(r.bodyType) ? "disabled" : ""} aria-pressed="${bodyExpanded}" title="展开编辑器，Esc 收起">${debugRawJSON ? `<span class="debug-raw-expand-icon">${lineIcon("editor-expand")}</span><span class="debug-raw-expand-label">${expandLabel}</span>` : expandLabel}</button>`}</div>`}${
      binary
        ? binaryBodyHTML(r, { debug: !design, icon: lineIcon })
        : multipart
          ? debugMultipartEditor(r.form, esc)
          : urlencoded
            ? debugURLencodedEditor(r.form, esc)
            : ["form-data", "urlencoded"].includes(r.bodyType)
              ? pairs(r.form, "form", undefined, undefined, r.bodyType)
              : r.bodyType === "none"
                ? uiHTML`<div class="body-none"><span class="body-none-icon">${lineIcon("body-empty")}</span><p>当前请求未包含 Body</p>${design ? "" : uiHTML('<button id="generate-body" class="ghost">基于数据结构生成</button>')}</div>`
                : uiHTML`<div class="body-editor-shell"><div class="code-editor"><pre id="code-gutter" aria-hidden="true">${r.body
                    .split("\n")
                    .map((_, i) => i + 1)
                    .join(
                      "\n",
                    )}</pre><pre id="code-highlight" aria-hidden="true"${debugRawJSON ? ' class="debug-raw-json-highlight"' : ""}>${highlightJSON(r.body)}\n</pre><textarea id="body-code" class="code" wrap="off" spellcheck="false" aria-label="请求体"${debugRawJSON ? ' placeholder=" "' : ""}>${esc(r.body)}</textarea></div><button id="toggle-parameter-helper" class="helper-toggle${debugRawJSON ? " debug-raw-helper" : ""}" aria-label="${esc(helperLabel)}" aria-expanded="${helperOpen}"${helperOpen ? ' aria-controls="body-parameter-helper"' : ""}><span class="helper-label" aria-hidden="true">${debugRawJSON ? `<span class="helper-rail-chevron">${lineIcon("helper-rail-left")}</span>` : ""}${tabbedHelper ? `<span class="helper-pane-chevron">${lineIcon("helper-pane-right")}</span>` : ""}${helperCaption}</span></button>${
                    helperOpen ? bodyParameterHelper(r, tabbedHelper) : ""
                  }</div>`
    }`;
  }
  if (param === "auth")
    return (design || mode === "debug") && usesDebugAuthChoice(project, r)
      ? httpRequestAuthPane(r, design ? "design" : "debug")
      : httpAuthPane(r.auth, r.inheritAuth);
  if (param === "assertions")
    return uiHTML`<table><thead><tr><th>目标</th><th>操作</th><th>预期值（JSON 或文本）</th><th></th></tr></thead><tbody>${r.assertions.map((a, i) => `<tr><td><input data-rule="${i}:target" value="${esc(a.target)}" placeholder="status / $.data.id / duration"></td><td><select data-rule="${i}:op">${["eq", "neq", "contains", "exists", "lt", "gt"].map((op) => `<option ${a.op === op ? "selected" : ""}>${op}</option>`).join("")}</select></td><td><input data-rule="${i}:value" value="${esc(JSON.stringify(a.value))}"></td><td><button data-remove-rule="${i}">×</button></td></tr>`).join("")}</tbody></table><p><button id="add-assertion">＋ 添加断言</button> <button id="edit-operations">JSON 高级编辑</button></p><div class="notice">status 为状态码，duration 为毫秒，body 为原文；JSON 路径如 $.data.id；响应头使用 header:content-type。</div>`;
  if (param === "extract")
    return uiHTML`<table><thead><tr><th>变量名</th><th>保存至</th><th>来源</th><th>路径 / 头名 / Cookie / 正则</th><th>捕获组</th><th></th></tr></thead><tbody>${r.extract
      .map(
        (a, i) =>
          uiHTML`<tr><td><input data-extract="${i}:name" value="${esc(a.name)}"></td><td><select data-extract="${i}:scope">${[
            ["runtime", "运行时"],
            ["local", "本请求"],
            ["environment", "环境（保存）"],
            ["global", "全局（保存）"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}" ${(a.scope || "runtime") === value ? "selected" : ""}>${label}</option>`,
            )
            .join("")}</select></td><td><select data-extract="${i}:source">${[
            ["json", "Response JSON"],
            ["header", "Response Header"],
            ["cookie", "Response Cookie"],
            ["duration", "响应时间 (ms)"],
            ["text", "完整响应文本"],
            ["regex", "文本正则"],
            ["xml", "XML / XPath"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}" ${(a.source || "json") === value ? "selected" : ""}>${label}</option>`,
            )
            .join(
              "",
            )}</select></td><td><input data-extract="${i}:path" value="${esc(a.path)}" placeholder="$.data.token 或 /token=(.+)/"></td><td><input type="number" min="0" max="99" data-extract="${i}:group" value="${esc(a.group ?? 0)}" aria-label="正则捕获组"></td><td><button data-remove-extract="${i}">×</button></td></tr>`,
      )
      .join(
        "",
      )}</tbody></table><p><button id="add-extract">＋ 提取变量</button><button id="edit-operations">JSON 高级编辑</button></p><div class="notice">默认运行时变量可传递给后续步骤；本请求变量不跨请求。环境/全局目的层会保存到项目，同名并发变更报错。响应时间与完整文本不需要路径；正则在隔离 VM 执行，文本上限 256 KiB，捕获组 0 为完整匹配；XML/XPath 上限 1 MiB，禁止 DTD；索引从 1 开始，多节点取首个，可使用 /root/item[1]/text()。命名空间映射可在高级 JSON 中设置 namespaces。</div>`;
  if (param === "before" || param === "after") {
    const preWorkspace =
      !design &&
      mode === "debug" &&
      param === "before" &&
      r.graphqlEditorVersion !== 1;
    const scriptControls = uiHTML`<div class="script-mode-controls"><label>脚本兼容模式<select id="script-dialect">${scriptDialectOptions(r.scriptDialect)}</select></label><label>URL脚本模式<select id="script-url-mode">${scriptURLModeOptions(r.scriptURLMode)}</select></label></div><p class="script-actions">${preWorkspace ? "" : uiHTML('<button id="expand-script" aria-haspopup="dialog">展开脚本编辑器</button> ')}<button id="edit-operations">声明式操作（高级）</button> <button id="add-db-operation">添加数据库查询</button></p>`;
    const inlineScript = `<textarea id="script-code" class="full-code" aria-label="接口脚本" spellcheck="false" placeholder="${param === "before" ? "apt.setVar('requestId', 'demo');" : "pm.test('status', () => pm.expect(pm.response.code).to.equal(200));"}">${esc(r[param + "Script"] || "")}</textarea>`;
    const postWorkspace =
      !design &&
      mode === "debug" &&
      param === "after" &&
      r.graphqlEditorVersion !== 1;
    const snippetEditor =
      page === "apis" &&
      (preWorkspace || postWorkspace) &&
      r.nativeTasks === undefined &&
      r.nativeInheritance === undefined &&
      r.importedNativeTaskSource === undefined &&
      r.importedScriptTasks === undefined &&
      r.graphqlVariableTemplate === undefined
        ? httpScriptSnippetWorkspaceHTML(
            inlineScript,
            param,
            httpSnippetEditors.get(r)?.[param] === true,
          )
        : inlineScript;
    const scriptHelp = uiHTML`<p class="muted">${scriptDialectNotice}</p><label class="notice"><input id="inherit-shared-scripts" type="checkbox" ${r.inheritSharedScripts !== false ? "checked" : ""}>调试继承项目/当前目录脚本；执行计划不自动继承。</label><details class="notice script-policy"><summary>JavaScript 沙箱 · 无文件访问 · 250ms计算 / 2s总截止</summary><p>JavaScript 在独立 QuickJS 沙箱中执行，无文件/Node或任意模块访问。支持Promise/await、有界定时器及pm.sendRequest(config[, callback]) HTTP子请求（最多10次/并发4次、总计仍限2秒），以及 apt.setVar/getVar、set/removeRequestQuery/Header/Body、pm.environment/pm.globals（持久化）、pm.variables（仅当前请求）、pm.response、pm.test/Chai断言、CryptoJS（含受限安全随机数）、lodash（_）、moment、uuid、JSON5（输入/输出各64KiB）、有界 csv2array(text) / xml2Json(text) 和 console.log；累计250ms脚本运行预算（墙钟时间，不含HTTP等待）、2秒worker总截止、16MiB VM 内存限制。前置 getFinalRequestRawBody() 支持至多64KiB的 raw/JSON正文及已有变量替换，写回后避免发送时重复替换；暂不支持表单和声明式动态正文。后置脚本可用 apt.visualizer.set(template, data) 生成隔离的静态表格/列表；数据库操作须单独授权会话连接。</p><p>表单支持 pm.request.body.update 和 urlencoded/formdata 集合；one/all/each 的文本项可赋值或 update。最多1000项，单值64KiB、文本合计256KiB；文件仅提供已选择的元数据，不接受路径或新增文件。后置 setBody/setCode 仅生成独立脚本视图，不改写网络证据。</p></details>`;
    const operations = r[param] || [];
    const hasWaits =
      preWorkspace && supportsHTTPPreWait(r) && operations.some(isHTTPPreWait);
    const cards = operations
      .map((operation, index) =>
        hasWaits && isHTTPPreWait(operation)
          ? httpPreWaitHTML(
              operation,
              index,
              operations.length,
              httpPreWaitDrafts.read(operation),
              esc,
            )
          : uiHTML`<div class="operation-card" data-operation-index="${index}"><div class="row"><strong class="grow">${index + 1}. ${esc(operation.name || operation.type)} · ${operation.type === "database" ? "数据库只读" : esc(operation.type)}${operation.enabled === false && operation.type === "database" ? "（停用）" : ""}</strong>${operation.type === "database" ? uiHTML`<button data-edit-db-operation="${index}">编辑 / 重新绑定</button><button data-toggle-db-operation="${index}" title="启停查询不会清除已有运行时变量">${uiText(operation.enabled === false ? "启用" : "停用")}</button>` : ""}<button data-move-operation="${index}:-1" ${index === 0 ? "disabled" : ""}>上移</button><button data-move-operation="${index}:1" ${index === r[param].length - 1 ? "disabled" : ""}>下移</button><button data-remove-operation="${index}">移除</button></div><pre>${esc(operation.type === "database" ? operation.sql : JSON.stringify(operation))}</pre></div>`,
      )
      .join("");
    const configured = !operations.length
      ? ""
      : hasWaits
        ? uiHTML`<div class="http-pre-operation-list" aria-label="声明式前置操作">${cards}<p class="http-pre-safety">等待仅支持普通 HTTP 手动调试；计划、用例和压测不执行此定义。</p></div>`
        : `<details class="operation-summary" open><summary>${operations.length} 条声明式操作（先于本阶段 JavaScript）</summary>${cards}</details>`;
    if (preWorkspace) {
      const editor = httpPreEditors.get(r);
      const hasScript = Boolean(r.beforeScript);
      return httpPreActionsHTML({
        configured,
        advanced: scriptControls + scriptHelp,
        script: snippetEditor,
        scriptOpen: editor?.scriptOpen ?? hasScript,
        advancedOpen: editor?.advancedOpen,
        canWait: supportsHTTPPreWait(r),
        hasScript,
      });
    }
    return postWorkspace
      ? httpPostActionsHTML({
          configured,
          advanced: snippetEditor + scriptControls + scriptHelp,
          open: httpPostAdvanced.has(httpPostAdvancedKey(r)),
          hasScript: Boolean(r.afterScript),
        })
      : scriptControls + inlineScript + scriptHelp + configured;
  }
  const descriptions = {
    assertions:
      "状态码 / JSON 路径 / 响应时间断言。支持 eq、neq、contains、exists、lt、gt。",
    extract: "从响应 JSON 提取变量，用于执行计划后续步骤。",
    before: "声明式操作：set、uuid、timestamp、delete。不会执行任意系统代码。",
    after: "响应后的声明式变量操作，执行记录可追溯。",
  };
  return uiHTML`<div class="notice">${descriptions[param]}</div><pre>${esc(JSON.stringify(r[param], null, 2))}</pre><button id="edit-operations">编辑${uiText(param === "assertions" ? "断言" : param === "extract" ? "提取规则" : "操作")}</button>`;
}
const unsentActualRequestSections = new WeakMap();
function responseContent(responseHeaders) {
  if (responseTab === "examples") {
    const r = request();
    if (
      page === "apis" &&
      mode === "debug" &&
      r.graphqlEditorVersion !== 1 &&
      r.graphqlVariableTemplate === undefined
    )
      return debugExamplesHTML(
        r,
        debugExampleSelections.get(r),
        debugExampleDrafts,
        esc,
      );
    return (
      request()
        .examples.map(
          (example) =>
            `<h4>${esc(example.name)} · ${esc(example.status)}</h4><pre>${esc(example.body)}</pre>`,
        )
        .join("") || uiHTML('<div class="empty"><p>在 Mock 页添加响应示例</p></div>')
    );
  }
  if (!response) {
    const owner = request();
    if (
      !busy &&
      responseTab === "request" &&
      owner &&
      owner.graphqlEditorVersion !== 1
    )
      return unsentActualRequestHTML(
        owner?.method,
        unsentActualRequestSections.get(owner),
      );
    const data = !busy && unsentResponseData(responseTab);
    return (
      data ||
      uiHTML`<div class="empty http-response-empty"><div class="empty-symbol">${lineIcon("rocket")}</div><p>输入 URL 后点击发送获取响应结果</p><small>Ctrl + Enter 发送请求 · Ctrl + S 保存接口</small></div>`
    );
  }
  if (
    mode === "debug" &&
    responseTab === "body" &&
    isPopulatedHTTPResponse(response)
  ) {
    const named = request()?.graphqlEditorVersion === 1 && readGraphQLNamedQueries(request());
    if (named) return httpSuccessResponseHTML(
      named.items.map(({ id, name }) => ({ key: id, name })),
      { named: true },
    );
    return httpSuccessResponseHTML(
      debugExampleChoices(request()).choices.map(({ key, name, row, status }) => ({ key, name, status: row?.status ?? status })),
    );
  }
  if (responseTab === "scriptResponse") {
    if (!response.scriptResponse)
      return uiHTML('<div class="notice">后置脚本可用 pm.response.setBody(value) / setCode(code) 创建处理视图；不改写原始网络证据。</div>');
    const view = response.scriptResponse;
    return uiHTML`<div class="notice">脚本处理视图，不改写网络响应、预设断言或最终成功状态。Header、耗时和大小仍属于原始网络响应。</div><p>处理状态：${esc(view.status ?? response.status)} · 网络状态：${esc(response.status)}</p><pre id="response-script-view">${esc(view.body ?? response.body ?? "")}</pre>`;
  }
  if (responseTab === "visualization")
    return typeof response.visualization === "string"
      ? uiHTML('<p class="muted">隔离静态预览：不执行脚本、不加载外部资源、不打开链接。可用 apt.visualizer.set(template, data)。</p><iframe id="response-visualization" title="响应可视化" sandbox="" referrerpolicy="no-referrer"></iframe>')
      : uiHTML('<div class="notice">后置脚本调用 apt.visualizer.set(template, data) 后在此预览；支持 Handlebars 表格、列表；采用内置样式。</div>');
  if (responseTab === "assertions") {
    const assertions = response.assertions || [];
    const counts = assertionCounts(assertions);
    return uiHTML`${response.error ? `<div class="notice failed">${esc(response.error)}</div>` : ""}<p class="assertion-counts">通过 ${counts.passed} · 失败 ${counts.failed} · 跳过 ${counts.skipped}（跳过项未执行，不计为通过）</p><pre>${esc(JSON.stringify(assertions, null, 2))}</pre>`;
  }
  let v =
    responseTab === "body"
      ? response.body
      : responseTab === "cookies"
        ? response.headers?.["set-cookie"] || []
        : response[responseTab];
  const failure = response.error
    ? `<div class="notice failed">${esc(response.error)}</div>`
    : "";
  if (responseTab === "body") {
    try {
      v = JSON.stringify(JSON.parse(v), null, 2);
    } catch {}
  }
  const content =
    responseTab === "headers" && responseHeaders
      ? httpResponseHeadersHTML(responseHeaders, esc)
      : `<pre>${esc(typeof v === "string" ? v : JSON.stringify(v, null, 2))}</pre>`;
  return `${failure}${response.rawBodyBase64 ? uiHTML('<button id="download-response-binary">下载原始二进制响应</button>') : ""}${response.codecError ? uiHTML`<div class="notice">解码失败，以下为 Base64：${esc(response.codecError)}</div>` : ""}${content}`;
}
function designParameterPanel(r) {
  return uiHTML`<div class="design-parameter-tabs" role="tablist" aria-label="设计请求参数标签">${designParameterTabs
    .map(([key, label]) => {
      const selected = key === designParameter;
      const path = key === "path" && usesDesignPathDraft(project, r);
      return `<button type="button" class="ghost" id="design-tab-${key}" role="tab" aria-selected="${selected}" tabindex="${selected ? 0 : -1}" aria-controls="design-parameter-panel" data-design-parameter="${key}"${path ? ' aria-label="Path"' : ""}>${path ? designPathTabLabel(r) : label}</button>`;
    })
    .join(
      "",
    )}</div><div id="design-parameter-panel" class="design-parameter-panel" role="tabpanel" aria-labelledby="design-tab-${designParameter}" tabindex="0">${paramPanel(r, designParameter, true)}</div>`;
}
function modePanel(r) {
  if (mode === "design") {
    const descriptionOpen =
      openDesignDescriptions.get(r) ?? Boolean(r.description);
    return uiHTML`<div class="page http-design-canvas">${r.importNotes?.length ? uiHTML`<div class="notice import-notes" role="region" aria-label="导入兼容性提示" tabindex="0">导入提示：${r.importNotes.map(esc).join("<br>")}</div>` : ""}${importedScriptTasksHTML(r.importedScriptTasks)}<div class="design-meta"><label for="folder">目录<input id="folder" value="${esc(r.folder)}" placeholder="根目录"></label><label for="request-service">绑定服务<select id="request-service"><option value="">完整 URL 直连 / 相对路径继承目录</option>${(project.servers || []).map((server) => `<option value="${server.id}" ${r.serviceId === server.id ? "selected" : ""}>${esc(server.name)}</option>`).join("")}</select></label></div>
    <section class="request-description-section" aria-label="详细说明"><h2><span>${lineIcon("▧")}</span>详细说明</h2><details id="design-description" ${descriptionOpen ? "open" : ""}><summary><span class="design-description-closed">＋ 添加详细说明</span><span class="design-description-open">收起</span></summary><div class="design-description-toolbar" role="group" aria-label="说明格式工具">${markdownTools.map(([key, , label]) => `<button type="button" class="ghost" data-design-markdown="${key}" aria-label="${label}" title="${label}">${workspaceMarkdownIcon(key)}</button>`).join("")}</div><div class="design-description-editor"><textarea id="description" aria-label="接口详细说明" spellcheck="false">${esc(r.description)}</textarea><div id="design-description-preview" class="markdown-content" role="region" aria-label="说明预览" tabindex="0">${descriptionOpen ? renderMarkdown(r.description) : ""}</div></div><div class="design-description-footer"><small id="design-description-count">${documentCounts(r.description || "")}</small><div class="design-description-scroll-controls"><label><input type="checkbox" id="design-description-sync"${designDescriptionScroll.get(r)?.linked === false ? "" : " checked"}>同步滚动</label><button type="button" class="ghost" id="design-description-top">回到顶部</button></div></div></details></section>
    <section class="design-request-parameters" aria-label="设计请求参数"><h2><span>${lineIcon("☷")}</span>设计请求参数</h2>${designParameterPanel(r)}</section>
    <section class="design-response-structure" aria-label="设计响应参数"><h2><span>${lineIcon("▤")}</span>设计响应参数</h2>${designResponsePanel(r.responses || [], designResponseSelections.get(designResponseKey(r)), r.openapiExampleBindingsVersion === 1, r.examples, collapsedDesignResponseRoots.get(r), designResponseSettingsDrafts.get(r))}</section>
    <section class="design-request-structure" aria-label="请求数据结构"><h2><span>${lineIcon("☷")}</span>请求数据结构</h2><div><button id="visual-schema" type="button">可视化编辑结构</button>${r.graphqlEditorVersion === 1 || r.bodyType === "binary" || (designParameter === "body" && r.bodyType !== "none") ? "" : uiHTML('<button id="generate-body" type="button" class="ghost">基于数据结构生成</button>')}<textarea id="schema" aria-label="请求 JSON Schema">${esc(JSON.stringify(r.schema, null, 2))}</textarea></div></section>
    <section class="design-advanced" aria-label="请求选项"><h2><span>${lineIcon("⚙")}</span>请求选项</h2><div class="form-grid"><label>全局请求参数</label><label><input id="inherit-global-parameters" type="checkbox" ${r.inheritGlobalParameters !== false ? "checked" : ""}>继承项目及目录 Header / Query / Cookie / 表单参数</label><label>超时（ms）</label><input id="timeout" type="number" min="100" max="60000" value="${r.timeout}"><label>HTTP/HTTPS 代理</label><input id="request-proxy" value="${esc(r.proxy)}" placeholder="http://127.0.0.1:8080"><label>自定义 CA（PEM）</label><textarea data-tls="ca">${esc(r.tls?.ca || "")}</textarea><label>HTTPS代理 CA（PEM，与目标站点CA分开）</label><textarea data-tls="proxyCa">${esc(r.tls?.proxyCa || "")}</textarea><label>客户端证书（PEM）</label><textarea data-tls="cert">${esc(r.tls?.cert || "")}</textarea><label>客户端私钥（PEM）</label><textarea data-tls="key">${esc(r.tls?.key || "")}</textarea><label>私钥口令</label><input data-tls="passphrase" type="password" value="${esc(r.tls?.passphrase || "")}">${attributeFields(project.settings?.attributes || [], r.attributes)}</div><div class="notice">TLS 校验始终开启，可粘贴自定义 CA。保存接口会将证书/私钥写入本地项目；导出前务必删除敏感凭据。执行计划保存独立快照。</div></div></section></div>`;
  }
  if (mode === "mock")
    return uiHTML`<div class="page"><h2>本地 Mock 与响应示例</h2><button id="edit-mock-rules">编辑条件响应期望规则</button><button data-page="settings" data-settings-target="settings-mock-fields">配置智能字段 Mock</button><p class="muted">指定示例时直接返回该示例；否则按顺序匹配规则，不匹配时返回首个示例；没有示例时按 2xx JSON 响应 Schema 和项目字段规则生成。</p><p class="muted">Mock 地址只在本机应用运行时可用。切换调试会先保存当前改动；指定示例会停用请求中同名 example 参数，其他全局参数与脚本仍会执行。HTML 响应隔离展示，不运行页面脚本；禁止 Set-Cookie 等修改浏览器状态的头。</p><input class="mock-url" readonly value="${esc(mockURL(location.origin, project.id, r.id))}"><div class="toolbar"><button id="add-example">＋ 新增示例</button><button id="use-mock">用 Mock 地址调试</button></div>${r.examples.map((e, i) => uiHTML`<div class="card"><div class="row"><strong class="grow">${esc(e.name)} · ${esc(e.status)}</strong><button data-use-example="${i}">调试此示例</button><button data-edit-example="${i}">编辑</button><button data-delete-example="${i}">删除</button></div><pre>${esc(e.body)}</pre></div>`).join("")}</div>`;
  if (
    mode === "cases" &&
    !(
      caseBatch?.projectId === project.id && caseBatch?.sourceRequestId === r.id
    )
  ) {
    const empty = emptyCasePanel(project, r.id, busy);
    if (empty) return empty;
  }
  if (mode === "cases")
    return populatedCasePanel(
      caseSelectionToolbar(),
      caseCards(
        project,
        r.id,
        caseResults.results(project.id),
        busy,
        selectedInterfaceCases(),
        caseResults.collapsed(project.id),
      ),
    );
  const loadRun =
    loadResult?.projectId === project.id && loadResult.requestId === r.id
      ? loadResult
      : null;
  return loadWorkspace(
    loadOptions.get(project.id + ":" + r.id),
    loadRun?.result,
    busy,
    loadRun?.running,
  );
}
function selectedSSEOwner(
  item = project?.protocols?.find((entry) => entry.id === selectedProtocolId),
) {
  if (page !== "protocols" || !project || item?.type !== "sse") return null;
  return {
    projectId: project.id,
    definitionId: item.id,
    definitionUrl: item.url,
  };
}
function paintSSECapture() {
  const owner = selectedSSEOwner();
  const status = $("#sse-capture-status");
  if (!owner || !status) return;
  const view = sseCaptureView(sseCaptures.current(owner), owner.definitionUrl);
  status.textContent = view.notice;
  const targetNote = $("#sse-capture-target-note");
  targetNote.textContent = view.targetNote;
  targetNote.hidden = !view.targetNote;
  $("#protocol-result").textContent = view.result;
  $("#cancel").disabled = !view.canCancel;
  $("#protocol-run").disabled = busy || view.blocksStart;
  for (const selector of ["#sse-capture-check", "#sse-capture-abandon"]) {
    $(selector).hidden = !view.needsCheck;
    $(selector).disabled = !view.canCheck;
  }
}
function renderPage() {
  if (page === "socketio")
    return uiHTML`<div class="page"><button id="socketio-project-reload" ${busy || saving ? "disabled" : ""}>重新加载项目核对（不重发）</button><p class="muted">刷新页面不重连。内存会话可能仍在运行；请显式读取列表核对。定义和消息正文可进入项目历史，临时认证/TLS不保存。</p>${renderSocketIO(socketioWorkbenchState, project.settings?.socketioDefinitions || [])}</div>`;
  if (page === "grpc")
    return uiHTML`<div class="page"><button id="grpc-project-reload" ${busy || saving ? "disabled" : ""}>重新加载项目核对（不重发）</button><p class="muted">重新加载仅核对本机记录，不证明远端未执行。普通项目草稿和gRPC定义草稿分别保存。</p>${renderGrpcUnary(grpcWorkbenchState, project.settings?.grpcDefinitions || [])}${renderGrpcStream(grpcStreamState, project.settings?.grpcDefinitions || [])}<details><summary>最近已保存gRPC记录（正文保存在项目历史，可能敏感）</summary>${
      (project.protocolRuns || [])
        .filter((item) => item.type === "grpc")
        .slice(-10)
        .reverse()
        .map(
          (item) =>
            uiHTML`<p>运行 ${esc(item.runId || item.id)} · ${esc(item.createdAt)} · ${esc(item.status)} · gRPC ${esc(item.result?.status?.code)} · ${esc(item.result?.messages?.length || 0)} 条消息</p>`,
        )
        .join("") || uiHTML("<p>本机暂无已保存记录；不代表远端未执行。</p>")
    }</details></div>`;
  if (!project) return "";
  if (page === "settings")
    return settingsPanel(
      project,
      settingsSection,
      parameterScopes.get(project.id) || "",
      mcpState,
      projects,
      projectLocations.get(project.id) || "",
    );
  if (page === "plans")
    return renderPlans({
      project, planId, draft: visiblePlanDraft(), lastRun, busy, tab: planTab,
      requests: project.requests.filter((request) => !unlistedWorkspaceDrafts.has(request)),
    });
  if (page === "history")
    return recentHistoryPage(project.history, {
      protocol: project.protocolRuns?.length
        ? protocolHistoryView(project)
        : "",
    });
  if (page === "database-manager") return databaseManagerHTML();
  if (page === "dictionary") {
    const draft = workspaceModelDrafts.get(project.id);
    return uiHTML`<div class="page dictionary-page" data-dictionary-project="${esc(project.id)}">${dictionaryPanel(project, temporaryParameters.get(project.id) || [], { tab: modelDraftTab(draft), active: draft?.active, editor: draft?.active ? modelDraftPanel(project, draft) : "" })}<section class="dictionary-models" aria-labelledby="dictionary-models-heading"${draft?.active ? " hidden" : ""}><div class="page-head"><div><h2 id="dictionary-models-heading" tabindex="-1">数据模型</h2><span class="muted">统一管理可复用的字段定义与枚举</span></div><div class="toolbar"><button id="add-model-folder">＋ 新建目录</button><button id="add-dictionary" class="primary">＋ 新建数据模型</button></div></div>${modelCards(project)}</section></div>`;
  }
  if (page === "protocols") {
    const selected = project.protocols?.find(
      (item) => item.id === selectedProtocolId,
    );
    const sse = selectedSSEWorkbench(selected, {
      busy,
      capture: sseCaptures.current(selectedSSEOwner(selected)),
      session: sessionState,
      status: sessionLabel(),
      events: activeSession?.events
        ?.map((event) => `${event.at} ${event.direction} ${event.data}`)
        .join("\n"),
    });
    if (sse) return sse;
  }
  if (page === "protocols")
    return uiHTML`<div class="page"><h1>实时协议调试</h1><div class="row"><input id="protocol-name" placeholder="连接名称" value="${esc(project.protocols?.find((item) => item.id === selectedProtocolId)?.name || "")}"><button id="save-protocol">保存连接定义</button><button id="delete-protocol" class="danger">删除连接定义</button></div><p class="muted">支持短时采集与交互会话。交互会话最长 15 分钟、8 MiB，保留最近 200 条消息。</p><div class="form-grid"><label>协议</label><select id="protocol-type">${[
      ["sse", "SSE"],
      ["websocket", "WebSocket"],
      ["tcp", "TCP"],
    ]
      .map(
        ([type, label]) =>
          `<option value="${type}" ${(project.protocols?.find((item) => item.id === selectedProtocolId)?.type || "sse") === type ? "selected" : ""}>${label}</option>`,
      )
      .join(
        "",
      )}</select><label>URL / TCP Host</label><input id="protocol-url" placeholder="http://localhost:8080/events" value="${esc(project.protocols?.find((item) => item.id === selectedProtocolId)?.url || "")}"><label>TCP 端口</label><input id="protocol-port" type="number" value="${project.protocols?.find((item) => item.id === selectedProtocolId)?.port || 8080}"><label>采集时长 ms</label><input id="protocol-duration" type="number" value="3000" min="100" max="30000"><label>发送消息</label><textarea id="protocol-message"></textarea></div><p><button id="protocol-run" class="primary" ${busy ? "disabled" : ""}>连接并采集</button> <button id="cancel">断开</button></p><pre id="protocol-result"></pre><div class="card"><div class="toolbar"><strong>当前全局会话</strong><button id="session-connect" class="primary" ${sessionState.canConnect ? "" : "disabled"}>建立交互会话</button><button id="session-send" ${sessionState.canSend ? "" : "disabled"}>发送消息</button><button id="session-stop" ${sessionState.canStop ? "" : "disabled"}>断开会话</button><button id="session-refresh">核对会话</button><button id="session-export">导出消息</button><span id="session-status">${esc(sessionLabel())}</span></div><pre id="session-events">${esc(activeSession?.events?.map((event) => `${event.at} ${event.direction} ${event.data}`).join("\n") || "")}</pre></div></div>`;
  if (page === "database") return databaseConnectionHTML();
  return page === "docs"
    ? (documentPreview ? projectDocumentationPreview(project) : documentSharePage())
    : "";
}
function on(selector, event, fn, root = document) {
  root.querySelectorAll(selector).forEach((el) =>
    el.addEventListener(event, async (e) => {
      try {
        await fn(e, el);
      } catch (err) {
        toast(err.message);
      }
    }),
  );
}
function download(name, data, type = "application/json") {
  const u = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type },
    ),
  );
  const a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function addRequest() {
  addHTTPDraft(false);
}
function addHTTPDraft(graphql, folder = "") {
  collect();
  const preferences = readWorkbenchSettings(workbenchStorage);
  const r = defaultRequest(graphql ? "未命名 GraphQL 查询" : "未命名接口");
  if (graphql) {
    Object.assign(r, newGraphQLEditorRequest(), { url: "" });
    param = "graphql";
    responseTab = "body";
    bodyExpanded = false;
  } else {
    r.url = "";
    r.method = preferences.requestMethod;
    r.bodyType = preferences.requestBody;
    const redirect = readNewHTTPRedirect(workbenchStorage);
    if (redirect) r.redirect = redirect;
    param = "body";
    responseTab = "body";
    bodyExpanded = false;
  }
  r.timeout = readNewHTTPTimeout(workbenchStorage);
  r.folder = folder;
  r.statusId = interfaceDefaultStatus(project.settings.statuses || [])?.id || "";
  r.queryAddEqual = preferences.queryAddEqual;
  r.cookieEncoding = preferences.cookieEncoding;
  project.requests.push(r);
  unlistedWorkspaceDrafts.add(r);
  current = r.id;
  activeExtraTab = null;
  activeDocumentId = null;
  if (!opened.includes(r.id)) opened.push(r.id);
  page = "apis";
  mode = graphql ? "debug" : preferredRequestMode(r.id);
  response = null;
  mark();
  render();
}

async function openCurlDraft(document, owns, existing, folder = "") {
  const owner = project;
  const version = editVersion;
  const intent = projectOpenRequestSequence;
  const request = await api("/projects/" + owner.id + "/curl-draft", "POST", {
    document,
  });
  if (
    !owns() ||
    project !== owner ||
    version !== editVersion ||
    intent !== projectOpenRequestSequence
  )
    throw Error("项目或导入内容已变化，请重新导入");
  if (existing) {
    for (const key of [
      "method",
      "url",
      "headers",
      "cookies",
      "query",
      "bodyType",
      "body",
      "form",
      "auth",
    ])
      existing[key] = request[key];
  } else {
    request.name = "未命名接口";
    request.folder = folder;
    project.requests.push(request);
    unlistedWorkspaceDrafts.add(request);
    current = request.id;
    opened.push(current);
  }
  page = "apis";
  activeDocumentId = null;
  activeExtraTab = null;
  mode = "debug";
  param = "body";
  responseTab = "body";
  response = null;
  mark();
  render();
}
function assertExecutionReady() {
  if (busy || saving) throw Error("请等待当前请求或保存结束");
  nativeRequestLifecycle.reloadCheckpoint();
  nativeRequestLifecycle.assertCanSave(project.id);
  projectImports.assertCanStart(project.id, "execution");
}
async function prepareProjectWrite(mode) {
  assertExecutionReady();
  const projectId = project.id,
    operation = projectImports.begin(projectId, mode);
  try {
    collect();
    if (dirty) await operation.saveDraft(save);
    if (project.id !== projectId || dirty || busy || saving)
      throw Error("项目或草稿在保存期间已变化，未开始后续操作");
    const owner = project,
      version = editVersion,
      openingSequence = projectOpenRequestSequence,
      plans = JSON.stringify(project.plans);
    return {
      projectId,
      operation,
      assertCurrent(updated) {
        const planChanged =
          project === owner && JSON.stringify(project.plans) !== plans;
        if (planChanged && !dirty) mark();
        if (
          project !== owner ||
          editVersion !== version ||
          dirty ||
          projectOpenRequestSequence !== openingSequence ||
          saving ||
          planChanged ||
          (updated && updated.id !== projectId)
        )
          throw Error("项目或草稿已变化，未应用迟到的写入结果");
      },
      uncertain(error) {
        operation.requireReconciliation();
        return Error(
          error.message +
            "。操作可能已完成，请先复制草稿并重新加载原项目核对；不会自动重放，核对后可明确重新执行。",
        );
      },
    };
  } catch (error) {
    operation.finish();
    throw error;
  }
}
async function savePlan(plan) {
  plan = structuredClone(plan);
  const selectedPlan = planId,
    write = await prepareProjectWrite("plan");
  let posted = false;
  try {
    write.assertCurrent();
    posted = true;
    const result = await api(
      "/projects/" + write.projectId + "/plans",
      "POST",
      {
        ...plan,
        projectConfigRevision: project.configRevision ?? project.revision,
      },
    );
    write.assertCurrent();
    const {
      projectRevision,
      projectConfigRevision,
      projectFingerprint,
      ...saved
    } = result;
    if (!saved.id || (plan.id && saved.id !== plan.id))
      throw Error("返回计划身份不匹配");
    const index = project.plans.findIndex((item) => item.id === saved.id);
    if (index < 0) project.plans.push(saved);
    else project.plans[index] = saved;
    if (planId === selectedPlan) planId = saved.id;
    project.revision = projectRevision;
    project.configRevision = projectConfigRevision;
    project._diskFingerprint = projectFingerprint;
    render();
  } catch (error) {
    if (posted) throw write.uncertain(error);
    throw error;
  } finally {
    write.operation.finish();
  }
}

function editRules(ownsWorkspace) {
  const r = request(),
    stage = param;
  const sample = {
    assertions: [{ target: "status", op: "eq", value: 200 }],
    extract: [
      { name: "token", source: "json", path: "$.token" },
      {
        name: "xmlName",
        source: "xml",
        path: "/x:root/x:name/text()",
        namespaces: { x: "urn:example" },
        scope: "runtime",
      },
    ],
    before: [{ type: "uuid", name: "requestId" }],
    after: [{ type: "set", name: "completed", value: "true" }],
  };
  modal(
    "编辑 " + param,
    uiHTML`<p>示例</p><pre>${esc(JSON.stringify(sample[param], null, 2))}</pre>${jsonEditor(r[param])}`,
    () => {
      if (ownsWorkspace && !ownsWorkspace())
        throw Error("接口或阶段已切换，请重新打开操作编辑器");
      const value = JSON.parse($("#modal-json").value);
      if (!Array.isArray(value)) throw Error("必须是数组");
      if (ownsWorkspace && stage === "before") validateHTTPPreWaits(r, value);
      r[ownsWorkspace ? stage : param] = value;
      mark();
      render();
    },
  );
}
function bind() {
  // Path URL edits replace only their parameter panel, never the URL input.
  const pathBindings = [];
  const onPair = (selector, event, fn) => {
    on(selector, event, fn);
    pathBindings.push([selector, event, fn]);
  };
  const preWorkspace = $(".http-pre-actions");
  const preProject = project;
  const preRequest = request();
  const ownsPre = () =>
    preWorkspace?.isConnected &&
    project === preProject &&
    request() === preRequest &&
    page === "apis" &&
    mode === "debug" &&
    param === "before";
  const stalePre = () => preWorkspace && !ownsPre();
  const waitOps = preWorkspace ? preRequest?.before : undefined;
  const waitRows = waitOps ? [...waitOps] : [];
  const ownedWait = (element, index) =>
    ownsPre() &&
    element.isConnected &&
    supportsHTTPPreWait(preRequest) &&
    preRequest.before === waitOps &&
    waitOps?.[index] === waitRows[index] &&
    isHTTPPreWait(waitRows[index])
      ? waitRows[index]
      : null;

  const planEditor = $(".plans-page .plan-editor");
  if (planEditor)
    bindPlanInspection(
      planEditor,
      project,
      currentPlan(),
    );
  const unsentActualRequest = $(".actual-request-unsent");
  if (unsentActualRequest) {
    const owner = project;
    const ownedRequest = request();
    bindUnsentActualRequest(
      unsentActualRequest,
      () =>
        project === owner &&
        request() === ownedRequest &&
        page === "apis" &&
        mode === "debug" &&
        responseTab === "request" &&
        !busy &&
        !response,
      (section) => unsentActualRequestSections.set(ownedRequest, section),
    );
  }
  const successBody = $(".http-success-response");
  if (successBody) {
    const ownedResponse = response;
    const key = httpWorkspaceKey();
    bindHTTPSuccessResponse(
      successBody,
      ownedResponse,
      () =>
        response === ownedResponse &&
        page === "apis" &&
        mode === "debug" &&
        responseTab === "body",
      {
        preferred: HTTPResponseFormats.get(key),
        preferredEncoding: HTTPResponseEncodings.get(key) || "UTF-8",
        changeEncoding: (encoding) => HTTPResponseEncodings.set(key, encoding),
        decode: (encoding, base64) => api("/http-response/decode", "POST", {encoding, base64}),
        change: (view) => HTTPResponseFormats.set(key, view),
        notify: toast,
        capture: (choiceKey) => {
          if (request()?.graphqlEditorVersion === 1 && readGraphQLNamedQueries(request()))
            editGraphQLNamedExample(choiceKey, ownedResponse.body, $(".http-response-to-example > summary"));
          else captureHTTPExample(choiceKey, ownedResponse);
        },
        showAssertions: readAfterSendPresentation(workbenchStorage, "assertions"),
      },
    );
  }
  bindSocketIOWorkbench();
  on("#socketio-project-reload", "click", () => openProject(project.id));
  bindGrpcWorkbench();
  bindGrpcStreamWorkbench();
  bindExtraWireTab(visibleExtraTab());
  on("#grpc-project-reload", "click", () => openProject(project.id));
  const mcpPanel = $("#settings-mcp");
  updateMCPPanel = mcpPanel
    ? bindMCPSettings(mcpPanel, {
        projects,
        initial: mcpState,
        loadConfig: () => api("/mcp/config"),
        copy: writeWorkbenchClipboard,
      })
    : null;
  if (mcpPanel) {
    const updateService = updateMCPPanel;
    const updateDatabase = bindMCPDatabase(mcpPanel, {
      projectId: project.id,
      config: mcpState,
      loadCapabilities: loadDatabasePreviewCapabilities,
      request: api,
    });
    updateMCPPanel = (config) => {
      updateService(config);
      updateDatabase(config);
    };
  }
  const visualizationFrame = $("#response-visualization");
  if (visualizationFrame) {
    try {
      mountVisualization(visualizationFrame, response.visualization, document);
    } catch (error) {
      visualizationFrame.replaceWith(document.createTextNode(error.message));
    }
  }
  on("#cookie-manager", "click", () => openCookieManager());
  on("#compact-ui", "click", (_, button) => {
    compactUI = !compactUI;
    workbenchStorage.setItem("compact-ui", String(compactUI));
    document.body.classList.toggle("compact-ui", compactUI);
    button.setAttribute("aria-pressed", String(compactUI));
    button.querySelector("span").textContent = compactModeLabel();
  });
  const layoutEditor = $("[data-http-response-layout]");
  if (layoutEditor) {
    releaseHTTPResponseLayout = bindHTTPResponseLayout({
      editor: layoutEditor,
      fallback: $("#response-layout"),
      media: httpResponseLayoutMedia,
      preferred: () => responseLayout,
      writePreference(next) {
        workbenchStorage.setItem("response-layout", next);
        responseLayout = next;
      },
      onLayoutChange: refreshHTTPLayoutRawHelper,
      onError: (error) => toast(error.message),
    });
  } else {
    on("#response-layout", "click", () => {
      collect();
      responseLayout = responseLayout === "split" ? "stacked" : "split";
      workbenchStorage.setItem("response-layout", responseLayout);
      render();
    });
  }
  on("[data-page]", "click", (event, e) => {
    if (e.dataset.page === "git") return openProjectTerminal(e);
    if (e.dataset.page === "trash" && project) {
      const id = project.id;
      openRecycleBin($("#empty-trash-dialog"), {
        opener: e,
        findOpener: () => $('.rail [data-page="trash"]'),
        entries: () => project.id === id ? recycleBinEntries(project, projects) : [],
        restore: (entry) => restoreRecycleBinEntry(id, entry),
        purge: (entries) => purgeRecycleBinEntries(id, entries),
      });
      return;
    }
    const fromRailKeyboard =
      event.detail === 0 && e === document.activeElement && e.closest(".rail");
    collect();
    bodyExpanded = false;
    page = e.dataset.page;
    if (page === "docs") documentPreview = false;
    if (page === "apis" && activeExtraTab) page = extraTabPage(activeExtraTab);
    if (e.dataset.settingsTarget) settingsSection = e.dataset.settingsTarget;
    if (page === "plans") planTab = "plans";
    render();
    if (e.dataset.dictionaryTarget) {
      const target = document.getElementById(e.dataset.dictionaryTarget);
      target?.scrollIntoView({ block: "start" });
    }
    if (e.id === "welcome-mcp") {
      const heading = $(".settings-mcp-page .page-head h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    } else if (event.detail === 0 && page === "database-manager")
      $("#database-manager-heading")?.focus({ preventScroll: true });
    else if (fromRailKeyboard) $(".rail [aria-current='page']")?.focus();
  });
  bindWorkspaceDocument();
  on("[data-open-extra-tab]", "click", (event, button) => {
    const id = button.dataset.openExtraTab;
    const tab = projectExtraTabs().get(id);
    if (tab) selectExtraTab(tab);
    else {
      const definition = project.protocols.find((item) => item.id === id);
      if (definition) openSavedWireTab(definition);
    }
    if (event.detail === 0) $(".tab.selected .tab-switch")?.focus();
  });
  on("[data-advanced-protocol]", "click", (_, button) => {
    collect();
    selectedProtocolId = project.protocols?.some(
      ({ id }) => id === activeExtraTab?.id,
    )
      ? activeExtraTab.id
      : "";
    activeExtraTab = null;
    page = button.dataset.advancedProtocol;
    render();
  });
  on("[data-close-extra-tab]", "click", async (event, button) => {
    const owner = project.id;
    const sequence = projectOpenSequence;
    const tabs = projectExtraTabs();
    const tab = tabs.get(button.dataset.closeExtraTab);
    if (!tab) return;
    if (tab.running || tab.state?.pending || tab.state?.stopPending)
      throw Error("请先结束当前请求");
    if (
      tab.state?.session &&
      ["open", "connecting"].includes(tab.state.session.state)
    )
      throw Error("请先断开当前会话再关闭标签");
    const assertOpen = () => {
      if (project.id !== owner || projectOpenSequence !== sequence || tabs.get(tab.id) !== tab)
        throw Error("项目或标签已变化，请重新操作");
    };
    const close = async () => {
      assertOpen();
      if (tab.session?.canStop) await tab.controller.stop();
      if (tab.session?.canStop || tab.session?.phase?.startsWith("uncertain"))
        throw Error("连接状态待核对，请断开后再关闭标签");
      sessionStorage.removeItem(
        "local-api-workspace-session:" + owner + ":" + tab.id,
      );
      tabs.delete(tab.id);
      if (project.id !== owner) return;
      if (activeExtraTab === tab) {
        const index = workspaceTabOrder.indexOf("extra:" + tab.id);
        const fallback =
          workspaceTabOrder[index + 1] || workspaceTabOrder[index - 1];
        activeExtraTab = null;
        page = "apis";
        if (fallback?.startsWith("extra:")) {
          selectExtraTab(tabs.get(fallback.slice(6)));
        } else if (fallback?.startsWith("doc:")) {
          activeDocumentId = fallback.slice(4);
        } else if (fallback?.startsWith("http:")) {
          current = fallback.slice(5);
          response = responses.get(project.id + ":" + current) || null;
        }
      }
      render();
    };
    if (tab.state?.draftDirty || tab.dirty) {
      if (tab.type === "grpc") {
        modal(
          "关闭未保存的标签",
          uiHTML`<p><strong>${esc(tab.state.definition.name || tab.name)}</strong></p><p>修改尚未保存。要在关闭前保存吗？</p><p role="alert" id="tab-close-error"></p>`,
          async () => {
            await saveProtocolDraft(tab.type, tab.state, tab, assertOpen);
            await close();
          },
          "保存并关闭",
          () => {
            if (project.id !== owner || projectOpenSequence !== sequence) return;
            const focus = tabs.get(tab.id) === tab
              ? $(`[data-close-extra-tab="${CSS.escape(tab.id)}"]`)
              : $(".tab.selected .tab-switch") || $("#tab-add");
            focus?.focus({ preventScroll: true });
          },
          (message) => { $("#tab-close-error").textContent = uiText(message); },
          { label: "不保存", action: close },
        );
        $("#dialog footer [value=cancel]").focus();
        return;
      }
      if (!confirm("关闭这个未保存的标签？")) return;
    }
    await close();
    if (event.detail === 0)
      ($(".tab.selected .tab-switch") || $("#tab-add"))?.focus();
  });
  on("[data-open-document-tab]", "click", (event, button) => {
    const keyboard = event.detail === 0 && button === document.activeElement;
    openWorkspaceDocument(button.dataset.openDocumentTab);
    if (keyboard) $(".tab.selected .tab-switch")?.focus();
  });
  on("[data-close-document-tab]", "click", (event, button) => {
    const keyboard = event.detail === 0 && button === document.activeElement;
    const id = button.dataset.closeDocumentTab;
    collect();
    const closing = project.documents.find((item) => item.id === id);
    if (unlistedWorkspaceDrafts.has(closing)) {
      if (!confirm("关闭并丢弃此 Markdown 草稿？")) return;
      unlistedWorkspaceDrafts.delete(closing);
      project.documents = project.documents.filter((item) => item.id !== id);
      documentModes.delete(id);
      mark();
    }
    openedDocuments = openedDocuments.filter((entry) => entry !== id);
    if (activeDocumentId === id)
      activeDocumentId = openedDocuments.at(-1) ?? null;
    render();
    if (keyboard) ($(".tab.selected .tab-switch") || $("#tab-add"))?.focus();
  });
  on("[data-open-tab]", "click", (event, e) => {
    const fromKeyboard = event.detail === 0 && e === document.activeElement;
    collect();
    current = e.dataset.openTab;
    mode = preferredRequestMode(current);
    activeExtraTab = null;
    activeDocumentId = null;
    page = "apis";
    response = responses.get(project.id + ":" + current) || null;
    render();
    if (fromKeyboard) $(".tab.selected .tab-switch")?.focus();
  });
  on("[data-close-tab]", "click", (event, e) => {
    const fromKeyboard = event.detail === 0 && e === document.activeElement;
    const closing = project.requests.find((r) => r.id === e.dataset.closeTab);
    if (graphqlDrafts.pending(closing)) throw Error(unappliedGraphQL);
    collect();
    if (unlistedWorkspaceDrafts.has(closing)) {
      if (!confirm("关闭并丢弃此接口草稿？")) return;
      unlistedWorkspaceDrafts.delete(closing);
      project.requests = project.requests.filter(
        (item) => item.id !== closing.id,
      );
      mark();
    }
    opened = opened.filter((id) => id !== e.dataset.closeTab);
    HTTPModes.delete(httpWorkspaceKey(e.dataset.closeTab));
    HTTPResponseFormats.delete(httpWorkspaceKey(e.dataset.closeTab));
    HTTPResponseEncodings.delete(httpWorkspaceKey(e.dataset.closeTab));
    if (current === e.dataset.closeTab) {
      current = opened.at(-1);
      mode = preferredRequestMode(current);
      response = responses.get(project.id + ":" + current) || null;
    }
    render();
    if (fromKeyboard)
      ($(".tab.selected .tab-switch") || $("#tab-add"))?.focus();
  });
  async function openProjectTerminal(opener) {
    const owner = project;
    if (window.desktop?.openProjectTerminal)
      return window.desktop.openProjectTerminal(owner.id);
    const location = await api("/projects/" + owner.id + "/location");
    if (project !== owner || !opener.isConnected) return;
    const directory = location.directory || location.path;
    modal(
      "项目位置",
      uiHTML`<pre>${esc(directory)}</pre><p>浏览器模式请在此目录中打开终端。</p>`,
      () => writeWorkbenchClipboard(directory),
      "复制路径",
      () => opener.focus({ preventScroll: true }),
    );
  }
  on("#open-location,[data-open-project-location]", "click", async (_, opener) => {
    const owner = project;
    if (window.desktop?.openProjectLocation)
      return window.desktop.openProjectLocation(owner.id);
    const location = await api("/projects/" + owner.id + "/location");
    if (project !== owner || !opener.isConnected) return;
    const directory = location.directory || location.path;
    modal(
      "本地项目位置",
      uiHTML`<pre>${esc(directory)}</pre><p>浏览器模式请在文件管理器中打开此路径。</p>`,
      () => writeWorkbenchClipboard(directory),
      "复制路径",
      () => opener.focus({ preventScroll: true }),
    );
  });
  on("#mcp-config", "click", async (_, opener) => {
    const config = await api("/mcp/config");
    if (!opener.isConnected) return;
    modal(
      "MCP 项目授权",
      uiHTML`${config.warning ? `<p class="notice">${esc(config.warning)}</p>` : ""}<details><summary>stdio共享进度</summary><p>stdio客户端需将LOCAL_API_DATA环境变量设为此数据根目录，并单独授权project/write/execute。HTTP开关不代替stdio权限。</p><pre>${esc(config.dataRoot)}</pre></details><label><input id="mcp-enabled" type="checkbox" ${config.enabled ? "checked" : ""}> 开启本地 MCP 服务</label><label><input id="mcp-write" type="checkbox" ${config.write ? "checked" : ""}> 允许写入项目</label><label><input id="mcp-execute" type="checkbox" ${config.execute ? "checked" : ""}> 允许执行已有计划（会向计划 URL 发送请求）</label><label><input id="mcp-remember" type="checkbox" ${config.remember ? "checked" : ""}>下次启动保留本机授权、端口和连接密钥</label><label><input id="mcp-rotate" type="checkbox">重新生成连接密钥（使旧配置失效）</label><p class="notice">持久授权会将连接密钥写入本机应用数据目录；仅对可信客户端开启，不要分享配置。</p><h4>授权项目</h4>${projects.map((p) => `<label><input data-mcp-project="${p.id}" type="checkbox" ${config.projects.includes(p.id) ? "checked" : ""}> ${esc(p.name)}</label>`).join("")}<div class="notice">凭据只用于本机 MCP 接入。不要分享给不信任的 Agent。关闭服务会立即撤销当前令牌。</div>`,
      async () => {
        const result = await api("/mcp/config", "POST", {
          enabled: $("#mcp-enabled").checked,
          write: $("#mcp-write").checked,
          execute: $("#mcp-execute").checked,
          remember: $("#mcp-remember").checked,
          rotate: $("#mcp-rotate").checked,
          projects: [
            ...document.querySelectorAll("[data-mcp-project]:checked"),
          ].map((e) => e.dataset.mcpProject),
        });
        mcpPollSequence++;
        mcpState = result;
        mcpTopStatusKnown = isMCPActivityReceipt(result);
        mcpTopStatusUnavailable = !mcpTopStatusKnown;
        updateMCPTopStatus($("#mcp-status"), result, mcpTopStatusUnavailable);
        updateMCPPanel?.(result);
        toast(uiText(result.enabled ? "已保存 MCP 授权" : "MCP 已关闭，令牌已撤销"));
      },
      "应用授权",
      () => opener.focus({ preventScroll: true }),
    );
  });
  const readTheme = () => activeAppearanceTheme(document.body);
  const chooseTheme = (theme) => {
    applyAppearanceTheme(document.body, workbenchStorage, theme);
    syncDesktopOverlay(theme);
    refreshResponsiveRawHelper();
  };
  on("#theme", "click", () =>
    chooseTheme(readTheme() === "dark" ? "light" : "dark"),
  );
  on("#appearance-settings", "click", (_, opener) => {
    openAppearanceSettings($("#appearance-dialog"), {
      opener,
      findOpener: () => $("#appearance-settings"),
      read: readTheme,
      apply: chooseTheme,
      readScale: () => readFontScale(workbenchStorage),
      readBuild: () => currentBuild,
      networkApi: api,
      storage: workbenchStorage,
      async applyLanguage(value) {
        collect();
        // Return a clean API editor to the welcome screen without losing a
        // draft, a protocol session, or a foreground request.
        const closeCleanTabs = page === "apis" && !busy && !saving &&
          !hasDesktopDraft() && projectExtraTabs().size === 0;
        if (closeCleanTabs) await actOnWorkspaceTabs("close-all");
        workbenchStorage.setItem(workbenchLanguageKey, value);
        applyWorkbenchLanguage(value, document);
        render(true);
      },
      applyScale(scale) {
        workbenchStorage.setItem(fontScaleKey, String(scale));
        applyFontScale(document.documentElement, scale);
      },
    });
  });
  const openFromProjectPicker = (
    id,
    focusSelector = "#project-search-trigger",
  ) => {
    const owner = project;
    if (graphqlDrafts.hasProject(owner)) throw Error(unappliedGraphQL);
    if (debugExampleDrafts.pending(owner.requests))
      throw Error("请先修正或撤回无效的响应示例正文，再切换或重新加载项目");
    const responseDraftNotice = designResponseSettingsDrafts.notice(owner);
    if (responseDraftNotice) throw Error(responseDraftNotice);
    const opening = projectOpenRequestSequence,
      version = editVersion;
    const pendingProtocol =
      (socketioWorkbenchState?.draftDirty &&
        socketioWorkbenchProject === owner.id) ||
      (grpcWorkbenchState?.draftDirty && grpcWorkbenchProject === owner.id);
    if (
      id === owner.id ||
      !dirty ||
      pendingProtocol ||
      owner.settings?.nativeInheritance
    )
      return openProject(id, { fromPicker: true });
    const dialog = $("#project-switch-confirmation");
    if (dialog.open || $("#dialog").open || busy || saving) return;
    const isCurrent = () =>
      dialog.open && editVersion === version && !busy && !saving;
    confirmDirtyProjectSwitch(dialog, {
      restoreFocus(switched) {
        if (switched) {
          const heading = $("#api-welcome-title");
          if (heading) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
          }
        } else $(focusSelector)?.focus({ preventScroll: true });
      },
      async run(decision, readTarget) {
        if (
          !isCurrent() ||
          project !== owner ||
          projectOpenRequestSequence !== opening ||
          !dirty
        )
          throw Error("项目或草稿已变化，请重新选择目标项目");
        if (decision === "discard") {
          // A different project cannot reconcile an uncertain save on this owner.
          nativeRequestLifecycle.assertCanSave(owner.id);
          projectImports.assertCanSave(owner.id);
          return readTarget((targetSignal) =>
            openProject(id, {
              fromPicker: true,
              targetSignal,
              pickerGuard: () => isCurrent() && project === owner && dirty,
            }),
          );
        }
        const receipt = await save();
        if (
          !receipt ||
          receipt.owner !== owner ||
          receipt.version !== version ||
          projectOpenRequestSequence !== opening ||
          project !== receipt.applied ||
          dirty ||
          !isCurrent()
        )
          throw Error("保存未应用到当前草稿，未切换项目");
        return readTarget((targetSignal) =>
          openProject(id, {
            fromPicker: true,
            targetSignal,
            pickerGuard: () =>
              isCurrent() && project === receipt.applied && !dirty,
          }),
        );
      },
    });
  };
  on("#project-select", "change", (_, element) => {
    if (!element.isConnected) return;
    const target = element.value;
    // Keep the control showing the actual owner until openProject adopts a receipt.
    element.value = project.id;
    return openFromProjectPicker(target, "#project-select");
  });
  const switcherOwner = project;
  bindProjectSwitcher($(".project-group"), {
    projects,
    current: switcherOwner?.id,
    allowed: () =>
      project === switcherOwner && !busy && !saving && !$("#dialog").open,
    open: openFromProjectPicker,
    notify: toast,
  });
  const environmentOwner = project;
  on("#env", "change", (_, element) => {
    if (
      !element.isConnected ||
      project !== environmentOwner ||
      !environmentOwner.environments.some(({ id }) => id === element.value)
    )
      return;
    project.currentEnvironmentId = element.value;
    mark();
  });
  on("#search", "input", (_, e) => {
    search = e.value;
    $("#tree").innerHTML = tree();
    bindTree();
  });
  bindTree();
  bindApiCreateMenu($(".tree-create"), $("#add-request"), $("#tab-add"));
  const creationFolder = (button) => button.closest("#api-create-menu")?.dataset.folder || "";
  on("[data-tree-protocol]", "click", (_, button) => {
    const type = button.dataset.treeProtocol;
    if (!["sse", "websocket", "tcp", "socketio"].includes(type)) return;
    selectExtraTab(makeExtraTab(type, undefined, { folder: creationFolder(button) }));
    $("[data-wire-field='address'], #socketio-url")?.focus();
  });
  on("[data-tree-import]", "click", async (_, button) => {
    const action = button.dataset.treeImport;
    const folder = creationFolder(button);
    if (action === "file") {
      collect();
      page = "settings";
      settingsSection = "settings-import";
      render();
      $("#manual-import-title")?.focus({ preventScroll: true });
      return;
    }
    try {
      collect();
      const owner = project;
      const intent = projectOpenRequestSequence;
      const revision = modalRevision;
      if (action === "curl") {
        modal(
          "从 cURL 导入接口",
          '<div class="curl-import-editor"><pre aria-hidden="true" id="curl-import-lines">1</pre><textarea id="curl-import-text" aria-label="cURL 命令" placeholder="粘贴 cURL 命令" spellcheck="false" wrap="off"></textarea></div>',
          () => {
            const editor = $("#curl-import-text");
            const document = editor.value.trim();
            if (!/^curl\s/.test(document))
              throw Error("请粘贴有效的 cURL 命令");
            return openCurlDraft(
              document,
              () =>
                $("#dialog").open &&
                editor.isConnected &&
                projectOpenRequestSequence === intent &&
                editor.value.trim() === document,
                undefined,
                folder,
            );
          },
          "导入",
          () => $("#add-request")?.focus({ preventScroll: true }),
          importFeedback,
        );
        const editor = $("#curl-import-text");
        const lines = $("#curl-import-lines");
        editor.addEventListener("input", () => {
          lines.textContent = editor.value
            .split("\n")
            .map((_, index) => index + 1)
            .join("\n");
          lines.scrollTop = editor.scrollTop;
        });
        editor.addEventListener("scroll", () => {
          lines.scrollTop = editor.scrollTop;
        });
        editor.focus();
        return;
      }
      const version = editVersion;
      const ownsClipboard = () =>
        (page === "apis" || visibleExtraTab()) &&
        project.id === owner.id &&
        projectOpenRequestSequence === intent &&
        modalRevision === revision;
      let document;
      try {
        document = await readClipboardText();
      } catch {
        if (!ownsClipboard()) return;
        const selector = folder
          ? '[data-folder-create="' + CSS.escape(folder) + '"]'
          : "#add-request";
        return openDirectoryPastePrompt(owner, folder, () => {
          if (project === owner) $(selector)?.focus({ preventScroll: true });
        });
      }
      if (!ownsClipboard() || editVersion !== version) return;
      if (folder || isDirectoryClipboard(document)) {
        if (!isDirectoryClipboard(document)) throw Error("剪贴板中暂无目录信息");
        await pasteDirectoryInto(owner, folder, document);
        const selector = folder
          ? '[data-folder-create="' + CSS.escape(folder) + '"]'
          : "#add-request";
        if (project === owner && window.document.activeElement === window.document.body)
          $(selector)?.focus({ preventScroll: true });
        return;
      }
      if (!document?.trim()) throw Error("剪贴板中暂无任何内容");
      if (/^curl\s/.test(document.trimStart()))
        return await openCurlDraft(document.trim(), ownsClipboard, undefined, folder);
      await submitProjectImport({
        importMode: "interfaces",
        openImported: true,
        readDocument: () => document,
        inputChanged: () => !ownsClipboard(),
      });
    } catch (error) {
      importFeedback(error.message);
    }
  });
  const manualImport = $(".settings-import-page .local-project-import");
  if (manualImport) {
    const owner = project;
    const panel = $(".settings-import-page");
    const apply = $("#manual-import-submit");
    bindLocalProjectImport(manualImport);
    const previewApipost = bindDefinitionFileReview(manualImport);
    const importMode = manualImport.querySelector("#import-mode");
    const updateAction = () => {
      apply.textContent = uiText(importMode.value === "apipost-file" ? "预览 Apipost" : "导入");
    };
    manualImport.addEventListener("change", updateAction);
    updateAction();
    apply.addEventListener("click", async () => {
      if (importMode.value === "apipost-file") {
        if (!manualImport.querySelector("#import-file").files.length)
          return toast("请先选择导入文件");
        return previewApipost();
      }
      apply.disabled = true;
      const revision = modalRevision;
      const intent = projectOpenRequestSequence;
      const ownsPage = () =>
        project.id === owner.id &&
        page === "settings" &&
        settingsSection === "settings-import" &&
        projectOpenRequestSequence === intent &&
        modalRevision === revision &&
        !$("#dialog").open;
      try {
        const pick = (selector) => manualImport.querySelector(selector);
        const directory = pick("#import-mode").value === "apipost-directory";
        if (
          !pick(directory ? "#import-directory" : "#import-file").files.length
        )
          throw Error(directory ? "请先选择项目目录" : "请先选择导入文件");
        await submitImportForm(
          pick,
          () => ownsPage() && manualImport.isConnected,
          async () => {
            try {
              await save();
            } finally {
              if (ownsPage() && !panel.isConnected)
                $(".settings-import-page")?.replaceWith(panel);
            }
          },
        );
      } catch (error) {
        importFeedback(error.message);
      } finally {
        if (apply.isConnected) apply.disabled = false;
      }
    });
  }
  on("#new-graphql-request", "click", (event, button) => {
    addHTTPDraft(true, creationFolder(button));
    if (event.detail === 0) $("#graphql-query")?.focus({ preventScroll: true });
  });
  on("#url", "paste", (event, input) => {
    const document = event.clipboardData?.getData("text")?.trim();
    const target = request();
    if (
      !document ||
      !/^curl\s/.test(document) ||
      !target ||
      target.graphqlEditorVersion === 1
    )
      return;
    event.preventDefault();
    return openCurlDraft(
      document,
      () => input.isConnected && target === request(),
      target,
    );
  });
  on("#new-grpc-request", "click", (_, button) => openNewGrpcDialog(creationFolder(button)));
  on("#new-tree-document", "click", (_, button) =>
    openMarkdownDraft(undefined, undefined, creationFolder(button)),
  );
  on("#new-folder", "click", (_, button) => {
    selectExtraTab(makeExtraTab("folder", undefined, { folder: creationFolder(button) }));
    $("[data-wire-field='name']")?.select();
  });
  const documentShareRoot = $(".document-shares");
  if (documentShareRoot) documentSharesWorkspace.mount(documentShareRoot, project);
  on("#preview-docs,#back-to-document-shares", "click", (_, button) => {
    documentPreview = button.id === "preview-docs";
    render();
    $(documentPreview ? "#project-docs-preview-heading" : "#preview-docs")?.focus({ preventScroll: true });
  });
  on("[data-open-preview-document]", "click", (_, button) => openWorkspaceDocument(button.dataset.openPreviewDocument));
  const topProjectOwner = project;
  bindProjectTopMenu(
    $("#new-project"),
    $("#project-top-menu"),
    () =>
      project === topProjectOwner &&
      !busy &&
      !saving &&
      !$("#dialog").open &&
      !$("#project-switch-confirmation")?.open,
  );
  on("#project-menu-create", "click", (_, button) => {
    if (!button.isConnected || $("#dialog").open || busy || saving) return;
    if (project && debugExampleDrafts.pending(project.requests))
      throw Error("请先修正或撤回无效的响应示例正文，再新建项目");
    const owner = project,
      view = page,
      requestId = current,
      documentId = activeDocumentId,
      version = editVersion,
      opening = projectOpenRequestSequence;
    let registry = projects,
      closeSettlement;
    modal(
      "新建项目",
      projectCreateForm(),
      () => {},
      "确定",
      () => {
        closeSettlement?.();
        if (project === owner)
          $("#new-project")?.focus({ preventScroll: true });
      },
    );
    const dialog = $("#dialog"),
      revision = modalRevision;
    const form = $(".project-create-form");
    const currentForm = () =>
      dialog.open && modalRevision === revision && form.isConnected;
    const workspaceOwner = () =>
      project === owner &&
      registry === projects &&
      version === editVersion &&
      view === page &&
      requestId === current &&
      documentId === activeDocumentId &&
      !busy &&
      !saving;
    closeSettlement = bindProjectCreationForm(dialog, {
      flow: projectCreationFlow,
      currentForm,
      currentOwner: () =>
        workspaceOwner() && opening === projectOpenRequestSequence,
      oldIds: () => new Set(projects.map(({ id }) => id)),
      create: (input) =>
        api("/projects", "POST", input, { expectedStatus: 201 }),
      readRegistry: () => api("/projects"),
      adopt: (id, list, owns) =>
        openProject(id, {
          creationSelection: {
            registry: list,
            current: () => owns() && workspaceOwner(),
          },
        }),
      publishRegistry(list) {
        registry = projects = list;
        render();
      },
    });
    const picker = $("#pick-directory"),
      field = $("#new-directory");
    picker.onclick = async () => {
      if (
        !currentForm() ||
        !workspaceOwner() ||
        picker.disabled ||
        projectCreationFlow.current
      )
        return;
      if (!window.desktop?.chooseDirectory) {
        toast("浏览器模式请直接填写绝对路径；桌面版支持选择文件夹");
        return;
      }
      const before = field.value;
      const stillOwns = () =>
        project === owner &&
        modalRevision === revision &&
        $("#dialog").open &&
        picker.isConnected &&
        field.isConnected &&
        !projectCreationFlow.current;
      picker.disabled = true;
      try {
        const directory = await window.desktop.chooseDirectory();
        if (
          stillOwns() &&
          field.value === before &&
          typeof directory === "string" &&
          directory
        )
          field.value = directory;
      } catch (error) {
        if (stillOwns()) toast(error.message);
      } finally {
        if (stillOwns()) picker.disabled = false;
      }
    };
  });
  on("#new-request", "click", (_, button) => addHTTPDraft(false, creationFolder(button)));
  on("#welcome-add", "click", () => {
    addRequest();
    $("#request-name")?.focus({ preventScroll: true });
  });
  on("#save,#save-project", "click", save);
  const pathProject = project;
  const pathRequest = request();
  const pathMode = mode;
  const inPathDesign = pathMode === "design";
  const ownsPathURL = (element) =>
    element.isConnected &&
    page === "apis" &&
    mode === pathMode &&
    (inPathDesign || pathMode === "debug") &&
    !workspaceDocument() &&
    project === pathProject &&
    request() === pathRequest &&
    usesDesignPathDraft(project, pathRequest);
  const updatePathFromURL = (element) => {
    if (!ownsPathURL(element) || !designPathDrafts.sync(project, pathRequest))
      return;
    const tab = $(
      inPathDesign ? "#design-tab-path" : '.param-tabs [data-param="path"]',
    );
    tab.textContent = designPathTabLabel(pathRequest, { debug: !inPathDesign });
    if ((inPathDesign ? designParameter : param) !== "path") return;
    const surface = $(
      inPathDesign ? "#design-parameter-panel" : ".request-panel",
    );
    surface.innerHTML = paramPanel(pathRequest, "path", inPathDesign);
    for (const [selector, event, fn] of pathBindings)
      on(selector, event, fn, surface);
  };
  const expireOwnedLiteralURL = (element) => {
    if (
      element.isConnected &&
      project === pathProject &&
      request() === pathRequest &&
      page === "apis" &&
      !workspaceDocument() &&
      expireLiteralURLQueryRows(project, pathRequest)
    )
      toast("请求地址已替换，原来未启用的 URL 查询项不再保留。");
  };
  let composingPathURL = false;
  on("#url", "compositionstart", (_, element) => {
    if (ownsPathURL(element)) composingPathURL = true;
  });
  on("#url", "compositionend", (_, element) => {
    if (!ownsPathURL(element)) {
      expireOwnedLiteralURL(element);
      return;
    }
    composingPathURL = false;
    if (pathRequest.url !== element.value) {
      pathRequest.url = element.value;
      mark();
    }
    updatePathFromURL(element);
    expireOwnedLiteralURL(element);
  });
  on(
    "#request-name,#url,#body-code,#description",
    "input",
    (event, element) => {
      if (
        element.id === "url" &&
        (!element.isConnected ||
          project !== pathProject ||
          request() !== pathRequest)
      )
        return;
      if (designResponseSettingsDrafts.get(request())) {
        const field = {
          "request-name": "name",
          url: "url",
          "body-code": "body",
          description: "description",
        }[element.id];
        request()[field] = element.value;
      } else collect();
      mark();
      if (element.id === "url" && !event.isComposing && !composingPathURL) {
        updatePathFromURL(element);
        expireOwnedLiteralURL(element);
      }
      if (element.id === "request-name") {
        const id = CSS.escape(current);
        document
          .querySelectorAll('[data-tab-name="' + id + '"]')
          .forEach((label) => {
            label.textContent = request().name;
          });
        document
          .querySelector('[data-close-tab="' + id + '"]')
          ?.setAttribute("aria-label", "关闭 " + request().name);
        if ($("#tree")) {
          $("#tree").innerHTML = tree();
          bindTree();
        }
      }
    },
  );
  const urlQueryRegion = $(".debug-literal-query-origin");
  if (urlQueryRegion) {
    const urlField = $("#url");
    const refreshURLQuery = bindDebugURLQuery(urlQueryRegion, {
      project: pathProject,
      request: pathRequest,
      urlField,
      owns: () =>
        urlQueryRegion.isConnected &&
        urlField.isConnected &&
        project === pathProject &&
        request() === pathRequest &&
        page === "apis" &&
        mode === "debug" &&
        param === "query" &&
        !workspaceDocument(),
      esc,
      changed: mark,
      reject: toast,
    });
    on("#url", "input", (event) => {
      if (!event.isComposing && !composingPathURL) refreshURLQuery();
    });
    on("#url", "compositionend", refreshURLQuery);
  }
  on("#method", "change", (_, element) => {
    if (designResponseSettingsDrafts.get(request())) {
      element.value = request().method;
      throw Error(designResponseSettingsDrafts.notice(project));
    }
    collect();
    mark();
    render();
  });
  const editResponseSchema = (index = -1, media = "application/json") => {
    collect();
    const responses = structuredClone(request().responses || []),
      definition = responses[index] || {},
      schema = definition.content?.[media]?.schema ?? {
        type: "object",
        properties: {},
      };
    let readSchema;
    modal(
      "编辑响应定义",
      '<div class="response-schema-meta"><label>状态<input id="schema-response-status" value="' +
        esc(
          definition.status ||
            (responses.some((item) => String(item.status) === "200")
              ? ""
              : "200"),
        ) +
        '" placeholder="201 / 4XX / default"></label><label>Content-Type<input id="schema-response-media" value="' +
        esc(media) +
        '"></label><label>说明<input id="schema-response-description" value="' +
        esc(definition.description || "") +
        uiHTML('"></label></div><p class="muted">更换 Content-Type 会添加新类型。已有类型请切换后直接编辑，原有类型及示例不会被覆盖。</p><div id="schema-editor">') +
        schemaEditor(schema) +
        "</div>",
      () => {
        Object.assign(
          request(),
          editRequestResponseDefinition({ ...request(), responses }, index, {
            status: $("#schema-response-status").value,
            description: $("#schema-response-description").value,
            mediaType: $("#schema-response-media").value,
            sourceMediaType: media,
            schema: readSchema(),
          }),
        );
        const r = request();
        const edited = index < 0 ? r.responses.at(-1) : r.responses[index];
        designResponseSelections.set(designResponseKey(r), {
          status: String(edited.status),
          media: $("#schema-response-media").value.trim(),
        });
        mark();
        render();
      },
    );
    readSchema = bindSchemaEditor($("#schema-editor"), schema);
  };
  const selectDesignResponse = (index, media, focus) => {
    const r = request();
    const before = r.responses?.[index];
    const status = before ? String(before.status) : undefined;
    const top = $(".http-design-canvas").scrollTop;
    collect();
    const key = designResponseKey(r);
    const current = designResponseSelections.get(key);
    const selection = responseSelection(r.responses, { status, media });
    designResponseSelections.set(key, {
      view: current?.view,
      bodyView: current?.bodyView,
      status: selection.definition
        ? String(selection.definition.status)
        : undefined,
      media: selection.media,
    });
    render();
    $(".http-design-canvas").scrollTop = top;
    $(
      focus === "media"
        ? "#design-response-media"
        : "#design-response-" + selection.index,
    )?.focus();
  };
  on("[data-design-response]", "click", (_, e) =>
    selectDesignResponse(Number(e.dataset.designResponse), undefined, "tab"),
  );
  on("[data-design-response]", "keydown", (event, e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const size = request().responses.length;
    const index = Number(e.dataset.designResponse);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? size - 1
          : (index + (event.key === "ArrowRight" ? 1 : size - 1)) % size;
    selectDesignResponse(next, undefined, "tab");
  });
  on("#design-response-media", "change", (_, e) => {
    const r = request();
    const previous = responseSelection(
      r.responses,
      designResponseSelections.get(designResponseKey(r)),
    );
    try {
      selectDesignResponse(previous.index, e.value, "media");
    } catch (error) {
      e.value = previous.media;
      throw error;
    }
  });
  on("[data-response-view]", "click", (_, e) => {
    const r = request();
    collect();
    const key = designResponseKey(r);
    const top = $(".http-design-canvas").scrollTop;
    designResponseSelections.set(key, {
      ...designResponseSelections.get(key),
      view: e.dataset.responseView,
    });
    render();
    $(".http-design-canvas").scrollTop = top;
    $("#design-response-view-" + e.dataset.responseView)?.focus();
  });
  on("[data-response-body-view]", "click", (_, e) => {
    const r = request();
    collect();
    const key = designResponseKey(r);
    const top = $(".http-design-canvas").scrollTop;
    designResponseSelections.set(key, {
      ...designResponseSelections.get(key),
      bodyView: e.dataset.responseBodyView,
    });
    render();
    $(".http-design-canvas").scrollTop = top;
    $("#design-body-view-" + e.dataset.responseBodyView)?.focus();
  });
  const rootSelector = "[data-design-response-root]";
  const rootState = (root) => {
    const r = request();
    const raw = $("#response-definitions");
    let rawDraft;
    try {
      rawDraft = JSON.parse(raw.value);
    } catch {
      throw Error("响应定义必须是有效JSON数组");
    }
    if (JSON.stringify(rawDraft) !== JSON.stringify(r.responses))
      throw Error(
        "响应定义 JSON 有未应用的修改，请先保存或切换响应后再编辑根节点",
      );
    collect();
    const selection = designResponseSelections.get(designResponseKey(r));
    const { definition, index, media } = responseSelection(
      r.responses,
      selection,
    );
    const scope = [index, String(definition?.status), media];
    if (JSON.stringify(scope) !== root.dataset.designResponseRoot)
      throw Error("响应根节点已变化，请重新打开");
    const snapshot = raw.value;
    const owner = project;
    return {
      definition,
      media,
      apply(action, value, focus, deferFocus = false) {
        if (
          project !== owner ||
          request() !== r ||
          !root.isConnected ||
          raw.value !== snapshot ||
          r.responses[index] !== definition
        )
          throw Error("响应草稿已变化，请重新打开");
        if (
          action === "type" &&
          value !== definition.content[media].schema.type &&
          scopedResponseExamples(r.examples, definition.status, media).length
        )
          throw Error("此根类型变更可能影响现有示例，请使用响应定义 JSON");
        const next = editDesignResponseRoot(definition, media, action, value);
        if (next === definition) return false;
        r.responses[index] = next;
        if (action === "add")
          collapsedDesignResponseRoots
            .get(r)
            ?.delete(JSON.stringify(scope.slice(1)));
        const top = $(".http-design-canvas").scrollTop;
        mark();
        render();
        $(".http-design-canvas").scrollTop = top;
        if (!deferFocus) $(focus)?.focus({ preventScroll: true });
        return true;
      },
    };
  };
  on("#design-response-root-toggle", "click", (_, button) => {
    const r = request();
    const root = button.closest(rootSelector);
    const [, status, media] = JSON.parse(root.dataset.designResponseRoot);
    const key = JSON.stringify([status, media]);
    const scopes = collapsedDesignResponseRoots.get(r) || new Set();
    const collapse = button.getAttribute("aria-expanded") === "true";
    if (collapse) scopes.add(key);
    else scopes.delete(key);
    collapsedDesignResponseRoots.set(r, scopes);
    button.setAttribute("aria-expanded", String(!collapse));
    $("#design-response-root-children").hidden = collapse;
  });
  let descriptionEdit;
  let originalRootDescription;
  const disableOtherRootEdits = (disabled) => {
    for (const control of document.querySelectorAll(
      "#design-response-root-add,#design-response-root-type",
    ))
      control.disabled = disabled;
  };
  const closeRootDescription = () => {
    const button = $("#design-response-root-description");
    $("#design-response-root-form").hidden = true;
    button.setAttribute("aria-expanded", "false");
    disableOtherRootEdits(false);
    button.focus();
    descriptionEdit = undefined;
  };
  on("#design-response-root-description", "click", (_, button) => {
    if (descriptionEdit) return closeRootDescription();
    descriptionEdit = rootState(button.closest(rootSelector));
    const description = $("#design-response-root-description-value");
    description.value =
      descriptionEdit.definition.content[descriptionEdit.media].schema
        .description ?? "";
    originalRootDescription = description.value;
    $("#design-response-root-form").hidden = false;
    button.setAttribute("aria-expanded", "true");
    disableOtherRootEdits(true);
    description.focus();
  });
  on("#design-response-root-form", "submit", (event) => {
    event.preventDefault();
    const value = $("#design-response-root-description-value").value;
    if (value === originalRootDescription) return closeRootDescription();
    const changed = descriptionEdit?.apply(
      "description",
      value,
      "#design-response-root-description",
    );
    if (!changed) closeRootDescription();
  });
  on("#design-response-root-form", "keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeRootDescription();
  });
  on("#design-response-root-cancel", "click", closeRootDescription);

  const editRootInModal = (button, action) => {
    const owner = project,
      requestOwner = request();
    const root = button.closest(rootSelector);
    const scope = root.dataset.designResponseRoot;
    const edit = rootState(root);
    const schema = edit.definition.content[edit.media].schema;
    const type = action === "type";
    const focus = "#" + button.id;
    modal(
      type ? "编辑根节点类型" : "添加根字段",
      type
        ? responseRootTypeFields(schema)
        : uiHTML('<label for="design-response-root-field">根字段名称</label><input id="design-response-root-field" maxlength="200" autocomplete="off">'),
      () =>
        edit.apply(
          action,
          $(
            type
              ? "#design-response-root-type-value"
              : "#design-response-root-field",
          ).value,
          focus,
          true,
        ),
      "应用到草稿",
      () => {
        if (
          owner === project &&
          requestOwner === request() &&
          $(rootSelector)?.dataset.designResponseRoot === scope
        )
          ($(focus) || $("#design-body-view-schema"))?.focus({
            preventScroll: true,
          });
      },
    );
    if (type) $("#design-response-root-type-value").focus();
  };
  on("#design-response-root-type", "click", (_, button) =>
    editRootInModal(button, "type"),
  );
  on("#design-response-root-add", "click", (_, button) =>
    editRootInModal(button, "add"),
  );
  const openDesignExample = (index) => {
    const r = request();
    collect();
    const selected = responseSelection(
      r.responses,
      designResponseSelections.get(designResponseKey(r)),
    );
    const { definition, media } = selected;
    if (
      !supportsDesignExamples(
        definition,
        media,
        r.openapiExampleBindingsVersion === 1,
      )
    )
      throw Error("当前状态或媒体类型不支持在此编辑示例");
    if (
      index !== undefined &&
      !scopedResponseExamples(r.examples, definition.status, media).some(
        (row) => row.index === index,
      )
    )
      throw Error("示例不属于当前状态或媒体类型");
    editExample(index, { definition, media });
  };
  on("#new-design-example", "click", () => openDesignExample());
  on("[data-edit-design-example]", "click", (_, e) =>
    openDesignExample(Number(e.dataset.editDesignExample)),
  );
  const inlineExamplePane = $(".design-example-pane");
  if (inlineExamplePane) {
    const owner = project;
    const r = request();
    const key = designResponseKey(r);
    const selection = designResponseSelections.get(key);
    const { definition, index, media } = responseSelection(
      r.responses,
      selection,
    );
    const status = String(definition.status);
    const managed = r.openapiExampleBindingsVersion === 1;
    const rows = scopedResponseExamples(r.examples, status, media);
    const target = designExampleTarget(rows, selection?.exampleChoice);
    const form = $("#design-inline-example-form");
    const body = $("#design-inline-example-body");
    const apply = $("#design-inline-example-apply");
    const cancel = $("#design-inline-example-cancel");
    const raw = $("#response-definitions");
    const owns = () => {
      if (
        !inlineExamplePane.isConnected ||
        project !== owner ||
        request() !== r ||
        page !== "apis" ||
        mode !== "design" ||
        workspaceDocument()
      )
        return false;
      const current = designResponseSelections.get(key);
      const selected = responseSelection(r.responses, current);
      return (
        (current?.view || "body") === "body" &&
        current?.bodyView === "examples" &&
        selected.index === index &&
        String(selected.definition?.status) === status &&
        selected.media === media &&
        supportsDesignExamples(selected.definition, media, managed)
      );
    };
    const redraw = (selector) => {
      const top = $(".http-design-canvas").scrollTop;
      render();
      $(".http-design-canvas").scrollTop = top;
      $(selector)?.focus({ preventScroll: true });
    };
    on("#design-inline-example-choice", "change", (_, picker) => {
      if (!owns()) return;
      const next = picker.value;
      try {
        collect();
        const match = rows.find((row) => String(row.index) === next);
        if (
          next !== "new" &&
          (!match || r.examples[match.index] !== match.example)
        )
          throw Error("响应示例已变化，请重新选择。");
        designResponseSelections.set(key, {
          ...selection,
          exampleChoice: next === "new" ? "new" : match.example,
        });
        redraw("#design-inline-example-choice");
      } catch (error) {
        picker.value = target.key;
        throw error;
      }
    });
    if (form) {
      const visible = (target.example?.body ?? "").replace(/\r\n?/g, "\n");
      const ownsBody = () =>
        owns() &&
        (!target.example || r.examples[target.index] === target.example);
      const gutter = $(".design-inline-example-gutter");
      const drawLine = () => {
        // Show the real first visible line, not a fictitious ruler for soft-wrapped text.
        const lines = 1 + Math.floor(body.scrollTop / 20);
        gutter.textContent = String(lines);
      };
      const reflect = () => {
        apply.disabled = cancel.disabled = !designResponseSettingsDrafts.get(r);
      };
      const reset = () => {
        if (!ownsBody()) return;
        if (designResponseSettingsDrafts.clear(r)) editVersion++;
        body.value = visible;
        drawLine();
        reflect();
        body.focus({ preventScroll: true });
      };
      on("#design-inline-example-body", "scroll", drawLine);
      on("#design-inline-example-body", "input", () => {
        if (!ownsBody()) return;
        if (debugExampleDrafts.read(target.example)) {
          body.value = visible;
          debugExampleDrafts.assertReplaceable(target.example);
        }
        const pending = designResponseSettingsDrafts.get(r);
        if (!pending && !unchangedResponseDefinitions(raw.value, r.responses)) {
          reset();
          throw Error(
            "响应定义 JSON 有未应用的修改，请先处理后再编辑示例正文。",
          );
        }
        if (body.value === visible) designResponseSettingsDrafts.clear(r);
        else
          designResponseSettingsDrafts.stage(r, {
            kind: "example",
            body: body.value,
            definition: pending?.definition ?? r.responses[index],
            definitionIndex: index,
            status,
            media,
            example: target.example,
            exampleIndex: target.index,
            raw: pending?.raw ?? raw.value,
            rawCurrent: pending?.rawCurrent,
          });
        editVersion++;
        drawLine();
        reflect();
      });
      on("#design-inline-example-cancel", "click", reset);
      on("#design-inline-example-form", "keydown", (event) => {
        if (event.isComposing) return;
        const pending = designResponseSettingsDrafts.get(r);
        if (
          (event.ctrlKey || event.metaKey) &&
          ["enter", "s"].includes(event.key.toLowerCase())
        ) {
          event.preventDefault();
          event.stopPropagation();
          if (pending) toast(unappliedDesignResponseExample);
        } else if (event.key === "Escape" && pending) {
          event.preventDefault();
          event.stopPropagation();
          reset();
        }
      });
      on("#design-inline-example-form", "submit", (event) => {
        event.preventDefault();
        const draft = designResponseSettingsDrafts.get(r);
        if (!draft || draft.kind !== "example") return;
        if (
          !ownsBody() ||
          draft.definition !== r.responses[index] ||
          draft.example !== target.example ||
          draft.exampleIndex !== target.index ||
          draft.raw !== raw.value ||
          busy ||
          saving
        )
          throw Error("响应示例或 JSON 草稿已变化，请取消后再编辑。");
        debugExampleDrafts.assertReplaceable(target.example);
        const next = prepareDesignExampleBody(
          draft.definition,
          media,
          managed,
          target.example,
          draft.body,
        );
        if (target.example) r.examples[target.index] = next;
        else r.examples.push(next);
        designResponseSettingsDrafts.clear(r);
        designResponseSelections.set(key, {
          ...selection,
          exampleChoice: next,
        });
        mark();
        redraw("#design-inline-example-body");
      });
    }
  }
  const editResponseHeader = (name = null) => {
    const r = request();
    collect();
    const { definition, index } = responseSelection(
      r.responses,
      designResponseSelections.get(designResponseKey(r)),
    );
    if (!definition) throw Error("请先选择响应");
    const header =
      name === null
        ? { schema: { type: "string" } }
        : definition.headers?.[name];
    if (header === undefined) throw Error("响应头已不存在，请重新打开");
    modal(
      name === null ? "新增响应头" : "编辑响应头",
      '<div class="design-response-header-fields">' +
        headerEditorFields(name ?? "", header) +
        "</div>",
      () => {
        if (request() !== r || r.responses[index] !== definition)
          throw Error("响应草稿已变化，请重新打开");
        let next;
        try {
          next = JSON.parse($("#design-header-json").value);
        } catch {
          throw Error("响应头定义必须是有效的 JSON 对象");
        }
        r.responses[index] = editDesignResponseHeader(
          definition,
          name,
          $("#design-header-name").value,
          next,
        );
        mark();
        render();
        $("#design-response-view-headers")?.focus();
      },
    );
  };
  on("#new-response-header", "click", () => editResponseHeader());
  on("[data-response-header]", "click", (_, e) =>
    editResponseHeader(e.dataset.responseHeader),
  );
  const responseHeaderForm = $("#design-response-header-form");
  if (responseHeaderForm) {
    const owner = project;
    const r = request();
    const key = designResponseKey(r);
    const { definition, index } = responseSelection(
      r.responses,
      designResponseSelections.get(key),
    );
    const status = String(definition.status);
    const raw = $("#response-definitions");
    const inputs = Object.fromEntries(
      ["name", "example", "description"].map((field) => [
        field,
        $("#design-new-header-" + field),
      ]),
    );
    const apply = $("#design-new-header-apply");
    const cancel = $("#design-new-header-cancel");
    const ownsHeader = () =>
      responseHeaderForm.isConnected &&
      project === owner &&
      request() === r &&
      page === "apis" &&
      mode === "design" &&
      !workspaceDocument() &&
      String(r.responses[index]?.status) === status &&
      designResponseSelections.get(key)?.view === "headers" &&
      responseSelection(r.responses, designResponseSelections.get(key))
        .index === index;
    const reflect = () => {
      const pending = designResponseSettingsDrafts.get(r);
      apply.disabled = !pending?.name.trim();
      cancel.disabled = !pending;
    };
    const reset = () => {
      if (!ownsHeader()) return;
      if (designResponseSettingsDrafts.clear(r)) editVersion++;
      for (const input of Object.values(inputs)) input.value = "";
      reflect();
      inputs.name.focus({ preventScroll: true });
    };
    on(".design-response-header-composer input", "input", () => {
      if (!ownsHeader()) return;
      const pending = designResponseSettingsDrafts.get(r);
      if (!pending && !unchangedResponseDefinitions(raw.value, r.responses)) {
        reset();
        throw Error("响应定义 JSON 有未应用的修改，请先处理后再新增响应头。");
      }
      const values = Object.fromEntries(
        Object.entries(inputs).map(([field, input]) => [field, input.value]),
      );
      if (values.name.trim() || values.example || values.description)
        designResponseSettingsDrafts.stage(r, {
          ...values,
          kind: "header",
          definition: pending?.definition ?? r.responses[index],
          index,
          status,
          raw: pending?.raw ?? raw.value,
          rawCurrent: pending?.rawCurrent,
        });
      else designResponseSettingsDrafts.clear(r);
      editVersion++;
      reflect();
    });
    const headerKeys = (event) => {
      if (event.isComposing) return;
      if (
        (event.ctrlKey || event.metaKey) &&
        ["enter", "s"].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (designResponseSettingsDrafts.get(r))
          toast(unappliedDesignResponseHeader);
      } else if (
        event.key === "Escape" &&
        designResponseSettingsDrafts.get(r)
      ) {
        event.preventDefault();
        event.stopPropagation();
        reset();
      }
    };
    on(
      ".design-response-header-composer input,#design-response-header-form",
      "keydown",
      headerKeys,
    );
    on("#design-new-header-cancel", "click", reset);
    on("#design-response-header-form", "submit", (event) => {
      event.preventDefault();
      const draft = designResponseSettingsDrafts.get(r);
      if (!draft || draft.kind !== "header" || !draft.name.trim()) return;
      if (
        !ownsHeader() ||
        draft.definition !== r.responses[index] ||
        draft.raw !== raw.value ||
        busy ||
        saving
      )
        throw Error("响应头或 JSON 草稿已变化，请取消后再新增。");
      const update = addDesignResponseStringHeader(draft.definition, draft);
      const top = $(".http-design-canvas").scrollTop;
      r.responses[index] = update;
      designResponseSettingsDrafts.clear(r);
      mark();
      render();
      $(".http-design-canvas").scrollTop = top;
      $("#design-new-header-name")?.focus({ preventScroll: true });
    });
  }
  const responseSettingsForm = $("#design-response-settings-form");
  if (responseSettingsForm) {
    const owner = project;
    const r = request();
    const key = designResponseKey(r);
    const selection = designResponseSelections.get(key);
    const { definition, index } = responseSelection(r.responses, selection);
    const status = String(definition.status);
    const description = String(definition.description ?? "");
    const visibleDescription = description.replace(/\r\n?/g, "\n");
    const raw = $("#response-definitions");
    const statusInput = $("#design-settings-status");
    const descriptionInput = $("#design-settings-description");
    const apply = $("#design-settings-apply");
    const cancel = $("#design-settings-cancel");
    const ownsSettings = () =>
      responseSettingsForm.isConnected &&
      project === owner &&
      request() === r &&
      page === "apis" &&
      mode === "design" &&
      !workspaceDocument() &&
      r.responses[index] === definition &&
      responseSelection(r.responses, designResponseSelections.get(key))
        .index === index;
    const reflect = () => {
      apply.disabled = cancel.disabled = !designResponseSettingsDrafts.get(r);
    };
    const reset = () => {
      if (!ownsSettings()) return;
      if (designResponseSettingsDrafts.clear(r)) editVersion++;
      statusInput.value = status;
      descriptionInput.value = description;
      reflect();
      statusInput.focus({ preventScroll: true });
    };
    on("#design-settings-status,#design-settings-description", "input", () => {
      if (!ownsSettings()) return;
      const pending = designResponseSettingsDrafts.get(r);
      if (!pending && !unchangedResponseDefinitions(raw.value, r.responses)) {
        reset();
        throw Error("响应定义 JSON 有未应用的修改，请先处理后再编辑响应设置。");
      }
      if (
        statusInput.value === status &&
        descriptionInput.value === visibleDescription
      )
        designResponseSettingsDrafts.clear(r);
      else
        designResponseSettingsDrafts.stage(r, {
          kind: "settings",
          definition,
          index,
          status,
          value: statusInput.value,
          description:
            descriptionInput.value === visibleDescription
              ? description
              : descriptionInput.value,
          raw: pending?.raw ?? raw.value,
          rawCurrent: pending?.rawCurrent,
        });
      editVersion++;
      reflect();
    });
    on("#design-settings-cancel", "click", reset);
    on("#design-response-settings-form", "keydown", (event) => {
      if (event.isComposing) return;
      if (
        (event.ctrlKey || event.metaKey) &&
        ["enter", "s"].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (designResponseSettingsDrafts.get(r))
          toast(unappliedDesignResponseSettings);
      } else if (
        event.key === "Escape" &&
        designResponseSettingsDrafts.get(r)
      ) {
        event.preventDefault();
        event.stopPropagation();
        reset();
      }
    });
    on("#design-response-settings-form", "submit", (event) => {
      event.preventDefault();
      const draft = designResponseSettingsDrafts.get(r);
      if (!draft) return;
      if (
        !ownsSettings() ||
        draft.definition !== definition ||
        draft.raw !== raw.value ||
        busy ||
        saving
      )
        throw Error("响应设置或 JSON 草稿已变化，请取消后再编辑。");
      const update = editRequestResponseSettings(r, index, {
        status: draft.value,
        description: draft.description,
      });
      const top = $(".http-design-canvas").scrollTop;
      Object.assign(r, update);
      designResponseSettingsDrafts.clear(r);
      designResponseSelections.set(key, {
        ...selection,
        status: String(r.responses[index].status),
      });
      mark();
      render();
      $(".http-design-canvas").scrollTop = top;
      $("#design-settings-status")?.focus({ preventScroll: true });
    });
  }
  on("#new-response-schema", "click", () => editResponseSchema());
  on("[data-response-schema]", "click", (_, element) =>
    editResponseSchema(...JSON.parse(element.dataset.responseSchema)),
  );
  on("#visual-schema", "click", () => {
    collect();
    const schema = request().schema;
    let readSchema;
    modal(
      "编辑请求结构",
      '<div id="schema-editor">' + schemaEditor(schema) + "</div>",
      () => {
        request().schema = readSchema();
        mark();
        render();
      },
    );
    readSchema = bindSchemaEditor($("#schema-editor"), schema);
  });
  on("#folder", "input", (_, e) => {
    request().folder = e.value;
    mark();
  });
  on("#timeout", "change", (_, e) => {
    request().timeout = Number(e.value);
    mark();
  });
  on("#request-proxy", "input", (_, element) => {
    request().proxy = element.value;
    mark();
  });
  on("[data-tls]", "input", (_, element) => {
    request().tls ??= {};
    request().tls[element.dataset.tls] = element.value;
    mark();
  });
  on("#http-version", "change", (_, element) => {
    request().httpVersion = element.value;
    mark();
  });
  on("#response-definitions", "input", (_, raw) => {
    const pending = designResponseSettingsDrafts.get(request());
    if (pending) pending.rawCurrent = raw.value;
    mark();
  });
  const description = $("#description");
  const descriptionPreview = $("#design-description-preview");
  const descriptionDetails = $("#design-description");
  const descriptionSync = $("#design-description-sync");
  let descriptionScroll;
  if (
    description &&
    descriptionPreview &&
    descriptionDetails &&
    descriptionSync
  ) {
    const target = request();
    const owner = project;
    const view = designDescriptionScroll.get(target) || {
      linked: true,
      editorTop: 0,
      previewTop: 0,
    };
    designDescriptionScroll.set(target, view);
    const active = () =>
      descriptionDetails.isConnected &&
      descriptionDetails.open &&
      page === "apis" &&
      mode === "design" &&
      project === owner &&
      request() === target &&
      !workspaceDocument();
    const remember = () => {
      if (!descriptionDetails.isConnected || !descriptionDetails.open) return;
      view.editorTop = description.scrollTop;
      view.previewTop = descriptionPreview.scrollTop;
    };
    descriptionScroll = bindWorkspaceDocumentScroll(
      description,
      descriptionPreview,
      {
        active,
        enabled: () => view.linked,
      },
    );
    rememberDesignDescriptionScroll = remember;
    const restore = () => {
      if (!active()) return;
      descriptionScroll.restore(view);
      if (view.linked) descriptionScroll.refreshPreview();
    };
    restore();
    descriptionDetails.addEventListener("toggle", restore);
    on("#design-description-sync", "change", (_, checkbox) => {
      if (!active() || checkbox !== descriptionSync) return;
      view.linked = checkbox.checked;
      if (view.linked) descriptionScroll.refreshPreview();
      remember();
    });
    on("#design-description-top", "click", () => {
      if (!active()) return;
      descriptionScroll.top();
      remember();
    });
  }
  on("#design-description > summary", "click", (_, el) => {
    const r = request();
    const willOpen = !el.parentElement.open;
    openDesignDescriptions.set(r, willOpen);
    if (!willOpen) rememberDesignDescriptionScroll?.();
    if (willOpen)
      $("#design-description-preview").innerHTML = renderMarkdown(
        r.description,
      );
  });
  const applyDesignMarkdown = (action) => {
    const input = $("#description");
    if (!input || !$("#design-description").open) return;
    const edit = markdownEdit(
      action,
      input.value,
      input.selectionStart,
      input.selectionEnd,
    );
    if (!edit || !insertTextareaText(input, edit)) return;
    input.setSelectionRange(edit.anchor, edit.anchor + edit.length);
  };
  on("[data-design-markdown]", "click", (_, el) => {
    applyDesignMarkdown(el.dataset.designMarkdown);
  });
  on("#description", "keydown", (event) => {
    if (
      event.isComposing ||
      event.altKey ||
      event.shiftKey ||
      !(event.ctrlKey || event.metaKey)
    )
      return;
    const action = { b: "bold", i: "italic" }[event.key.toLowerCase()];
    if (typeof action !== "string") return;
    event.preventDefault();
    applyDesignMarkdown(action);
  });
  on("#description", "input", (_, el) => {
    $("#design-description-preview").innerHTML = renderMarkdown(el.value);
    $("#design-description-count").textContent = documentCounts(el.value);
    descriptionScroll?.refreshPreview();
  });
  on("#request-design-preview", "click", () => {
    collect();
    const r = request();
    modal(
      "接口预览",
      `<article class="design-preview"><h2>${esc(r.name)}</h2><p><code>${esc(r.method)} ${esc(r.url)}</code></p><div class="markdown-content">${renderMarkdown(r.description || "暂无详细说明")}</div>${requestDocumentationHTML(r, 4)}</article>`,
      () => {},
      "返回设计",
    );
  });
  on("#share-api", "click", () => {
    collect();
    const currentRequest = request();
    if (!unlistedWorkspaceDrafts.has(currentRequest)) {
      const kind = currentRequest.graphqlEditorVersion === 1 ? "graphql" : "http";
      documentSharesWorkspace.edit("#share-api", null, {
        kind, ref: kind + ":" + currentRequest.id, name: currentRequest.name,
      });
      return;
    }
    modal(
      "分享当前接口",
      uiHTML("<p>生成单接口离线HTML文件。请检查参数和示例中的密钥/业务数据后再分享。</p>") +
        attributeChooser(project),
      () => {
        download(
          currentRequest.name + ".html",
          exportDocumentation(
            { ...project, documents: [], requests: [currentRequest] },
            "html",
            { attributeKeys: selectedSharedAttributes() },
          ),
          "text/html",
        );
      },
      "生成离线文档",
    );
  });
  async function saveDictionaryEntries(entries) {
    const previous = structuredClone(project.parameterDictionary || []);
    project.parameterDictionary = entries;
    mark();
    try {
      return await save();
    } catch (error) {
      rollbackProjectSave(error, () => {
        project.parameterDictionary = previous;
      });
      throw error;
    }
  }
  function removeSavedCaptures(projectId, captures) {
    const current = temporaryParameters.get(projectId) || [];
    temporaryParameters.set(projectId, current.filter((entry) => !captures.includes(entry)));
    if (project.id === projectId) render();
  }
  function editParameterEntry(id, initial) {
    const owner = project,
      version = editVersion;
    const existing = (owner.parameterDictionary || []).find(
      (item) => item.id === id,
    );
    if (id && !existing) throw Error("字典参数已不存在");
    const entry = existing ||
      initial || { key: "", type: "string", description: "", note: "" };
    let readEntry;
    modal(
      existing ? "编辑字典参数" : "新建字典参数",
      dictionaryEntryEditor(entry),
      async () => {
        if (project !== owner || editVersion !== version)
          throw Error("项目或字典草稿已变化，请重新打开编辑器");
        const fields = readEntry();
        if (
          !fields.key ||
          fields.key.length > 200 ||
          ["__proto__", "prototype", "constructor"].includes(fields.key)
        )
          throw Error("参数名无效");
        const value = {
          ...(entry.required !== undefined ? { required: entry.required } : {}),
          ...fields,
          id: entry.id || uid(),
        };
        const entries = owner.parameterDictionary || [];
        const next = id
          ? entries.map((item) => item.id === id ? value : item)
          : [...entries, value];
        const receipt = await saveDictionaryEntries(next);
        if (initial && receipt) removeSavedCaptures(owner.id, [initial]);
      },
    );
    readEntry = bindDictionaryEntryEditor($("#dialog-content .dictionary-entry-editor"), entry);
  }
  on("#builtin-dictionary", "change", (_, element) => {
    project.settings ??= {};
    project.settings.builtinDictionary = element.checked;
    mark();
  });
  on("#new-parameter-entry", "click", () => editParameterEntry());
  on("[data-edit-parameter-entry]", "click", (_, element) =>
    editParameterEntry(element.dataset.editParameterEntry),
  );
  on("[data-delete-parameter-entry]", "click", async (_, element) => {
    if (!confirm("删除字典参数？已应用到接口的参数不变。")) return;
    project.parameterDictionary = project.parameterDictionary.filter(
      (item) => item.id !== element.dataset.deleteParameterEntry,
    );
    mark();
    await save();
  });
  on("[data-save-temporary-parameter]", "click", (_, element) =>
    editParameterEntry(
      undefined,
      (temporaryParameters.get(project.id) || [])[
        Number(element.dataset.saveTemporaryParameter)
      ],
    ),
  );
  on("#save-temporary-dictionary", "click", async () => {
    const owner = project;
    const captures = [...(temporaryParameters.get(owner.id) || [])];
    if (!captures.length) return;
    const entries = owner.parameterDictionary || [];
    const saved = new Set(entries.map(({ key, type }) => key + "\0" + type));
    const fresh = captures.filter(({ key, type }) => !saved.has(key + "\0" + type));
    if (!fresh.length) return removeSavedCaptures(owner.id, captures);
    const receipt = await saveDictionaryEntries([
      ...entries,
      ...fresh.map((entry) => ({ ...entry, id: uid() })),
    ]);
    if (receipt) removeSavedCaptures(owner.id, captures);
  });
  onPair(
    "[data-dictionary-pair], [data-debug-pair-dictionary]",
    "click",
    (_, element) => {
      const composer = element.dataset.debugPairDictionary;
      const [kind, index] = composer
        ? [composer, undefined]
        : element.dataset.dictionaryPair.split(":");
      const compactPair = compactDebugPairCapture(element, index);
      if (compactPair && !compactPair.current()) return;
      if (mode === "design") collect();
      const ownerProject = project;
      const ownerRequest = request();
      const ownerRows = ownerRequest[kind];
      modal(
        "选择字典参数",
        `<select id="parameter-choice">${effectiveParameterDictionary(project)
          .map(
            (entry) =>
              `<option value="${esc(entry.id)}">${esc(entry.key)} · ${esc(entry.type)} · ${esc(entry.note || entry.description)}</option>`,
          )
          .join("")}</select>`,
        () => {
          compactPair?.assertCurrent();
          if (
            composer &&
            (project !== ownerProject ||
              request() !== ownerRequest ||
              ownerRequest[kind] !== ownerRows ||
              !ownsDebugPairComposer(kind, page, mode, param, request()))
          )
            throw Error("参数草稿已变化，请重新打开字典");
          const entry = effectiveParameterDictionary(project).find(
            (item) => item.id === $("#parameter-choice").value,
          );
          if (!entry) throw Error("请先添加字典参数");
          const value = dictionaryValue(entry);
          const row = composer
            ? debugPairFromKey(entry.key)
            : request()[kind][Number(index)];
          if (!row) throw Error("字典参数必须包含名称");
          if (composer && compactPair)
            row.enabled = readCompactDebugNext(element);
          Object.assign(row, {
            key: entry.key,
            value:
              typeof value === "object" ? JSON.stringify(value) : String(value),
            description: entry.description,
            required: entry.required === true,
            schema: {
              type: entry.type,
              ...(entry.enum ? { enum: entry.enum } : {}),
            },
          });
          delete row.schemaDefined;
          if (composer) ownerRows.push(row);
          mark();
          render();
        },
      );
    },
  );
  on("#import-parameter-dictionary", "click", () => {
    const context = previewDraftOwner();
    modal(
      "导入参数字典",
      '<select id="dictionary-format"><option value="kv">key-value</option><option value="json">JSON</option><option value="mysql">MySQL CREATE TABLE</option></select><textarea id="dictionary-source" placeholder="name: 姓名"></textarea>',
      async () => {
        context.assertCurrent();
        const format = $("#dictionary-format").value,
          source = $("#dictionary-source").value;
        const preview = await api(
          "/projects/" + context.owner.id + "/dictionary-preview",
          "POST",
          { format, source },
        );
        context.assertCurrent();
        if (
          $("#dictionary-format").value !== format ||
          $("#dictionary-source").value !== source
        )
          throw Error("导入内容已变化，请重新预览");
        if (
          !Array.isArray(preview) ||
          preview.some(
            (item) =>
              !item?.entry ||
              typeof item.entry.key !== "string" ||
              typeof item.entry.type !== "string",
          )
        )
          throw Error("字典预览结果无效，未写入任何内容");
        modal(
          "确认字典导入",
          uiHTML("<p>同名同类型的已有项默认不选；源内重复项取信息更完整者。</p>") +
            preview
              .map(
                (item, index) =>
                  `<label><input data-import-parameter="${index}" type="checkbox" ${item.duplicate ? "" : "checked"}>${esc(item.entry.key)} · ${esc(item.entry.type)} · ${uiText(item.duplicate ? "已有重复" : "新增")}${item.entry.note ? `<br><small class="muted">${esc(item.entry.note)}</small>` : ""}</label>`,
              )
              .join(""),
          async () => {
            context.assertCurrent();
            const selected = Array.from(
              document.querySelectorAll("[data-import-parameter]:checked"),
              (input) => preview[Number(input.dataset.importParameter)]?.entry,
            );
            if (selected.some((item) => !item))
              throw Error("导入选择无效，请重新预览");
            const previous = context.owner.parameterDictionary;
            context.owner.parameterDictionary = [
              ...(previous || []),
              ...structuredClone(selected),
            ];
            mark();
            try {
              await save();
            } catch (error) {
              rollbackProjectSave(error, () => {
                if (previous === undefined)
                  delete context.owner.parameterDictionary;
                else context.owner.parameterDictionary = previous;
              });
              throw error;
            }
          },
          "导入选中项",
        );
        context.bindDialog();
      },
      "预览",
    );
    context.bindDialog();
  });
  onPair("[data-dynamic-pair]", "click", (_, element) => {
    const [group, index] = element.dataset.dynamicPair.split(":");
    const compactPair = compactDebugPairCapture(element, index);
    if (compactPair && !compactPair.current()) return;
    collect();
    editDynamicValue(group, Number(index), compactPair);
  });
  function editParameterDescription(index) {
    const existing = project.settings?.parameterDescriptions?.[index];
    modal(
      existing ? "编辑参数说明" : "新增参数说明",
      uiHTML`<label>参数名</label><input id="description-library-key" maxlength="200" value="${esc(existing?.key || "")}"><label>说明</label><textarea id="description-library-text" maxlength="8000">${esc(existing?.description || "")}</textarea><p class="muted">保存后可在参数定义中明确选择使用，不会自动覆盖现有参数。</p>`,
      async () => {
        const rows = structuredClone(
          project.settings?.parameterDescriptions || [],
        );
        const entry = {
          ...existing,
          key: $("#description-library-key").value,
          description: $("#description-library-text").value,
        };
        if (index === undefined) rows.push(entry);
        else rows[index] = entry;
        validateParameterDescriptions(rows);
        project.settings ??= {};
        const previous = project.settings.parameterDescriptions;
        project.settings.parameterDescriptions = rows;
        mark();
        try {
          await save();
        } catch (error) {
          rollbackProjectSave(error, () => {
            project.settings.parameterDescriptions = previous;
          });
          throw error;
        }
      },
    );
  }
  on("#new-parameter-description", "click", () => editParameterDescription());
  on("[data-edit-parameter-description]", "click", (_, element) =>
    editParameterDescription(Number(element.dataset.editParameterDescription)),
  );
  on("[data-delete-parameter-description]", "click", async (_, element) => {
    if (!confirm("删除此参数说明？已经采用的接口说明不会改变。")) return;
    const previous = project.settings.parameterDescriptions;
    project.settings.parameterDescriptions = previous.filter(
      (_, index) =>
        index !== Number(element.dataset.deleteParameterDescription),
    );
    mark();
    try {
      await save();
    } catch (error) {
      rollbackProjectSave(error, () => {
        project.settings.parameterDescriptions = previous;
      });
      throw error;
    }
  });
  onPair("[data-define-pair]", "click", (_, element) => {
    const [kind, index] = element.dataset.definePair.split(":");
    const compactPair = compactDebugPairCapture(element, index);
    if (compactPair && !compactPair.current()) return;
    if (mode === "design") collect();
    const parameter = request()[kind][Number(index)];
    modal(
      "参数定义",
      uiHTML`<label>说明</label><input id="parameter-description" value="${esc(parameter.description || "")}">${project.settings?.parameterDescriptions?.length ? parameterDescriptionChoices(project.settings.parameterDescriptions, parameter.key) : ""}<label><input id="parameter-required" type="checkbox" ${parameter.required ? "checked" : ""}>必填</label><label>JSON Schema</label>${jsonEditor(parameter.schema ?? { type: "string" })}`,
      () => {
        compactPair?.assertCurrent();
        parameter.description = $("#parameter-description").value;
        parameter.required = $("#parameter-required").checked;
        parameter.schema = JSON.parse($("#modal-json").value);
        delete parameter.schemaDefined;
        if (parameter.key && parameter.description) {
          const entry = {
            key: parameter.key,
            type: parameter.schema.type || "string",
            description: parameter.description,
            example:
              kind === "form" ? formTextExample(parameter) : parameter.value,
          };
          const values = temporaryParameters.get(project.id) || [];
          if (
            !values.some(
              (item) => item.key === entry.key && item.type === entry.type,
            ) &&
            !(project.parameterDictionary || []).some(
              (item) => item.key === entry.key && item.type === entry.type,
            )
          ) {
            values.push(entry);
            temporaryParameters.set(project.id, values);
          }
        }
        mark();
        render();
      },
    );
    if ($("#apply-parameter-description"))
      $("#apply-parameter-description").onclick = () => {
        const selected = $("#description-choice").value;
        const entry =
          selected === ""
            ? undefined
            : project.settings.parameterDescriptions[Number(selected)];
        if (!entry) {
          toast("请选择参数说明库条目");
          return;
        }
        $("#parameter-description").value = entry.description;
      };
  });
  on("#request-status", "change", (_, element) => {
    request().statusId = element.value;
    mark();
  });
  on("[data-attribute]", "input", (_, element) => {
    validateAttributeDefinitions(project.settings.attributes);
    const field = project.settings.attributes.find(
      (item) => item.key === element.dataset.attribute,
    );
    const value = attributeInputValue(element, field);
    request().attributes ??= {};
    if (value === undefined) delete request().attributes[field.key];
    else request().attributes[field.key] = value;
    mark();
  });
  on("#new-attribute", "click", () => editAttributeDefinition());
  on("[data-edit-attribute-def]", "click", (_, element) =>
    editAttributeDefinition(Number(element.dataset.editAttributeDef)),
  );
  on("[data-delete-attribute-def]", "click", async (_, element) => {
    if (
      !confirm(
        "删除此属性定义？已有原始值会保留，但不会出现在界面或分享文档中。",
      )
    )
      return;
    project.settings.attributes.splice(
      Number(element.dataset.deleteAttributeDef),
      1,
    );
    mark();
    await save();
  });
  on("#new-function", "click", () => editFunction());
  on("[data-edit-function]", "click", (_, element) =>
    editFunction(Number(element.dataset.editFunction)),
  );
  on("[data-delete-function]", "click", async (_, element) => {
    if (
      !confirm(
        "删除函数后，引用它的请求将无法执行。已保存快照不受影响。继续删除？",
      )
    )
      return;
    const previous = [...(project.settings.functions || [])];
    project.settings.functions.splice(
      Number(element.dataset.deleteFunction),
      1,
    );
    mark();
    try {
      await save();
    } catch (error) {
      rollbackProjectSave(error, () => {
        project.settings.functions = previous;
      });
      throw error;
    }
  });
  on("#new-error-code", "click", () => editErrorCode());
  on("[data-edit-error-code]", "click", (_, element) =>
    editErrorCode(Number(element.dataset.editErrorCode)),
  );
  on("[data-delete-error-code]", "click", async (_, element) => {
    if (!confirm("删除此错误码？当前接口文档会同步移除。")) return;
    project.settings.statusCodes.splice(
      Number(element.dataset.deleteErrorCode),
      1,
    );
    mark();
    await save();
  });
  on("#bulk-error-codes", "click", () => {
    const context = previewDraftOwner();
    const source = (project.settings?.statusCodes || [])
      .map((item) => String(item.code) + ": " + JSON.stringify(item.label))
      .join("\n");
    modal(
      "批量编辑错误码",
      uiHTML('<p>每行 错误码:描述。提交后整体替换字典，未列出的代码会移除。多行说明可使用带引号的 JSON 字符串。</p><textarea id="error-codes-source"></textarea>'),
      async () => {
        context.assertCurrent();
        const input = $("#error-codes-source").value;
        const result = await api(
          "/projects/" + context.owner.id + "/error-codes-preview",
          "POST",
          { source: input },
        );
        context.assertCurrent();
        if ($("#error-codes-source").value !== input)
          throw Error("导入内容已变化，请重新预览");
        if (
          !Array.isArray(result?.codes) ||
          result.codes.some(
            (item) =>
              !item ||
              !["string", "number"].includes(typeof item.code) ||
              typeof item.label !== "string",
          )
        )
          throw Error("错误码预览结果无效，未写入任何内容");
        const previous = project.settings?.statusCodes || [];
        project.settings ??= {};
        project.settings.statusCodes = result.codes.map((item) => ({
          ...item,
          httpHint:
            previous.find((old) => String(old.code) === String(item.code))
              ?.httpHint === true,
        }));
        mark();
        try {
          await save();
        } catch (error) {
          rollbackProjectSave(error, () => {
            project.settings.statusCodes = previous;
          });
          throw error;
        }
      },
    );
    context.bindDialog();
    $("#error-codes-source").value = source;
  });
  on("#mock-builtins", "change", (_, element) => {
    project.settings ??= {};
    project.settings.smartMockBuiltins = element.checked;
    mark();
  });
  on("#mock-seed", "input", (_, element) => {
    project.settings ??= {};
    project.settings.mockSeed = Number(element.value);
    mark();
  });
  on("#new-mock-field", "click", () => editMockField());
  on("[data-edit-mock-field]", "click", (_, element) =>
    editMockField(element.dataset.editMockField),
  );
  on("[data-mock-field-enabled]", "change", (_, element) => {
    project.settings.mockFieldRules.find(
      (rule) => rule.id === element.dataset.mockFieldEnabled,
    ).enabled = element.checked;
    mark();
  });
  on("[data-delete-mock-field]", "click", async (_, element) => {
    if (!confirm("删除这条字段生成规则？已有请求体不会改变。")) return;
    project.settings.mockFieldRules = project.settings.mockFieldRules.filter(
      (rule) => rule.id !== element.dataset.deleteMockField,
    );
    mark();
    await save();
  });
  on("#recursive-folder-scopes", "change", (_, element) => {
    if (
      element.checked &&
      !confirm(
        "开启后，祖先目录的参数、认证和脚本将用于后代接口。请确认这些接口的目标可信；已有计划和用例快照不变。继续？",
      )
    ) {
      element.checked = false;
      return;
    }
    project.settings ??= {};
    project.settings.recursiveFolderScopes = element.checked;
    mark();
  });
  on("#script-url-mode", "change", (_, element) => {
    if (stalePre()) return;
    const previous = request().scriptURLMode || "string";
    if (element.value === "sdk" && request().before?.some(isHTTPPreWait)) {
      element.value = previous;
      throw Error("请先删除前置等待，再切换 SDK URL 模式");
    }
    if (!confirm(scriptURLModeNotice + " 确认切换？")) {
      element.value = previous;
      return;
    }
    if (stalePre()) return;
    if (element.value === "sdk") request().scriptURLMode = "sdk";
    else delete request().scriptURLMode;
    delete request().scriptURLRuntime;
    mark();
  });
  on("#script-dialect", "change", (_, element) => {
    if (stalePre()) return;
    const previous = request().scriptDialect || "legacy";
    if (!confirm(scriptDialectNotice + " 确认切换？")) {
      element.value = previous;
      return;
    }
    if (stalePre()) return;
    request().scriptDialect = element.value;
    mark();
  });
  on("#inherit-shared-scripts", "change", (_, element) => {
    if (stalePre()) return;
    request().inheritSharedScripts = element.checked;
    mark();
  });
  const editableSharedScripts = () => {
    project.settings ??= {};
    const folder = $("#parameter-scope")?.value || "";
    const map = folder
      ? (project.settings.folderScripts ??= {})
      : project.settings;
    const key = folder || "globalScripts";
    if (!Object.hasOwn(map, key))
      Object.defineProperty(map, key, {
        value: { enabled: false, beforeScript: "", afterScript: "" },
        enumerable: true,
        configurable: true,
        writable: true,
      });
    return map[key];
  };
  on("#shared-scripts-enabled", "change", (_, element) => {
    editableSharedScripts().enabled = element.checked;
    mark();
  });
  on("[data-shared-script]", "input", (_, element) => {
    editableSharedScripts()[element.dataset.sharedScript] = element.value;
    mark();
  });
  on("#inherit-auth", "change", (_, element) => {
    request().inheritAuth = element.checked;
    mark();
  });
  const sharedAuthTarget = () => {
    project.settings ??= {};
    const folder = $("#parameter-scope")?.value || "";
    return folder
      ? { map: (project.settings.folderAuth ??= {}), key: folder }
      : { map: project.settings, key: "globalAuth" };
  };
  on("#shared-auth-enabled", "change", (_, element) => {
    const { map, key } = sharedAuthTarget();
    if (element.checked)
      Object.defineProperty(map, key, {
        value: { type: "none" },
        enumerable: true,
        configurable: true,
        writable: true,
      });
    else delete map[key];
    mark();
    render();
  });
  on("#shared-auth-type", "change", (_, element) => {
    const { map, key } = sharedAuthTarget();
    map[key] = { type: element.value };
    mark();
    render();
  });
  on("[data-shared-auth]", "input", (_, element) => {
    const { map, key } = sharedAuthTarget();
    map[key][element.dataset.sharedAuth] = element.value;
    mark();
  });
  on("#parameter-scope", "change", (_, element) => {
    parameterScopes.set(project.id, element.value);
    render();
  });
  const editableParameters = () => {
    project.settings ??= {};
    const folder =
      $("#parameter-scope")?.value ?? parameterScopes.get(project.id);
    if (!folder) return (project.settings.globalParameters ??= {});
    const folders = (project.settings.folderParameters ??= {});
    if (!Object.hasOwn(folders, folder))
      Object.defineProperty(folders, folder, {
        value: {},
        enumerable: true,
        configurable: true,
        writable: true,
      });
    return folders[folder];
  };
  on("[data-global-add]", "click", (_, element) => {
    (editableParameters()[element.dataset.globalAdd] ??= []).push({
      key: "",
      value: "",
      enabled: true,
    });
    mark();
    render();
  });
  on("[data-global-field]", "input", (_, element) => {
    const [kind, index, field] = element.dataset.globalField.split(":");
    editableParameters()[kind][index][field] = element.value;
    mark();
  });
  on("[data-global-enabled]", "change", (_, element) => {
    const [kind, index] = element.dataset.globalEnabled.split(":");
    editableParameters()[kind][index].enabled = element.checked;
    mark();
  });
  on("[data-global-remove]", "click", (_, element) => {
    const [kind, index] = element.dataset.globalRemove.split(":");
    editableParameters()[kind].splice(Number(index), 1);
    mark();
    render();
  });
  on("#cookie-encoding", "change", (_, element) => {
    request().cookieEncoding = element.value;
    mark();
  });
  on("#query-add-equal", "change", (_, element) => {
    request().queryAddEqual = element.checked;
    if (element.closest(".debug-query-equality"))
      element.title = debugQueryEqualityLabel(element.checked);
    mark();
  });
  on("#inherit-global-parameters", "change", (_, element) => {
    request().inheritGlobalParameters = element.checked;
    mark();
  });
  on("[data-settings-anchor]", "click", (_, element) => {
    collect();
    settingsSection = element.dataset.settingsAnchor;
    render();
  });
  on("[data-settings-group]", "toggle", (_, group) => {
    if (group.open) collapsedSettingsGroups.delete(group.dataset.settingsGroup);
    else collapsedSettingsGroups.add(group.dataset.settingsGroup);
  });
  const storagePath = $("#project-storage-path");
  if (storagePath && !projectLocations.has(project.id)) {
    const id = project.id;
    api("/projects/" + id + "/location").then(({ path, directory }) => {
      if (!storagePath.isConnected || project.id !== id) return;
      projectLocations.set(id, directory || path);
      storagePath.textContent = directory || path;
    }).catch(() => {
      if (storagePath.isConnected) storagePath.textContent = uiText("暂时无法读取位置");
    });
  }
  const statusSettings = $(".interface-status-page");
  if (statusSettings) {
    const owner = project;
    bindInterfaceStatusDraft(
      statusSettings,
      (data) => changeProjectStatus(owner, "add", uid(), data),
      toast,
    );
    on(
      "[data-interface-status-default]",
      "click",
      (_, button) =>
        changeProjectStatus(
          owner,
          "default",
          button.dataset.interfaceStatusDefault,
        ),
      statusSettings,
    );
    on(
      "[data-interface-status-remove]",
      "click",
      (_, button) => {
        const id = button.dataset.interfaceStatusRemove;
        const status = interfaceStatuses(owner.settings).find(
          (item) => item.id === id,
        );
        if (
          !status ||
          id === interfaceDefaultStatus(interfaceStatuses(owner.settings))?.id
        )
          return;
        modal(
          "删除接口状态",
          `<p>确定删除「${esc(status.name)}」？使用该状态的接口将切换到默认状态。</p>`,
          () => changeProjectStatus(owner, "remove", id),
          "确定",
          () => {
            (button.isConnected ? button : $("#interface-status-add"))?.focus({
              preventScroll: true,
            });
          },
        );
        $('#dialog footer button[value="cancel"]').focus();
      },
      statusSettings,
    );
  }
  on("[data-edit-resource]", "click", (_, element) => {
    const key = element.dataset.editResource,
      spec = resources[key];
    modal(
      "编辑" + spec.name,
      uiHTML`<p>${esc(spec.help)}</p><details><summary>示例格式</summary><pre>${esc(JSON.stringify(spec.sample, null, 2))}</pre></details>${jsonEditor(project.settings?.[key] || [])}`,
      async () => {
        const value = JSON.parse($("#modal-json").value);
        if (!Array.isArray(value)) throw Error("资源必须是数组");
        if (key === "attributes") {
          validateAttributeDefinitions(value);
          for (const record of [...project.requests, ...project.documents])
            validateAttributeValues(record.attributes, value);
        }
        const previous = project.settings?.[key];
        project.settings ??= {};
        project.settings[key] = value;
        mark();
        try {
          await save();
        } catch (error) {
          rollbackProjectSave(error, () => {
            project.settings[key] = previous;
          });
          throw error;
        }
        render();
      },
    );
  });
  on("#request-service", "change", (_, e) => {
    request().serviceId = e.value;
    request().serviceSnapshot = false;
    mark();
  });
  on("#schema", "input", () => mark());
  on("#schema", "change", (_, e) => {
    request().schema = JSON.parse(e.value);
    mark();
  });
  on("[data-mode]", "click", (event, e) => {
    const fromKeyboard = event.detail === 0 && e === document.activeElement;
    collect();
    mode = e.dataset.mode;
    HTTPModes.set(httpWorkspaceKey(), mode);
    render();
    if (fromKeyboard) $('.request-modes [aria-pressed="true"]')?.focus();
  });
  const selectDesignParameter = (key) => {
    if (key === designParameter) return;
    collect();
    const top = $(".http-design-canvas")?.scrollTop || 0;
    const left = $(".design-parameter-tabs")?.scrollLeft || 0;
    designParameter = key;
    bodyGenerationSequence++;
    render();
    $(".http-design-canvas").scrollTop = top;
    $(".design-parameter-tabs").scrollLeft = left;
    $("#design-tab-" + key)?.focus();
  };
  on("[data-design-parameter]", "click", (_, e) =>
    selectDesignParameter(e.dataset.designParameter),
  );
  on("[data-design-parameter]", "keydown", (event, e) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = designParameterTabs.findIndex(
      ([key]) => key === e.dataset.designParameter,
    );
    const size = designParameterTabs.length;
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? size - 1
          : (index + (event.key === "ArrowRight" ? 1 : size - 1)) % size;
    selectDesignParameter(designParameterTabs[next][0]);
  });
  const graphqlEditor = $(".graphql-workspace");
  if (graphqlEditor) {
    const owner = project;
    const target = request();
    const owns = () =>
      project === owner &&
      request() === target &&
      page === "apis" &&
      mode === "debug" &&
      param === "graphql" &&
      !workspaceDocument();
    const focusNamed = (id, menu = false) =>
      id &&
      $(
        `[data-graphql-query-${menu ? "menu" : "row"}="${CSS.escape(id)}"]`,
      )?.focus({ preventScroll: true });
    const namedState = () => {
      if (!owns() || !graphqlEditor.isConnected)
        throw Error("GraphQL 查询或窗口已变化，请重新操作。");
      if (busy || saving)
        throw Error("请先结束请求或保存，再更改 GraphQL 查询。");
      if ($("#dialog").open) throw Error("请先结束当前对话框。");
      if (graphqlDrafts.pending(target)) throw Error(unappliedGraphQL);
      const state = readGraphQLNamedQueries(target);
      if (!state) throw Error("当前正文无法编辑命名查询。");
      return state;
    };
    const changeNamed = (action, focus) => {
      const { activeId } = namedState();
      const next = prepareGraphQLNamedQueryChange(target, action);
      if (!next) return false;
      const selected = next.graphqlNamedQueries.activeId;
      Object.assign(target, next);
      if (activeId !== selected) {
        const key = owner.id + ":" + target.id;
        graphqlResponseFence.clear(key);
        responses.delete(key);
        response = null;
        responseTab = "body";
      }
      mark();
      render();
      focus?.(selected);
      return true;
    };
    const queryChangeOwner = (id) => {
      const state = namedState();
      const item = state.items.find((value) => value.id === id);
      if (!item) throw Error("GraphQL 查询已不存在。");
      const version = editVersion;
      const body = target.body;
      const collection = target.graphqlNamedQueries;
      return {
        item,
        valid: () =>
          owns() &&
          graphqlEditor.isConnected &&
          editVersion === version &&
          target.body === body &&
          target.graphqlNamedQueries === collection,
      };
    };
    const prepareNamedRename = (id) => {
      const owner = queryChangeOwner(id);
      const revision = modalRevision;
      return {
        name: owner.item.name,
        apply: (name) => {
          if (modalRevision !== revision || !owner.valid())
            throw Error("GraphQL 查询或窗口已变化，请重新操作。");
          return changeNamed({ type: "rename", id, name }, () =>
            focusNamed(id, true),
          );
        },
      };
    };
    const prepareNamedDelete = (id) => {
      const owner = queryChangeOwner(id);
      const revision = modalRevision;
      return {
        name: owner.item.name,
        apply: () => {
          if (modalRevision !== revision || !owner.valid())
            throw Error("GraphQL 查询或窗口已变化，请重新操作。");
          changeNamed({ type: "delete", id }, (selected) =>
            focusNamed(selected),
          );
        },
      };
    };
    bindGraphQLWorkspace(graphqlEditor, {
      request: target,
      drafts: graphqlDrafts,
      directory: graphqlSchemaDirectory,
      fetchSchema: async (signal) => {
        if (!owns() || busy || saving) throw Error("请先结束请求或保存，再获取 Schema");
        collect();
        const version = editVersion, environmentId = env();
        const { cache } = await api("/projects/" + owner.id + "/graphql-schema", "POST", {
          request: structuredClone(target), environmentId,
        }, { signal });
        if (!owns() || !graphqlEditor.isConnected || editVersion !== version || env() !== environmentId)
          throw Error("请求或环境已变化，请重新获取 Schema");
        return cache;
      },
      editArguments: (field, values, apply, opener) => {
        if (!owns() || busy || saving || $("#dialog").open) return;
        const version = editVersion;
        modal(
          "GraphQL 字段参数",
          uiHTML`<p><strong>${esc(field.name)}</strong></p><div class="graphql-argument-fields">${field.args.map(({ name, label }, index) => `<label>${esc(name)} <small>${esc(label)}</small><input data-graphql-schema-argument="${index}" value="${esc(values[name] || "")}" spellcheck="false" autocomplete="off"></label>`).join("")}</div><p class="muted">输入 GraphQL 字面量或变量名，例如 $id。</p>`,
          () => {
            if (!owns() || version !== editVersion) throw Error("GraphQL 查询或窗口已变化，请重新操作。");
            apply(Object.fromEntries(field.args.map(({ name }, index) => [
              name, $(`[data-graphql-schema-argument="${index}"]`).value.trim(),
            ])));
          },
          "确定",
          () => { if (owns() && opener.isConnected) opener.focus({ preventScroll: true }); },
        );
      },
      named: {
        add: (keyboard) =>
          changeNamed(
            {
              type: "add",
              id: uid(),
              name: defaultNamedQuery(namedState().items),
            },
            keyboard
              ? () => $("#graphql-query")?.focus({ preventScroll: true })
              : undefined,
          ),
        select: (id, keyboard) =>
          changeNamed(
            { type: "select", id },
            keyboard ? (selected) => focusNamed(selected) : undefined,
          ),
        prepareRename: prepareNamedRename,
        prepareDelete: prepareNamedDelete,
        editExample: (id, opener) => {
          namedState();
          editGraphQLNamedExample(id, undefined, opener);
        },
      },
      owns,
      revised: () => editVersion++,
      changed: mark,
      redraw: () => {
        render();
        $("#graphql-query")?.focus({ preventScroll: true });
      },
      detach: () => {
        if (target.graphqlNamedQueries)
          throw Error("请将所需查询复制到独立 HTTP 接口。");
        collect();
        delete target.graphqlEditorVersion;
        delete target.graphqlSchemaCache;
        graphqlSchemaDirectory.clear(target);
        param = "body";
        mark();
        render();
        const raw = $("#body-code");
        if (raw) raw.value = target.body;
        raw?.focus({ preventScroll: true });
      },
    });
  }
  on("#graphql-design-debug", "click", () => {
    collect();
    mode = "debug";
    param = "graphql";
    render();
    ($("#graphql-query") || $("#graphql-detach"))?.focus({
      preventScroll: true,
    });
  });
  const selectDebugParameter = (key, focus) => {
    collect();
    param = key;
    render();
    if (focus) {
      const strip = $(".param-tabs");
      const selected = strip?.querySelector("[data-param].active");
      selected?.focus({ preventScroll: true });
      if (selected) revealParameterTab(strip, selected);
    }
  };
  on("[data-param]", "click", (_, e) => selectDebugParameter(e.dataset.param));
  if (layoutEditor) {
    const owner = project;
    const target = request();
    releaseHTTPRequestOverflow = bindHTTPRequestParameterOverflow(
      layoutEditor,
      {
        select(key) {
          if (
            layoutEditor.isConnected &&
            project === owner &&
            request() === target
          )
            selectDebugParameter(key, true);
        },
        onError: (error) => toast(error.message),
      },
    );
  }
  on("[data-response]", "click", (_, e) => {
    manualResponseView.selected();
    responseTab = e.dataset.response;
    render();
  });
  const debugExamplePane = $(".http-debug-examples");
  if (debugExamplePane) bindDebugExamples(debugExamplePane, project, request());

  on("#body-code", "input", (_, element) => {
    if ($("#code-highlight"))
      $("#code-highlight").innerHTML = highlightJSON(element.value) + "\n";
    if ($("#code-gutter"))
      $("#code-gutter").textContent = element.value
        .split("\n")
        .map((_, index) => index + 1)
        .join("\n");
  });
  on("#body-code", "scroll", (_, element) => {
    if ($("#code-highlight")) {
      $("#code-highlight").scrollTop = element.scrollTop;
      $("#code-highlight").scrollLeft = element.scrollLeft;
    }
    if ($("#code-gutter")) $("#code-gutter").scrollTop = element.scrollTop;
  });
  const binaryEditor = $(".binary-body-editor");
  if (binaryEditor) {
    const owner = project;
    const target = request();
    bindBinaryBodyEditor(binaryEditor, {
      request: target,
      owns: () => page === "apis" && project === owner && request() === target,
      confirm,
      mark,
      toast,
    });
  }
  const bodyModeOwner = project;
  const bodyModeRequest = request();
  on(
    httpBodyRadios + ",#raw-format," + compactHTTPBodySelector,
    "change",
    (_, control) => {
      const r = request();
      if (
        !control.isConnected ||
        project !== bodyModeOwner ||
        r !== bodyModeRequest
      )
        return;
      const compact = control.matches(compactHTTPBodySelector);
      if (
        compact &&
        (control.disabled ||
          !control.closest(".editor[data-http-response-layout].split-layout"))
      )
        return;
      const familyChange = compact || control.matches(httpBodyRadios);
      const value = control.value;
      const previousFamily = httpBodyFamily(r.bodyType);
      const radios = [...document.querySelectorAll(httpBodyRadios)];
      const chosen = radios.find((radio) => radio.value === value);
      if (familyChange && (!chosen || value === previousFamily)) return;
      const keepFocus = compact || control.matches(":focus-visible");
      const focusSelector = compact
        ? compactHTTPBodySelector
        : httpBodyRadios + ":checked";
      const restoreFamily = () => {
        for (const radio of radios)
          radio.checked = radio.value === previousFamily;
        if (compact) control.value = previousFamily;
        if (keepFocus) $(focusSelector)?.focus({ preventScroll: true });
      };
      const nextType = value === "raw" ? "json" : value;
      if (
        familyChange &&
        value === "urlencoded" &&
        unsupportedURLencodedForm(r.form)
      ) {
        restoreFamily();
        throw Error(
          "URLencoded 不支持文件或 multipart 分项内容类型；请先处理对应表单字段。",
        );
      }
      if (familyChange && (r.bodyType === "binary" || value === "binary")) {
        let change;
        try {
          change = prepareBinaryBodyChange(r, nextType);
        } catch (error) {
          restoreFamily();
          throw error;
        }
        if (!change) return;
        if (
          change.clear &&
          !confirm(
            "切换二进制正文格式会清除当前正文，避免在另一格式中使用。确定继续？",
          )
        ) {
          restoreFamily();
          return;
        }
        // Collect under the original format; never temporarily retype its bytes.
        restoreFamily();
        collect();
        r.body = "";
        r.bodyType = change.nextType;
        bodyExpanded = false;
        mark();
        render();
        if (keepFocus) $(focusSelector)?.focus({ preventScroll: true });
        return;
      }
      const restoreDebugBodyFocus =
        mode === "debug" &&
        familyChange &&
        keepFocus &&
        (compact ||
          value === "none" ||
          value === "form-data" ||
          (value === "urlencoded" &&
            isDebugURLencoded(page, mode, param, { ...r, bodyType: value })) ||
          control
            .closest(".request-panel")
            ?.querySelector(
              ":scope > :is(.body-none, .debug-multipart-editor, .debug-urlencoded-editor)",
            ));
      if (compact) chosen.checked = true;
      try {
        collect();
      } catch (error) {
        if (familyChange) restoreFamily();
        throw error;
      }
      if (["none", "form-data", "urlencoded"].includes(value))
        bodyExpanded = false;
      if (familyChange && value === "raw" && !$("#raw-format"))
        r.bodyType = "json";
      mark();
      render();
      if (restoreDebugBodyFocus)
        $(focusSelector)?.focus({ preventScroll: true });
    },
  );
  on("#expand-body", "click", () => {
    collect();
    bodyExpanded = !bodyExpanded;
    render();
    $("#body-code")?.focus();
  });
  on("#toggle-parameter-helper", "click", (event, button) => {
    const keepFocus =
      button.classList.contains("debug-raw-helper") &&
      event.detail === 0 &&
      button === document.activeElement;
    collect();
    helperOpen = !helperOpen;
    if (helperOpen) rawHelperOwner = null;
    render();
    if (keepFocus)
      $("#toggle-parameter-helper")?.focus({ preventScroll: true });
  });
  bindBodyParameterHelper();
  on("#generate-body", "click", async () => {
    if (
      request()?.bodyType === "binary" ||
      request()?.graphqlEditorVersion === 1
    )
      return;
    collect();
    const targetProject = project,
      targetRequest = request(),
      version = editVersion,
      openingSequence = projectOpenRequestSequence,
      generation = ++bodyGenerationSequence,
      targetPage = page,
      targetMode = mode;
    if (!targetProject || !targetRequest) throw Error("请先选择接口");
    const data = await api(
      "/projects/" + targetProject.id + "/sample",
      "POST",
      {
        schema: structuredClone(targetRequest.schema),
      },
    );
    if (
      generation !== bodyGenerationSequence ||
      project !== targetProject ||
      request() !== targetRequest ||
      editVersion !== version ||
      projectOpenRequestSequence !== openingSequence ||
      page !== targetPage ||
      mode !== targetMode
    )
      throw Error("接口、项目或草稿已变化，未应用生成结果；当前内容仍保留");
    targetRequest.body = JSON.stringify(data.sample, null, 2);
    targetRequest.bodyType = "json";
    mark();
    render();
  });
  on("#format-json", "click", (event, button) => {
    if (!button.isConnected || request()?.bodyType === "binary") return;
    const debugRawJSON = Boolean(button.closest(".http-debug-raw-actions"));
    const keepFocus =
      debugRawJSON && event.detail === 0 && button === document.activeElement;
    collect();
    request().body = JSON.stringify(
      JSON.parse(request().body),
      null,
      debugRawJSON ? 4 : 2,
    );
    mark();
    render();
    if (keepFocus) $("#format-json")?.focus({ preventScroll: true });
  });
  const formEditorProject = project,
    formEditorRequest = request();
  const debugFormEditor = ".debug-multipart-editor, .debug-urlencoded-editor";
  const ownsDebugFormControl = (element) =>
    element.isConnected &&
    project === formEditorProject &&
    request() === formEditorRequest &&
    (element.closest(".debug-multipart-editor")
      ? isDebugMultipart(page, mode, param, formEditorRequest?.bodyType)
      : Boolean(element.closest(".debug-urlencoded-editor")) &&
        isDebugURLencoded(page, mode, param, formEditorRequest));
  const staleDebugFormControl = (element) =>
    Boolean(element.closest(debugFormEditor)) && !ownsDebugFormControl(element);
  on("[data-field-type]", "change", (_, e) => {
    if (staleDebugFormControl(e)) return;
    const keepFieldFocus = document.activeElement === e;
    const index = e.dataset.fieldType;
    const r = request(),
      field = r?.form[index];
    if (!e.isConnected || !field) return;
    const oldType = formFileRepresentation(field) ? "file" : "text";
    let change;
    try {
      change = prepareFormTypeChange(field, e.value, r.bodyType);
    } catch (error) {
      e.value = oldType;
      throw error;
    }
    if (!change) return;
    if (
      change.confirm &&
      !confirm("切换字段类型会清除当前值或文件选择。确定继续？")
    ) {
      e.value = oldType;
      return;
    }
    r.form[index] = change.row;
    mark();
    render();
    if (keepFieldFocus)
      (
        $(`[data-field-type="${index}"]`) ||
        $(`[data-pair="form:${index}:value"]`)
      )?.focus({ preventScroll: true });
  });
  on("[data-field-file]", "change", async (_, e) => {
    if (staleDebugFormControl(e)) return;
    const file = e.files[0];
    const selectedProject = project;
    const selectedRequest = request();
    const index = Number(e.dataset.fieldFile);
    const field = selectedRequest?.form[index];
    const selectedBodyType = selectedRequest?.bodyType;
    await applySelectedFormFile(
      file,
      field,
      () =>
        e.isConnected &&
        e.files[0] === file &&
        page === "apis" &&
        project === selectedProject &&
        request() === selectedRequest &&
        selectedBodyType === "form-data" &&
        selectedRequest.bodyType === selectedBodyType &&
        selectedRequest.form[index] === field &&
        field.type === "file",
      () => {
        mark();
        render();
      },
    );
  });
  onPair("[data-pair]", "input", (_, e) => {
    if (staleDebugFormControl(e)) return;
    const [k, i, f] = e.dataset.pair.split(":");
    if (k === "path" && (!e.isConnected || e.readOnly)) return;
    if (compactKind(e) && !ownsCompactDebugPair(e)) return;
    request()[k][i][f] = e.value;
    if (f === "key") {
      delete request()[k][i].schemaDefined;
      if (k === "form" && $(".param-tabs")) {
        const bodyTab = $('.param-tabs [data-param="body"]');
        const count = namedFormRows(request());
        bodyTab.textContent = count ? `Body (${count})` : "Body";
      }
    }
    mark();
  });
  onPair("[data-pair-enabled]", "change", (_, e) => {
    if (staleDebugFormControl(e)) return;
    const [k, i] = e.dataset.pairEnabled.split(":");
    if (compactKind(e) && !ownsCompactDebugPair(e)) return;
    request()[k][i].enabled = e.checked;
    if (compactKind(e)) syncCompactDebugAll();
    if (k === "form")
      syncMultipartAll(
        $("#debug-multipart-enable-all, #debug-urlencoded-enable-all"),
        request().form,
      );
    mark();
  });
  const formEnableAll =
    "#debug-multipart-enable-all, #debug-urlencoded-enable-all";
  syncMultipartAll($(formEnableAll), formEditorRequest?.form || []);
  on(formEnableAll, "change", (_, element) => {
    if (!ownsDebugFormControl(element) || !formEditorRequest.form.length)
      return;
    for (const row of formEditorRequest.form) row.enabled = element.checked;
    for (const checkbox of element
      .closest(debugFormEditor)
      .querySelectorAll("[data-pair-enabled]"))
      checkbox.checked = element.checked;
    syncMultipartAll(element, formEditorRequest.form);
    mark();
  });
  const commitDebugFormRow = (event, element) => {
    if (event.isComposing || !ownsDebugFormControl(element)) return;
    const row = newMultipartTextRow(element.value);
    if (!row) return;
    const index = formEditorRequest.form.length;
    const { selectionStart, selectionEnd, selectionDirection } = element;
    formEditorRequest.form.push(row);
    mark();
    render();
    const key = $(`[data-pair="form:${index}:key"]`);
    key?.focus();
    if (selectionStart !== null && selectionEnd !== null)
      key?.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  };
  const formNewKey = "#debug-multipart-new-key, #debug-urlencoded-new-key";
  on(formNewKey, "input", commitDebugFormRow);
  on(formNewKey, "compositionend", commitDebugFormRow);
  const composerProject = project;
  const composerRequest = request();
  const compactKind = (element) =>
    element.closest(".debug-header-pairs")
      ? "headers"
      : element.closest(".debug-cookie-pairs")
        ? "cookies"
        : null;
  const readCompactDebugNext = (element) =>
    element
      .closest(".debug-pair-composer")
      .querySelector("[data-debug-header-next], [data-debug-cookie-next]")
      .checked;
  const ownsCompactDebugPair = (element, kind = compactKind(element)) =>
    kind &&
    element.isConnected &&
    project === composerProject &&
    request() === composerRequest &&
    ownsDebugPairComposer(kind, page, mode, param, composerRequest);
  const compactDebugPairCapture = (element, index) => {
    const kind = compactKind(element);
    if (!kind) return null;
    const rows = composerRequest?.[kind];
    const row = rows?.[index];
    const current = () =>
      ownsCompactDebugPair(element, kind) &&
      composerRequest[kind] === rows &&
      (index === undefined || (Boolean(row) && rows[index] === row));
    const error =
      (kind === "headers" ? "Header" : "Cookie") +
      " 参数草稿已变化，请重新打开编辑器";
    return {
      current,
      error,
      assertCurrent() {
        if (!current()) throw Error(error);
      },
    };
  };
  const compactEnableAll = "#debug-header-enable-all, #debug-cookie-enable-all";
  const enableAll = $(compactEnableAll);
  const syncCompactDebugAll = () => {
    if (enableAll?.isConnected)
      Object.assign(
        enableAll,
        debugPairSelection(composerRequest[compactKind(enableAll)]),
      );
  };
  syncCompactDebugAll();
  on(compactEnableAll, "change", (_, element) => {
    const kind = compactKind(element);
    if (!ownsCompactDebugPair(element, kind) || !composerRequest[kind].length)
      return;
    for (const row of composerRequest[kind]) row.enabled = element.checked;
    for (const checkbox of element
      .closest("table")
      .querySelectorAll("[data-pair-enabled]"))
      checkbox.checked = element.checked;
    syncCompactDebugAll();
    mark();
  });
  const commitDebugPair = (event, input) => {
    const kind = input.dataset.debugPairName;
    if (
      event.isComposing ||
      !input.isConnected ||
      project !== composerProject ||
      request() !== composerRequest ||
      !ownsDebugPairComposer(kind, page, mode, param, composerRequest)
    )
      return;
    const row = debugPairFromKey(input.value);
    if (!row) return;
    if (compactKind(input)) row.enabled = readCompactDebugNext(input);
    const rows = composerRequest[kind];
    const index = rows.length;
    const { selectionStart, selectionEnd, selectionDirection } = input;
    rows.push(row);
    mark();
    render();
    const next = $(`[data-pair="${kind}:${index}:key"]`);
    next?.focus({ preventScroll: true });
    if (selectionStart !== null && selectionEnd !== null)
      next?.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  };
  on("[data-debug-pair-name]", "input", commitDebugPair);
  on("[data-debug-pair-name]", "compositionend", commitDebugPair);
  const ownsDesignPair = (input, kind) =>
    input.isConnected &&
    input.closest(".design-parameter-panel") &&
    project === composerProject &&
    request() === composerRequest &&
    !workspaceDocument() &&
    canComposeDesignPair(kind, page, mode, designParameter);
  const commitDesignPair = (event, input) => {
    const kind = input.dataset.designPairName;
    if (event.isComposing || !ownsDesignPair(input, kind)) return;
    const draft = provisionalQuery.read(composerProject, composerRequest);
    const row =
      kind === "query" && draft
        ? provisionalQueryRow(input.value, draft)
        : debugPairFromKey(input.value);
    if (!row) return;
    collect();
    const canvas = $(".http-design-canvas");
    const top = canvas?.scrollTop ?? 0;
    const { selectionStart, selectionEnd, selectionDirection } = input;
    const rows = composerRequest[kind];
    const index = rows.length;
    rows.push(row);
    mark();
    render();
    if ($(".http-design-canvas")) $(".http-design-canvas").scrollTop = top;
    const next = $(`[data-pair="${kind}:${index}:key"]`);
    next?.focus({ preventScroll: true });
    if (selectionStart !== null && selectionEnd !== null)
      next?.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
  };
  on("[data-design-pair-name]", "input", commitDesignPair);
  on("[data-design-pair-name]", "compositionend", commitDesignPair);
  const queryPanel = $(".design-parameter-panel");
  const queryMetadataOwner = (button, checked = false) => {
    if (!ownsDesignPair(button, "query"))
      throw Error("Query 参数已变化，请重新选择。");
    const index = Number(
      checked
        ? button.dataset.designQueryRequired
        : button.dataset.designQueryType,
    );
    const row = composerRequest.query[index];
    if (typeof row?.key !== "string" || !row.key.trim())
      throw Error("Query 参数已变化，请重新选择。");
    return {
      button,
      row,
      index,
      version: editVersion,
      key: row.key,
      schema: row.schema,
    };
  };
  const updateQueryMetadata = (owner, change, focusedPart) => {
    if (
      !owner ||
      !ownsDesignPair(owner.button, "query") ||
      editVersion !== owner.version ||
      composerRequest.query[owner.index] !== owner.row ||
      owner.row.key !== owner.key ||
      owner.row.schema !== owner.schema
    )
      throw Error("Query 参数已变化，请重新选择。");
    collect();
    if (!change(owner.row)) return;
    const scrollTop = $(".http-design-canvas")?.scrollTop;
    mark();
    render();
    const canvas = $(".http-design-canvas");
    if (canvas && scrollTop !== undefined) canvas.scrollTop = scrollTop;
    $(`[data-design-query-${focusedPart}="${owner.index}"]`)?.focus({
      preventScroll: true,
    });
  };
  const captureProvisional = (button) => {
    const options = provisionalQuery.read(composerProject, composerRequest);
    if (saving || !options || !ownsDesignPair(button, "query"))
      throw Error("待命名 Query 参数已变化，请重新选择。");
    return { button, options };
  };
  const updateProvisional = (token, next, focus) => {
    if (
      saving ||
      !token?.options ||
      !ownsDesignPair(token.button, "query") ||
      !provisionalQuery.update(
        composerProject,
        composerRequest,
        token.options,
        next,
      )
    )
      throw Error("待命名 Query 参数已变化，请重新选择。");
    const scrollTop = $(".http-design-canvas")?.scrollTop;
    render();
    const canvas = $(".http-design-canvas");
    if (canvas && scrollTop !== undefined) canvas.scrollTop = scrollTop;
    $(focus)?.focus({ preventScroll: true });
  };
  bindDesignQueryTypeMenu(queryPanel, {
    capture: (button) =>
      button.hasAttribute("data-design-query-draft-type")
        ? captureProvisional(button)
        : queryMetadataOwner(button),
    update: (owner, type) => {
      if (owner?.options) {
        updateProvisional(
          owner,
          { ...owner.options, type },
          "[data-design-query-draft-type]",
        );
        return;
      }
      updateQueryMetadata(
        owner,
        (row) => {
          const next = prepareDesignQueryType(row, type);
          if (!next) return false;
          row.schema = next;
          delete row.schemaDefined;
          return true;
        },
        "type",
      );
    },
    notify: toast,
  });
  on("[data-design-query-draft-enabled]", "change", (_, checkbox) => {
    const enabled = checkbox.checked;
    checkbox.checked =
      provisionalQuery.read(composerProject, composerRequest)?.enabled ?? true;
    const token = captureProvisional(checkbox);
    updateProvisional(
      token,
      { ...token.options, enabled },
      `[data-design-query-draft-enabled="${checkbox.dataset.designQueryDraftEnabled}"]`,
    );
  });
  on("[data-design-query-draft-required]", "click", (_, button) => {
    const token = captureProvisional(button);
    updateProvisional(
      token,
      { ...token.options, required: !token.options.required },
      "[data-design-query-draft-required]",
    );
  });
  on("[data-design-query-draft-reset]", "click", (_, button) => {
    const token = captureProvisional(button);
    updateProvisional(
      token,
      provisionalQueryDefaults,
      '[data-design-pair-name="query"]',
    );
  });
  on("[data-design-query-required]", "click", (_, button) =>
    updateQueryMetadata(
      queryMetadataOwner(button, true),
      (row) => {
        row.required = row.required !== true;
        return true;
      },
      "required",
    ),
  );
  onPair("[data-add-pair]", "click", (_, e) => {
    if (staleDebugFormControl(e)) return;
    const key = e.dataset.addPair;
    if (e.closest(".design-pair-composer")) {
      if (ownsDesignPair(e, key))
        $(`[data-design-pair-name="${key}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (mode === "design") collect();
    if (key === "form" && e.closest(".debug-urlencoded-editor")) {
      $("#debug-urlencoded-new-key")?.focus();
      return;
    }
    if (ownsDebugPairComposer(key, page, mode, param, request())) {
      $(`[data-debug-pair-name="${key}"]`)?.focus();
      return;
    }
    const focusDebugPath =
      key === "path" &&
      page === "apis" &&
      mode === "debug" &&
      param === "path" &&
      usesDesignPathDraft(project, request());
    const index = request()[key].length;
    request()[key].push({ key: "", value: "", enabled: true });
    mark();
    render();
    if (mode === "design" || (key === "form" && $(debugFormEditor)))
      $(`[data-pair="${key}:${index}:key"]`)?.focus();
    else if (focusDebugPath)
      $(`.debug-path-pairs [data-pair="path:${index}:key"]`)?.focus();
  });
  onPair("[data-remove-pair]", "click", (_, e) => {
    if (staleDebugFormControl(e)) return;
    const [k, i] = e.dataset.removePair.split(":");
    const compactPair = compactDebugPairCapture(e, i);
    if (compactPair && !compactPair.current()) return;
    if (mode === "design") collect();
    request()[k].splice(Number(i), 1);
    mark();
    render();
  });
  const ownedHTTPAuth = $("#auth-type[data-debug-auth-choice]")
    ? { project, request: request() }
    : null;
  const ownsHTTPAuth = () =>
    ownedHTTPAuth &&
    project === ownedHTTPAuth.project &&
    request() === ownedHTTPAuth.request &&
    page === "apis" &&
    (mode === "debug" || mode === "design") &&
    usesDebugAuthChoice(project, request());
  on("#auth-type", "change", (_, e) => {
    if (e.hasAttribute("data-debug-auth-choice")) {
      const r = request();
      if (!e.isConnected || !ownsHTTPAuth()) return;
      const drafts = debugAuthDrafts.get(r) || new Map();
      const focused = e.contains(document.activeElement);
      try {
        if (mode === "design") collect();
        if (!updateDebugAuthChoice(r, e.value, drafts)) return;
      } catch (error) {
        e.value = debugAuthChoice(r);
        throw error;
      }
      debugAuthDrafts.set(r, drafts);
      mark();
      render();
      if (focused) $("#auth-type")?.focus({ preventScroll: true });
      return;
    }
    if (mode === "design") {
      try {
        collect();
      } catch (error) {
        e.value = request().auth.type;
        throw error;
      }
    }
    const focused = document.activeElement === e;
    request().auth.type = e.value;
    mark();
    render();
    if (focused) $("#auth-type")?.focus({ preventScroll: true });
  });
  on("[data-auth]", "input", (_, e) => {
    if (ownedHTTPAuth && (!e.isConnected || !ownsHTTPAuth())) return;
    request().auth[e.dataset.auth] = e.value;
    mark();
  });
  const openScriptEditor = (fromPostMenu = false) => {
    const fromPreCard = Boolean(preWorkspace);
    if (fromPreCard && !ownsPre()) return;
    collect();
    const draft = createScriptDraft(project, request(), param);
    modal(
      (param === "before" ? "前置" : "后置") + "脚本编辑器",
      uiHTML`<p class="muted">这是临时草稿。应用只更新当前接口，不执行脚本、不自动保存项目；取消或 Esc 放弃本次编辑。</p><label for="expanded-script-code">JavaScript</label><textarea id="expanded-script-code" wrap="off" spellcheck="false">${esc(draft.text)}</textarea>`,
      () => {
        if (fromPreCard && !ownsPre())
          throw Error("接口或阶段已切换，请重新打开脚本编辑器");
        if (
          applyScriptDraft(
            draft,
            project,
            request(),
            param,
            $("#expanded-script-code").value,
          )
        ) {
          mark();
          render();
        }
      },
      "应用到接口",
      fromPreCard
        ? () => {
            if (
              project === draft.project &&
              request() === draft.request &&
              page === "apis" &&
              mode === "debug" &&
              param === "before"
            )
              $("#expand-script")?.focus({ preventScroll: true });
          }
        : fromPostMenu
          ? () => {
              if (
                project === draft.project &&
                request() === draft.request &&
                page === "apis" &&
                mode === "debug" &&
                param === draft.stage
              )
                $("#http-post-add")?.focus({ preventScroll: true });
            }
          : undefined,
    );
    $("#expanded-script-code").focus();
    if (fromPostMenu || fromPreCard) return;
    $("#dialog").addEventListener(
      "close",
      () => {
        if (
          project === draft.project &&
          request() === draft.request &&
          param === draft.stage
        )
          $("#expand-script")?.focus();
      },
      { once: true },
    );
  };
  on("#expand-script", "click", () => openScriptEditor());
  const postWorkspace = $(".http-post-actions");
  if (postWorkspace) {
    const owner = project,
      target = request();
    const owns = () =>
      postWorkspace.isConnected &&
      project === owner &&
      request() === target &&
      page === "apis" &&
      mode === "debug" &&
      param === "after";
    const disclosure = postWorkspace.querySelector("#http-post-advanced");
    const key = httpPostAdvancedKey(target);
    const rememberDisclosure = () => {
      if (disclosure.open) {
        if (httpPostAdvanced.size >= 128 && !httpPostAdvanced.has(key))
          httpPostAdvanced.delete(httpPostAdvanced.values().next().value);
        httpPostAdvanced.add(key);
      } else httpPostAdvanced.delete(key);
    };
    on("#http-post-advanced", "toggle", () => {
      if (owns()) rememberDisclosure();
    });
    const releaseMenu = bindHTTPPostActions(postWorkspace, {
      choose(key) {
        if (!owns()) return;
        if (key === "script") openScriptEditor(true);
        else if (key === "assertions" || key === "extract")
          selectDebugParameter(key, true);
      },
      onError: (error) => toast(error.message),
    });
    releaseHTTPPostActions = () => {
      // A native details toggle event can still be queued when render replaces this editor.
      if (postWorkspace.isConnected) rememberDisclosure();
      releaseMenu();
    };
  }
  if (preWorkspace) {
    const updatePre = (change) =>
      httpPreEditors.set(preRequest, {
        ...httpPreEditors.get(preRequest),
        ...change,
      });
    on("#http-pre-advanced", "toggle", (_, disclosure) => {
      if (ownsPre()) updatePre({ advancedOpen: disclosure.open });
    });
    on("#http-pre-hide-script", "click", () => {
      if (!ownsPre()) return;
      updatePre({ scriptOpen: false });
      render();
      $("#http-pre-add")?.focus({ preventScroll: true });
    });
    const updateWaitError = (element, operation, index) => {
      const draft = httpPreWaitDrafts.read(operation);
      const issue = $(`#http-pre-wait-error-${index}`);
      element.setAttribute("aria-invalid", String(Boolean(draft)));
      issue.textContent = draft?.message || "";
      issue.hidden = !draft;
    };
    on("[data-pre-wait-ms]", "input", (_, element) => {
      const index = Number(element.dataset.preWaitMs);
      const operation = ownedWait(element, index);
      if (!operation) return;
      httpPreWaitDrafts.edit(preRequest, operation, element.value);
      updateWaitError(element, operation, index);
      mark();
    });
    on("[data-pre-wait-ms]", "keydown", (event, element) => {
      if (event.key !== "Escape") return;
      const index = Number(element.dataset.preWaitMs);
      const operation = ownedWait(element, index);
      if (!operation || !httpPreWaitDrafts.clear(operation)) return;
      element.value = String(operation.milliseconds);
      updateWaitError(element, operation, index);
      event.preventDefault();
    });
    on("[data-pre-wait-toggle]", "change", (_, element) => {
      const operation = ownedWait(
        element,
        Number(element.dataset.preWaitToggle),
      );
      if (!operation) return;
      try {
        httpPreWaitDrafts.toggle(preRequest, operation, element.checked);
      } catch (error) {
        element.checked = operation.enabled;
        throw error;
      }
      mark();
    });
    releaseHTTPPreActions = bindHTTPPreActions(preWorkspace, {
      choose(key) {
        if (!ownsPre()) return;
        if (key === "script") {
          updatePre({ scriptOpen: true });
          render();
          $("#script-code")?.focus({ preventScroll: true });
        } else if (key === "wait") {
          const index = addHTTPPreWait(preRequest);
          mark();
          render();
          $(`[data-pre-wait-ms="${index}"]`)?.focus({ preventScroll: true });
        } else if (key === "database") {
          $("#http-pre-add")?.focus({ preventScroll: true });
          databaseOperationDialog(-1, ownsPre).catch((error) =>
            toast(error.message),
          );
        }
      },
      onError: (error) => toast(error.message),
    });
  }
  const snippetWorkspace = $(".http-script-workspace");
  const snippetStage = snippetWorkspace?.dataset.httpScriptStage;
  const snippetOwnerProject = project;
  const snippetOwner = request();
  const ownsSnippets = () =>
    snippetWorkspace?.isConnected &&
    project === snippetOwnerProject &&
    request() === snippetOwner &&
    page === "apis" &&
    mode === "debug" &&
    !workspaceDocument() &&
    snippetWorkspace.closest("[data-http-response-layout]") &&
    param === snippetStage;
  if (snippetWorkspace)
    bindHTTPScriptSnippets(snippetWorkspace, {
      owns: () =>
        ownsSnippets() &&
        (snippetStage !== "after" ||
          snippetWorkspace.closest("#http-post-advanced")?.open === true),
      toggle: (folded) =>
        httpSnippetEditors.set(snippetOwner, {
          ...httpSnippetEditors.get(snippetOwner),
          [snippetStage]: folded,
        }),
      onError: (message) => toast(message),
    });
  on("#script-code", "input", (_, element) => {
    if ((preWorkspace && !ownsPre()) || (snippetWorkspace && !ownsSnippets()))
      return;
    request()[param + "Script"] = element.value;
    mark();
  });
  on("#oauth1-get", "click", async (_, button) => {
    collect();
    const requestId = current,
      projectId = project.id,
      config = structuredClone(request().auth),
      original = JSON.stringify(request().auth);
    const ownsAuth = $("#auth-type[data-debug-auth-choice]")
      ? captureDebugAuthOperation(project, request())
      : null;
    const pendingKey = projectId + ":" + requestId;
    if (pendingOAuth1.has(pendingKey)) return;
    pendingOAuth1.add(pendingKey);
    button.disabled = true;
    try {
      if (
        !confirm(
          "将向填写的OAuth1端点请求临时令牌，并在你授权后交换访问令牌。请确认端点可信；获取后不会自动保存到磁盘。继续？",
        )
      )
        return;
      const flow = await api("/oauth1/start", "POST", config);
      if (project.id !== projectId || current !== requestId)
        throw Error("项目/接口已切换，请重新开始OAuth1授权");
      if (ownsAuth && !ownsAuth(project, request()))
        throw Error("原接口认证已变化，请重新授权");
      modal(
        "OAuth1 OOB/PIN 授权",
        uiHTML`<p><a href="${esc(flow.authorizationUrl)}" target="_blank" rel="noopener noreferrer">打开服务授权页面</a></p><p>在服务页面授权后复制验证码。流程5分钟后过期；临时令牌密钥仅保留在内存。</p><label>Verifier / PIN</label><input id="oauth1-verifier" autocomplete="off">`,
        async () => {
          const target =
            project.id === projectId &&
            project.requests.find((item) => item.id === requestId);
          if (
            !target ||
            JSON.stringify(target.auth) !== original ||
            (ownsAuth && !ownsAuth(project, target))
          )
            throw Error("原接口认证已变化，请重新授权，避免覆盖修改");
          const result = await api("/oauth1/complete", "POST", {
            id: flow.id,
            verifier: $("#oauth1-verifier").value,
          });
          if (
            project.id !== projectId ||
            JSON.stringify(target.auth) !== original
          )
            throw Error("项目或认证已变化，令牌未写入");
          const currentTarget = project.requests.find(
            (item) => item.id === requestId,
          );
          if (
            !currentTarget ||
            JSON.stringify(currentTarget.auth) !== original ||
            (ownsAuth && !ownsAuth(project, currentTarget))
          )
            throw Error("接口已更新，令牌未覆盖现有修改");
          currentTarget.auth.accessToken = result.accessToken;
          currentTarget.auth.tokenSecret = result.tokenSecret;
          mark();
          render();
          toast("OAuth1令牌已获取，尚未保存到磁盘");
        },
        "交换访问令牌",
      );
    } finally {
      pendingOAuth1.delete(pendingKey);
      if (button.isConnected) button.disabled = false;
    }
  });
  on("#oauth-get", "click", async () => {
    const requestId = current,
      projectId = project.id;
    const config = structuredClone(request().auth);
    const ownsAuth = $("#auth-type[data-debug-auth-choice]")
      ? captureDebugAuthOperation(project, request())
      : null;
    const applyToken = (result) => {
      if (project.id !== projectId)
        throw Error("项目已切换，令牌未写入其他项目");
      const target = project.requests.find((item) => item.id === requestId);
      if (!target) throw Error("原请求已不存在");
      if (ownsAuth && !ownsAuth(project, target))
        throw Error("原接口认证已变化，令牌未覆盖现有修改");
      target.auth.token = result.accessToken;
      if (result.refreshToken) target.auth.refreshToken = result.refreshToken;
      mark();
      render();
      toast("OAuth 令牌已获取，尚未保存到磁盘");
    };
    if (config.grantType === "authorization_code") {
      const flow = await api("/oauth/start", "POST", config);
      if (ownsAuth && !ownsAuth(project, request()))
        throw Error("原接口认证已变化，请重新授权");
      modal(
        "OAuth 授权",
        uiHTML`<p>请先在身份提供方登记此回调地址：</p><pre>${esc(flow.redirectUri)}</pre><p><a href="${esc(flow.authorizationUrl)}" target="_blank" rel="noopener noreferrer">打开授权页面</a></p><p>授权结束后返回这里检查结果。流程 5 分钟后过期。</p>`,
        async () => {
          const status = await api("/oauth/status/" + flow.id);
          if (status.status === "error") throw Error(status.error);
          if (status.status !== "completed") throw Error("授权尚未完成");
          applyToken(status.result);
        },
        "检查授权结果",
      );
    } else applyToken(await api("/oauth/token", "POST", config));
  });
  on("#edit-operations", "click", () => {
    if (stalePre()) return;
    if (preWorkspace && httpPreWaitDrafts.pending([preRequest]))
      throw Error(waitDraftError);
    editRules(preWorkspace ? ownsPre : undefined);
  });
  on("#add-assertion", "click", () => {
    request().assertions.push({ target: "status", op: "eq", value: 200 });
    mark();
    render();
  });
  on("[data-rule]", "change", (_, e) => {
    const [i, key] = e.dataset.rule.split(":");
    let value = e.value;
    if (key === "value") {
      try {
        value = JSON.parse(value);
      } catch {}
    }
    request().assertions[i][key] = value;
    mark();
  });
  on("[data-remove-rule]", "click", (_, e) => {
    request().assertions.splice(Number(e.dataset.removeRule), 1);
    mark();
    render();
  });
  on("#add-extract", "click", () => {
    request().extract.push({ name: "token", path: "$.token" });
    mark();
    render();
  });
  on("[data-extract]", "input", (_, e) => {
    const [i, key] = e.dataset.extract.split(":");
    request().extract[i][key] = e.value;
    mark();
  });
  on("[data-remove-extract]", "click", (_, e) => {
    request().extract.splice(Number(e.dataset.removeExtract), 1);
    mark();
    render();
  });
  on(".http-action-split details", "keydown", (event, details) => {
    if (event.key !== "Escape" || !details.open) return;
    event.preventDefault();
    event.stopPropagation();
    details.open = false;
    details.querySelector("summary").focus();
  });
  on("#send-menu-curl", "click", (_, element) => {
    const details = element.closest("details");
    details.open = false;
    details.querySelector("summary").focus();
    return openCurlPreview(details.querySelector("summary"));
  });
  on("#send-menu-plan", "click", () => {
    mode = "cases";
    render();
    $("#create-case").click();
  });
  on("#save-menu-copy", "click", () => $("#duplicate").click());
  on("#save-menu-project", "click", () => save());
  on("#duplicate", "click", () => duplicateRequest(request()));
  on("#delete", "click", async (_, opener) => {
    if (graphqlDrafts.pending(request())) throw Error(unappliedGraphQL);
    if (project.settings?.nativeInheritance) {
      await changeNativeRequestLifecycle(request().id, false);
      return;
    }
    if (workspaceDocument()) throw Error("没有当前接口可删除");
    confirmOrdinaryRequestTrash(request(), opener);
  });
  on("#send", "click", send);
  const cancelForegroundRun = () =>
    runId ? api("/cancel", "POST", { id: runId }) : undefined;
  on("#cancel", "click", async (_, button) => {
    if (button.closest(".selected-sse-workbench")) {
      const attempt = sseCaptures.current(selectedSSEOwner());
      if (!sseCaptures.cancel(attempt)) {
        if (genericProtocolCapture?.cancel === button)
          return cancelForegroundRun();
        return;
      }
      paintSSECapture();
      try {
        await api("/cancel", "POST", { id: attempt.dispatch.runId });
      } catch {
        // The acknowledgement is not proof of stop either way. Only the
        // original run response or the matching terminal record can settle it.
      }
      return;
    }
    if (!caseCancellationOwner()) return cancelForegroundRun();
  });
  on("#sse-capture-check", "click", async (_, button) => {
    const attempt = sseCaptures.current(selectedSSEOwner());
    if (attempt?.phase !== "unknown" || attempt.checking) return;
    attempt.checking = true;
    paintSSECapture();
    let found = false;
    try {
      const records = await api(
        "/projects/" + attempt.owner.projectId + "/protocol-runs?type=sse",
      );
      found = sseCaptures.check(attempt, records);
    } catch {
      // The current local service could not return this history read.
    } finally {
      attempt.checking = false;
      attempt.reconciliationMissed = !found;
      paintSSECapture();
    }
    if (sseCaptures.current(selectedSSEOwner()) !== attempt) return;
    if (
      button.isConnected &&
      (document.activeElement === button ||
        document.activeElement === document.body)
    )
      (found ? $("#protocol-run") : button).focus();
  });
  on("#sse-capture-abandon", "click", () => {
    const attempt = sseCaptures.current(selectedSSEOwner());
    if (attempt?.phase !== "unknown" || attempt.checking) return;
    if (!confirm("结束这一次核对？这不会取消、重发或证明远端未执行。")) return;
    if (sseCaptures.abandon(attempt)) {
      paintSSECapture();
      $("#protocol-run").focus();
    }
  });
  on("#cancel-case-run", "click", () => {
    if (!canCancelCurrentCase()) return;
    if (caseBatch?.running) caseBatch.cancelRequested = true;
    return cancelForegroundRun();
  });
  on("#download-response-binary", "click", () => {
    const bytes = Uint8Array.from(atob(response.rawBodyBase64), (character) =>
      character.charCodeAt(0),
    );
    const url = URL.createObjectURL(
      new Blob([bytes], { type: "application/octet-stream" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "response.bin";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  async function openCurlPreview(opener) {
    if (!opener.isConnected || $("#dialog").open) return;
    collect();
    const owner = project,
      ownedRequest = request(),
      environmentId = env(),
      ownerMode = mode,
      projectIntent = projectOpenRequestSequence,
      version = editVersion,
      openingRevision = modalRevision;
    if (!owner || !ownedRequest) return;
    const ownsPreview = () =>
      opener.isConnected &&
      project === owner &&
      request() === ownedRequest &&
      env() === environmentId &&
      page === "apis" &&
      mode === ownerMode &&
      projectOpenRequestSequence === projectIntent &&
      editVersion === version &&
      modalRevision === openingRevision &&
      !workspaceDocument();
    const drawer = curlPreview.open(
      $("#curl-preview-dialog"),
      opener,
      ownsPreview,
      writeWorkbenchClipboard,
    );
    if (!drawer) return;
    try {
      const r = await api("/projects/" + owner.id + "/curl", "POST", {
        request: ownedRequest,
        environmentId,
      });
      drawer.deliver(r.curl);
    } catch (error) {
      drawer.fail(error);
    }
  }
  on("#curl", "click", (_, opener) => openCurlPreview(opener));
  on("#import,#welcome-import,#project-menu-import", "click", (_, opener) => {
    const owner = project;
    modal(
      "导入项目（手动）",
      localProjectImportMarkup(),
      () => {
        const targetProjectId = project.id;
        const revision = modalRevision;
        return submitImportForm(
          (selector) =>
            $("#dialog-content")?.querySelector(selector) || $(selector),
          () =>
            project.id === targetProjectId &&
            modalRevision === revision &&
            $("#dialog").open,
        );
      },
      "导入",
      ["welcome-import", "project-menu-import"].includes(opener.id)
        ? () => {
            if (project !== owner) return;
            const restore =
              opener.id === "project-menu-import" ? $("#new-project") : opener;
            if (restore?.isConnected) restore.focus({ preventScroll: true });
          }
        : undefined,
    );
    const shell = $("#dialog-content .local-project-import");
    if (shell) {
      bindLocalProjectImport(shell);
      bindDefinitionFileReview(shell);
    }
  });
  async function submitProjectImport({
    importMode,
    inputChanged,
    readDocument,
    openImported = false,
    saveDraft = save,
  }) {
    if (busy || saving) throw Error("请先结束当前请求或保存，再导入");
    nativeRequestLifecycle.assertCanSave(project.id);
    nativeRequestLifecycle.reloadCheckpoint();
    const targetProjectId = project.id;
    const operation = projectImports.begin(targetProjectId, importMode);
    let posted = false,
      result;
    try {
      collect();
      if (dirty) {
        if (!confirm("当前有未保存修改，先保存再导入？"))
          throw Error("导入已取消，修改仍保留");
        await operation.saveDraft(saveDraft);
      }
      if (inputChanged() || dirty || busy || saving)
        throw Error("项目、草稿或导入内容已变化，未执行导入");
      const targetProject = project,
        version = editVersion,
        openingSequence = projectOpenRequestSequence;
      const stopped = () =>
        inputChanged() ||
        project !== targetProject ||
        editVersion !== version ||
        projectOpenRequestSequence !== openingSequence ||
        dirty ||
        busy ||
        saving;
      const source = readDocument(stopped);
      const document = typeof source === "string" ? source : await source;
      if (stopped()) throw Error("项目、草稿或导入内容已变化，未执行导入");
      const body = {
        document:
          importMode === "restore" && typeof document === "string"
            ? JSON.parse(document)
            : document,
      };
      posted = true;
      result = await api(
        importMode === "restore"
          ? "/restore"
          : "/projects/" + targetProjectId + "/import",
        "POST",
        body,
      );
      if (stopped()) throw Error("导入返回时项目或草稿已变化，未替换当前内容");
      if (importMode === "restore") {
        if (!result?.id || result.id === targetProjectId)
          throw Error("恢复返回的项目身份无效");
        operation.finish();
        const list = await api("/projects");
        if (stopped())
          throw Error("恢复完成后项目或草稿已变化，未切换当前内容");
        projects = list;
        await openProject(result.id);
      } else {
        if (result?.id !== targetProjectId)
          throw Error("导入返回的项目身份不匹配");
        project = result;
        dirty = false;
        current = project.requests.at(-1)?.id;
        activeExtraTab = null;
        activeDocumentId = null;
        response = null;
        if (current && !opened.includes(current)) opened.push(current);
        if (openImported || request()?.importNotes?.length) {
          page = "apis";
          mode = request()?.importNotes?.length ? "design" : "debug";
        }
        render();
      }
      toast(
        request()?.importNotes?.length
          ? "导入完成，请确认导入提示"
          : "导入完成",
      );
    } catch (error) {
      if (posted && !error.importRejected) {
        operation.requireReconciliation();
        const guidance = importMode === "restore"
          ? "。恢复可能已创建副本，请刷新页面检查项目列表，勿直接重复恢复；当前草稿仍保留。"
          : "。导入可能已写入原项目，请重新加载核对，勿重复导入；当前草稿仍保留，请先复制需要保留的修改。";
        throw Error(uiText(error.message) + uiText(guidance));
      }
      throw error;
    } finally {
      operation.finish();
    }
  }

  async function submitImportForm(pick, ownsForm, saveDraft) {
    const importMode = pick("#import-mode").value;
    const selectedFile = pick("#import-file").files[0];
    const selectedText = pick("#import-text").value;
    const directoryFiles = Array.from(pick("#import-directory").files);
    if (["curl-file", "markdown-file"].includes(importMode)) {
      if (!selectedFile || selectedFile.size > 1024 * 1024)
        throw Error("请选择不超过 1 MiB 的本地文本文件");
      const ownsFile = () =>
        ownsForm() &&
        pick("#import-mode")?.value === importMode &&
        pick("#import-file")?.files[0] === selectedFile;
      const text = await selectedFile.text();
      if (!ownsFile()) throw Error("导入来源已变化，请重新选择文件");
      if (importMode === "curl-file")
        return openCurlDraft(text.trim(), ownsFile);
      return openMarkdownDraft(
        selectedFile.name.replace(/\.(?:md|markdown)$/i, ""),
        text,
      );
    }
    return submitProjectImport({
      importMode,
      saveDraft,
      inputChanged: () =>
        !ownsForm() ||
        pick("#import-mode")?.value !== importMode ||
        pick("#import-file")?.files[0] !== selectedFile ||
        pick("#import-text")?.value !== selectedText ||
        (importMode === "apipost-directory" &&
          (pick("#import-directory").files.length !== directoryFiles.length ||
            directoryFiles.some(
              (file, index) => pick("#import-directory").files[index] !== file,
            ))),
      readDocument: (shouldStop) =>
        importMode === "apipost-directory"
          ? selectedDirectoryDocument(directoryFiles, { shouldStop })
          : selectedFile
            ? selectedFile.text()
            : selectedText,
    });
  }
  on("#export", "click", () => {
    modal(
      "导出项目",
      uiHTML('<button id="scoped-export-open">选择资源导出定义（预览范围和依赖）</button><hr><p>以下为整项目导出；本地项目 JSON 是完整备份，包含环境及历史。</p><label>整项目格式</label><select id="export-format"><option value="native">本地项目 JSON（包含环境和历史）</option><option value="openapi">OpenAPI 3 JSON（接口定义）</option></select><p class="notice">导出内容可能包含密钥、请求凭据和响应数据，请检查后再分享。</p>') +
        graphqlExportNoticeHTML(project),
      async () => {
        await save();
        const format = $("#export-format").value;
        const data = await api(
          "/projects/" + project.id + "/export?format=" + format,
        );
        download(project.name + "." + format + ".json", data);
      },
      "导出",
    );
    bindGraphQLExportNotice($("#dialog-content"));
    $("#scoped-export-open").onclick = () => {
      try {
        openScopedDefinitionExport();
      } catch (error) {
        toast(error.message);
      }
    };
  });
  on("#locate-request", "click", () => {
    collect();
    const doc = workspaceDocument();
    const extra = visibleExtraTab();
    const protocols = {
      grpc: [project.settings?.grpcDefinitions, "data-grpc-definition"],
      socketio: [project.settings?.socketioDefinitions, "data-socketio-definition"],
    };
    let selected = doc || request();
    let folderPath = selected?.folder || "";
    let selector = doc
      ? '[data-document-index="' + project.documents.indexOf(doc) + '"]'
      : '[data-request="' + CSS.escape(current || "") + '"]';
    if (extra?.type === "folder" && extra.path) {
      selected = extra;
      folderPath = extra.path;
      selector = '[data-tree-folder="' + CSS.escape(extra.path) + '"] > summary';
    } else if (extra) {
      const [definitions, attribute] = protocols[extra.type] || [
        project.protocols, "data-protocol-id",
      ];
      const id = extra.state?.selectedId || extra.definition?.id;
      selected = definitions?.find((item) => item.id === id);
      folderPath = selected?.folder || "";
      selector = '[' + attribute + '="' + CSS.escape(id || "") + '"]';
    }
    if (!selected || selected.deletedAt || unlistedWorkspaceDrafts.has(selected))
      throw Error("没有当前接口或文档可定位");
    search = "";
    searchType = "all";
    for (const key of [...collapsedFolders]) {
      const folder = key.slice((project.id + ":").length);
      if (
        key.startsWith(project.id + ":") &&
        (folderPath === folder || folderPath.startsWith(folder + "/"))
      )
        collapsedFolders.delete(key);
    }
    page = "apis";
    render();
    const item = $(selector);
    item?.scrollIntoView({ block: "nearest" });
    item?.focus({ preventScroll: true });
  });
  on("#tree-type", "change", (_, element) => {
    searchType = element.value;
    $("#tree").innerHTML = tree();
    bindTree();
  });
  on("#save-protocol", "click", async () => {
    if (saving) throw Error("保存尚未完成，请等待");
    nativeRequestLifecycle.assertCanSave(project.id);
    projectImports.assertCanSave(project.id);
    const protocols = project.protocols || [];
    const index = protocols.findIndex(
      (existing) => existing.id === selectedProtocolId,
    );
    if (selectedProtocolId && index < 0)
      throw Error("连接定义已变化，请重新选择");
    const item = protocolDefinitionEdit(protocols[index], {
      id: selectedProtocolId || uid(),
      name: $("#protocol-name").value || "新连接",
      type: $("#protocol-type").value,
      url: $("#protocol-url").value,
      port: Number($("#protocol-port").value),
    });
    if (index < 0) protocols.push(item);
    else protocols[index] = item;
    project.protocols = protocols;
    selectedProtocolId = item.id;
    mark();
    await save();
  });
  on("#delete-protocol", "click", async () => {
    if (!selectedProtocolId) throw Error("请从目录选择已保存的连接");
    if (!confirm("删除连接定义？当前连接不会因此断开。")) return;
    project.protocols = (project.protocols || []).filter(
      (item) => item.id !== selectedProtocolId,
    );
    selectedProtocolId = "";
    mark();
    await save();
  });
  on("#session-connect", "click", () =>
    sessionController.connect({
      type: $("#protocol-type").value,
      url: $("#protocol-url").value,
      host: $("#protocol-url").value,
      port: Number($("#protocol-port").value),
    }),
  );
  on("#session-send", "click", () =>
    sessionController.send($("#protocol-message").value),
  );
  on("#session-stop", "click", () => sessionController.stop());
  on("#session-refresh", "click", () => sessionController.poll());
  on("#session-export", "click", () => {
    if (!sessionController.status().intentId) throw Error("没有会话或恢复证据");
    download("protocol-session.json", sessionController.evidence());
  });
  on("#protocol-run", "click", async (_, button) => {
    assertExecutionReady();
    const type = $("#protocol-type").value;
    const url = $("#protocol-url").value;
    const id = uid();
    const input = {
      type,
      url,
      host: url,
      port: Number($("#protocol-port").value),
      duration: Number($("#protocol-duration").value),
      message: $("#protocol-message").value,
      runId: id,
    };
    const path = "/projects/" + project.id + "/protocol";
    const owner = selectedSSEOwner();
    if (type === "sse" && owner) {
      const attempt = sseCaptures.start(owner, { runId: id, url });
      if (!attempt) throw Error("请先核对之前的采集结果，不要重复采集");
      runId = "";
      busy = true;
      paintSSECapture();
      let receipt;
      try {
        receipt = await api(path, "POST", input, { protocolReceiptRunId: id });
      } catch {
        // A transport/API exception cannot prove that the original run never
        // reached the local service or that its remote effects did not occur.
      } finally {
        sseCaptures.settle(attempt, receipt);
        busy = false;
        if (selectedSSEOwner()) paintSSECapture();
        else if ($("#protocol-run")) $("#protocol-run").disabled = false;
      }
      return;
    }
    const resultNode = $("#protocol-result");
    const cancel = $("#cancel");
    genericProtocolCapture = { cancel };
    runId = id;
    busy = true;
    button.disabled = true;
    cancel.disabled = false;
    try {
      const result = await api(path, "POST", input);
      if (resultNode.isConnected)
        resultNode.textContent = JSON.stringify(result, null, 2);
    } finally {
      genericProtocolCapture = null;
      runId = "";
      busy = false;
      if (selectedSSEOwner()) {
        if (resultNode.isConnected && type !== "sse") {
          button.disabled = false;
          cancel.disabled = true;
        } else paintSSECapture();
      } else if ($("#protocol-run")) $("#protocol-run").disabled = false;
    }
  });
  function databaseConnectionInput(type) {
    const ssh = readDatabaseSSH($, type);
    return isPreviewDatabase(type)
      ? readDatabasePreviewConnection($("#db-type"), $, type)
      : {
          type,
          filename: $("#db-path").value,
          host: $("#db-host").value,
          port:
            ["mysql", "goldendb"].includes(type)
              ? mysqlPortInput($("#db-port").value)
              : type === "mongodb"
                ? mongoPortInput($("#db-port").value)
                : Number($("#db-port").value),
          user: $("#db-user").value,
          password: $("#db-password").value,
          database: $("#db-name").value,
          ssl: $("#db-tls").checked,
          ca: $("#db-tls").checked ? $("#db-ca").value : "",
          authSource: $("#db-auth-source").value,
          ...(ssh ? { ssh } : {}),
        };
  }
  let connectionTest;
  on(".database-connection-config", "input", () => {
    connectionTest?.abort();
    connectionTest = undefined;
    $("#db-test").textContent = uiText("测试连接");
    $("#db-test-status").textContent = "";
  });
  on("#db-test", "click", async (_, button) => {
    if (connectionTest) return connectionTest.abort();
    const type = $("#db-type").value;
    const state = $("#db-test-status");
    const controller = new AbortController();
    connectionTest = controller;
    state.textContent = uiText("正在测试连接…");
    button.textContent = uiText("取消测试");
    try {
      const connection = databaseConnectionInput(type);
      const result = await api("/projects/" + project.id + "/database-test", "POST", connection, { signal: controller.signal });
      if (state.isConnected && connectionTest === controller && !controller.signal.aborted)
        state.textContent = uiText(result.connected ? "连接成功" : "连接失败");
    } catch (error) {
      if (state.isConnected && connectionTest === controller)
        state.textContent = uiText(controller.signal.aborted ? "测试已取消" : error.message);
    } finally {
      if (connectionTest === controller) {
        connectionTest = undefined;
        button.textContent = uiText("测试连接");
      }
    }
  });
  on("#db-register", "click", () => {
    const projectId = project.id;
    const type = $("#db-type").value;
    const connection = databaseConnectionInput(type);
    if (isPreviewDatabase(type)) {
      $("#db-password").value = "";
      $("#db-client-key").value = "";
    }
    modal(
      "授权数据库会话连接",
      uiHTML('<label>连接名称</label><input id="db-connection-name" value="调试数据库"><p class="notice">授权后，此项目的接口、用例和手动执行计划可使用此连接进行只读前后置查询，查询结果可进入变量、HTTP请求及历史。仅连接可信数据库；自定义函数仍可能有副作用。连接信息仅存本次应用进程内存，不写入项目或导出；重启后需重新授权。MCP、CLI和压测不获得该权限。</p>'),
      async () => {
        if (project.id !== projectId) throw Error("项目已切换，请重新操作");
        await api("/projects/" + projectId + "/database-connections", "POST", {
          ...connection,
          name: $("#db-connection-name").value,
        });
        toast("已授权本项目会话连接，重启后失效");
      },
      "确认授权",
    );
  });
  on("#db-connections", "click", async () => {
    const projectId = project.id;
    const connections = await api(
      "/projects/" + projectId + "/database-connections",
    );
    if (project.id !== projectId) return;
    modal(
      "本项目数据库会话连接",
      connections.length
        ? connections
            .map(
              (item) =>
                "<p>" +
                esc(item.name) +
                " · " +
                esc(item.type) +
                ' <button type="button" data-revoke-db="' +
                esc(item.id) +
                '">撤销</button></p>',
            )
            .join("")
        : uiHTML("<p>没有已授权连接。重启后需要重新配置。</p>"),
      () => {},
    );
    for (const button of $("#dialog-content").querySelectorAll(
      "[data-revoke-db]",
    ))
      button.onclick = async () => {
        button.disabled = true;
        try {
          await api(
            "/projects/" + projectId + "/database-connections",
            "DELETE",
            { id: button.dataset.revokeDb },
          );
          button.closest("p").textContent =
            "已撤销；运行中的结果不会再应用，后续操作会明确失败。";
        } catch (error) {
          toast(error.message, true);
          button.disabled = false;
        }
      };
  });
  let databaseDialogOpening = false;
  const databaseOperationDialog = async (index = -1, ownsWorkspace) => {
    if (databaseDialogOpening || (ownsWorkspace && !ownsWorkspace())) return;
    databaseDialogOpening = true;
    try {
      collect();
      const projectId = project.id,
        requestId = request().id,
        phase = param;
      const original =
        index >= 0 ? structuredClone(request()[phase]?.[index]) : null;
      if (index >= 0 && original?.type !== "database")
        throw Error("数据库操作已改变，请重新打开");
      const fingerprint = JSON.stringify(original),
        openingRevision = modalRevision;
      const connections = await api(
        "/projects/" + projectId + "/database-connections",
      );
      if (
        project.id !== projectId ||
        request()?.id !== requestId ||
        param !== phase ||
        (ownsWorkspace && !ownsWorkspace()) ||
        modalRevision !== openingRevision
      )
        return;
      if (
        original &&
        JSON.stringify(request()[phase]?.[index]) !== fingerprint
      ) {
        toast("操作已改变，请重新打开编辑器", true);
        return;
      }
      if (!connections.length) {
        toast("请先到配置 → 数据库连接，授权本项目的会话连接", true);
        return;
      }
      const expired =
        original &&
        !connections.some((item) => item.id === original.connectionId);
      modal(
        (original ? "编辑" : "添加") +
          (phase === "before" ? "前置" : "后置") +
          "数据库查询",
        uiHTML`<div class="form-grid"><label>会话连接</label><select id="operation-db-connection">${expired ? uiHTML('<option value="" selected>原连接已失效，请重新选择</option>') : ""}${connections.map((item) => `<option value="${esc(item.id)}" ${original?.connectionId === item.id ? "selected" : ""}>${esc(item.name)} · ${esc(item.type)}</option>`).join("")}</select><label>SQL / Redis或MongoDB查询JSON</label><textarea id="operation-db-sql">${esc(original?.sql ?? "SELECT 1 AS value")}</textarea><label>绑定参数JSON数组</label><input id="operation-db-parameters" value="${esc(JSON.stringify(original?.parameters ?? []))}"><label>结果JSON路径</label><input id="operation-db-path" value="${esc(original?.path ?? "$.rows[0].value")}"><label>运行时变量名</label><input id="operation-db-name" value="${esc(original?.name ?? "dbResult")}"></div><p class="notice">只读操作先于同阶段JavaScript执行；参数支持 {{变量}}，不直接替换SQL文本。ClickHouse数组参数使用 {p0:String} 等类型化占位符。每阶段最多5项/累计10秒。结果可进入后续HTTP请求；连接不随快照导出，重启后需明确重新选择会话连接。</p>`,
        () => {
          if (
            project.id !== projectId ||
            request()?.id !== requestId ||
            param !== phase ||
            (ownsWorkspace && !ownsWorkspace())
          )
            throw Error("接口或阶段已切换，请重新操作");
          const operations = request()[phase] || [];
          if (original && JSON.stringify(operations[index]) !== fingerprint)
            throw Error("操作已改变，请重新打开编辑器");
          const connectionId = $("#operation-db-connection").value;
          if (!connections.some((item) => item.id === connectionId))
            throw Error("请明确选择一个已授权的会话连接");
          const parameters = parseDatabaseParameterJSON(
              $("#operation-db-parameters").value,
            ),
            name = $("#operation-db-name").value.trim();
          if (!Array.isArray(parameters) || parameters.length > 1000)
            throw Error("绑定参数须为最多1000项的数组");
          if (
            !name ||
            name.length > 100 ||
            ["__proto__", "constructor", "prototype"].includes(name)
          )
            throw Error("变量名无效");
          const enabled = original?.enabled !== false;
          if (
            enabled &&
            operations.filter(
              (item, at) =>
                at !== index &&
                item.type === "database" &&
                item.enabled !== false,
            ).length >= 5
          )
            throw Error("每阶段最多5项数据库操作");
          const operation = {
            type: "database",
            connectionId,
            sql: $("#operation-db-sql").value,
            parameters,
            name,
            path: $("#operation-db-path").value,
            enabled,
          };
          request()[phase] = original
            ? operations.map((item, at) => (at === index ? operation : item))
            : [...operations, operation];
          mark();
          render();
        },
        original ? "保存查询" : "添加查询",
      );
    } finally {
      databaseDialogOpening = false;
    }
  };
  on("#add-db-operation", "click", () =>
    databaseOperationDialog(-1, preWorkspace ? ownsPre : undefined),
  );
  on("[data-edit-db-operation]", "click", (_, element) =>
    databaseOperationDialog(
      Number(element.dataset.editDbOperation),
      preWorkspace ? ownsPre : undefined,
    ),
  );
  on("[data-remove-operation]", "click", (_, element) => {
    if (stalePre()) return;
    collect();
    const index = Number(element.dataset.removeOperation),
      operations = request()[param];
    const operation = operations?.[index];
    const wait = Boolean(element.closest("[data-pre-wait-row]"));
    if (wait && !ownedWait(element, index)) return;
    if (
      !operation ||
      !confirm(
        wait
          ? "删除此请求的前置等待？"
          : "移除此声明式操作？不会修改数据库或已保存的计划快照。",
      ) ||
      stalePre() ||
      (wait &&
        (request().before !== operations || operations[index] !== operation))
    )
      return;
    operations.splice(index, 1);
    if (wait) httpPreWaitDrafts.clear(operation);
    mark();
    render();
    if (wait) $("#http-pre-add")?.focus({ preventScroll: true });
  });
  on("[data-move-operation]", "click", (_, element) => {
    if (stalePre()) return;
    collect();
    const [index, delta] = element.dataset.moveOperation.split(":").map(Number),
      operations = request()[param],
      next = index + delta;
    const wait = Boolean(element.closest("[data-pre-wait-row]"));
    if (
      (wait && !ownedWait(element, index)) ||
      !operations?.[index] ||
      next < 0 ||
      next >= operations.length ||
      ![-1, 1].includes(delta)
    )
      return;
    [operations[index], operations[next]] = [
      operations[next],
      operations[index],
    ];
    mark();
    render();
    if (wait) {
      const again = $(`[data-move-operation="${next}:${delta}"]`);
      (again?.disabled ? $(`[data-pre-wait-ms="${next}"]`) : again)?.focus({
        preventScroll: true,
      });
    }
  });
  on("[data-toggle-db-operation]", "click", (_, element) => {
    if (stalePre()) return;
    collect();
    const operations = request()[param],
      operation = operations?.[Number(element.dataset.toggleDbOperation)];
    if (operation?.type !== "database") return;
    if (
      operation.enabled === false &&
      operations.filter(
        (item) => item.type === "database" && item.enabled !== false,
      ).length >= 5
    )
      throw Error("每阶段最多5项数据库操作");
    operation.enabled = operation.enabled === false;
    mark();
    render();
  });
  on("#db-type,#db-tls", "change", updateDatabaseFields);
  on("#db-ssh-enabled,#db-ssh-auth", "change", () =>
    updateDatabaseSSH($, $("#db-type").value),
  );
  on("#db-ssh-key-file", "change", (_, input) =>
    loadDatabaseSSHKey(input, $("#db-ssh-key")),
  );
  on("#db-write", "change", (_, element) => {
    $("#db-query").textContent = uiText(element.checked
      ? "确认并执行写入"
      : "执行只读查询");
  });
  updateDatabaseFields();
  void loadDatabasePreviewCapabilities($("#db-type"), api);
  on("#db-query", "click", async () => {
    const target = $("#db-result"),
      button = $("#db-query"),
      type = $("#db-type").value;
    if (button.disabled) return;
    const connectionControls = [$("#db-type"), $("#db-tls"), $("#db-ssh-enabled"), $("#db-ssh-auth")];
    const input = isPreviewDatabase(type)
      ? {
          ...readDatabasePreviewConnection($("#db-type"), $, type),
          sql: $("#db-sql").value,
          parameters: parseDatabaseParameterJSON($("#db-params").value),
        }
      : {
          ...databaseConnectionInput(type),
          ca: $("#db-tls").checked ? $("#db-ca").value || undefined : undefined,
          allowWrite:
            ["sqlite", "postgres", "redis"].includes(type) &&
            $("#db-write").checked,
          sql: $("#db-sql").value,
          parameters: ["redis", "mongodb"].includes(type)
            ? []
            : parseDatabaseParameterJSON($("#db-params").value),
        };
    if (isPreviewDatabase(type)) {
      $("#db-password").value = "";
      $("#db-client-key").value = "";
    }
    let redisKey;
    if (input.allowWrite && type === "redis") {
      try {
        const command = JSON.parse(input.sql);
        if (
          !Array.isArray(command) ||
          typeof command[0] !== "string" ||
          command[0].toUpperCase() !== "SET" ||
          typeof command[1] !== "string" ||
          !command[1] ||
          !command[1].isWellFormed() ||
          new TextEncoder().encode(command[1]).length > 4096
        )
          throw Error(
            "Redis写入只支持明确的单键SET；键名须为1至4096字节字符串",
          );
        redisKey = JSON.stringify(command[1]);
      } catch (error) {
        $("#db-write").checked = false;
        button.textContent = uiText("执行只读查询");
        throw error;
      }
    }
    if (
      input.allowWrite &&
      !confirm(
        (type === "postgres"
          ? "即将写入 PostgreSQL：" +
            input.host +
            ":" +
            (input.port || 5432) +
            "/" +
            input.database +
            "（用户 " +
            input.user +
            "）"
          : type === "redis"
            ? "即将写入 Redis：" +
              input.host +
              ":" +
              input.port +
              "/" +
              input.database +
              "（用户 " +
              (input.user || "default") +
              "）\n目标键：" +
              redisKey
            : "即将修改SQLite文件：" + input.filename) +
          (type === "redis" ? "\n命令预览（完整命令见编辑区）：" : "\nSQL：") +
          input.sql.slice(0, 500) +
          (type === "postgres"
            ? "\n这是数据写入，请先备份。仅支持单条 INSERT / UPDATE / DELETE，不支持 RETURNING。目标行数上限1000，不包含触发器额外变更；序列与外部副作用不能回滚。提交超时结果可能不确定，不能盲目重试。继续？"
            : type === "redis"
              ? "\nSET可能覆盖现有键及其类型；未指定EX/PX/KEEPTTL会清除原TTL。单键写入不能回滚，请先备份。确认响应不等于磁盘持久化；超时结果可能不确定，不能盲目重试。继续？"
              : "\n这是数据写入，可能更新或删除记录，请先备份。单条事务限1000条计数变更；超时结果可能不确定，不能盲目重试。继续？"),
      )
    ) {
      $("#db-write").checked = false;
      button.textContent = uiText("执行只读查询");
      return;
    }
    const queryMarker = {};
    target.activeQuery = queryMarker;
    button.disabled = true;
    if (input.allowWrite)
      for (const control of connectionControls) control.disabled = true;
    target.textContent = input.allowWrite
      ? "正在执行写入，请勿重复提交…"
      : "正在查询…";
    try {
      const result = await api(
        "/projects/" + project.id + "/database",
        "POST",
        input,
      );
      if (target.isConnected && target.activeQuery === queryMarker) {
        target.textContent = JSON.stringify(result, null, 2);
        target.scrollIntoView({ block: "nearest" });
      }
    } catch (error) {
      if (target.isConnected && target.activeQuery === queryMarker) {
        target.textContent = error.message;
        target.scrollIntoView({ block: "nearest" });
      }
    } finally {
      if (button.isConnected && target.activeQuery === queryMarker) {
        button.disabled = false;
        for (const control of connectionControls) control.disabled = false;
        if (isPreviewDatabase($("#db-type")?.value))
          $("#db-tls").disabled = true;
        $("#db-write").checked = false;
        button.textContent = uiText("执行只读查询");
      }
    }
  });
  on("#archive-project", "click", async () => {
    if (!confirm("归档当前项目？文件和历史会保留，可在回收站恢复。")) return;
    project.archived = true;
    mark();
    await save();
    projects = await api("/projects");
    let next = projects.find((item) => !item.archived && !item.error);
    if (!next) {
      next = await api("/projects", "POST", { name: "默认项目" });
      projects = await api("/projects");
    }
    await openProject(next.id);
  });
  on("[data-debug-env]", "click", async (_, element) => {
    const projectId = project.id;
    const context = await api(
      "/projects/" +
        projectId +
        "/debug-variables?environmentId=" +
        encodeURIComponent(element.dataset.debugEnv),
    );
    modal(
      "调试运行时变量",
      uiHTML("<p>这是当前有效值，包含全局/环境基础值。修改仅影响本进程内此环境的调试；不写入项目文件。删除基础值会临时隐藏它，清空调试变量后恢复。持久化变量变化后，旧运行值也会失效。</p>") +
        jsonEditor(context.variables),
      async () => {
        await api("/projects/" + projectId + "/debug-variables", "PUT", {
          ...context,
          variables: JSON.parse($("#modal-json").value),
        });
        toast("运行时变量已更新");
      },
    );
  });
  on("#clear-session", "click", async () => {
    await api("/projects/" + project.id + "/clear-session", "POST", {});
    toast("临时变量已清空，后续调试使用已保存的环境值");
  });
  on("[data-edit-project-field]", "click", (_, opener) => {
    const owner = project;
    const field = opener.dataset.editProjectField;
    const nameField = field === "name";
    const title = nameField ? "项目名称" : "项目描述";
    const label = esc(uiText(title));
    const value = esc(owner[field] || "");
    const id = nameField ? "project-name" : "project-description";
    const control = nameField
      ? uiHTML`<input id="${id}" aria-label="${label}" value="${value}" maxlength="100" placeholder="请输入项目名称" required>`
      : `<textarea id="${id}" aria-label="${label}" maxlength="2000" placeholder="${esc(uiText("请输入项目描述"))}">${value}</textarea>`;
    modal(title, `<div class="project-metadata-edit">${control}<p class="field-error" role="alert" hidden></p></div>`, async () => {
      if (project !== owner || saving || page !== "settings" || settingsSection !== "settings-basic")
        throw Error("当前项目已变化，请重新打开设置");
      const input = $("#" + id);
      const next = nameField ? input.value.trim() : input.value;
      if (nameField && !next) throw Error("请输入项目名称");
      if (next === (owner[field] || "")) return;
      await writeProjectPreference(owner.id, field, () => next);
    }, "确定", () => $("[data-edit-project-field='" + field + "']")?.focus({ preventScroll: true }), (message) => {
      const feedback = $(".project-metadata-edit .field-error");
      feedback.hidden = false;
      feedback.textContent = uiText(message);
    });
    $("#" + id).focus();
    if (nameField) $("#" + id).select();
  });
  function editVariableDefinitions(environmentId) {
    const environment = environmentId
      ? project.environments.find((item) => item.id === environmentId)
      : null;
    if (environmentId && !environment) throw Error("环境不存在");
    const values = environment
      ? environment.variables
      : project.globalVariables || {};
    const definitions = environment
      ? environment.variableDefinitions || {}
      : project.globalVariableDefinitions || {};
    const rows = variableRows(values, definitions);
    const openedProjectId = project.id,
      openedRevision = project.configRevision ?? project.revision;
    let editor;
    modal(
      environment ? "变量 · " + environment.name : "全局变量 · 初始值 / 当前值",
      '<div id="variable-editor" class="variable-editor"></div>',
      () => {
        if (
          project.id !== openedProjectId ||
          (project.configRevision ?? project.revision) !== openedRevision
        )
          throw Error("项目已更新，请重新打开变量表后编辑");
        const updated = editor.read();
        if (environment) {
          const target = project.environments.find(
            (item) => item.id === environmentId,
          );
          if (!target) throw Error("环境不存在");
          target.variables = updated.values;
          target.variableDefinitions = updated.definitions;
        } else {
          project.globalVariables = updated.values;
          project.globalVariableDefinitions = updated.definitions;
        }
        mark();
        render();
      },
    );
    editor = mountVariableEditor($("#variable-editor"), rows);
  }
  on("#edit-global-definitions", "click", () => editVariableDefinitions());
  on("[data-edit-variable-definitions]", "click", (_, element) =>
    editVariableDefinitions(element.dataset.editVariableDefinitions),
  );
  on("#edit-globals", "click", () =>
    modal(
      "编辑全局变量",
      uiHTML("<p>仅编辑当前值，已有初始值和说明保持不变。删除整个变量请使用变量表。</p>") +
        jsonEditor(project.globalVariables || {}),
      () => {
        const values = JSON.parse($("#modal-json").value);
        if (!values || typeof values !== "object" || Array.isArray(values))
          throw Error("变量必须是JSON对象");
        for (const key of Object.keys(values))
          if (["__proto__", "prototype", "constructor"].includes(key))
            throw Error("变量名无效");
        project.globalVariables = values;
        mark();
        render();
      },
    ),
  );
  function editService(id) {
    const owner = project;
    const server = (owner.servers || []).find((item) => item.id === id);
    if (id && !server) throw Error("服务不存在");
    modal(
      server ? "编辑共享服务" : "新建共享服务",
      uiHTML`<label for="service-name">服务名称</label><input id="service-name" value="${esc(server?.name || "")}">${owner.environments.map((environment) => {
        const key = esc(environment.id);
        return `<label for="service-url-${key}">${esc(uiText("{name} 地址", { name: environment.name }))}</label><input id="service-url-${key}" data-service-url="${key}" value="${esc(environment.serverUrls?.[id] || "")}" placeholder="https://api.example.com">`;
      }).join("")}<p class="field-error" id="service-form-error" role="alert" hidden></p>`,
      () => {
        if (project !== owner) throw Error("当前项目已变化，请重新打开设置");
        const name = $("#service-name").value.trim();
        if (!name) throw Error("服务名称不能为空");
        const urls = [...document.querySelectorAll("[data-service-url]")].map(
          (input) => {
            const value = input.value.trim();
            if (value) {
              let parsed;
              try {
                parsed = new URL(value);
              } catch {
                throw Error("服务地址无效");
              }
              if (
                !["http:", "https:"].includes(parsed.protocol) ||
                parsed.username ||
                parsed.password
              )
                throw Error("服务地址须为不含凭据的HTTP/HTTPS URL");
            }
            return [input.dataset.serviceUrl, value.replace(/\/$/, "")];
          },
        );
        const item = server || { id: uid(), name };
        item.name = name;
        if (!server) (project.servers ??= []).push(item);
        for (const [environmentId, url] of urls) {
          const environment = project.environments.find(
            (e) => e.id === environmentId,
          );
          (environment.serverUrls ??= {})[item.id] = url;
        }
        mark();
        render();
      },
      "确定",
      () => {
        if (project !== owner) return;
        const opener = server ? `[data-edit-service="${CSS.escape(id)}"]` : "#add-service";
        $(opener)?.focus({ preventScroll: true });
      },
      (message) => {
        const error = $("#service-form-error");
        error.textContent = uiText(message);
        error.hidden = false;
      },
    );
    $("#service-name").focus();
  }
  on("#add-service", "click", () => editService());
  on("[data-edit-service]", "click", (_, e) =>
    editService(e.dataset.editService),
  );
  on("[data-delete-service]", "click", (_, e) => {
    if (
      !confirm(
        "删除共享服务？绑定该服务的接口会要求重新配置；请求数据不会删除。",
      )
    )
      return;
    project.servers = (project.servers || []).filter(
      (server) => server.id !== e.dataset.deleteService,
    );
    for (const environment of project.environments)
      if (environment.serverUrls)
        delete environment.serverUrls[e.dataset.deleteService];
    mark();
    render();
  });
  function editEnvironment(id, workspace = null) {
    const owner = project;
    let item = project.environments.find((value) => value.id === id);
    let editor;
    const apply = () => {
      if (project !== owner) throw Error("项目已变化，请重新打开环境设置");
      const values = editor.read();
      const name = $("#env-name, #edit-env-name").value.trim();
      if (item) {
        item.name = name || item.name;
        item.variables = values;
      } else {
        item = { id: uid(), name: name || "新环境", variables: values };
        project.environments.push(item);
      }
      mark();
      render();
    };
    modal(
      "环境设置",
      environmentDialogHTML(project, item, { workspace: Boolean(workspace) }),
      apply,
      "保存并关闭",
    );
    editor = mountEnvironmentDialog($("#dialog-content"), item);
    $("#environment-save-stay").onclick = () => {
      try {
        apply();
        editEnvironment(item.id, workspace);
      } catch (error) {
        toast(error.message);
      }
    };
    bindEnvironmentNavigation(workspace, editor);
    $("#dialog-content [data-env-services]").onclick = () =>
      leaveEnvironmentDraft(editor, () => editService());
  }
  function editWorkspaceGlobals(workspace, query = "") {
    const owner = project;
    const epoch = editVersion;
    const draftInputs = () => [
      project.globalVariables || {},
      project.globalVariableDefinitions || {},
    ];
    const source = draftInputs();
    const original = JSON.stringify(source);
    const rows = variableRows(...source);
    let editor, revision;
    const apply = () => {
      if (
        project !== owner ||
        epoch !== editVersion ||
        revision !== modalRevision ||
        !$("#dialog").open ||
        original !== JSON.stringify(draftInputs())
      )
        throw Error("项目或变量草稿已变化，请重新打开全局变量");
      if (!editor.changed) return;
      const next = editor.read();
      if (original === JSON.stringify([next.values, next.definitions])) return;
      owner.globalVariables = next.values;
      owner.globalVariableDefinitions = next.definitions;
      mark();
      render();
    };
    modal(
      "全局变量",
      environmentDialogShell(owner, {
        workspace: true,
        section: "globals",
        content: workspaceGlobalVariablesHTML(),
        actions:
          '<button type="button" id="environment-save-stay">保存</button>',
      }),
      apply,
      "保存并关闭",
    );
    revision = modalRevision;
    editor = mountWorkspaceGlobalVariables(
      $(".environment-global-content"),
      rows,
      query,
    );
    bindEnvironmentNavigation(workspace, editor);
    $("#environment-save-stay").onclick = () => {
      try {
        apply();
        editWorkspaceGlobals(workspace, editor.query);
      } catch (error) {
        toast(error.message);
      }
    };
  }
  function editWorkspaceParameters(workspace, initialTab) {
    const owner = project;
    const epoch = editVersion;
    const source = structuredClone(owner.settings?.globalParameters);
    const original = JSON.stringify(source);
    const issue = globalParameterWorkspaceIssue(owner.settings);
    let editor, revision;
    const apply = () => {
      if (!editor) return;
      if (
        owner !== project ||
        epoch !== editVersion ||
        revision !== modalRevision ||
        !$("#dialog").open ||
        original !== JSON.stringify(project.settings?.globalParameters) ||
        globalParameterWorkspaceIssue(project.settings)
      )
        throw Error("项目或参数草稿已变化，请重新打开全局参数");
      if (!editor.changed) return;
      const next = editor.read();
      if (JSON.stringify(source ?? {}) === JSON.stringify(next)) return;
      (owner.settings ??= {}).globalParameters = next;
      mark();
      render();
    };
    modal(
      "全局参数",
      environmentDialogShell(owner, {
        workspace: true,
        section: "parameters",
        content: workspaceGlobalParametersHTML(issue),
        actions: issue
          ? ""
          : uiHTML('<button type="button" id="environment-save-stay">保存</button>'),
      }),
      apply,
      issue ? "完成" : "保存并关闭",
    );
    revision = modalRevision;
    if (!issue) {
      editor = mountWorkspaceGlobalParameters(
        $(".environment-parameter-content"),
        source,
        initialTab,
      );
      editor.focusTab();
      $("#environment-save-stay").onclick = () => {
        try {
          apply();
          editWorkspaceParameters(workspace, editor.kind);
        } catch (error) {
          toast(error.message);
        }
      };
      on("#environment-parameter-advanced", "click", () =>
        leaveEnvironmentDraft(editor, openGlobalParameterSettings),
      );
    } else $('[data-env-section="parameters"]')?.focus();
    bindEnvironmentNavigation(workspace, editor);
  }
  function leaveEnvironmentDraft(editor, action) {
    if (editor?.changed && !confirm("放弃尚未保存的环境修改？")) return;
    return action();
  }
  function switchEnvironmentSection(section, workspace) {
    if (section === "cookies") return openCookieManager(workspace);
    if (section === "globals")
      return workspace
        ? editWorkspaceGlobals(workspace)
        : editVariableDefinitions();
    return workspace
      ? editWorkspaceParameters(workspace)
      : openGlobalParameterSettings();
  }
  function openGlobalParameterSettings() {
    $("#dialog").close();
    page = "settings";
    settingsSection = "settings-global-parameters";
    render();
    $("#parameter-scope")?.focus();
  }
  function bindEnvironmentNavigation(workspace, editor) {
    const navigate = (action) => leaveEnvironmentDraft(editor, action);
    on("#dialog-content [data-env-open]", "click", (_, button) =>
      navigate(() => editEnvironment(button.dataset.envOpen, workspace)),
    );
    on("#dialog-content [data-env-new]", "click", () =>
      navigate(() => editEnvironment(undefined, workspace)),
    );
    on("#dialog-content [data-env-current]", "click", () =>
      $("#env-name").focus(),
    );
    on("#dialog-content [data-env-section]", "click", (_, button) => {
      if (button.getAttribute("aria-current") === "page") return;
      return navigate(() =>
        switchEnvironmentSection(button.dataset.envSection, workspace),
      );
    });
  }
  on("#open-environment-settings", "click", () => {
    const owner = project,
      requestId = current,
      dialog = $("#dialog");
    const opening = openCookieManager({
      bindNavigation: bindEnvironmentNavigation,
    });
    if (dialog.open && dialog.querySelector(".environment-dialog--workspace"))
      dialog.addEventListener(
        "close",
        () => {
          if (
            !dialog.open &&
            project === owner &&
            page === "apis" &&
            current === requestId
          )
            $("#open-environment-settings")?.focus({ preventScroll: true });
        },
        { once: true },
      );
    return opening;
  });
  on("#add-env", "click", () => editEnvironment());
  on("[data-edit-env]", "click", (_, e) => editEnvironment(e.dataset.editEnv));
  on("[data-delete-env]", "click", (_, e) => {
    if (project.environments.length === 1) throw Error("至少保留一个环境");
    project.environments = project.environments.filter(
      (v) => v.id !== e.dataset.deleteEnv,
    );
    if (project.currentEnvironmentId === e.dataset.deleteEnv)
      project.currentEnvironmentId = project.environments[0].id;
    for (const plan of project.plans)
      if (plan.environmentId === e.dataset.deleteEnv)
        plan.environmentId = project.environments[0].id;
    mark();
    render();
  });
  on("#mock-enabled", "change", (_, e) => {
    project.settings ??= {};
    project.settings.mockEnabled = e.checked;
    mark();
  });
  on("#edit-mock-rules", "click", () => {
    modal(
      "条件响应期望",
      uiHTML`<p>target 支持 method、query.key、headers.name、body.path。操作 eq / neq / contains / exists；最多100条规则，延迟最多5000ms。</p>${jsonEditor(request().mockRules?.length ? request().mockRules : [{ name: "示例规则", enabled: false, conditions: [{ target: "query.role", op: "eq", value: "admin" }], response: { status: 200, headers: { "content-type": "application/json" }, body: '{"role":"admin"}', delayMs: 0 } }])}`,
      async () => {
        request().mockRules = JSON.parse($("#modal-json").value);
        mark();
        await save();
      },
    );
  });
  on("#add-example", "click", () => editExample());
  const mockExampleOwner = project;
  const mockExampleRequest = request();
  const ownsMockExample = (element) =>
    element.isConnected &&
    page === "apis" &&
    mode === "mock" &&
    project === mockExampleOwner &&
    request() === mockExampleRequest;
  on("[data-delete-example]", "click", (_, element) => {
    if (!ownsMockExample(element)) return;
    const examples = mockExampleRequest.examples,
      index = Number(element.dataset.deleteExample),
      row = examples[index];
    if (!Number.isInteger(index) || !row) throw Error("响应示例不存在");
    if (
      !confirm(
        "移除响应示例 " +
          JSON.stringify(row.name || "未命名") +
          (debugExampleDrafts.read(row)
            ? "？该示例未完成的正文草稿也将丢弃。"
            : "？"),
      )
    )
      return;
    if (!ownsMockExample(element) || examples[index] !== row) return;
    examples.splice(index, 1);
    debugExampleDrafts.clear(row);
    mark();
    render();
  });
  on("[data-edit-example]", "click", (_, e) => {
    if (ownsMockExample(e)) editExample(Number(e.dataset.editExample));
  });
  async function useMock(index) {
    if (saving) throw Error("正在保存，请完成后再切换Mock调试");
    collect();
    const projectId = project.id,
      requestId = current;
    const target = mockDebugTarget(
      location.origin,
      projectId,
      request(),
      index,
    );
    if (dirty) await save();
    if (project.id !== projectId || current !== requestId || dirty)
      throw Error("接口或内容已变化，未切换Mock地址，请确认后重试");
    Object.assign(request(), target);
    expireLiteralURLQueryRows(project, request());
    mode = "debug";
    mark();
    render();
  }
  on("#use-mock", "click", () => useMock());
  on("[data-use-example]", "click", (_, element) =>
    useMock(Number(element.dataset.useExample)),
  );
  async function editInterfaceCase(id) {
    collect();
    const item = (project.cases || []).find((candidate) => candidate.id === id);
    const source = item?.sourceRequestId || current;
    const ownerProjectId = project.id;
    let caseModalRevision;
    const saveCase = async () => {
      if (busy || saving) throw Error("请先结束当前请求或保存，再保存用例");
      nativeRequestLifecycle.assertCanSave(project.id);
      const input = {
        name: $("#case-name")?.value,
        folderId: $("#case-folder")?.value,
        requestText: $("#modal-json")?.value,
      };
      const inputChanged = () =>
        project.id !== ownerProjectId ||
        modalRevision !== caseModalRevision ||
        !$("#dialog")?.open ||
        $("#case-name")?.value !== input.name ||
        $("#case-folder")?.value !== input.folderId ||
        $("#modal-json")?.value !== input.requestText;
      if (inputChanged()) throw Error("项目或用例窗口已变化，未保存用例");
      const requestSnapshot = JSON.parse(input.requestText);
      const operation = projectImports.begin(ownerProjectId, "case");
      let posted = false;
      try {
        collect();
        if (dirty) {
          if (!confirm("当前有未保存修改，先保存再保存用例？"))
            throw Error("用例保存已取消，修改仍保留");
          await operation.saveDraft(save);
        }
        if (inputChanged() || dirty || busy || saving)
          throw Error("项目、草稿或用例内容已变化，未保存用例");
        const targetProject = project,
          version = editVersion,
          openingSequence = projectOpenRequestSequence;
        posted = true;
        const result = await api(
          "/projects/" + ownerProjectId + "/cases",
          "POST",
          {
            id: item?.id,
            name: input.name,
            sourceRequestId: source,
            folderId: input.folderId,
            request: requestSnapshot,
            functions: item?.functions,
            createdAt: item?.createdAt,
          },
        );
        if (
          inputChanged() ||
          project !== targetProject ||
          editVersion !== version ||
          projectOpenRequestSequence !== openingSequence ||
          dirty ||
          busy ||
          saving ||
          result?.project?.id !== ownerProjectId
        )
          throw Error("用例返回时项目或草稿已变化，未替换当前内容");
        project = result.project;
        render();
      } catch (error) {
        if (posted) {
          operation.requireReconciliation();
          throw Error(
            error.message +
              "。用例可能已写入原项目，请重新加载核对，勿直接重复提交；当前草稿仍保留。",
          );
        }
        throw error;
      } finally {
        operation.finish();
      }
    };
    modal(
      item ? "编辑接口用例" : "新建接口用例",
      uiHTML`<div class="interface-case-editor"><div class="interface-case-scroll"><div class="interface-case-fields"><label for="case-name">用例名称<input id="case-name" value="${esc(item?.name || "新用例")}"></label><label for="case-folder">分组<select id="case-folder"><option value="">根目录</option>${(
        project.caseFolders || []
      )
        .filter((f) => f.sourceRequestId === source)
        .map(
          (f) =>
            `<option value="${esc(f.id)}" ${item?.folderId === f.id ? "selected" : ""}>${esc(caseFolderPath(project.caseFolders, f.id))}</option>`,
        )
        .join(
          "",
        )}</select></label></div><label for="modal-json">独立请求快照</label>${jsonEditor(item?.request || request())}</div><p id="case-save-error" role="alert"></p></div>`,
      async () => {
        const message = $("#case-save-error");
        if (message) message.textContent = "";
        try {
          await saveCase();
        } catch (error) {
          if (
            modalRevision === caseModalRevision &&
            $("#dialog")?.open &&
            message?.isConnected
          )
            message.textContent = error.message;
          throw error;
        }
      },
      "保存",
    );
    caseModalRevision = modalRevision;
  }
  function editCaseFolder(id) {
    const folder = (project.caseFolders || []).find((f) => f.id === id);
    const source = folder?.sourceRequestId || current;
    modal(
      folder ? "编辑用例分组" : "新建用例分组",
      uiHTML`<label>名称</label><input id="case-folder-name" maxlength="200" value="${esc(folder?.name || "")}"><label>父分组</label><select id="case-folder-parent"><option value="">根目录</option>${(
        project.caseFolders || []
      )
        .filter((f) => f.sourceRequestId === source && f.id !== id)
        .map(
          (f) =>
            `<option value="${esc(f.id)}" ${folder?.parentId === f.id ? "selected" : ""}>${esc(caseFolderPath(project.caseFolders, f.id))}</option>`,
        )
        .join(
          "",
        )}</select><p class="muted">仅组织用例，不改变请求快照。只能删除空分组。</p>`,
      async () => {
        saveCaseFolder(
          project,
          id,
          {
            name: $("#case-folder-name").value,
            sourceRequestId: source,
            parentId: $("#case-folder-parent").value,
          },
          uid(),
        );
        mark();
        await save();
        render();
      },
    );
  }
  on("#new-case-folder", "click", () => editCaseFolder());
  on("[data-edit-case-folder]", "click", (event, element) => {
    event.preventDefault();
    event.stopPropagation();
    editCaseFolder(element.dataset.editCaseFolder);
  });
  on("[data-delete-case-folder]", "click", async (event, element) => {
    event.preventDefault();
    event.stopPropagation();
    if (!confirm("删除这个空用例分组？不会删除任何用例。")) return;
    removeEmptyCaseFolder(project, element.dataset.deleteCaseFolder);
    mark();
    await save();
    render();
  });
  const casePanel = $(".case-populated-layout");
  if (casePanel) {
    const owner = project,
      source = current;
    const ownsSelection = () =>
      casePanel.isConnected &&
      project === owner &&
      current === source &&
      mode === "cases";
    const all = casePanel.querySelector("#select-all-cases");
    const rows = [...casePanel.querySelectorAll("[data-select-case]")];
    const counter = casePanel.querySelector("[data-case-selection-count]");
    const actions = casePanel.querySelector(".case-selected-actions");
    const syncSelection = () => {
      const selected = selectedInterfaceCases();
      all.checked = rows.length > 0 && selected.size === rows.length;
      all.indeterminate = selected.size > 0 && selected.size < rows.length;
      for (const row of rows) {
        row.checked = selected.has(row.dataset.selectCase);
        row
          .closest(".interface-case-row")
          .classList.toggle("case-row-selected", row.checked);
      }
      counter.toggleAttribute("data-empty", !selected.size);
      counter.textContent = "已选 " + selected.size + " 项";
      actions.hidden = !selected.size;
      for (const button of actions.querySelectorAll("button"))
        button.disabled = busy || !selected.size;
    };
    syncSelection();
    all.addEventListener("change", () => {
      if (!ownsSelection() || busy || all.disabled) return;
      caseSelections.set(
        owner.id + ":" + source,
        new Set(all.checked ? rows.map((row) => row.dataset.selectCase) : []),
      );
      syncSelection();
    });
    for (const row of rows)
      row.addEventListener("change", () => {
        if (!ownsSelection() || busy || row.disabled) return;
        const selected = selectedInterfaceCases();
        if (row.checked) selected.add(row.dataset.selectCase);
        else selected.delete(row.dataset.selectCase);
        syncSelection();
      });
  }
  on("#move-selected-cases", "click", () => {
    const ids = [...selectedInterfaceCases()],
      source = current;
    modal(
      "批量移动用例",
      uiHTML`<p>移动 ${ids.length} 个用例，不改变请求快照。</p><label>目标分组</label><select id="case-move-target"><option value="">根目录</option>${(
        project.caseFolders || []
      )
        .filter((f) => f.sourceRequestId === source)
        .map(
          (f) =>
            `<option value="${esc(f.id)}">${esc(caseFolderPath(project.caseFolders, f.id))}</option>`,
        )
        .join("")}</select>`,
      async () => {
        moveSelectedCases(project, source, ids, $("#case-move-target").value);
        mark();
        await save();
        render();
      },
    );
  });
  on("#delete-selected-cases", "click", async () => {
    const ids = [...selectedInterfaceCases()];
    if (
      !ids.length ||
      !confirm(
        `删除选中的 ${ids.length} 个接口用例？历史执行记录及分组仍保留。`,
      )
    )
      return;
    deleteSelectedCases(project, current, ids);
    mark();
    await save();
    caseSelections.delete(project.id + ":" + current);
    render();
  });
  on("#new-interface-case", "click", () => editInterfaceCase());
  on("[data-edit-case]", "click", (_, e) =>
    editInterfaceCase(e.dataset.editCase),
  );
  on("[data-delete-case]", "click", async (_, e) => {
    if (!confirm("删除此接口用例？历史执行记录仍保留。")) return;
    project.cases = (project.cases || []).filter(
      (item) => item.id !== e.dataset.deleteCase,
    );
    mark();
    await save();
    render();
  });
  async function runInterfaceCaseBatch(ids) {
    assertExecutionReady();
    const projectId = project.id,
      source = current;
    if (dirty) await save();
    if (dirty || project.id !== projectId || current !== source)
      throw Error("当前接口已变化，请重新选择用例");
    const selected = new Set(ids),
      items = caseRunOrder(project, source).filter((item) =>
        selected.has(item.id),
      );
    if (
      selected.size !== ids.length ||
      items.length !== ids.length ||
      !items.length ||
      items.length > 100
    )
      throw Error("单次运行须选择当前接口的1至100个不同用例");
    const environmentId = env();
    caseResults.clear(projectId, ids);
    const batch = (caseBatch = {
      projectId,
      sourceRequestId: source,
      running: true,
      cancelRequested: false,
      total: items.length,
      completed: 0,
      passed: 0,
      failed: 0,
    });
    busy = true;
    runId = null;
    render();
    try {
      const summary = await runCaseBatch(
        items,
        async (item) => {
          runId = uid();
          const result = await api(
            "/projects/" + projectId + "/execute",
            "POST",
            {
              request: {
                ...item.request,
                name: item.name,
                serviceSnapshot: true,
              },
              functions: item.functions,
              environmentId,
              runId,
            },
          );
          const evidence = caseEvidence(result);
          caseResults.set(projectId, item.id, evidence, { collapsed: true });
          const latest = await api("/projects/" + projectId);
          if (project.id === projectId) {
            project.history = latest.history;
            const adoption = adoptVariableWrites(
              project,
              latest,
              result.variableWrites,
            );
            if (adoption === "none") project.revision = latest.revision;
            if (adoption === "conflict")
              toast("变量已保存，但项目还有其他变更；请重新加载并检查后再保存");
          }
          runId = null;
          return evidence;
        },
        {
          shouldStop: () => batch.cancelRequested,
          onProgress: (progress) => {
            Object.assign(batch, progress);
            render();
          },
        },
      );
      Object.assign(batch, summary);
      const completedIds = new Set(summary.results.map((entry) => entry.id));
      for (const item of items)
        if (!completedIds.has(item.id))
          caseResults.set(
            projectId,
            item.id,
            {
              outcome: "not-run",
              reason: summary.cancelled
                ? "本批次已取消，未发送此用例"
                : "本批次已停止，未发送此用例",
            },
            { collapsed: true },
          );
      for (const entry of summary.results)
        if (entry.error)
          caseResults.set(
            projectId,
            entry.id,
            { outcome: "error", error: entry.error },
            { collapsed: true },
          );
    } catch (error) {
      batch.stoppedOnError = true;
      for (const item of items)
        if (!caseResults.results(projectId).has(item.id))
          caseResults.set(
            projectId,
            item.id,
            {
              outcome: "not-run",
              reason: "批次未完成启动或已中止，未记录此用例执行",
            },
            { collapsed: true },
          );
      throw error;
    } finally {
      batch.running = false;
      batch.currentName = undefined;
      busy = false;
      runId = null;
      render();
    }
  }
  on("#run-selected-cases", "click", () =>
    runInterfaceCaseBatch([...selectedInterfaceCases()]),
  );
  on("#run-all-cases", "click", () =>
    runInterfaceCaseBatch(
      caseRunOrder(project, current).map((item) => item.id),
    ),
  );
  on("[data-run-case]", "click", async (_, e) => {
    const source = current,
      caseId = e.dataset.runCase,
      write = await prepareProjectWrite("execution");
    let posted = false,
      ownsBusy = false;
    try {
      write.assertCurrent();
      if (current !== source) throw Error("当前接口已变化，未执行用例");
      const item = project.cases.find((candidate) => candidate.id === caseId);
      if (!item) throw Error("用例已不存在");
      const environmentId = env();
      busy = true;
      ownsBusy = true;
      singleCaseRun = { projectId: write.projectId, sourceRequestId: source };
      runId = uid();
      render();
      posted = true;
      const result = await api(
        "/projects/" + write.projectId + "/execute",
        "POST",
        {
          request: { ...item.request, name: item.name, serviceSnapshot: true },
          functions: item.functions,
          environmentId,
          runId,
        },
      );
      caseResults.set(write.projectId, caseId, result);
      const latest = await api("/projects/" + write.projectId);
      write.assertCurrent(latest);
      project = latest;
    } catch (error) {
      if (posted) throw write.uncertain(error);
      throw error;
    } finally {
      if (ownsBusy) {
        busy = false;
        runId = null;
        singleCaseRun = null;
      }
      write.operation.finish();
      render();
    }
  });
  on(
    "#load-count,#load-concurrency,#load-data,#load-mode,#load-duration",
    "input",
    () => {
      loadOptions.set(project.id + ":" + current, {
        mode: $("#load-mode").value,
        durationSeconds: $("#load-duration").value,
        count: $("#load-count").value,
        concurrency: $("#load-concurrency").value,
        dataCSV: $("#load-data").value,
      });
    },
  );
  on("#load-data-file", "change", async (_, element) => {
    const file = element.files?.[0];
    if (!file) return;
    if (file.size > 65536) throw Error("压测CSV超过64 KiB");
    const key = project.id + ":" + current,
      target = $("#load-data"),
      before = target.value;
    const bytes = await file.arrayBuffer();
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    parseLoadCSV(text);
    if (
      !element.isConnected ||
      $("#load-data") !== target ||
      target.value !== before ||
      project.id + ":" + current !== key ||
      busy
    )
      return;
    target.value = text;
    target.dispatchEvent(new Event("input", { bubbles: true }));
    element.value = "";
  });
  on("#load-run", "click", async () => {
    assertExecutionReady();
    if (httpPreWaitDrafts.pending([request()])) throw Error(waitDraftError);
    collect();
    const count = Number($("#load-count").value),
      concurrency = Number($("#load-concurrency").value),
      dataCSV = $("#load-data").value;
    const timing = loadTiming({
      mode: $("#load-mode").value,
      durationSeconds: Number($("#load-duration").value),
    });
    parseLoadCSV(dataCSV);
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > 100 ||
      !Number.isInteger(concurrency) ||
      concurrency < 1 ||
      concurrency > 10
    )
      throw Error("压测次数须为1至100整数，并发须为1至10整数");
    if (
      !confirm("确认你有权执行此次压测，以及其中脚本和子请求可能产生的副作用？")
    )
      return;
    loadOptions.set(project.id + ":" + current, {
      ...timing,
      durationSeconds: $("#load-duration").value,
      count,
      concurrency,
      dataCSV,
    });
    const owner = {
      projectId: project.id,
      requestId: current,
      result: null,
      running: true,
    };
    const requestDraft = request(),
      environmentId = env();
    loadResult = owner;
    busy = true;
    runId = uid();
    render();
    try {
      const result = await api(
        "/projects/" + owner.projectId + "/load",
        "POST",
        {
          ...timing,
          request: requestDraft,
          environmentId,
          count,
          concurrency,
          dataCSV,
          runId,
        },
      );
      if (loadResult === owner && project.id === owner.projectId)
        owner.result = result;
    } finally {
      owner.running = false;
      busy = false;
      render();
    }
  });
  function changePlanSteps(plan) {
    if (visiblePlanDraft()?.id !== plan.id) return savePlan(plan);
    planDrafts.set(project.id, plan);
    editVersion++;
    render();
  }
  on("#new-plan", "click", () => {
    let draft = planDrafts.get(project.id);
    if (!draft) {
      draft = { id: uid(), name: "", description: "", environmentId: env(), steps: [], statusPolicy: "strict200" };
      planDrafts.set(project.id, draft);
    }
    planId = draft.id;
    planTab = "plans";
    render();
    $("#plan-name")?.focus({ preventScroll: true });
  });
  on("#create-case", "click", () => {
    collect();
    modal(
      "新建执行计划",
      uiHTML('<label for="plan-name">计划名称</label><input id="plan-name" value="业务流程验证"><p class="muted">保存当前接口快照，后续接口变更不会影响计划。</p>'),
      async () => {
        const source = request();
        const steps = source
          ? [{ request: snapshotInterfaceForPlan(source) }]
          : [];
        page = "plans";
        await savePlan({
          name: $("#plan-name").value,
          environmentId: env(),
          steps,
        });
      },
    );
  });
  on("[data-plan-tab]", "click", (_, element) => {
    planTab = element.dataset.planTab;
    render();
  });
  on("[data-step-drag]", "dragstart", (event, element) => {
    event.dataTransfer.setData("text/plain", element.dataset.stepDrag);
    event.dataTransfer.effectAllowed = "move";
  });
  on("[data-step-drag]", "dragover", (event) => event.preventDefault());
  on("[data-step-drag]", "drop", async (event, element) => {
    assertExecutionReady();
    event.preventDefault();
    const from = Number(event.dataTransfer.getData("text/plain")),
      to = Number(element.dataset.stepDrag);
    const plan = currentPlan();
    if (
      !Number.isInteger(from) ||
      from < 0 ||
      from >= plan.steps.length ||
      from === to
    )
      return;
    const [step] = plan.steps.splice(from, 1);
    plan.steps.splice(to, 0, step);
    await changePlanSteps(plan);
  });
  on("[data-plan]", "click", (_, e) => {
    planId = e.dataset.plan;
    planTab = "plans";
    render();
  });
  on("#plan-name,#plan-description", "input", (_, element) => {
    const plan = currentPlan();
    if (plan) {
      plan[element.id === "plan-name" ? "name" : "description"] = element.value;
      if (plan === visiblePlanDraft()) editVersion++;
      else mark();
    }
  });
  on("#save-plan-details", "click", async (_, button) => {
    const draft = visiblePlanDraft();
    const ownerId = project.id;
    const plan = structuredClone(currentPlan());
    plan.name = $("#plan-name").value.trim();
    if (!plan.name) throw Error("计划名称不能为空");
    plan.description = $("#plan-description").value;
    plan.source = "manual";
    plan.updatedAt = new Date().toISOString();
    if (draft) delete plan.id;
    button.disabled = true;
    try {
      await savePlan(plan);
      if (draft && planDrafts.get(ownerId) === draft) planDrafts.delete(ownerId);
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  });
  on("#delete-plan", "click", async () => {
    if (busy) throw Error("请等待执行结束");
    if (visiblePlanDraft()) {
      planDrafts.delete(project.id);
      planId = "";
      render();
      $("#new-plan")?.focus({ preventScroll: true });
      return;
    }
    if (!confirm("删除这个执行计划？已有执行记录仍保留。")) return;
    project.plans = project.plans.filter((p) => p.id !== planId);
    planId = "";
    mark();
    await save();
    render();
  });
  on("#edit-plan", "click", () => {
    const p = project.plans.find((p) => p.id === planId);
    modal("编辑计划 JSON", jsonEditor(p), () =>
      savePlan(JSON.parse($("#modal-json").value)),
    );
  });
  on("#edit-plan-structure", "click", () => {
    assertExecutionReady();
    const owner = project,
      selected = planId,
      version = editVersion,
      original = project.plans.find((item) => item.id === selected);
    let collectStructure, dialogVersion;
    const assertCurrent = () => {
      if (
        project !== owner ||
        planId !== selected ||
        editVersion !== version ||
        project.plans.find((item) => item.id === selected) !== original ||
        modalRevision !== dialogVersion ||
        !$("#dialog").open
      )
        throw Error("项目、计划或草稿已变化，请重新打开结构编辑器");
      assertExecutionReady();
    };
    modal(
      "编辑步骤结构",
      planStructureEditor(),
      () => savePlan(collectStructure()),
      "保存结构",
    );
    dialogVersion = modalRevision;
    collectStructure = bindPlanStructureEditor($("#dialog-content"), original, {
      requests: structuredClone(owner.requests),
      assertCurrent,
      preview: async (candidate) => {
        assertCurrent();
        const receipt = await api(
          "/projects/" + owner.id + "/plans-validate",
          "POST",
          {
            ...candidate,
            projectConfigRevision: owner.configRevision ?? owner.revision,
          },
        );
        assertCurrent();
        if (
          receipt?.valid !== true ||
          receipt.project_id !== owner.id ||
          receipt.projectConfigRevision !==
            (owner.configRevision ?? owner.revision)
        )
          throw Error("结构预检回执不匹配，未修改草稿");
      },
    });
  });
  on("#add-step", "click", async () => {
    assertExecutionReady();
    const plan = currentPlan();
    const selected = selectedPlanStepIds();
    if (!plan || !selected.length) return;
    const requests = new Map(
      project.requests
        .filter((item) => !item.deletedAt)
        .map((item) => [item.id, item]),
    );
    const steps = selected.map((id) => {
      const request = requests.get(id);
      if (!request) throw Error("所选接口已变化，请重新选择");
      return { id: uid(), name: request.name, request: snapshotInterfaceForPlan(request), enabled: true };
    });
    await changePlanSteps({ ...plan, steps: [...plan.steps, ...steps] });
  });
  const stepPicker = $("#plan-step-picker");
  const selectedPlanStepIds = stepPicker
    ? bindPlanPickerTree(stepPicker, (count) => {
        $("#add-step").disabled = !count;
        stepPicker.querySelector(":scope > summary").textContent = count
          ? "已选 " + count + " 个接口"
          : "选择要执行的接口";
      })
    : () => [];
  on("#plan-step-picker", "keydown", (event, picker) => {
    if (event.key !== "Escape" || !picker.open) return;
    event.preventDefault();
    picker.open = false;
    picker.querySelector("summary").focus();
  });
  on("#plan-step-picker", "focusout", (event, picker) => {
    if (
      picker.open &&
      event.relatedTarget &&
      !picker.contains(event.relatedTarget)
    )
      picker.open = false;
  });
  on(".plans-page", "click", (event) => {
    const picker = $("#plan-step-picker");
    if (picker?.open && !event.composedPath().includes(picker))
      picker.open = false;
  });
  on("#plan-step-picker", "toggle", (_, picker) => {
    if (picker.open) picker.querySelector("input[type=search]").focus();
  });
  on("#plan-status-policy", "change", async (_, e) => {
    assertExecutionReady();
    const plan = project.plans.find((item) => item.id === planId);
    plan.statusPolicy = e.value;
    await savePlan(plan);
  });
  on("#plan-env", "change", (_, e) => {
    assertExecutionReady();
    const p = currentPlan();
    p.environmentId = e.value;
    return changePlanSteps(p);
  });
  on("[data-step-enable]", "change", (_, e) => {
    assertExecutionReady();
    const p = currentPlan();
    p.steps[e.dataset.stepEnable].enabled = e.checked;
    return changePlanSteps(p);
  });
  on("[data-step-up]", "click", (_, e) => {
    assertExecutionReady();
    const p = currentPlan(),
      i = Number(e.dataset.stepUp);
    [p.steps[i - 1], p.steps[i]] = [p.steps[i], p.steps[i - 1]];
    return changePlanSteps(p);
  });
  on("[data-step-delete]", "click", (_, e) => {
    assertExecutionReady();
    const p = currentPlan();
    p.steps.splice(Number(e.dataset.stepDelete), 1);
    return changePlanSteps(p);
  });
  on("[data-step-edit]", "click", (_, e) => {
    const p = currentPlan(),
      i = Number(e.dataset.stepEdit);
    let collectEdits;
    modal("编辑步骤快照", stepEditor(p.steps[i]), () => {
      const candidate = structuredClone(p);
      candidate.steps[i] = collectEdits();
      return changePlanSteps(candidate);
    });
    collectEdits = bindStepEditor($("#dialog-content"), p.steps[i]);
  });
  on("#run-plan", "click", async () => {
    const selectedPlan = planId,
      write = await prepareProjectWrite("execution");
    let posted = false,
      ownsBusy = false;
    try {
      write.assertCurrent();
      if (planId !== selectedPlan) throw Error("计划选择已变化，未执行");
      busy = true;
      ownsBusy = true;
      runId = uid();
      render();
      posted = true;
      const result = await api(
        "/projects/" + write.projectId + "/run",
        "POST",
        {
          planId: selectedPlan,
          runId,
        },
      );
      if (project.id === write.projectId) lastRun = result;
      const updated = await api("/projects/" + write.projectId);
      write.assertCurrent(updated);
      project = updated;
      if (planId === selectedPlan) planTab = "runs";
    } catch (error) {
      if (posted) throw write.uncertain(error);
      throw error;
    } finally {
      if (ownsBusy) busy = false;
      write.operation.finish();
      render();
    }
  });
  const bindRunExports = () =>
    on("[data-export-run]", "click", (_, e) =>
      download(
        "run-" + e.dataset.exportRun + ".json",
        lastRun?.id === e.dataset.exportRun
          ? lastRun
          : project.runs.find((r) => r.id === e.dataset.exportRun),
      ),
    );
  bindRunExports();
  on("#refresh-plan-history", "click", async (_, button) => {
    if (busy || saving) throw Error("请先结束当前执行或保存，再刷新记录");
    const owner = project,
      opening = projectOpenSequence,
      version = editVersion,
      previousRun = lastRun,
      previousRuns = project.runs,
      target = $("#plan-run-records"),
      status = $("#plan-history-refresh-status");
    const isCurrent = () =>
      project === owner &&
      projectOpenSequence === opening &&
      editVersion === version &&
      lastRun === previousRun &&
      !busy &&
      !saving &&
      page === "plans" &&
      planTab === "runs" &&
      target.isConnected;
    let replacedFocus = null;
    button.disabled = true;
    status.textContent = "正在只读刷新已保存记录…";
    try {
      const runs = await refreshPlanHistory({
        owner,
        read: (id) => api("/projects/" + id),
        isCurrent,
      });
      if (!isCurrent() || owner.runs !== previousRuns)
        throw Error("页面或执行记录已变化，未替换记录；请重新刷新");
      // Do not call render/openProject: they may replace editors. In particular,
      // this GET cannot acknowledge an uncertain write or advance CAS revisions.
      const html = renderRuns(
        previousRun
          ? [previousRun, ...runs.filter((run) => run.id !== previousRun.id)]
          : runs,
        previousRun,
      );
      replacedFocus = capturePlanHistoryFocus(target, document.activeElement);
      owner.runs = runs;
      target.innerHTML = html;
      bindRunExports();
      status.textContent = "已刷新已保存记录；草稿和项目版本未变。";
    } catch (error) {
      if (status.isConnected) status.textContent = error.message;
    } finally {
      if (button.isConnected) button.disabled = false;
      restorePlanHistoryFocus(target, button, replacedFocus);
    }
  });
  on("#history-project-reload", "click", () => openProject(project.id));
  on("#project-reload", "click", async () => {
    collect();
    const id = project.id;
    projectLocations.delete(id);
    await openProject(id);
  });
  const historyRoot = $(".recent-http-history");
  if (historyRoot) {
    const owner = project,
      openedVersion = projectOpenSequence;
    const active = () =>
      page === "history" &&
      historyRoot.isConnected &&
      project === owner &&
      projectOpenSequence === openedVersion;
    const state = () => ({
      dirty: dirty || graphqlDrafts.hasProject(owner),
      busy,
      saving,
    });
    const loadSaved = (id) =>
      api("/projects/" + encodeURIComponent(id) + "/recent-saved-definitions");
    const canSelectSaved = (receipt) => {
      if (!active() || !recentSavedTrashAvailable(owner, receipt, state()))
        return false;
      try {
        nativeRequestLifecycle.assertCanSave(owner.id);
        projectImports.assertCanSave(owner.id);
        return true;
      } catch {
        return false;
      }
    };
    bindRecentHistoryFilter(historyRoot, {
      projectId: owner.id,
      active,
      loadSaved,
      canSelectSaved,
      previewSaved: (opener, row, receipt) =>
        openRecentPreview($("#recent-preview"), {
          kind: "saved",
          opener,
          async render(signal) {
            const query = new URLSearchParams({
              requestId: row.requestId,
              historyId: "current",
            });
            const version = await api(
              "/projects/" +
                encodeURIComponent(owner.id) +
                "/definition-history/version?" +
                query,
              "GET",
              undefined,
              { signal },
            );
            if (
              !active() ||
              version.projectId !== owner.id ||
              version.configRevision !== receipt.configRevision ||
              version.requestId !== row.requestId ||
              version.version !== row.version ||
              version.createdAt !== row.currentCreatedAt ||
              version.definition?.id !== row.requestId ||
              version.definition.deletedAt
            )
              throw Error("已保存版本已变化，请重新打开最近保存。");
            const definition = version.definition;
            return savedPreviewContent({
              definition,
              updated: version.createdAt,
              status: owner.settings?.statuses?.find(
                (entry) => entry.id === definition.statusId,
              )?.name,
              origin: location.origin,
              projectId: owner.id,
            });
          },
        }),
      confirmMoveSaved: ({
        ids,
        receipt,
        current: selectionCurrent,
        opener,
        applied,
      }) => {
        const version = editVersion;
        let dialogRevision,
          moved = false;
        const ownsDialog = () =>
          selectionCurrent() &&
          modalRevision === dialogRevision &&
          $("#dialog").open &&
          editVersion === version;
        const requireOwner = () => {
          if (!ownsDialog())
            throw Error("已保存版本或项目已变化，未移到回收站；请重新读取");
        };
        modal(
          `将所选 ${ids.length} 个接口移到回收站？`,
          uiHTML("<p>只更新当前项目草稿，不会立即写入。请显式保存项目；已保存的接口可以从回收站恢复。</p>"),
          async () => {
            requireOwner();
            const latest = await loadSaved(owner.id);
            if (modalRevision !== dialogRevision || !$("#dialog").open) return;
            requireOwner();
            const targets = recentSavedTrashTargets(
              owner,
              ids,
              receipt,
              latest,
              state(),
            );
            const deletedAt = new Date().toISOString();
            for (const entry of targets) entry.deletedAt = deletedAt;
            if (ids.includes(current)) {
              current = owner.requests.find((entry) => !entry.deletedAt)?.id;
              response = responses.get(owner.id + ":" + current) || null;
            }
            mark();
            moved = true;
            applied();
          },
          "移到回收站",
          () => {
            if (!active()) return;
            if (moved) $("#save-project")?.focus({ preventScroll: true });
            else if (opener.isConnected && !opener.closest("[hidden]"))
              opener.focus({ preventScroll: true });
            else $("#recent-saved-tab")?.focus({ preventScroll: true });
          },
        );
        dialogRevision = modalRevision;
        $('#dialog footer button[value="cancel"]').focus();
      },
    });
  }
  on("#protocol-history-filter", "submit", (event) => {
    event.preventDefault();
    applyProtocolHistoryFilters($("#protocol-history"), project);
  });
  on("#protocol-history-filter-clear", "click", () => {
    $("#protocol-history-filter").reset();
    applyProtocolHistoryFilters($("#protocol-history"), project);
  });
  on("[data-protocol-history]", "click", (_, e) => {
    const detail = protocolHistoryDetail(
      project,
      e.dataset.protocolProject,
      e.dataset.protocolHistory,
    );
    if (detail !== null) modal("已保存协议记录", detail, () => {}, "关闭");
  });
  on("[data-protocol-history-export]", "click", (_, e) => {
    const prepared = prepareProtocolHistoryExport(
      project,
      e.dataset.protocolProject,
      e.dataset.protocolHistoryExport,
    );
    if (!prepared) return;
    modal(
      "导出已保存协议记录",
      prepared.preview +
        uiHTML('<p class="notice">下载文件包含上方完整原始记录，可能包含消息正文和敏感信息，未脱敏。仅导出这条已保存记录，不包含活动会话，不是项目备份，不执行或重发请求。请确认后下载，分享前检查。</p>'),
      () => download("protocol-record.json", prepared.confirm(project)),
      "确认下载未脱敏记录",
    );
  });
  on("[data-history]", "click", (_, opener) => {
    const record = project.history.find(
      (entry) => entry.id === opener.dataset.history,
    );
    if (!record) return;
    return openRecentPreview($("#recent-preview"), {
      kind: "sent",
      opener,
      render: () => sentPreviewContent(record),
      exportRecord: () => download("request-history.json", record),
    });
  });
  on("#add-model-folder", "click", () => editModelFolder());
  on("[data-edit-model-folder]", "click", (event, element) => {
    event.preventDefault();
    event.stopPropagation();
    editModelFolder(element.dataset.editModelFolder);
  });
  on("[data-delete-model-folder]", "click", (event, element) => {
    event.preventDefault();
    event.stopPropagation();
    if (!confirm("删除这个空模型目录？不会删除任何数据模型。")) return;
    removeEmptyModelFolder(project, element.dataset.deleteModelFolder);
    mark();
    render();
  });
  on("#add-dictionary", "click", () => editDictionary());
  on("[data-edit-dictionary]", "click", (_, e) =>
    editDictionary(Number(e.dataset.editDictionary)),
  );
  on("[data-use-dictionary]", "click", (_, e) => {
    if (!request()) throw Error("请先选择接口");
    request().schema = structuredClone(
      project.dictionary[e.dataset.useDictionary].schema,
    );
    mark();
    page = "apis";
    activeDocumentId = null;
    mode = "design";
    render();
  });
  on("#export-docs", "click", () =>
    modal(
      "导出离线文档",
      uiHTML('<label>格式</label><select id="document-format"><option value="html">独立 HTML（浏览器直接打开）</option><option value="markdown">Markdown</option></select><div class="notice">文档包含请求和响应示例，可能含敏感字段。请检查后再分享。</div>') +
        attributeChooser(project),
      () => {
        const format = $("#document-format").value;
        download(
          project.name + (format === "html" ? ".html" : ".md"),
          exportDocumentation(project, format, {
            attributeKeys: selectedSharedAttributes(),
          }),
          format === "html" ? "text/html" : "text/markdown",
        );
      },
      "导出",
    ),
  );
}
function duplicateRequest(target) {
  if (graphqlDrafts.pending(target)) throw Error(unappliedGraphQL);
  collect();
  const copy = structuredClone(target);
  copy.id = uid();
  copy.name += " 副本";
  project.requests.push(copy);
  if (readWorkbenchSettings(workbenchStorage).openClone) {
    current = copy.id;
    mode = preferredRequestMode(current);
    activeDocumentId = null;
    activeExtraTab = null;
    page = "apis";
    response = null;
    opened.push(current);
  }
  mark();
  render();
}

function ordinaryRequestRowOwner(target) {
  const owner = project,
    selection = current,
    documentId = activeDocumentId,
    extraTab = visibleExtraTab(),
    workspacePage = page,
    name = target?.name,
    version = editVersion;
  return () =>
    Boolean(
      target &&
        project === owner &&
        apiWorkspaceVisible() &&
        page === workspacePage &&
        visibleExtraTab() === extraTab &&
        current === selection &&
        activeDocumentId === documentId &&
        target.name === name &&
        owner.requests.find((item) => item.id === target.id) === target &&
        !owner.settings?.nativeInheritance &&
        !target.deletedAt &&
        editVersion === version &&
        !busy &&
        !saving,
    );
}

function confirmOrdinaryRequestTrash(target, opener) {
  if (graphqlDrafts.pending(target)) throw Error(unappliedGraphQL);
  const owner = project,
    selected = !workspaceDocument() && !visibleExtraTab() && request() === target,
    ownsTarget = ordinaryRequestRowOwner(target);
  if (!ownsTarget()) throw Error("接口已变化或操作正在进行，请稍后再试");
  let moved = false,
    dialogRevision;
  modal(
    "确定将 " + target.name + " 移到回收站？",
    '<div class="request-trash-confirmation" aria-hidden="true"></div>',
    () => {
      if (
        !ownsTarget() ||
        modalRevision !== dialogRevision ||
        !$("#dialog").open
      )
        throw Error("接口或草稿已变化，未移到回收站；请重新打开确认");
      // A different editor remains open. Validate/retain its draft before a redraw.
      if (!selected) collect();
      target.deletedAt = new Date().toISOString();
      if (current === target.id) {
        current = owner.requests.find((r) => !r.deletedAt)?.id;
        if (selected)
          response = responses.get(owner.id + ":" + current) || null;
      }
      mark();
      moved = true;
      render();
    },
    "确定",
    () => {
      if (project !== owner || !apiWorkspaceVisible()) return;
      if (!moved && opener?.isConnected) opener.focus({ preventScroll: true });
      else if (moved)
        (
          $("#request-name") ||
          $(".tab.selected .tab-switch") ||
          $("#welcome-add")
        )?.focus({ preventScroll: true });
    },
  );
  dialogRevision = modalRevision;
  $('#dialog footer button[value="cancel"]').focus();
}

function openWorkspaceHTTP(id) {
  collect();
  current = id;
  mode = preferredRequestMode(current);
  activeExtraTab = null;
  activeDocumentId = null;
  if (!opened.includes(current)) opened.push(current);
  page = "apis";
  response = responses.get(project.id + ":" + current) || null;
  render();
}

function openWorkspaceAdvancedProtocol(type, id) {
  const definitions =
    type === "grpc"
      ? project.settings?.grpcDefinitions
      : project.settings?.socketioDefinitions;
  const definition = definitions?.find((item) => item.id === id);
  if (!definition)
    throw Error((type === "grpc" ? "gRPC" : "Socket.IO") + "定义不存在");
  const tab = [...projectExtraTabs().values()].find(
    (item) => item.type === type && item.state?.selectedId === id,
  );
  selectExtraTab(tab || makeExtraTab(type, definition, { inspectOnOpen: type === "grpc" }));
}

function bindTree() {
  bindApiRowMenu($("#tree"), {
    prepare(id) {
      if ($("#dialog").open) throw Error("请先结束当前对话框");
      const target = project.requests.find((item) => item.id === id);
      const owns = ordinaryRequestRowOwner(target);
      if (!owns()) throw Error("接口已变化或操作正在进行，请稍后再试");
      return (action, trigger) => {
        if (!owns() || $("#dialog").open)
          throw Error("接口或草稿已变化，请重新打开操作菜单");
        if (action === "clone") {
          duplicateRequest(target);
          $(".tab.selected .tab-switch")?.focus({ preventScroll: true });
        } else if (action === "trash")
          confirmOrdinaryRequestTrash(target, trigger);
      };
    },
    notify: toast,
  });
  bindFolderRowMenu($("#tree"), {
    prepare(path) {
      if ($("#dialog").open) throw Error("请先结束当前对话框");
      const owner = project;
      return async (action, trigger) => {
        if (project !== owner || !apiWorkspaceVisible() || !trigger.isConnected || $("#dialog").open)
          throw Error("目录已变化，请重新打开操作菜单");
        if (action === "edit") return editFolder(path, trigger);
        if (action === "move" || action === "trash") return openFolderLifecycle(action, path, trigger);
        if (action === "copy" || action === "paste") {
          const intent = projectOpenRequestSequence;
          const revision = modalRevision;
          const currentMenu = () => project === owner && apiWorkspaceVisible() &&
            trigger.isConnected && intent === projectOpenRequestSequence &&
            revision === modalRevision && !$("#dialog").open;
          if (action === "copy") {
            const { text } = await api(
              "/projects/" + owner.id + "/directory-clipboard?" + new URLSearchParams({ folder: path }),
            );
            if (!currentMenu()) return;
            try {
              await writeWorkbenchClipboard(text);
            } catch {
              throw Error("无法写入剪贴板，请允许访问后重试");
            }
            if (currentMenu()) toast(uiText("复制成功"));
            return;
          }
          let text;
          try {
            text = await readClipboardText();
          } catch {
            if (currentMenu()) openDirectoryPastePrompt(owner, path, () => {
              if (project === owner) restoreDirectoryControl(trigger);
            });
            return;
          }
          if (!currentMenu()) return;
          if (!isDirectoryClipboard(text)) throw Error("剪贴板中暂无目录信息");
          try {
            await pasteDirectoryInto(owner, path, text);
          } finally {
            if (project === owner && document.activeElement === document.body) restoreDirectoryControl(trigger);
          }
          return;
        }
        if (action === "share") {
          const selector = '[data-folder-menu="' + CSS.escape(path) + '"]';
          return documentSharesWorkspace.edit(selector, null, {
            kind: "folder", ref: "folder:" + path, name: folderDisplayName(path, owner.settings),
          });
        }
        trigger.parentElement.querySelector("[data-folder-create]")?.click();
      };
    },
    notify: (message) => toast(uiText(message)),
  });
  for (const folder of document.querySelectorAll("[data-tree-folder]")) {
    const key = project.id + ":" + folder.dataset.treeFolder;
    const summary = folder.querySelector(":scope > summary");
    summary.addEventListener("click", (event) => {
      if (!apiWorkspaceVisible() || event.target.closest("button,.tree-folder-caret")) return;
      const preference = readWorkbenchSettings(workbenchStorage).folderClick;
      if (preference === "expand") return;
      event.preventDefault();
      if (preference === "expand-open") {
        if (folder.open) collapsedFolders.add(key);
        else collapsedFolders.delete(key);
      }
      try {
        openExistingFolder(folder.dataset.treeFolder);
        if (event.detail === 0) $(".tab.selected .tab-switch")?.focus({ preventScroll: true });
      } catch (error) { toast(error.message); }
    });
    folder.ontoggle = () => {
      if (!folder.isConnected || search) return;
      if (folder.open) collapsedFolders.delete(key);
      else collapsedFolders.add(key);
    };
  }

  on("[data-socketio-definition]", "click", (_, element) => {
    openWorkspaceAdvancedProtocol("socketio", element.dataset.socketioDefinition);
  });
  on("[data-grpc-definition]", "click", (_, element) => {
    openWorkspaceAdvancedProtocol("grpc", element.dataset.grpcDefinition);
  });
  on("[data-document-index]", "click", (event, element) => {
    const item = project.documents[Number(element.dataset.documentIndex)];
    const keyboard = event.detail === 0 && element === document.activeElement;
    openWorkspaceDocument(item?.id);
    if (keyboard) $(".tab.selected .tab-switch")?.focus();
  });
  on("[data-protocol-id]", "click", (_, element) => {
    const item = project.protocols.find(
      (item) => item.id === element.dataset.protocolId,
    );
    if (!item) return;
    if (page === "protocols") {
      selectedProtocolId = item.id;
      render();
      $("#protocol-port").value = item.port || "";
    } else openSavedWireTab(item);
  });
  on("[data-edit-folder]", "click", (_, element) =>
    editFolder(element.dataset.editFolder, element),
  );
  function editFolder(old, opener) {
    collect();
    const owner = project;
    const source = owner.settings.nativeInheritance?.folders.find((item) => item.path === old);
    if (source) {
      modal("编辑目录", `<label for="folder-name">目录名称</label><input id="folder-name" value="${esc(folderDisplayName(old, owner.settings))}">`,
        async () => {
          if (project !== owner) throw Error("项目已切换，请重新选择目录");
          const name = $("#folder-name").value.trim();
          if (!name || name.includes("/")) throw Error("请输入有效目录名称");
          await editRetainedFolder(owner,source,old.split("/").slice(0,-1).join("/"),name);
          toast(uiText("已保存到本地"));
        }, "保存", () => opener?.isConnected && opener.focus({preventScroll:true}));
      return;
    }
    const initialService = owner.settings?.folderServices?.[old] || "";
    const oldParent = old.split("/").slice(0, -1).join("/");
    const oldLabel = folderDisplayPath(old, owner.settings);
    modal(
      "编辑目录",
      uiHTML`<label for="folder-name">目录名称</label><input id="folder-name" value="${esc(oldLabel)}"><label for="folder-service">目录默认服务</label><select id="folder-service"><option value="">不绑定服务</option>${initialService && !(project.servers || []).some((service) => service.id === initialService) ? uiHTML`<option selected value="${esc(initialService)}">已删除服务（保留引用）</option>` : ""}${(project.servers || []).map((service) => `<option value="${esc(service.id)}" ${initialService === service.id ? "selected" : ""}>${esc(service.name)}</option>`).join("")}</select><p class="muted">目录服务用于未绑定服务的相对路径接口。</p><label><input id="folder-remove" type="checkbox">将此目录和子目录中的内容移至未分组，并移除目录共享配置</label>`,
      () => {
        if (project !== owner) throw Error("项目已切换，请重新选择目录");
        const remove = $("#folder-remove")?.checked === true;
        const name = $("#folder-name").value.trim();
        if (!remove && !name) throw Error("名称不能为空");
        if (debugExampleDrafts.pending(project.requests))
          throw Error("请先修正或撤回无效的响应示例正文，再修改目录");
        let path = null;
        const segments = name.split("/");
        const leaf = segments.pop();
        if (!remove) {
          const parentLabel = segments.join("/");
          let parent = oldParent;
          if (parentLabel !== folderDisplayPath(oldParent, owner.settings)) {
            const parents = directoryOptions(owner).filter(
              ([path, label]) => path && label === parentLabel,
            );
            if (parents.length > 1)
              throw Error("有多个同名上级目录，请在移动菜单中选择");
            parent = parents[0]?.[0] ?? parentLabel;
          }
          path = folderPathForWrite(owner, parent, leaf, old);
        }
        const changed = moveFolderTree(project, old, path);
        const serviceId = $("#folder-service").value;
        if (!remove) {
          setFolderDisplayName(changed.settings, path, leaf);
          changed.settings.folderServices ??= {};
          delete changed.settings.folderServices[path];
          if (serviceId)
            Object.defineProperty(changed.settings.folderServices, path, {
              value: serviceId,
              enumerable: true,
              writable: true,
              configurable: true,
            });
        }
        const selectedScope = parameterScopes.get(project.id) || "";
        if (selectedScope === old || selectedScope.startsWith(old + "/"))
          parameterScopes.set(
            project.id,
            remove ? "" : path + selectedScope.slice(old.length),
          );
        if (!remove)
          for (const tab of projectExtraTabs().values()) {
            if (tab.type !== "folder") continue;
            if (tab.path === old && !tab.dirty) tab.name = leaf;
            if (insideDirectory(tab.path, old)) tab.path = path + tab.path.slice(old.length);
            if (insideDirectory(tab.folder, old)) tab.folder = path + tab.folder.slice(old.length);
          }
        for (const key of [...collapsedFolders])
          if (
            key === project.id + ":" + old ||
            key.startsWith(project.id + ":" + old + "/")
          )
            collapsedFolders.delete(key);
        project = changed;
        mark();
        render();
      },
      "确定",
      () => opener?.isConnected && opener.focus({ preventScroll: true }),
    );
  }

  on("[data-request]", "click", (_, e) => {
    openWorkspaceHTTP(e.dataset.request);
  });
}
function bindDebugExamples(pane, owner, target) {
  const examples = target.examples;
  const { choices, current } = debugExampleChoices(
    target,
    debugExampleSelections.get(target),
  );
  let row = current?.row;
  const preset = row ? debugExampleDrafts.implicitPreset(row) : current?.key;
  const selected = pane.querySelector(
    '[data-debug-example-choice][aria-pressed="true"]',
  );
  const owns = () =>
    pane.isConnected &&
    project === owner &&
    request() === target &&
    page === "apis" &&
    mode === "debug" &&
    responseTab === "examples" &&
    target.examples === examples &&
    (!row || examples.includes(row));
  const focus = (selector) => $(selector)?.focus({ preventScroll: true });
  on(
    "[data-debug-example-choice]",
    "click",
    (_, button) => {
      if (!owns()) return;
      const choice = choices.find(
        ({ key }) => key === button.dataset.debugExampleChoice,
      );
      if (!choice) return;
      const next =
        (choice === current ? row : choice.row) ||
        (choice === current ? preset : choice.key);
      debugExampleSelections.set(target, next);
      const active = debugExampleChoices(target, next).current;
      render();
      if (active) focus(`[data-debug-example-choice="${active.key}"]`);
    },
    pane,
  );
  const body = pane.querySelector("#debug-example-body");
  const error = pane.querySelector("#debug-example-error");
  const format = pane.querySelector(".http-debug-example-format");
  const notice = () => {
    const invalid = debugExampleDrafts.read(row);
    body.setAttribute("aria-invalid", String(Boolean(invalid)));
    error.hidden = !invalid;
    error.textContent = invalid?.message || "";
  };
  const restorePreset = (value) => {
    const wasOnlyEdit =
      row &&
      debugExampleDrafts.soleImplicitEdit(owner, row, editVersion, dirty);
    const key = row && debugExampleDrafts.returnToPreset(target, row, value);
    if (!key) return false;
    row = undefined;
    debugExampleSelections.set(target, key);
    selected.title = uiText("未保存的示例预设");
    body.placeholder = "输入正文以创建示例草稿（纯文本）。";
    format.hidden = true;
    format.textContent = "";
    mark();
    if (wasOnlyEdit) {
      dirty = false;
      $("#save")?.classList.remove("primary");
      $("#save-project")?.classList.remove("primary");
      const indicator = $("#saved-state");
      if (indicator) indicator.textContent = uiText("✓ 已保存");
    }
    return true;
  };
  const editBody = (event) => {
    if (!owns() || body.readOnly || event.isComposing) return;
    const value = body.value;
    if (restorePreset(value)) {
      notice();
      return;
    }
    if (!row) {
      row = debugExampleDrafts.materializePreset(target, preset, value);
      if (!row) return;
      debugExampleSelections.set(target, row);
      selected.removeAttribute("title");
      body.placeholder = "";
      format.textContent = `纯文本 · ${row.status}`;
      format.hidden = false;
    }
    if (!editableDebugExample(target, row)) return;
    if (value === row.body && !debugExampleDrafts.read(row)) return;
    const sole = debugExampleDrafts.soleImplicitEdit(
      owner,
      row,
      editVersion,
      dirty,
    );
    debugExampleDrafts.edit(target, row, value);
    notice();
    mark();
    if (sole) debugExampleDrafts.rememberSoleEdit(owner, row, editVersion);
  };
  // Keep the live textarea mounted for first input, composition, Undo and Redo.
  on("#debug-example-body", "input", editBody, pane);
  on("#debug-example-body", "compositionend", editBody, pane);
  on(
    "#debug-example-body",
    "keydown",
    (event) => {
      if (
        event.key !== "Escape" ||
        event.isComposing ||
        !owns() ||
        !row ||
        !debugExampleDrafts.clear(row)
      )
        return;
      body.value = row.body;
      restorePreset(body.value);
      notice();
      event.preventDefault();
    },
    pane,
  );
  const form = pane.querySelector("#debug-example-settings");
  if (!form) return;
  const name = form.querySelector("#debug-example-name");
  const status = form.querySelector("#debug-example-status");
  let action, anchor, openedRow;
  const place = () => {
    const box = anchor.getBoundingClientRect();
    const width = form.getBoundingClientRect().width;
    const height = form.getBoundingClientRect().height;
    form.style.left =
      Math.max(
        8,
        Math.min(box.left, document.documentElement.clientWidth - width - 8),
      ) + "px";
    form.style.top =
      (box.bottom + height + 13 <= window.innerHeight
        ? box.bottom + 5
        : Math.max(8, box.top - height - 5)) + "px";
  };
  const close = () => {
    if (form.matches(":popover-open")) form.hidePopover();
    anchor?.focus({ preventScroll: true });
  };
  on(
    "#debug-example-edit, #debug-example-add",
    "click",
    (_, button) => {
      if (!owns()) return;
      anchor = button;
      openedRow = row;
      action = button.id === "debug-example-edit" ? "edit" : "add";
      name.value = action === "edit" ? (row?.name ?? current.name) : "";
      status.value = String(
        action === "edit" ? (row?.status ?? current.status) : 200,
      );
      form.showPopover();
      button.setAttribute("aria-expanded", "true");
      place();
      name.focus();
    },
    pane,
  );
  on(
    "#debug-example-settings",
    "toggle",
    () => {
      if (!form.matches(":popover-open"))
        anchor?.setAttribute("aria-expanded", "false");
    },
    pane,
  );
  on(
    "#debug-example-cancel",
    "click",
    () => {
      if (owns()) close();
    },
    pane,
  );
  on(
    "#debug-example-settings",
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !owns()) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    },
    pane,
  );
  on(
    "#debug-example-settings",
    "submit",
    (event) => {
      event.preventDefault();
      if (!owns() || openedRow !== row || !form.matches(":popover-open"))
        return;
      const existing = action === "edit" ? row : undefined;
      const next = prepareDebugExampleMetadata(
        target,
        existing,
        name.value,
        status.value,
      );
      if (existing) {
        existing.name = next.name;
        existing.status = next.status;
        debugExampleDrafts.keepExample(existing);
      } else {
        examples.push(next);
        if (action === "edit") debugExampleSelections.set(target, next);
        else if (current) debugExampleSelections.set(target, row || preset);
      }
      const focusReturn =
        action === "edit" ? "#debug-example-edit" : "#debug-example-add";
      form.hidePopover();
      mark();
      render();
      focus(focusReturn);
    },
    pane,
  );
}

function editGraphQLNamedExample(id, captured, opener) {
  const owner = project, target = request();
  const version = editVersion;
  const current = () => project === owner && request() === target && page === "apis" && mode === "debug";
  const item = readGraphQLNamedQueries(target)?.items.find((entry) => entry.id === id);
  if (!item || !current() || busy || saving || graphqlDrafts.pending(target))
    throw Error("GraphQL 查询或窗口已变化，请重新操作。");
  const saved = readGraphQLNamedResponse(target, id);
  const text = captured ?? saved?.body ?? "";
  let kind = saved?.format ?? "JSON";
  if (captured !== undefined) {
    try { JSON.parse(captured); kind = "JSON"; }
    catch { kind = "Text"; }
  }
  const restore = () => {
    if (!current()) return;
    const button = opener?.isConnected ? opener : captured === undefined
      ? $(`[data-graphql-query-menu="${CSS.escape(id)}"]`)
      : $(".http-response-to-example > summary");
    button?.focus({ preventScroll: true });
  };
  modal(
    "GraphQL 响应示例",
    uiHTML`<section class="response-capture-modal graphql-example-modal">
      <p><strong>${esc(item.name)}</strong></p>
      <label>格式<select id="graphql-example-format"><option ${kind === "JSON" ? "selected" : ""}>JSON</option><option ${kind === "Text" ? "selected" : ""}>Text</option></select></label>
      <div class="response-capture-tabs" role="group" aria-label="响应体配置"><button type="button" id="graphql-example-show-schema">数据结构</button><button type="button" id="graphql-example-show-body">示例</button></div>
      <label id="graphql-example-schema-pane">数据结构<textarea id="graphql-example-schema" spellcheck="false" rows="7">${esc(JSON.stringify(saved?.schema ?? { type: "object" }, null, 2))}</textarea></label>
      <label id="graphql-example-body-pane">示例正文<textarea id="graphql-example-body" spellcheck="false" rows="9">${esc(text)}</textarea></label>
      <p id="graphql-example-error" class="field-error" role="alert"></p>
    </section>`,
    () => {
      if (!current() || version !== editVersion || busy || saving)
        throw Error("GraphQL 查询或窗口已变化，请重新操作。");
      const format = $("#graphql-example-format").value;
      const schemaSource = $("#graphql-example-schema").value;
      const schema = format === "JSON"
        ? (schemaSource.trim() ? JSON.parse(schemaSource) : undefined)
        : saved?.schema;
      const edited = $("#graphql-example-body").value;
      const body = edited === text.replace(/\r\n?/g, "\n") ? text : edited;
      Object.assign(target, prepareGraphQLNamedQueryChange(target, {
        type: "response", id, response: { format, body, ...(schema ? { schema } : {}) },
      }));
      mark();
      render();
    },
    "确定",
    restore,
    (message) => { $("#graphql-example-error").textContent = message; },
  );
  const format = $("#graphql-example-format"), structure = $("#graphql-example-show-schema"), example = $("#graphql-example-show-body");
  const show = (pane) => {
    structure.disabled = format.value === "Text";
    structure.setAttribute("aria-pressed", String(pane === "schema"));
    example.setAttribute("aria-pressed", String(pane === "body"));
    $("#graphql-example-schema-pane").hidden = pane !== "schema";
    $("#graphql-example-body-pane").hidden = pane !== "body";
    $("#graphql-example-error").textContent = "";
  };
  structure.onclick = () => show("schema");
  example.onclick = () => show("body");
  format.onchange = () => show(format.value === "JSON" ? "schema" : "body");
  show(kind === "JSON" ? "schema" : "body");
  format.focus({ preventScroll: true });
}

function captureHTTPExample(key, source) {
  const target = request();
  const choice = debugExampleChoices(target).choices.find((item) => item.key === key);
  if (key !== "new" && !choice) throw Error("响应示例已变化");
  const media = source.headers?.["content-type"];
  const contentType = typeof media === "string" && /^[\x20-\x7e]{1,512}$/.test(media)
    ? { "content-type": media }
    : {};
  const status = choice?.row?.status ?? choice?.status ?? source.status;
  editExample(choice?.row ? Number(choice.key) : undefined, null, {
    ...choice?.row,
    name: choice?.name ?? (status < 400 ? "成功" : "失败"),
    status,
    body: source.body,
    headers: { ...(choice?.row?.headers || contentType) },
  });
}

function captureExampleForm(fields, bodyField, headersField, example) {
  let structure = "";
  try {
    if (example.body.length <= 256 * 1024)
      structure = JSON.stringify(inferSchemaFromJSON(example.body), null, 2);
  } catch {
    // The raw example remains available for non-JSON and large responses.
  }
  return uiHTML`<div class="response-capture-modal">
    <div class="response-capture-tabs" role="group" aria-label="响应示例配置">
      <button type="button" data-capture-pane="body" aria-pressed="true">Body</button><button type="button" data-capture-pane="headers" aria-pressed="false">Header</button><button type="button" data-capture-pane="settings" aria-pressed="false">期望设置</button>
    </div>
    <section id="capture-pane-body" class="response-capture-panel">
      <div class="response-capture-tabs" role="group" aria-label="响应体配置"><button type="button" data-capture-body="structure" aria-pressed="true">数据结构</button><button type="button" data-capture-body="example" aria-pressed="false">示例</button></div>
      <div id="capture-body-structure">${structure ? `<pre>${esc(structure)}</pre>` : uiHTML('<p class="muted">此响应没有可推断的 JSON 结构。</p>')}</div>
      <div id="capture-body-example" hidden>${bodyField}</div>
    </section>
    <section id="capture-pane-headers" class="response-capture-panel" hidden>${headersField}</section>
    <section id="capture-pane-settings" class="response-capture-panel" hidden>${fields}</section>
  </div>`;
}

function editExample(index, designScope, captured) {
  const owner = project;
  const expectedMode = mode;
  const r = request(),
    original = r.examples[index],
    ex = captured || original || {
      name: designScope ? "响应示例" : "成功响应",
      status: designScope ? Number(designScope.definition.status) : 200,
      body: designScope ? "{}" : '{\n  "success": true\n}',
      ...(designScope
        ? { headers: { "content-type": designScope.media } }
        : {}),
    };
  debugExampleDrafts.assertReplaceable(original);
  const fields = uiHTML`<div class="example-settings"><label>名称<input id="ex-name" value="${esc(ex.name)}"></label><label>状态码<input id="ex-status" type="number" value="${esc(ex.status)}" ${designScope ? "readonly" : ""}></label><label>延迟（ms）<input id="ex-delay" type="number" min="0" max="5000" value="${esc(ex.delayMs ?? 0)}"></label></div><p class="muted">100–199 仅作为文档示例；204/205/304 不发送正文。延迟范围 0–5000ms。</p>`;
  const bodyField = uiHTML`<label for="ex-body">响应内容（允许为空）</label><textarea id="ex-body">\n${esc(ex.body)}</textarea>`;
  const headersField = uiHTML`<label for="ex-headers">响应头（JSON对象，禁止传输/隔离控制头）</label><textarea id="ex-headers">${esc(JSON.stringify(ex.headers ?? {}, null, 2))}</textarea>`;
  let originalEditorText;
  modal(
    captured ? `${ex.name}（${ex.status}）` : "响应示例",
    captured ? captureExampleForm(fields, bodyField, headersField, ex) : fields + bodyField + headersField,
    () => {
      if (
        project !== owner ||
        request() !== r ||
        mode !== expectedMode ||
        page !== "apis" ||
        (index !== undefined && r.examples[index] !== original)
      )
        throw Error("响应示例草稿已变化，请重新打开");
      debugExampleDrafts.assertReplaceable(original);
      const val = editResponseExample(ex, {
        name: $("#ex-name").value,
        status: Number($("#ex-status").value),
        body: captured && $("#ex-body").value === originalEditorText ? ex.body : $("#ex-body").value,
        headers: JSON.parse($("#ex-headers").value.trim() || "{}"),
        delayMs: Number($("#ex-delay").value),
      });
      if (designScope) {
        if (
          request() !== r ||
          !r.responses.includes(designScope.definition) ||
          (index !== undefined && r.examples[index] !== ex)
        )
          throw Error("响应示例草稿已变化，请重新打开");
        if (
          String(val.status) !== String(designScope.definition.status) ||
          exampleMedia(val.headers) !== designScope.media
        )
          throw Error("请在所属响应状态和 Content-Type 下编辑示例");
        try {
          JSON.parse(val.body);
        } catch {
          throw Error("JSON 响应示例正文无效");
        }
      }
      if (index === undefined) r.examples.push(val);
      else r.examples[index] = val;
      if (captured) {
        debugExampleSelections.set(r, val);
        responseTab = "examples";
      }
      mark();
      render();
    },
  );
  if (captured) {
    originalEditorText = $("#ex-body").value;
    const root = $(".response-capture-modal");
    for (const [attribute, prefix] of [["capturePane", "#capture-pane-"], ["captureBody", "#capture-body-"]]) {
      const selector = attribute === "capturePane" ? "[data-capture-pane]" : "[data-capture-body]";
      const controls = [...root.querySelectorAll(selector)];
      for (const control of controls) control.addEventListener("click", () => {
        for (const button of controls) {
          const selected = button === control;
          button.setAttribute("aria-pressed", String(selected));
          root.querySelector(prefix + button.dataset[attribute]).hidden = !selected;
        }
      });
    }
    root.querySelector("[data-capture-pane]").focus();
  }
}

function bindWorkspaceModel() {
  const owner = project;
  const draft = workspaceModelDrafts.get(owner.id);
  const current = () =>
    project === owner &&
    page === "dictionary" &&
    workspaceModelDrafts.get(owner.id) === draft;
  const reveal = (control) => {
    const target = $(control);
    target?.scrollIntoView({ block: "nearest", inline: "nearest" });
    target?.focus({ preventScroll: true });
  };
  on("[data-open-model-workspace]", "click", () => {
    if (project !== owner || page !== "dictionary") return;
    workspaceModelDrafts.open(owner.id);
    render();
    reveal("#model-workspace-name");
  });
  on("[data-new-model-workspace-folder]", "click", (_, button) => {
    if (project !== owner || page !== "dictionary") return;
    button.closest("details").open = false;
    editModelFolder();
  });
  if (!draft?.active) return;
  on("[data-dictionary-jump]", "click", (_, element) => {
    if (!current()) return;
    draft.active = false;
    const target = element.dataset.dictionaryJump;
    render();
    reveal("#" + target);
  });
  on("#model-workspace-list", "click", () => {
    if (!current()) return;
    draft.active = false;
    render();
    reveal("#dictionary-surface-heading");
  });
  on("#model-workspace-name", "input", (_, input) => {
    if (current()) draft.name = input.value;
  });
  on("#model-workspace-folder", "change", (_, input) => {
    if (current()) draft.folderId = input.value;
  });
  on("#model-workspace-discard", "click", () => {
    if (!current()) return;
    if (draft.changed && !confirm("放弃这份未应用的数据模型草稿？")) return;
    workspaceModelDrafts.finish(owner.id, draft);
    render();
    reveal("#dictionary-surface-heading");
  });
  bindModelFieldTypeMenu($(".model-draft-schema"), {
    active: current,
    notify: toast,
    choose: (index, target) => {
      const schema = changeWorkspaceModelFieldType(draft.schema, index, target);
      if (schema === draft.schema) return;
      draft.replaceSchema(schema);
      render();
      reveal("#model-type-trigger-" + index);
    },
  });
  on("[data-model-required]", "click", (_, control) => {
    if (!current() || !control.isConnected) return;
    const index = Number(control.dataset.modelRequired);
    const required = control.getAttribute("aria-pressed") !== "true";
    const schema = setWorkspaceModelFieldRequired(
      draft.schema,
      index,
      required,
    );
    if (schema === draft.schema) return;
    draft.replaceSchema(schema);
    render();
    reveal("#model-required-" + index);
  });
  const fieldInput = (id) => "#model-field-name-" + id;
  const startField = (after) => {
    if (!current()) return;
    const id = draft.tree.begin(draft.schema, after);
    render();
    reveal(fieldInput(id));
  };
  const resolveField = (id, cancel = false) => {
    if (!current()) return;
    const index = draft.tree.pending.findIndex((field) => field.id === id);
    if (cancel) draft.tree.cancel(id);
    else if (!draft.tree.confirm(draft, id)) {
      render();
      reveal(fieldInput(id));
      return;
    }
    const next = draft.tree.pending[index] || draft.tree.pending.at(-1);
    render();
    reveal(next ? fieldInput(next.id) : "#model-root-add");
  };
  on("#model-root-expand", "click", () => {
    if (!current()) return;
    draft.tree.expanded = !draft.tree.expanded;
    render();
    reveal("#model-root-expand");
  });
  on("#model-root-add", "click", () => startField());
  on("[data-model-field-sibling]", "click", (_, button) =>
    startField(button.dataset.modelFieldSibling),
  );
  on("[data-model-field-name]", "input", (_, input) => {
    if (current()) draft.tree.input(input.dataset.modelFieldName, input.value);
  });
  on("[data-model-field-name]", "keydown", (event, input) => {
    if (
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      (event.key !== "Enter" && event.key !== "Escape")
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    resolveField(input.dataset.modelFieldName, event.key === "Escape");
  });
  on("[data-model-field-confirm]", "click", (_, button) =>
    resolveField(button.dataset.modelFieldConfirm),
  );
  on("[data-model-field-cancel]", "click", (_, button) =>
    resolveField(button.dataset.modelFieldCancel, true),
  );
  on("#model-workspace-apply", "click", () => {
    if (!current()) return;
    draft.tree.assertResolved();
    saveModel(owner, undefined, draft, uid());
    workspaceModelDrafts.finish(owner.id, draft);
    mark();
    render();
    reveal("#dictionary-models-heading");
  });
  on("#model-workspace-raw", "click", () => {
    if (!current()) return;
    draft.tree.assertResolved();
    modal(
      "Raw",
      modelRawEditorMarkup(),
      () => {
        if (!current()) throw Error("模型草稿已变化，请重新打开 Raw 编辑");
        draft.replaceSchema(JSON.parse($("#model-workspace-json").value));
        render();
      },
      "应用到模型草稿",
      () => {
        if (current()) reveal("#model-workspace-raw");
      },
    );
    bindModelRawEditor(
      $(".model-workspace-raw"),
      JSON.stringify(draft.schema, null, 2),
    );
  });
}

function editModelFolder(id) {
  const folder =
    id === undefined
      ? { name: "新目录", parentId: "", description: "" }
      : project.modelFolders.find((item) => item.id === id);
  if (!folder) throw Error("模型目录不存在");
  modal(
    "模型目录",
    uiHTML`<label>名称</label><input id="model-folder-name" maxlength="200" value="${esc(folder.name)}"><label>父目录</label><select id="model-folder-parent"><option value="">根目录</option>${(
      project.modelFolders || []
    )
      .filter((item) => item.id !== id)
      .map(
        (item) =>
          `<option value="${esc(item.id)}" ${folder.parentId === item.id ? "selected" : ""}>${esc(modelFolderPath(project.modelFolders, item.id))}</option>`,
      )
      .join(
        "",
      )}</select><label>说明</label><textarea id="model-folder-description" maxlength="5000">${esc(folder.description || "")}</textarea><p class="muted">移动目录会保留模型和子目录的ID；不能移动到自身子目录。仅空目录可以删除。</p>`,
    () => {
      saveModelFolder(
        project,
        id,
        {
          name: $("#model-folder-name").value,
          parentId: $("#model-folder-parent").value,
          description: $("#model-folder-description").value,
        },
        uid(),
      );
      mark();
      render();
    },
  );
}
function editDictionary(index) {
  const d = project.dictionary[index] || {
    name: "新模型",
    schema: { type: "object", properties: { id: { type: "integer" } } },
  };
  modal(
    "数据模型",
    uiHTML`<label>名称</label><input id="dict-name" maxlength="500" value="${esc(d.name)}"><label>模型目录</label><select id="dict-folder"><option value="">根目录</option>${(project.modelFolders || []).map((folder) => `<option value="${esc(folder.id)}" ${d.folderId === folder.id ? "selected" : ""}>${esc(modelFolderPath(project.modelFolders, folder.id))}</option>`).join("")}</select><p class="muted">模型ID保持不变。修改关联组件后，引用该模型的后续数据生成将使用新Schema。</p><details><summary>从 JSON / XML / MySQL DDL 生成 Schema</summary><label>输入格式<select id="model-source-format"><option value="json">JSON 样例</option><option value="mysql">MySQL CREATE TABLE</option><option value="xml">XML → JSON结构</option></select></label><p class="muted">仅静态生成草稿，不执行SQL。输入最多64KiB；JSON最多2000节点、20层、16种数组结构，保留example，后续改结构须同步更新或删除example。DDL沿用字典的有限类型映射，保留注释/字面默认值/枚举；表达式只作说明，不猜测API必填、可空、长度范围或键约束。XML映射为JSON结构：属性放$、叶子文本保持字符串、重复节点为数组；禁止DTD/实体和混合内容，不生成XML正文。确认后才修改模型。</p><textarea id="model-json-sample" placeholder="粘贴JSON、XML样例或单条MySQL CREATE TABLE"></textarea><button type="button" id="infer-model-schema">生成预览</button><p id="model-infer-error" role="alert"></p></details>${jsonEditor(d.schema)}`,
    () => {
      saveModel(
        project,
        index,
        {
          name: $("#dict-name").value,
          schema: JSON.parse($("#modal-json").value),
          folderId: $("#dict-folder").value,
        },
        uid(),
      );
      mark();
      render();
    },
  );
  $("#infer-model-schema").onclick = () => {
    try {
      const source = $("#model-json-sample").value;
      const schema =
        $("#model-source-format").value === "mysql"
          ? inferSchemaFromMySQL(source)
          : $("#model-source-format").value === "xml"
            ? inferSchemaFromXML(source)
            : inferSchemaFromJSON(source);
      $("#modal-json").value = JSON.stringify(schema, null, 2);
      $("#model-infer-error").textContent = "已生成草稿；请核对后确认保存。";
    } catch (error) {
      $("#model-infer-error").textContent = error.message;
    }
  };
}
async function send() {
  assertExecutionReady();
  if (httpPreWaitDrafts.pending([request()])) throw Error(waitDraftError);
  collect();
  if (graphqlDrafts.apply(request())) mark();
  const targetId = current,
    projectId = project.id,
    revision = project.revision;
  const targetRequest = request(), owner = project;
  const snapshot = structuredClone(targetRequest);
  const examplePolicy = readAfterSendExample(workbenchStorage);
  const responseKey = projectId + ":" + targetId;
  const namedGraphQL = snapshot.graphqlEditorVersion === 1;
  const graphqlEpoch =
    namedGraphQL && graphqlResponseFence.capture(responseKey);
  const environmentId = env();
  const reveal = manualResponseView.capture(
    readAfterSendResponse(workbenchStorage) || readAfterSendPresentation(workbenchStorage, "assertions"),
    project,
    targetId,
  );
  busy = true;
  runId = uid();
  render();
  let result;
  try {
    result = await api("/projects/" + projectId + "/execute", "POST", {
      request: snapshot,
      recognizeMock: readMockRecognition(workbenchStorage),
      environmentId,
      runId,
    });
    const updated = await api("/projects/" + projectId);
    if (project.id === projectId) {
      const adoption = adoptVariableWrites(
        project,
        updated,
        result.variableWrites,
      );
      if (adoption === "none" && updated.revision === revision + 1)
        project.revision = updated.revision;
      if (adoption === "conflict")
        toast("变量已保存，但项目还有其他变更；请重新加载并检查后再保存");
      project.history = updated.history;
    }
  } catch (error) {
    result = { error: error.message };
  } finally {
    const stillNamesGraphQL =
      !namedGraphQL || graphqlResponseFence.current(responseKey, graphqlEpoch);
    if (stillNamesGraphQL) responses.set(responseKey, result);
    if (examplePolicy !== "off" && project === owner && project.requests.includes(targetRequest) &&
        !targetRequest.deletedAt && !debugExampleDrafts.pending([targetRequest]) &&
        JSON.stringify(snapshot.examples) === JSON.stringify(targetRequest.examples)) {
      try {
        if (captureAfterSendExample(targetRequest, examplePolicy, result)) mark();
      } catch (error) {
        toast(error.message);
      }
    }
    if (stillNamesGraphQL && project.id === projectId && current === targetId) {
      response = result;
      if (readAfterSendPresentation(workbenchStorage, "pretty")) HTTPResponseFormats.set(responseKey, "pretty");
      const showAssertions = readAfterSendPresentation(workbenchStorage, "assertions");
      if (
        manualResponseView.shouldReveal(
          reveal,
          readAfterSendResponse(workbenchStorage) || showAssertions,
          result,
        )
      )
        responseTab = "body";
    }
    busy = false;
    render(true);
  }
}
document.addEventListener("keydown", (e) => {
  if (
    $("#dialog").open ||
    $("#recent-preview")?.open ||
    $("#document-share-editor")?.open ||
    $("#document-share-picker")?.open ||
    $("#curl-preview-dialog")?.open ||
    $("#empty-trash-dialog")?.open ||
    $("#appearance-dialog")?.open ||
    $("#desktop-close-dialog")?.open ||
    $("#project-switch-confirmation")?.open ||
    $("#graphql-named-delete-confirm")?.matches?.(":popover-open")
  ) {
    if ((e.ctrlKey || e.metaKey) && ["s", "Enter"].includes(e.key))
      e.preventDefault();
    return;
  }
  if (e.key === "Escape" && bodyExpanded && !$("#dialog").open) {
    collect();
    bodyExpanded = false;
    render();
    $("#expand-body")?.focus();
  }

  if ((e.ctrlKey || e.metaKey) && e.key === "s") {
    e.preventDefault();
    const extra = visibleExtraTab();
    if (extra) $("#wire-save, #grpc-save, #socketio-save")?.click();
    else if (page === "plans" && $("#save-plan-details")) $("#save-plan-details").click();
    else save().catch((e) => toast(e.message));
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && visibleExtraTab()) {
    const action = $("#wire-send, #socketio-send:enabled, #grpc-run");
    if (action && !action.disabled) {
      e.preventDefault();
      action.click();
    }
    return;
  }
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key === "Enter" &&
    page === "apis" &&
    !workspaceDocument() &&
    request() &&
    !busy
  ) {
    e.preventDefault();
    send().catch((error) => toast(error.message));
  }
});
async function saveProtocolDraft(type, state, tab, assertCurrent) {
  assertCurrent();
  const projectId = project.id;
  const grpc = type === "grpc";
  const controller = (grpc ? createGrpcUnaryController : createSocketIOController)({
    state, uid, draftId: tab?.id,
    assertCurrent,
    setBusy(value) {
      if (value) {
        if (busy || saving) throw Error("请等待当前请求或保存完成");
        nativeRequestLifecycle.assertCanSave(projectId);
        projectImports.assertCanSave(projectId);
      }
      busy = value;
    },
    saveDefinition: (definition) => persistProtocolDefinition(
      project, tab, grpc ? "grpcDefinitions" : "socketioDefinitions", definition,
    ),
  });
  await controller.save();
  assertCurrent();
  if (state.draftDirty || tab?.dirty)
    throw Error(state.notice || "定义尚未保存，请检查协议编辑器");
}

// Save inactive tabs without opening their reflection or session UI.
async function saveDesktopProtocolDrafts() {
  const projectId = project.id;
  const sequence = projectOpenSequence;
  const drafts = new Map();
  for (const [type, owner, state] of [
    ["grpc", grpcWorkbenchProject, grpcWorkbenchState],
    ["socketio", socketioWorkbenchProject, socketioWorkbenchState],
    ["socketio", projectId, socketioProjectStates.get(projectId)],
  ]) {
    if (owner === projectId && state?.draftDirty) drafts.set(state, { type });
  }
  for (const tab of projectExtraTabs().values())
    if (tab.state && (tab.dirty || tab.state.draftDirty))
      drafts.set(tab.state, { type: tab.type, tab });
  if (!drafts.size) return;
  const assertCurrent = () => {
    if (project?.id !== projectId || projectOpenSequence !== sequence)
      throw Error("项目已变化，停止保存定义");
  };
  if (busy || saving) throw Error("请等待当前请求或保存完成");
  collect();
  if (dirty) {
    const receipt = await save();
    if (!receipt || dirty) throw Error("项目编辑已变化，请核对保存结果");
  }
  try {
    for (const [state, { type, tab }] of drafts) {
      assertCurrent();
      if (tab && projectExtraTabs().get(tab.id) !== tab) throw Error("协议标签已变化");
      await saveProtocolDraft(type, state, tab, assertCurrent);
    }
  } finally {
    render();
  }
}

function hasDesktopDraft() {
  return Boolean(
    dirty ||
    [...planDrafts.values()].some((draft) => draft.name || draft.description || draft.steps.length) ||
    designResponseSettingsDrafts.hasProject(project) ||
    graphqlDrafts.hasProject(project) ||
    (grpcWorkbenchProject === project?.id && grpcWorkbenchState?.draftDirty) ||
    socketioProjectStates.get(project?.id)?.draftDirty ||
    (socketioWorkbenchProject === project?.id &&
      socketioWorkbenchState?.draftDirty) ||
    [...extraTabs.values()].some((tabs) =>
      [...tabs.values()].some((tab) => tab.dirty || tab.state?.draftDirty),
    )
  );
}
window.addEventListener("beforeunload", (e) => {
  if (hasDesktopDraft()) {
    e.preventDefault();
    e.returnValue = "";
  }
});
async function init() {
  workbenchStorage = await restoreWorkbenchStorage(localStorage, window.desktop, toast);
  applyWorkbenchLanguage(workbenchStorage.getItem(workbenchLanguageKey), document);
  bindDesktopClose(window.desktop, workbenchStorage, {
    hasDraft: hasDesktopDraft,
    saveDraft: async () => {
      if (project) {
        await saveDesktopProtocolDrafts();
        await actOnWorkspaceTabs("save");
      }
      const plan = planDrafts.get(project?.id);
      if (plan && (plan.name || plan.description || plan.steps.length)) {
        await savePlan(plan);
        if (planDrafts.get(project?.id) === plan) planDrafts.delete(project.id);
      }
    },
    report: toast,
  });
  applyFontScale(document.documentElement, readFontScale(workbenchStorage));
  compactUI = workbenchStorage.getItem("compact-ui") === "true";
  responseLayout =
    workbenchStorage.getItem("response-layout") === "split" ? "split" : "stacked";
  const theme = appearanceTheme(workbenchStorage.getItem("theme"));
  document.body.classList.toggle("dark", theme === "dark");
  syncDesktopOverlay(theme);
  token =
    new URLSearchParams(location.hash.slice(1)).get("token") ||
    sessionStorage.getItem("local-api-token") ||
    "";
  if (location.hash)
    history.replaceState(null, "", location.pathname + location.search);
  const localSession = await api("/session");
  protocolServiceInstance = localSession.instanceId;
  token = localSession.token;
  currentBuild = productBuild(localSession.version);
  if (typeof window.desktop?.appVersion === "function")
    void Promise.resolve()
      .then(() => window.desktop.appVersion())
      .then((installed) => {
        currentBuild = productBuild(localSession.version, installed);
        updateProductVersion(document, currentBuild);
      })
      .catch(() => {});

  sessionController = createProtocolSessionController({
    api,
    storage: sessionStorage,
    instanceId: localSession.instanceId,
    onChange: (state) => {
      sessionState = state;
      activeSession = state.snapshot;
      showSession();
    },
  });
  await sessionController.restore();
  sessionStorage.setItem("local-api-token", token);
  projects = await api("/projects");
  if (!projects.some((item) => !item.archived && !item.error)) {
    const p = await api("/projects", "POST", { name: "默认项目" });
    p.environments[0].variables.baseUrl = location.origin;
    const r = defaultRequest("示例 · 创建用户");
    r.method = "POST";
    r.bodyType = "json";
    r.body = JSON.stringify(
      {
        id: 0,
        username: "username",
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        phone: "",
        userStatus: 0,
      },
      null,
      2,
    );
    r.description = "本地 Mock 响应示例，不是真实用户账户服务。";
    r.folder = "示例接口";
    r.url = location.origin + "/mock/" + p.id + "/" + r.id;
    r.examples = [
      {
        name: "成功响应",
        status: 200,
        body: '{\n  "message": "欢迎使用 Local API",\n  "local": true\n}',
      },
    ];
    r.assertions = [{ target: "status", op: "eq", value: 200 }];
    p.requests.push(r);
    await api("/projects/" + p.id, "PUT", p);
    projects = await api("/projects");
  }
  await openProject(
    projects.find(
      (p) =>
        !p.archived && !p.error && p.id === sessionStorage.getItem("project"),
    )?.id || projects.find((p) => !p.archived && !p.error).id,
  );
  if (localSession.documentLinkWarning) toast(localSession.documentLinkWarning);
}
init().catch((e) => {
  $("#app").innerHTML =
    uiHTML('<div class="page"><h1>无法启动工作台</h1><pre>') +
    esc(e.message) +
    uiHTML("</pre><p>请确认本地服务正在运行，然后刷新页面。</p></div>");
});

function selectedSharedAttributes() {
  return [
    ...$("#dialog-content").querySelectorAll("[data-share-attribute]:checked"),
  ].map((element) => element.value);
}
function editAttributeDefinition(index) {
  const existing = project.settings?.attributes?.[index];
  const labels = {
    string: "文本",
    number: "数字",
    select: "单选",
    multiselect: "多选",
    date: "日期",
    url: "链接",
    email: "邮箱",
    boolean: "布尔（兼容）",
  };
  modal(
    existing ? "编辑接口属性" : "新增接口属性",
    uiHTML`<label>稳定标识</label><input id="attribute-key" value="${esc(existing?.key || "")}" ${existing ? "disabled" : ""}><label>显示名称</label><input id="attribute-label" value="${esc(existing?.label || "")}"><label>类型</label><select id="attribute-type">${attributeTypes.map((type) => `<option value="${type}" ${(existing?.type || "string") === type ? "selected" : ""}>${labels[type]}</option>`).join("")}</select><label><input id="attribute-enabled" type="checkbox" ${existing?.enabled !== false ? "checked" : ""}>在接口与文档中启用（停用保留已有值）</label><label>填写提示</label><textarea id="attribute-description" rows="2" maxlength="2000">${esc(existing?.description || "")}</textarea><label>单选/多选选项（每行一个值，或 JSON 数组；其他类型忽略）</label><textarea id="attribute-options">${esc(JSON.stringify(existing?.options || [], null, 2))}</textarea><p class="muted">更改类型或删除选项时，会检查现有值，避免静默丢失数据。</p>`,
    async () => {
      const type = $("#attribute-type").value;
      const field = {
        ...existing,
        key: $("#attribute-key").value.trim(),
        label: $("#attribute-label").value.trim(),
        enabled: $("#attribute-enabled").checked,
        description: $("#attribute-description").value,
        type,
      };
      if (["select", "multiselect"].includes(type)) {
        const source = $("#attribute-options").value.trim();
        field.options = source.startsWith("[")
          ? JSON.parse(source)
          : source
              .split(/\r?\n/)
              .map((value) => value.trim())
              .filter(Boolean);
      }
      const fields = [...(project.settings?.attributes || [])];
      if (index === undefined) fields.push(field);
      else fields[index] = field;
      validateAttributeDefinitions(fields);
      for (const record of [...project.requests, ...project.documents])
        validateAttributeValues(record.attributes, fields);
      project.settings ??= {};
      const previous = project.settings.attributes;
      project.settings.attributes = fields;
      mark();
      try {
        await save();
      } catch (error) {
        rollbackProjectSave(error, () => {
          project.settings.attributes = previous;
        });
        throw error;
      }
      if (index === undefined) index = fields.length - 1;
    },
  );
}

function editErrorCode(index) {
  const existing = project.settings?.statusCodes?.[index];
  modal(
    existing ? "编辑错误码" : "新增错误码",
    uiHTML`<label>错误码</label><input id="error-code-value" value="${esc(existing?.code ?? "")}" placeholder="0、10001、AUTH_EXPIRED"><label>说明</label><textarea id="error-code-label">${esc(existing?.label || "")}</textarea><label><input id="error-code-http" type="checkbox" ${existing?.httpHint ? "checked" : ""}>同时用于 HTTP 状态提示（仅100至599）</label>`,
    async () => {
      const raw = $("#error-code-value").value.trim();
      const number = Number(raw);
      const item = {
        code:
          Number.isSafeInteger(number) && String(number) === raw ? number : raw,
        label: $("#error-code-label").value,
        httpHint: $("#error-code-http").checked,
      };
      project.settings ??= {};
      project.settings.statusCodes ??= [];
      const previous = [...project.settings.statusCodes];
      if (index === undefined) project.settings.statusCodes.push(item);
      else project.settings.statusCodes[index] = item;
      mark();
      try {
        await save();
      } catch (error) {
        rollbackProjectSave(error, () => {
          project.settings.statusCodes = previous;
        });
        throw error;
      }
      if (index === undefined) index = project.settings.statusCodes.length - 1;
    },
  );
}

function editMockField(id) {
  const existing = project.settings?.mockFieldRules?.find(
    (rule) => rule.id === id,
  );
  const ruleId = id || uid();
  modal(
    existing ? "编辑字段 Mock 规则" : "新建字段 Mock 规则",
    uiHTML`${existing?.apipostSource ? "<p>原版导入规则：仅精确或星号/问号/ASCII集合/候选项匹配字段名及相同字段类型；数值字段带 minimum/maximum 时不采用此规则。支持 integer/natural、timestamp/randomInt、受限 float 、显式ASCII字符池 string 、字符池 character/char 、字符串列表 pick 、word/title/sentence/paragraph 、guid/uuid、isoTimestamp（UTC）或 date/time/datetime/now（本机时区），保留原版来源。其他规则请另行新建。</p>" : ""}<label>规则名称</label><input id="mock-field-name" value="${esc(existing?.name || "")}"><label>${existing?.apipostSource ? (existing.apipostSource.matchType === "wildcard" ? "字段名（星号/问号/ASCII集合/候选项）" : "字段名（精确匹配）") : "字段通配符"}</label><input id="mock-field-pattern" value="${esc(existing?.pattern || "{name,*_name}")}"><label>字段类型</label><select id="mock-field-type">${(existing?.apipostSource ? ["integer", "number", "string"] : ["any", "string", "integer", "number", "boolean", "object", "array"]).map((type) => `<option ${(existing?.type || "string") === type ? "selected" : ""}>${type}</option>`).join("")}</select><label>${existing?.apipostSource ? "原版 Mock 表达式" : "Mock 表达式 / JSON 常量"}</label><input id="mock-field-value" value="${esc(existing?.mock ?? "@cname()")}"><label><input id="mock-field-ignore-case" type="checkbox" ${existing?.ignoreCase ? "checked" : ""}>忽略字段名大小写</label>`,
    async () => {
      project.settings ??= {};
      project.settings.mockFieldRules ??= [];
      const rule = {
        id: ruleId,
        ...(existing?.apipostSource
          ? { apipostSource: { ...existing.apipostSource } }
          : {}),
        name: $("#mock-field-name").value,
        pattern: $("#mock-field-pattern").value,
        type: $("#mock-field-type").value,
        mock: $("#mock-field-value").value,
        ignoreCase: $("#mock-field-ignore-case").checked,
        enabled: existing?.enabled !== false,
      };
      const index = project.settings.mockFieldRules.findIndex(
        (item) => item.id === ruleId,
      );
      const previous = [...project.settings.mockFieldRules];
      if (index < 0) project.settings.mockFieldRules.push(rule);
      else project.settings.mockFieldRules[index] = rule;
      mark();
      try {
        await save();
      } catch (error) {
        rollbackProjectSave(error, () => {
          project.settings.mockFieldRules = previous;
        });
        throw error;
      }
    },
  );
}

function bindWorkspaceDocument() {
  const doc = workspaceDocument();
  if (!doc) return;
  const owner = project;
  const active = () => owner === project && workspaceDocument() === doc;
  const preview = $("#workspace-document-preview");
  prepareWorkspaceDocumentLinks(preview);
  on("#workspace-document-toggle", "click", () => {
    if (!active()) return;
    const prefs = documentModes.get(doc.id);
    const editing = prefs?.view !== "edit";
    documentModes.set(doc.id, { ...prefs, view: editing ? "edit" : "preview" });
    render();
    $(
      editing ? "#workspace-document-text" : "#workspace-document-toggle",
    )?.focus();
  });
  on("#workspace-document-settings", "click", () => {
    if (active()) editDocument(owner.documents.indexOf(doc), doc);
  });
  on("#workspace-document-share", "click", () => {
    if (active()) documentSharesWorkspace.edit("#workspace-document-share", null, {
      kind: "document", ref: "document:" + doc.id, name: doc.title,
    });
  });
  on("#workspace-document-title", "input", (_, input) => {
    if (!active() || !input.isConnected || doc.title === input.value) return;
    doc.title = input.value;
    mark();
    const title = doc.title || "未命名文档";
    $(".tab.selected [data-workspace-document-tab-name]").textContent = title;
    $(".tab.selected [data-close-document-tab]").setAttribute(
      "aria-label",
      "关闭 " + title,
    );
    $("#tree").innerHTML = tree();
    bindTree();
  });
  const input = $("#workspace-document-text");
  if (input)
    bindLocalDocumentImage({
      picker: $("#workspace-document-image-file"),
      input,
      trigger: $("#workspace-document-image"),
      active: () => active() && !$("#dialog").open,
      notify: toast,
    });
  const linked = $("#workspace-document-sync");
  const scroll =
    input &&
    bindWorkspaceDocumentScroll(input, preview, {
      active: () => active() && input.isConnected,
      enabled: () => linked.checked,
    });
  on("#workspace-document-sync", "change", (_, checkbox) => {
    if (!active() || !checkbox.isConnected) return;
    documentModes.set(doc.id, {
      ...documentModes.get(doc.id),
      synchronized: checkbox.checked,
    });
  });
  on("#workspace-document-top", "click", () => scroll?.top());
  let previewTimer;
  on("#workspace-document-text", "input", () => {
    if (!active() || !input.isConnected || doc.content === input.value) return;
    doc.content = input.value;
    mark();
    $("#workspace-document-count").textContent = documentCounts(doc.content);
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
      if (active() && input.isConnected) {
        preview.innerHTML = renderMarkdown(doc.content);
        prepareWorkspaceDocumentLinks(preview);
        scroll.refreshPreview();
      }
    }, 120);
  });
  on("[data-workspace-markdown]", "click", (_, control) => {
    if (!active() || !input?.isConnected) return;
    const patch = markdownEdit(
      control.dataset.workspaceMarkdown,
      input.value,
      input.selectionStart,
      input.selectionEnd,
    );
    if (!patch || !insertTextareaText(input, patch)) return;
    input.setSelectionRange(patch.anchor, patch.anchor + patch.length);
  });
}

function editDocument(index, workspaceOwner) {
  const owner = project,
    openedVersion = editVersion;
  let initialInput;
  const existing = project.documents[index] || {
    title: "新文档",
    content: "# 使用说明\n\n",
  };
  const statuses = project.settings?.statuses || [];
  modal(
    "项目文档",
    uiHTML`<label>标题</label><input id="document-title" value="${esc(existing.title)}"><label>目录</label><input id="document-folder" value="${esc(existing.folder || "")}"><label>状态</label><select id="document-status"><option value="">未设置状态</option>${existing.statusId && !statuses.some((status) => status.id === existing.statusId) ? uiHTML`<option selected value="${esc(existing.statusId)}">已删除状态（保留标记）</option>` : ""}${statuses.map((status) => `<option value="${esc(status.id)}" ${status.id === existing.statusId ? "selected" : ""}>${esc(status.name)}</option>`).join("")}</select><div class="form-grid">${attributeFields(project.settings?.attributes || [], existing.attributes, "doc-attribute")}</div><label>Markdown 正文</label><textarea id="document-content">${esc(existing.content)}</textarea><label>插入本地图片（PNG/JPEG，最多128KiB，随文档离线保存）</label><input id="document-image" type="file" accept="image/png,image/jpeg"><label>实时预览</label><div id="document-preview" class="markdown-content"></div>`,
    () => {
      if (
        workspaceOwner &&
        (owner !== project ||
          openedVersion !== editVersion ||
          workspaceDocument() !== workspaceOwner ||
          project.documents[index] !== workspaceOwner)
      )
        throw Error("项目或文档草稿已变化，请重新打开文档设置");
      const fields = project.settings?.attributes || [];
      validateAttributeDefinitions(fields);
      const attributes = { ...(existing.attributes || {}) };
      for (const element of $("#dialog-content").querySelectorAll(
        "[data-doc-attribute]",
      )) {
        const field = fields.find(
          (item) => item.key === element.dataset.docAttribute,
        );
        const value = attributeInputValue(element, field);
        if (value === undefined) delete attributes[field.key];
        else attributes[field.key] = value;
      }
      validateAttributeValues(attributes, fields);
      const record = {
        ...existing,
        id: existing.id || uid(),
        title: $("#document-title").value,
        folder: $("#document-folder").value,
        statusId: $("#document-status").value,
        attributes,
        content:
          workspaceOwner && $("#document-content").value === initialInput
            ? existing.content
            : $("#document-content").value,
      };
      if (index === undefined) project.documents.push(record);
      else {
        if (unlistedWorkspaceDrafts.has(existing))
          unlistedWorkspaceDrafts.add(record);
        project.documents[index] = record;
      }
      mark();
      render();
    },
    workspaceOwner ? "应用到项目草稿" : undefined,
    workspaceOwner
      ? () => {
          if (
            owner === project &&
            workspaceDocument()?.id === workspaceOwner.id
          )
            $("#workspace-document-settings")?.focus();
        }
      : undefined,
  );
  const input = $("#document-content"),
    preview = $("#document-preview");
  initialInput = input.value;
  let timer;
  input.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      preview.innerHTML = renderMarkdown(input.value);
    }, 120);
  };
  const imageDialogRevision = modalRevision;
  bindLocalDocumentImage({
    picker: $("#document-image"),
    input,
    active: () =>
      project === owner &&
      $("#dialog").open &&
      modalRevision === imageDialogRevision &&
      (!workspaceOwner || workspaceDocument() === workspaceOwner) &&
      (index === undefined || project.documents[index] === existing),
    notify: toast,
  });
  preview.innerHTML = renderMarkdown(input.value);
}

function sessionLabel() {
  const label =
    {
      idle: "未连接",
      starting: "连接请求中",
      active: "会话已建立",
      sending: "正在提交消息",
      stopping: "正在断开",
      closed: "已关闭",
      "uncertain-start": "连接结果待核对",
      "uncertain-send": "发送结果待核对",
      "uncertain-stop": "断开结果待核对",
    }[sessionState.phase] || "待核对";
  return (
    (sessionState.phase === "active" ||
    (sessionState.phase === "closed" &&
      ["closed", "error"].includes(activeSession?.state))
      ? activeSession.state
      : label) + (sessionState.warning ? " · " + sessionState.warning : "")
  );
}
function showSession() {
  if ($("#session-status")) $("#session-status").textContent = sessionLabel();
  if ($("#session-events"))
    $("#session-events").textContent =
      activeSession?.events
        ?.map((event) => `${event.at} ${event.direction} ${event.data}`)
        .join("\n") || "";
  for (const [id, enabled] of [
    ["#session-connect", sessionState.canConnect],
    ["#session-send", sessionState.canSend],
    ["#session-stop", sessionState.canStop],
  ])
    if ($(id)) $(id).disabled = !enabled;
}
async function pollSession() {
  return sessionController.poll();
}

async function refreshMCPActivity() {
  if (!token || document.hidden) return;
  const poll = ++mcpPollSequence;
  let nextState;
  try {
    nextState = await api("/mcp/config");
    if (!isMCPActivityReceipt(nextState)) throw Error("MCP config unavailable");
  } catch {
    if (poll === mcpPollSequence) {
      // A failed read must not overwrite the last confirmed permission data.
      mcpTopStatusUnavailable = true;
      updateMCPTopStatus($("#mcp-status"), null, true);
    }
    return;
  }
  if (poll !== mcpPollSequence) return;
  mcpState = nextState;
  mcpTopStatusKnown = true;
  mcpTopStatusUnavailable = false;
  updateMCPTopStatus($("#mcp-status"), mcpState, false);
  try {
    updateMCPPanel?.(mcpState);
    const area = $("#mcp-plan-status");
    if (area)
      area.textContent = (mcpState.activities || [])
        .filter(
          (item) =>
            item?.status === "running" && item.projectId === project?.id,
        )
        .map(
          (item) =>
            item.tool +
            " · " +
            item.completed +
            (item.total ? "/" + item.total : "") +
            " 步",
        )
        .join("；");
  } catch {
    /* Status polling never discards an unsaved editor. */
  }
}
setInterval(refreshMCPActivity, 1000);

function editFunction(index) {
  const existing = project.settings?.functions?.[index];
  let tested = "";
  const read = () => ({
    ...(existing || {}),
    name: $("#function-name").value.trim(),
    kind: existing?.kind || (existing ? "script" : "transform"),
    body: $("#function-body").value,
  });
  const fingerprint = () =>
    JSON.stringify([read(), $("#function-input").value]);
  modal(
    existing ? "编辑自定义函数" : "新建自定义函数",
    uiHTML`${existing?.apipostSource ? uiHTML('<p class="notice">原版共享函数模式：可在脚本中直接调用fn_名称；同步异常返回text输入，不代表函数全部语义兼容。来源元数据会保留。</p>') : ""}<label>函数名称</label><input id="function-name" value="${esc(existing?.name || "")}" ${existing ? "disabled" : ""}><label>函数主体（${existing && existing.kind !== "transform" ? "args 数组" : "text 输入值"}）</label><textarea id="function-body"></textarea><label>测试输入（JSON）</label><textarea id="function-input">"示例"</textarea><button id="test-function" type="button">测试函数</button><pre id="function-result">尚未测试</pre>`,
    async () => {
      const fn = read();
      if (!tested || tested !== fingerprint())
        throw Error("请先测试当前函数代码和输入");
      const previous = [...(project.settings?.functions || [])];
      if (previous.some((item, i) => i !== index && item.name === fn.name))
        throw Error("函数名称已存在");
      project.settings ??= {};
      project.settings.functions = [...previous];
      if (index === undefined) project.settings.functions.push(fn);
      else project.settings.functions[index] = fn;
      mark();
      try {
        await save();
      } catch (error) {
        rollbackProjectSave(error, () => {
          project.settings.functions = previous;
        });
        throw error;
      }
      if (index === undefined) index = project.settings.functions.length - 1;
    },
  );
  $("#function-body").value = existing?.body || "return text;";
  $("#test-function").onclick = async () => {
    const stamp = fingerprint();
    tested = "";
    const button = $("#test-function");
    const output = $("#function-result");
    button.disabled = true;
    try {
      const result = await api(
        "/projects/" + project.id + "/function-preview",
        "POST",
        {
          function: read(),
          value: JSON.parse($("#function-input").value),
        },
      );
      if (stamp !== fingerprint())
        throw Error("测试期间内容已更改，请重新测试");
      tested = stamp;
      output.textContent =
        JSON.stringify(result.value, null, 2) +
        (result.logs.length ? "\n日志：\n" + result.logs.join("\n") : "");
    } catch (error) {
      output.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

function editDynamicValue(group, index, compactPair) {
  const target = request();
  const editor = $("#body-code");
  const selection = {
    start: editor?.selectionStart || 0,
    end: editor?.selectionEnd || 0,
  };
  collect();
  const bodyId = group === "body" ? index || uid() : undefined;
  const row =
    group === "body"
      ? { dynamic: target.bodyDynamic?.[bodyId] }
      : target[group][index];
  if (row.type === "file") {
    toast("文件参数不能配置动态文本值");
    return;
  }
  const initial = row.dynamic || {
    source: "fixed",
    value: row.value || "",
    functions: [],
  };
  const read = () => ({
    source: $("#dynamic-source").value,
    value:
      $("#dynamic-source").value === "fixed"
        ? JSON.parse($("#dynamic-value").value)
        : $("#dynamic-value").value,
    ...(group === "body" ? { format: $("#dynamic-format").value } : {}),
    ...($("#dynamic-source").value === "mock"
      ? {
          type: $("#dynamic-mock-type").value,
          ...($("#dynamic-seed").value.trim()
            ? { seed: Number($("#dynamic-seed").value) }
            : {}),
        }
      : {}),
    functions: $("#dynamic-functions")
      .value.split(",")
      .map((name) => name.trim())
      .filter(Boolean),
  });
  modal(
    "动态参数值",
    uiHTML`<p>预览使用当前环境值；发送时会重新读取前置脚本运行后的值。固定值输入JSON，变量输入变量名。处理函数按逗号分隔顺序执行。</p><label>来源</label><select id="dynamic-source"><option value="fixed">固定值</option><option value="variable">变量</option><option value="mock">Mock样例</option><option value="apipost-function">原版函数模板（Query受限子集）</option><option value="apipost-header-function">原版函数模板（Header受限子集）</option><option value="apipost-form-function">原版函数模板（表单文本受限子集）</option><option value="apipost-body-function">原版函数模板（完整正文受限子集）</option></select><p>原版函数模板仅支持匹配位置的Query/Header/表单文本表达式或整个raw/JSON正文，支持原样函数参数、安全点路径变量或引号原文起始；首函数抛错保留首段模板，后续抛错保留上一步值。支持无参数fn_及lower/upper/length/number及concat/lconcat原文拼接、substr有界整数截取、padstart/padend有界填充及URI编解码加工链；MD5/SHA、Base64文本及ISO日期加工暂不能与共享函数混用；允许响应后置脚本及仅改变量的前置脚本；禁止前置请求修改、SDK模式及额外原生加工链，Header/表单/正文允许前后缀及多个白名单变量/原文表达式（多表达式不支持共享函数），Query仍须单个完整表达式；结果不再次插值。</p><label>输入值 / 变量名 / Mock表达式</label><textarea id="dynamic-value"></textarea><details><summary>Mock类型与种子</summary><p>支持 @cname()、@email()、@integer(min,max) 等有界表达式，不是完整Faker/Mock.js。种子留空每次重新生成；填写整数可复现。预览不代表下次随机结果。</p><select id="dynamic-mock-type">${["string", "integer", "number", "boolean", "object", "array"].map((type) => `<option>${type}</option>`).join("")}</select><input id="dynamic-seed" type="number" placeholder="随机种子（可选）"></details>${group === "body" ? uiHTML('<label>输出方式</label><select id="dynamic-format"><option value="json">JSON值（自动转义/引号）</option><option value="text">原始文本</option></select>') : ""}<label>处理函数</label><input id="dynamic-functions" list="dynamic-function-list"><datalist id="dynamic-function-list">${(project.settings?.functions || []).map((fn) => `<option value="${esc(fn.name)}"></option>`).join("")}</datalist><button id="dynamic-preview" type="button">预览</button><button id="dynamic-remove" type="button">移除动态值</button><pre id="dynamic-result">尚未预览</pre>`,
    () => {
      compactPair?.assertCurrent();
      const spec = read();
      if (isApipostFunctionSource(spec.source)) {
        if (group !== apipostFunctionSourceGroups[spec.source])
          throw Error("原版函数模板来源与参数位置不匹配");
        const parsed = parseApipostFunctionTemplate(spec.value);
        if (
          group === "query" &&
          (parsed.fieldExpression || parsed.fieldExpressions)
        )
          throw Error("原版Query模板暂不支持表达式前后缀");
        if (spec.source === "apipost-body-function" && spec.format !== "text")
          throw Error("原版正文函数模板须选择原文输出");
        if (spec.functions.length)
          throw Error("原版函数模板暂不支持额外加工链");
      }
      if (group === "body") {
        setBodyDynamicDraft(target, bodyId, spec, index ? null : selection);
      } else row.dynamic = spec;
      mark();
      render();
    },
  );
  if (group === "body") $("#dynamic-format").value = initial.format || "json";
  $("#dynamic-mock-type").value = initial.type || "string";
  $("#dynamic-seed").value = initial.seed ?? "";
  $("#dynamic-source").value = initial.source;
  $("#dynamic-value").value =
    initial.source === "fixed" ? JSON.stringify(initial.value) : initial.value;
  $("#dynamic-functions").value = (initial.functions || []).join(", ");
  const updateSourceFormat = () => {
    if (group !== "body") return;
    const sourceBody = $("#dynamic-source").value === "apipost-body-function";
    $("#dynamic-format").disabled = sourceBody;
    if (sourceBody) $("#dynamic-format").value = "text";
  };
  $("#dynamic-source").onchange = updateSourceFormat;
  updateSourceFormat();
  $("#dynamic-preview").onclick = async () => {
    const output = $("#dynamic-result");
    try {
      compactPair?.assertCurrent();
      const result = await api(
        "/projects/" + project.id + "/dynamic-preview",
        "POST",
        {
          spec: read(),
          functions: project.settings?.functions || [],
        },
      );
      output.textContent = JSON.stringify(result.value, null, 2);
    } catch (error) {
      output.textContent = error.message;
    }
    if (output.isConnected && $("#dialog").open) {
      const content = $("#dialog-content");
      content.scrollTop = content.scrollHeight;
    }
  };
  $("#dynamic-remove").onclick = () => {
    if (compactPair && !compactPair.current()) return toast(compactPair.error);
    if (group === "body") {
      delete target.bodyDynamic?.[bodyId];
      target.body = target.body.split(bodyDynamicToken(bodyId)).join("");
    } else delete row.dynamic;
    mark();
    $("#dialog").close();
    render();
  };
}

async function openCookieManager(workspace = null) {
  collect();
  const owner = project,
    environmentId = env(),
    endpoint = "/projects/" + owner.id + "/cookies";
  const dialog = $("#dialog");
  const loading = uiHTML('<p role="status">正在读取Cookie…</p>');
  modal(
    "Cookie管理器",
    workspace
      ? environmentDialogShell(owner, {
          workspace: true,
          section: "cookies",
          content: uiHTML`<section class="environment-dialog-main environment-cookie-content" aria-label="当前执行环境的Cookie">${loading}</section>`,
        })
      : loading,
    () => {},
    "完成",
  );
  const revision = modalRevision;
  const content = workspace
    ? $(".environment-cookie-content")
    : $("#dialog-content");
  const active = () =>
    dialog.open &&
    modalRevision === revision &&
    owner === project &&
    environmentId === env() &&
    content.isConnected;
  if (workspace) {
    workspace.bindNavigation(workspace);
    $('[data-env-section="cookies"]')?.focus();
  }
  let state;
  try {
    state = await api(
      endpoint + "?environmentId=" + encodeURIComponent(environmentId),
    );
  } catch (error) {
    if (active()) content.textContent = "读取Cookie失败：" + error.message;
    return;
  }
  if (!active()) return;
  const attempt = (fn) => async () => {
    if (!active()) return;
    try {
      await fn();
    } catch (error) {
      if (!active()) return;
      $("#cookie-error").textContent = error.message;
      content.scrollTop = 0;
    }
  };
  const change = async (data) => {
    state = await api(endpoint, "POST", {
      environmentId,
      expectedRevision: state.revision,
      ...data,
    });
    draw();
  };
  const draw = () => {
    if (!active()) return;
    content.innerHTML = cookieManagerHTML(state, {
      workspace: Boolean(workspace),
    });
    content.scrollTop = 0;
    for (const button of content.querySelectorAll("button"))
      button.type = "button";
    $("#cookie-toggle").onclick = attempt(() =>
      change({ operation: "configure", enabled: !state.enabled }),
    );
    $("#cookie-refresh").onclick = attempt(async () => {
      state = await api(
        endpoint + "?environmentId=" + encodeURIComponent(environmentId),
      );
      draw();
    });
    $("#cookie-clear").onclick = attempt(async () => {
      if (confirm("清空当前环境的全部Cookie？"))
        await change({ operation: "clear" });
    });
    $("#cookie-set").onclick = attempt(() =>
      change({
        operation: "set",
        url: $("#cookie-url").value,
        cookie: $("#cookie-line").value,
      }),
    );
    for (const button of content.querySelectorAll("[data-cookie-remove]"))
      button.onclick = attempt(async () => {
        const c = state.cookies[Number(button.dataset.cookieRemove)];
        if (confirm("删除此Cookie？"))
          await change({
            operation: "remove",
            domain: c.domain,
            path: c.path,
            key: c.key,
          });
      });
    for (const button of content.querySelectorAll("[data-cookie-edit]"))
      button.onclick = () => {
        if (!active()) return;
        const editor = content.querySelector("#environment-cookie-add");
        if (editor) editor.open = true;
        const c = state.cookies[Number(button.dataset.cookieEdit)];
        $("#cookie-url").value =
          "https://" +
          (c.domain.includes(":") ? "[" + c.domain + "]" : c.domain) +
          c.path;
        $("#cookie-line").value =
          c.key +
          "=" +
          c.value +
          "; Path=" +
          c.path +
          (c.hostOnly ? "" : "; Domain=" + c.domain) +
          (c.secure ? "; Secure" : "") +
          (c.httpOnly ? "; HttpOnly" : "") +
          (c.sameSite ? "; SameSite=" + c.sameSite : "") +
          (c.expires && c.expires !== "Infinity"
            ? "; Expires=" + new Date(c.expires).toUTCString()
            : "") +
          (c.maxAge !== undefined ? "; Max-Age=" + c.maxAge : "");
      };
  };
  draw();
}

function rawHelperBodyOwner() {
  const editor = $("#body-code");
  const owner = request();
  if (!editor || !owner) return null;
  const ownerProject = project,
    ownerEnvironment = env(),
    ownerCollectionId = owner.postmanCollectionId,
    ownerOpening = projectOpenRequestSequence,
    ownerEdit = editVersion,
    ownerText = editor.value;
  return {
    project: ownerProject,
    request: owner,
    environment: ownerEnvironment,
    selection: { start: editor.selectionStart, end: editor.selectionEnd },
    text: ownerText,
    current: () =>
      page === "apis" &&
      mode === "debug" &&
      param === "body" &&
      helperOpen &&
      useTabbedRawHelper() &&
      project === ownerProject &&
      request() === owner &&
      owner.bodyType === "json" &&
      owner.postmanCollectionId === ownerCollectionId &&
      env() === ownerEnvironment &&
      projectOpenRequestSequence === ownerOpening &&
      editVersion === ownerEdit &&
      $("#body-code") === editor &&
      editor.value === ownerText,
  };
}
function setBodyDynamicDraft(
  target,
  id,
  spec,
  selection,
  sourceBody = target.body,
) {
  target.bodyDynamic ??= {};
  target.bodyDynamic[id] = spec;
  if (selection)
    target.body =
      sourceBody.slice(0, selection.start) +
      bodyDynamicToken(id) +
      sourceBody.slice(selection.end);
}
function openRawHelperFixedChooser() {
  openRawHelperDynamicPreset({
    label: "固定值",
    action: "#raw-helper-insert-fixed",
    chooser: ".raw-helper-fixed-chooser",
    markup: rawHelperFixedChooser,
    bindChooser: bindRawHelperFixedChooser,
    missing: "请输入不超过 64 KiB 的固定值",
  });
}
function openRawHelperMockChooser() {
  openRawHelperDynamicPreset({
    label: "Mock数据",
    action: "#raw-helper-insert-mock",
    chooser: ".raw-helper-mock-chooser",
    markup: rawHelperMockChooser,
    bindChooser: bindRawHelperMockChooser,
    missing: "请选择已支持的 Mock 规则",
  });
}
function openRawHelperDynamicPreset({
  label,
  action,
  chooser,
  markup,
  bindChooser,
  missing,
}) {
  const owner = rawHelperBodyOwner();
  if (!owner) return;
  const id = uid();
  let read,
    inserted = false;
  modal(
    label,
    markup(),
    () => {
      if (!owner.current())
        throw Error("接口、环境或草稿已变化，未插入" + label);
      const value = read?.();
      if (!value) throw Error(missing);
      if (Object.hasOwn(owner.request.bodyDynamic || {}, id))
        throw Error("动态值标识已存在，未插入");
      const previousScroll = $("#raw-helper-dynamic")?.scrollTop || 0;
      setBodyDynamicDraft(
        owner.request,
        id,
        value.spec,
        owner.selection,
        owner.text,
      );
      mark();
      render();
      const helper = $("#raw-helper-dynamic");
      if (helper) helper.scrollTop = previousScroll;
      inserted = true;
    },
    "确定",
    () => {
      if (inserted) {
        const field = $("#body-code");
        const caret = owner.selection.start + bodyDynamicToken(id).length;
        field?.focus({ preventScroll: true });
        field?.setSelectionRange(caret, caret);
      } else {
        const control = $(action) || $("#toggle-parameter-helper");
        control?.focus({ preventScroll: true });
      }
    },
  );
  read = bindChooser(
    $(chooser),
    id,
    $("#dialog-save"),
    $('#dialog footer button[value="cancel"]'),
  );
}
function openRawHelperVariableChooser() {
  const owner = rawHelperBodyOwner();
  if (!owner) return;
  const scopeNames = () =>
    rawHelperVariableNames(owner.project, owner.environment, owner.request);
  const entries = scopeNames();
  let selectedName,
    inserted = false;
  modal(
    "引用变量",
    rawHelperVariableChooser(entries),
    () => {
      const name = selectedName?.();
      if (!owner.current()) throw Error("接口、环境或草稿已变化，未插入变量");
      const selected = entries.find((entry) => entry.name === name);
      if (
        !selected ||
        !scopeNames().some(
          (entry) => entry.name === name && entry.scope === selected.scope,
        )
      )
        throw Error("当前变量作用域已变化，请重新选择");
      insertVariable(name, owner.selection);
      inserted = true;
    },
    "确定",
    () => {
      const target = inserted
        ? $("#body-code")
        : $("#raw-helper-reference-variable") || $("#toggle-parameter-helper");
      target?.focus({ preventScroll: true });
    },
  );
  selectedName = bindRawHelperVariableChooser(
    $(".raw-helper-variable-chooser"),
    $("#dialog-save"),
    $('#dialog footer button[value="cancel"]'),
  );
}

function insertVariable(name, selection) {
  const editor = $("#body-code");
  if (!editor) return;
  const helperScrollRegion = () =>
    $("#raw-helper-dynamic:not([hidden])") || $(".parameter-helper");
  const start = selection?.start ?? editor.selectionStart,
    end = selection?.end ?? editor.selectionEnd,
    helperScroll = helperScrollRegion()?.scrollTop || 0;
  request().body =
    editor.value.slice(0, start) + "{{" + name + "}}" + editor.value.slice(end);
  mark();
  render();
  const helper = helperScrollRegion();
  if (helper) helper.scrollTop = helperScroll;
  const updated = $("#body-code");
  updated?.setSelectionRange(start + name.length + 4, start + name.length + 4);
  updated?.focus({ preventScroll: true });
}

function updateDatabaseFields() {
  const selector = $("#db-type");
  if (!selector) return;
  const type = selector.value;
  $("#db-tls").disabled = isPreviewDatabase(type);
  if (isPreviewDatabase(type)) $("#db-tls").checked = true;
  $("#db-test").parentElement.hidden = !["mysql","goldendb","postgres","redis","mongodb","clickhouse"].includes(type);
  $("#db-goldendb-notice").hidden = type !== "goldendb";
  $("#db-sqlserver-notice").hidden = type !== "sqlserver";
  const defaults = {
    sqlserver: "SELECT id FROM dbo.items",
    oracle: "SELECT id FROM APP.ITEMS",
    dameng: "SELECT id FROM APP.ITEMS",

    sqlite: "SELECT name FROM sqlite_master WHERE type = 'table'",
    postgres: "SELECT 1 AS answer",
    mysql: "SELECT 1 AS answer",
    goldendb: "SELECT 1 AS answer",
    clickhouse: "SELECT 1 AS answer",
    redis: '["PING"]',
    mongodb: '{"collection":"items","filter":{},"limit":100}',
  };
  const previous = selector.dataset.previousType;
  updateDatabaseSSH($, type, Boolean(previous && previous !== type));
  const tls = String($("#db-tls").checked);
  if (previous && (previous !== type || selector.dataset.previousTLS !== tls)) {
    $("#db-client-key").value = "";
    $("#db-client-cert").value = "";
    if ($("#db-sql").value === defaults[previous])
      $("#db-sql").value = defaults[type];
    $("#db-result").textContent = "";
    $("#db-result").activeQuery = null;
    $("#db-query").disabled = false;
  }
  selector.dataset.previousType = type;
  selector.dataset.previousTLS = tls;
  $("#db-sql").previousElementSibling.textContent =
    type === "redis"
      ? "Redis命令JSON数组"
      : type === "mongodb"
        ? "MongoDB查询JSON"
        : "SQL";

  const show = (id, visible) => {
    const input = $(id);
    input.style.display = visible ? "" : "none";
    input.previousElementSibling.style.display = visible ? "" : "none";
  };
  for (const id of [
    "#db-host",
    "#db-port",
    "#db-user",
    "#db-password",
    "#db-name",
    "#db-tls",
  ])
    show(id, type !== "sqlite");
  show("#db-path", type === "sqlite");
  $("#db-write-label").hidden = !["sqlite", "postgres", "redis"].includes(type);
  $("#db-write-description").textContent =
    uiText(type === "postgres"
      ? "仅本次允许 PostgreSQL 写入（单条 DML，无 RETURNING）"
      : type === "redis"
        ? "仅本次允许 Redis SET（单键，不能回滚）"
        : "仅本次允许SQLite写入（INSERT / UPDATE / DELETE）");
  $("#db-write").checked = false;
  $("#db-query").textContent =
    uiText(type === "sqlite" && $("#db-write").checked
      ? "确认并执行写入"
      : "执行只读查询");
  show("#db-params", !["redis", "mongodb"].includes(type));
  show("#db-auth-source", type === "mongodb");
  show("#db-ca", type !== "sqlite" && $("#db-tls").checked);
  show("#db-name", !["sqlite", "dameng"].includes(type));
  show("#db-server-dn", type === "oracle");
  show("#db-client-cert", type === "dameng");
  show("#db-client-key", type === "dameng");
  show("#db-relations", type === "oracle" || type === "dameng");
  $("#db-ca").placeholder =
    uiText(type === "dameng"
      ? "服务器信任根 CA（PEM，必填）"
      : "留空使用系统信任的证书");
  $("#db-params").previousElementSibling.textContent =
    uiText(type === "sqlserver"
      ? "绑定参数 JSON（@p0、@p1；int64/decimal 请用显式类型对象）"
      : type === "clickhouse"
        ? "绑定参数JSON数组（{p0:String}、{p1:UInt64}）或命名对象"
        : "绑定参数 JSON");
  $("#db-port").placeholder =
    type === "oracle"
      ? "2484"
      : type === "dameng"
        ? "5236"
        : type === "sqlserver"
          ? "1433（留空使用默认）"
          : type === "clickhouse"
            ? $("#db-tls").checked
              ? "8443"
              : "8123"
            : type === "redis"
              ? "6379"
              : type === "mongodb"
                ? "27017"
                : ["mysql", "goldendb"].includes(type)
                  ? "3306"
                  : "5432";
}
