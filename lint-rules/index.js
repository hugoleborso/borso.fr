import atomicDesignComposition from './atomic-design-composition.js';
import atomicDesignImportDirection from './atomic-design-import-direction.js';
import conditionsLiveInPureFunctions from './conditions-live-in-pure-functions.js';
import functionNamesAreVerbPhrases from './function-names-are-verb-phrases.js';
import noAbbreviatedIdentifier from './no-abbreviated-identifier.js';
import noAdapterImportInPureModule from './no-adapter-import-in-pure-module.js';
import noBrowserStorageOutsideAdapter from './no-browser-storage-outside-adapter.js';
import noApiAnchorInSite from './no-api-anchor-in-site.js';
import noArbitraryTailwindValue from './no-arbitrary-tailwind-value.js';
import noApiDeclarationRepeatedInSite from './no-api-declaration-repeated-in-site.js';
import noApiImportInSite from './no-api-import-in-site.js';
import noArrayMethodsInControllers from './no-array-methods-in-controllers.js';
import noOwnFailureOnCallerValues from './no-own-failure-on-caller-values.js';
import noBareRowLookup from './no-bare-row-lookup.js';
import noCircleInNonUniformSvg from './no-circle-in-non-uniform-svg.js';
import noClientSuppliedAddressHeader from './no-client-supplied-address-header.js';
import noComments from './no-comments.js';
import noComponentCssImports from './no-component-css-imports.js';
import noComponentsOutsideBuckets from './no-components-outside-buckets.js';
import noControllerImportsOutsideService from './no-controller-imports-outside-service.js';
import noCrossSliceRepositoryImports from './no-cross-slice-repository-imports.js';
import noDatabaseClientOutsideRepository from './no-database-client-outside-repository.js';
import noDefaultOnUnreadData from './no-default-on-unread-data.js';
import noDirectApiFetchInSite from './no-direct-api-fetch-in-site.js';
import noDirectQueryCacheWrite from './no-direct-query-cache-write.js';
import noDiscardedAwaitBeforeNavigation from './no-discarded-await-before-navigation.js';
import noDynamicTranslationKeys from './no-dynamic-translation-keys.js';
import noFlatComponentsFolder from './no-flat-components-folder.js';
import noFlexOneInAutoHeightDialog from './no-flex-one-in-auto-height-dialog.js';
import noScrollContainerOnMain from './no-scroll-container-on-main.js';
import noFrenchIdentifiers from './no-french-identifiers.js';
import noHiddenRoleQuery from './no-hidden-role-query.js';
import noHorizontalFoldersInApi from './no-horizontal-folders-in-api.js';
import noImpureCallsInCoreFiles from './no-impure-calls-in-core-files.js';
import noInlineRefCallback from './no-inline-ref-callback.js';
import noInlineSubscribeInUseSyncExternalStore from './no-inline-subscribe-in-use-sync-external-store.js';
import noLiteralJsxText from './no-literal-jsx-text.js';
import noOneSidedStripe from './no-one-sided-stripe.js';
import noOutboundCallOutsideAdapter from './no-outbound-call-outside-adapter.js';
import noQueryHooksOutsideOrganisms from './no-query-hooks-outside-organisms.js';
import noRawInteractiveElement from './no-raw-interactive-element.js';
import noRawSqlOutsideMigrations from './no-raw-sql-outside-migrations.js';
import noRefetchOfOptimisticallyWrittenQuery from './no-refetch-of-optimistically-written-query.js';
import noRequestFanOutInSite from './no-request-fan-out-in-site.js';
import optimisticMutationDeclaresScope from './optimistic-mutation-declares-scope.js';
import noServerStateInUseState from './no-server-state-in-use-state.js';
import noStateSetFromTimer from './no-state-set-from-timer.js';
import noStepNamedValue from './no-step-named-value.js';
import noStringConcatenatedClassNames from './no-string-concatenated-class-names.js';
import noTypeAssertionExceptUnknown from './no-type-assertion-except-unknown.js';
import noUseEffect from './no-use-effect.js';
import noVendorSdkOutsideAdapter from './no-vendor-sdk-outside-adapter.js';
import noVerticalScrollContainer from './no-vertical-scroll-container.js';
import fixedIsPinned from './fixed-is-pinned.js';
import submitNamesWhatItRefuses from './submit-names-what-it-refuses.js';
import noVisualViewportInLayout from './no-visual-viewport-in-layout.js';
import pureFunctionsLiveInCoreFiles from './pure-functions-live-in-core-files.js';
import testFileHasSiblingSource from './test-file-has-sibling-source.js';
import verbPromisesMatchReturnType from './verb-promises-match-return-type.js';
import apiSliceAddsWideEventFields from './api-slice-adds-wide-event-fields.js';
import entrypointRunsInWideEvent from './entrypoint-runs-in-wide-event.js';
import outsideCallIsMeasured from './outside-call-is-measured.js';
import noHandKeptWait from './no-hand-kept-wait.js';
import requestSchemaInSchemaFile from './request-schema-in-schema-file.js';
import rowWaitsForItself from './row-waits-for-itself.js';
import waitNamesAGivenRow from './wait-names-a-given-row.js';
import siteTestListsSourcesAsModules from './site-test-lists-sources-as-modules.js';

export const borsoPlugin = {
  meta: { name: 'borso' },
  rules: {
    'api-slice-adds-wide-event-fields': apiSliceAddsWideEventFields,
    'entrypoint-runs-in-wide-event': entrypointRunsInWideEvent,
    'outside-call-is-measured': outsideCallIsMeasured,
    'atomic-design-composition': atomicDesignComposition,
    'atomic-design-import-direction': atomicDesignImportDirection,
    'conditions-live-in-pure-functions': conditionsLiveInPureFunctions,
    'function-names-are-verb-phrases': functionNamesAreVerbPhrases,
    'no-abbreviated-identifier': noAbbreviatedIdentifier,
    'no-adapter-import-in-pure-module': noAdapterImportInPureModule,
    'no-browser-storage-outside-adapter': noBrowserStorageOutsideAdapter,
    'no-api-anchor-in-site': noApiAnchorInSite,
    'no-arbitrary-tailwind-value': noArbitraryTailwindValue,
    'no-api-declaration-repeated-in-site': noApiDeclarationRepeatedInSite,
    'no-api-import-in-site': noApiImportInSite,
    'no-array-methods-in-controllers': noArrayMethodsInControllers,
    'no-own-failure-on-caller-values': noOwnFailureOnCallerValues,
    'no-bare-row-lookup': noBareRowLookup,
    'no-circle-in-non-uniform-svg': noCircleInNonUniformSvg,
    'no-client-supplied-address-header': noClientSuppliedAddressHeader,
    'no-comments': noComments,
    'no-component-css-imports': noComponentCssImports,
    'no-components-outside-buckets': noComponentsOutsideBuckets,
    'no-controller-imports-outside-service': noControllerImportsOutsideService,
    'no-cross-slice-repository-imports': noCrossSliceRepositoryImports,
    'no-database-client-outside-repository': noDatabaseClientOutsideRepository,
    'no-default-on-unread-data': noDefaultOnUnreadData,
    'no-direct-api-fetch-in-site': noDirectApiFetchInSite,
    'no-direct-query-cache-write': noDirectQueryCacheWrite,
    'no-discarded-await-before-navigation': noDiscardedAwaitBeforeNavigation,
    'no-dynamic-translation-keys': noDynamicTranslationKeys,
    'no-flat-components-folder': noFlatComponentsFolder,
    'no-flex-one-in-auto-height-dialog': noFlexOneInAutoHeightDialog,
    'no-scroll-container-on-main': noScrollContainerOnMain,
    'no-french-identifiers': noFrenchIdentifiers,
    'no-hidden-role-query': noHiddenRoleQuery,
    'no-hand-kept-wait': noHandKeptWait,
    'row-waits-for-itself': rowWaitsForItself,
    'wait-names-a-given-row': waitNamesAGivenRow,
    'site-test-lists-sources-as-modules': siteTestListsSourcesAsModules,
    'no-horizontal-folders-in-api': noHorizontalFoldersInApi,
    'no-impure-calls-in-core-files': noImpureCallsInCoreFiles,
    'no-inline-ref-callback': noInlineRefCallback,
    'no-inline-subscribe-in-use-sync-external-store': noInlineSubscribeInUseSyncExternalStore,
    'no-literal-jsx-text': noLiteralJsxText,
    'no-one-sided-stripe': noOneSidedStripe,
    'no-outbound-call-outside-adapter': noOutboundCallOutsideAdapter,
    'no-query-hooks-outside-organisms': noQueryHooksOutsideOrganisms,
    'no-raw-interactive-element': noRawInteractiveElement,
    'no-raw-sql-outside-migrations': noRawSqlOutsideMigrations,
    'no-refetch-of-optimistically-written-query': noRefetchOfOptimisticallyWrittenQuery,
    'no-request-fan-out-in-site': noRequestFanOutInSite,
    'optimistic-mutation-declares-scope': optimisticMutationDeclaresScope,
    'no-server-state-in-use-state': noServerStateInUseState,
    'no-state-set-from-timer': noStateSetFromTimer,
    'no-step-named-value': noStepNamedValue,
    'no-string-concatenated-class-names': noStringConcatenatedClassNames,
    'no-type-assertion-except-unknown': noTypeAssertionExceptUnknown,
    'no-use-effect': noUseEffect,
    'no-vendor-sdk-outside-adapter': noVendorSdkOutsideAdapter,
    'no-vertical-scroll-container': noVerticalScrollContainer,
    'fixed-is-pinned': fixedIsPinned,
    'request-schema-in-schema-file': requestSchemaInSchemaFile,
    'submit-names-what-it-refuses': submitNamesWhatItRefuses,
    'no-visual-viewport-in-layout': noVisualViewportInLayout,
    'pure-functions-live-in-core-files': pureFunctionsLiveInCoreFiles,
    'test-file-has-sibling-source': testFileHasSiblingSource,
    'verb-promises-match-return-type': verbPromisesMatchReturnType,
  },
};
export default borsoPlugin;
