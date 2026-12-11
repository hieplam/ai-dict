# Changelog

## [1.14.0](https://github.com/hieplam/ai-dict/compare/v1.13.0...v1.14.0) (2026-12-11)


### Features

* add the custom provider to the core and the service workers ([d0d0b9e](https://github.com/hieplam/ai-dict/commit/d0d0b9e952ed30e11fec63621588e2f10c6601eb))
* add the custom provider to the core and the service workers ([8e01d02](https://github.com/hieplam/ai-dict/commit/8e01d02ec79aecc08924f5274f82214ce39aa1d9))
* add the goal manifest and the goal check for the lookup server epic ([6dbdea8](https://github.com/hieplam/ai-dict/commit/6dbdea85bc14ba72b2dc3ccbdb6d9b5501c61b28))
* add the goal manifest and the goal check for the lookup server epic ([70306c0](https://github.com/hieplam/ai-dict/commit/70306c072b6e518150f9ea368daa274f89dc0884))
* add the hidden custom server fields to the Developer panel ([ebb0e1f](https://github.com/hieplam/ai-dict/commit/ebb0e1f386bcfa007a98d43ad5df084e02c261b6))
* add the hidden custom server fields to the Developer panel ([1668d80](https://github.com/hieplam/ai-dict/commit/1668d8002c9af38c99385eadf9023d767274e805))
* **server:** add the access token guard and the concurrency limit ([badec38](https://github.com/hieplam/ai-dict/commit/badec3849203ec9dbda5e2b761b2bbbfc30a6821))
* **server:** add the access token guard and the concurrency limit ([442fc48](https://github.com/hieplam/ai-dict/commit/442fc48e7fe95eb9d2c87a0285fcd0e9d351212e))
* **server:** add the lookup server that streams a lookup through query() ([af56617](https://github.com/hieplam/ai-dict/commit/af56617330bf1067f14ab3d138cd9406f54a06fe))
* **server:** add the lookup server that streams a lookup through query() ([975f109](https://github.com/hieplam/ai-dict/commit/975f109c12c456649af072d4bba0a1c95d9a77cf))
* **server:** add the tunnel script and the check through the public hostname ([3d9bd3f](https://github.com/hieplam/ai-dict/commit/3d9bd3fa64f0797bba4f319c32cbb20c22440ad5))
* **server:** add the tunnel script and the check through the public hostname ([929b935](https://github.com/hieplam/ai-dict/commit/929b9353eab056f370abe8ad896ee05513cf8be6)), closes [#221](https://github.com/hieplam/ai-dict/issues/221)


### Bug Fixes

* **e2e:** send both clicks of the c2 double-click test in one page task ([adb7664](https://github.com/hieplam/ai-dict/commit/adb76641ae496cf19806049890dab51184003540))
* **e2e:** send both clicks of the c2 double-click test in one page task ([bf40e08](https://github.com/hieplam/ai-dict/commit/bf40e08c16c03cc845d1ab95a8150ded9e1cb077))
* run the pre-commit gates on Windows ([e3ee30e](https://github.com/hieplam/ai-dict/commit/e3ee30eba667594f9ffb2ed09af8921dfb1334f1))
* run the pre-commit gates on Windows ([ec9d7ab](https://github.com/hieplam/ai-dict/commit/ec9d7ab4065e60d9f0a69931d4ced7a1544b2249))
* **server:** stop server:start and server:tunnel with Ctrl+C on Windows ([a529cf9](https://github.com/hieplam/ai-dict/commit/a529cf974e80bd5475d7777c8712cb8ae1c5a16c))
* **server:** stop server:start and server:tunnel with Ctrl+C on Windows ([8bf0908](https://github.com/hieplam/ai-dict/commit/8bf0908f6df8c4e82c783ddf48cdf9b734e76dd0)), closes [#235](https://github.com/hieplam/ai-dict/issues/235)
* show the custom server error instead of a silent fallback ([4fcec44](https://github.com/hieplam/ai-dict/commit/4fcec44c863187523cc9ed608b5e074cd77a455c))
* show the custom server error instead of a silent fallback ([1abf105](https://github.com/hieplam/ai-dict/commit/1abf10529b389a9373eb13a40a8d8eda32d9cd16))

## [1.13.0](https://github.com/hieplam/ai-dict/compare/v1.12.0...v1.13.0) (2026-08-13)


### Features

* add hard-rule scanner forbidding mocks in live e2e specs ([1df8ea1](https://github.com/hieplam/ai-dict/commit/1df8ea112840ba1bd2713a5bb3b035bed6e1b635))
* add live-Gemini e2e helpers mirroring the mock helpers ([7253d49](https://github.com/hieplam/ai-dict/commit/7253d49153760a2839cc290257ac8fd99bcfab6b))
* add pure classifier for live-API e2e outcomes ([40184fb](https://github.com/hieplam/ai-dict/commit/40184fbd65f9999c819e0840fcc83281d6b04121))


### Bug Fixes

* close three adjudicated gaps in the live-Gemini e2e helpers ([e870fa4](https://github.com/hieplam/ai-dict/commit/e870fa499a6bae531e2dbac873f1befd5b78312d))
* derive live-outcome message constants from mapError instead of retyping them ([b115d89](https://github.com/hieplam/ai-dict/commit/b115d892db0c87f54a966250975560fc271ebeb8))
* move live-e2e settle/timeout decisions into the pure domain core ([cea8e21](https://github.com/hieplam/ai-dict/commit/cea8e212807f09536d189b711112d6aa1074154c))
* settle live-outcome polling on data-streaming, not text length ([43ea8d0](https://github.com/hieplam/ai-dict/commit/43ea8d0d43a3fc5f396bd8abff97ad77cd81db3b))

## [1.12.0](https://github.com/hieplam/ai-dict/compare/v1.11.2...v1.12.0) (2026-08-09)


### Features

* add buildReviewDeck domain policy (B11) ([853cf6e](https://github.com/hieplam/ai-dict/commit/853cf6ead4b66c25d1ddee1e65e7526b2ca71656))
* add e2e coverage for the casual review flip (B11) ([94e5f48](https://github.com/hieplam/ai-dict/commit/94e5f48b57640288c360fbf682db2e4dc0d44da0))
* add e2e coverage for the Sites section (B15) ([a8c1a65](https://github.com/hieplam/ai-dict/commit/a8c1a65980c4e97d3b53e60e823eb3c412bb6850))
* add site-stats-policy pure domain function (B15) ([18304d4](https://github.com/hieplam/ai-dict/commit/18304d406e100067e8e962c9b94fbc4ee4730155))
* add Sites section to side-panel-view (B15) ([bb0f2f1](https://github.com/hieplam/ai-dict/commit/bb0f2f16b5620ff160546b1c595d5871c3a97faf))
* add the Review entry point to the side panel header (B11) ([0285471](https://github.com/hieplam/ai-dict/commit/028547190af9cd2e1a00ea73f95f8be76be70eb4))
* add the review-flip-view custom element (B11) ([1b97704](https://github.com/hieplam/ai-dict/commit/1b977044487edb50bf5d7dbd73b7c0511fa9af83))
* additive tags field on SavedWordEntry (B12) ([b8961cd](https://github.com/hieplam/ai-dict/commit/b8961cdcf0852b57fa83f2886c7b04553ec07b5f))
* auto-group-policy prompt builder + response parser (B12) ([9ac2bb5](https://github.com/hieplam/ai-dict/commit/9ac2bb54ce5bd6520fa477cf0fa2e572a19bf92d))
* **b14:** sense-aware dedup for re-saving an existing headword ([b553782](https://github.com/hieplam/ai-dict/commit/b553782bf0238b7f1bcea1b08761923f0f493425))
* buildMergePrompt UI helper (B14) ([5d7553e](https://github.com/hieplam/ai-dict/commit/5d7553ec302c3e411cd3db4e081fe639c25a9073))
* card-side merge-prompt CSS + toggle-save conflict wiring (B14) ([4ff7113](https://github.com/hieplam/ai-dict/commit/4ff7113a6494cbceda43d753b541feab3e79b0a9))
* casual review flip (B11) ([2872453](https://github.com/hieplam/ai-dict/commit/287245372aa266691eadc127bc72cd1bb9500674))
* e2e coverage for organize/rename/remove/error paths (B12) ([bc2f544](https://github.com/hieplam/ai-dict/commit/bc2f54421f1a1c23c5bc4442e5ffd3fc9485f20f))
* e2e coverage for the sense-aware dedup merge-prompt flow (B14) ([ec5bcfd](https://github.com/hieplam/ai-dict/commit/ec5bcfdbb6136c6412c71cc3f5eeec402f9f087c))
* LLM auto-grouping for saved words (B12) ([abccade](https://github.com/hieplam/ai-dict/commit/abccade63c3bd44f9b13c6ccb2570e9609be35c6))
* non-English source pages (A12) ([0cba1c2](https://github.com/hieplam/ai-dict/commit/0cba1c269702c0b908ff91542d290226bfab25b8))
* panel-side merge-prompt wiring (B14) ([0beee49](https://github.com/hieplam/ai-dict/commit/0beee49c432924a83384e4a2e8817676d946c662))
* Saved words organize section in the side panel (B12) ([8701d89](https://github.com/hieplam/ai-dict/commit/8701d895f60318ca84fca49d45227ca3a7ece074))
* saved.organize/saved.setTags wire messages + router (B12) ([39df921](https://github.com/hieplam/ai-dict/commit/39df9212ff9feacdf7c720c7d92ad349e2d5367d))
* savedWordSetTags domain function (B12) ([6ab5c66](https://github.com/hieplam/ai-dict/commit/6ab5c66db06f50e887cd218275a019fb52ed98fd))
* sense-aware dedup — upsert conflict result + wire/router (B14) ([488bdc0](https://github.com/hieplam/ai-dict/commit/488bdc0c8b348ac9cb56f87bdd28b28ef70e110a))
* side-panel.ts confirm/wire/tag-edit wiring (B12) ([13f1ab5](https://github.com/hieplam/ai-dict/commit/13f1ab5c6eec1608a30ea0f327fa82e6590fada4))
* SidePanelView.appendToFocus + merge-prompt CSS (B14) ([2a445c1](https://github.com/hieplam/ai-dict/commit/2a445c153f21900ef10d49d5d6d6a10f88bb73bc))
* site lookup stats (B15) ([56e67c6](https://github.com/hieplam/ai-dict/commit/56e67c607fdf029dbe7406606395e35d447ad907))
* weekly digest — e2e coverage for the This week section (B10) ([cc4e52b](https://github.com/hieplam/ai-dict/commit/cc4e52b00dae8bc237c1606a27c8eacd401d466f))
* weekly digest — fetch + compute the digest once on panel boot (B10) ([d772076](https://github.com/hieplam/ai-dict/commit/d77207675160ebf8a2bb6b3cd764b04ab4ebc9ed))
* weekly digest — HISTORY_CAP, computeWeeklyDigest, and HistoryEntry url/title (B10) ([6538c86](https://github.com/hieplam/ai-dict/commit/6538c86f08d165cacbeb36b4d1730e054755b333))
* weekly digest — side panel "This week" summary (B10) ([4333494](https://github.com/hieplam/ai-dict/commit/4333494762c613364c5d5ef9de5e2e7640de63e7))
* weekly digest — This week section on SidePanelView (B10) ([62524d6](https://github.com/hieplam/ai-dict/commit/62524d6a76bffbf3f6304d16999b614e3ca6770c))
* wire site-stats fetch/refresh into side-panel.ts (B15) ([a02ac10](https://github.com/hieplam/ai-dict/commit/a02ac10061bd49b12b185b5f94e10b19472cff68))
* wire the Review entry point to the deck fetch and panel swap (B11) ([c5f6574](https://github.com/hieplam/ai-dict/commit/c5f657450faeea82f9899812749d8afc4050b2e0))


### Bug Fixes

* keep the source-language override row in-page-only (A12) ([b2ff83c](https://github.com/hieplam/ai-dict/commit/b2ff83c94dc27810b8625c5adf48ba9e496c015f))
* name the 200-word cap in the organize idle copy (B12) ([97732e9](https://github.com/hieplam/ai-dict/commit/97732e92b7c5dfa6de32f83f39cd880210e00d77))
* poll storage instead of reading it synchronously in the B14 idempotent-resave e2e test ([36474f5](https://github.com/hieplam/ai-dict/commit/36474f5cb8bf51597ba0b5068fd5e0dd1eb17802))
* refresh site tally after a merge-confirmed new sense (B15) ([eace028](https://github.com/hieplam/ai-dict/commit/eace02816234aedbf58759483d2a7657c4817133))
* thread source_lang into the Gemini streaming prompt (A12) ([78a2ab6](https://github.com/hieplam/ai-dict/commit/78a2ab62a5a9bb35c189b7d09345880b83623e1e))

## [1.11.2](https://github.com/hieplam/ai-dict/compare/v1.11.1...v1.11.2) (2026-08-09)


### Bug Fixes

* enforce Conventional Commits so release-please can parse every commit ([f33d696](https://github.com/hieplam/ai-dict/commit/f33d696191ea07378fb6a7c749c641f76389cfd1))
* enforce Conventional Commits so release-please can parse every commit ([0e2af8c](https://github.com/hieplam/ai-dict/commit/0e2af8ce33f68cd7c2bff3e3f56ea041cb9ce7ba))
* **gemini:** parse the CRLF-delimited SSE frames Google actually sends ([d855675](https://github.com/hieplam/ai-dict/commit/d8556752116051cb44f30f95dff96dd8077d12b3))
* **gemini:** parse the CRLF-delimited SSE frames Google actually sends ([c64ddaf](https://github.com/hieplam/ai-dict/commit/c64ddaf387defad81dc4d0aae93248f4020cf1d4))

## [1.11.1](https://github.com/hieplam/ai-dict/compare/v1.11.0...v1.11.1) (2026-08-09)


### Bug Fixes

* **format:** prettier-format manifest.json left misformatted by PR [#188](https://github.com/hieplam/ai-dict/issues/188) ([6b9223d](https://github.com/hieplam/ai-dict/commit/6b9223d010c730a0e37cb7ebd2a6c38bf97a0dd0))
* **format:** restore format-check green on master (manifest.json from PR [#188](https://github.com/hieplam/ai-dict/issues/188)) ([bf80e84](https://github.com/hieplam/ai-dict/commit/bf80e84ebd8c2621e9ecaa381db50b9d5d1c9470))

## [1.11.0](https://github.com/hieplam/ai-dict/compare/v1.10.0...v1.11.0) (2026-08-09)


### Features

* A10 — TTS pronunciation speak button on the lookup card ([6e5493c](https://github.com/hieplam/ai-dict/commit/6e5493c84f2f5759ce5fe0f3c5837718d712a6f9))
* hover-recall — &lt;hover-recall-popup&gt; Paperlight element (B4) ([86d4d0b](https://github.com/hieplam/ai-dict/commit/86d4d0b1ef73f721b930b0a78da4660cc3b36124))
* hover-recall — caret hit-test + debounce controller (B4) ([3c6bae9](https://github.com/hieplam/ai-dict/commit/3c6bae94b01a8ddef800892e4565199be602c355))
* hover-recall — ChromeHoverRecallPopup singleton adapter (B4) ([9e81914](https://github.com/hieplam/ai-dict/commit/9e81914db9e84c6fc32c73d07176d1fed40ed3dd))
* hover-recall — content.ts hover controller + popup + view-full-entry wiring (B4) ([fdb3ef7](https://github.com/hieplam/ai-dict/commit/fdb3ef7451c7fe96ceeac889cf61e53e5bc1f22c))
* hover-recall — e2e coverage for hover/dismiss/view-full-entry/off-switch (B4) ([f795065](https://github.com/hieplam/ai-dict/commit/f79506594f9c2b81cc7903180faa4e0b75b74d9e))
* hover-recall — saved.get wire message + router case (B4) ([9d7cbc0](https://github.com/hieplam/ai-dict/commit/9d7cbc02a360d973fbc373fcd7d307690256aa11))
* re-encounter highlighting — content-script wiring + repaint hooks (B3) ([d15325c](https://github.com/hieplam/ai-dict/commit/d15325c011a3a98326c800b0a7db4af90575612f))
* re-encounter highlighting — e2e coverage + 100KB fixture (B3) ([a969580](https://github.com/hieplam/ai-dict/commit/a9695805aa261391b2f143622359d978f9edfc1f))
* re-encounter highlighting — highlightSavedWords off-switch setting (B3) ([91ead23](https://github.com/hieplam/ai-dict/commit/91ead23d8188491bc9eaf7de13e886902d2b8a4b))
* re-encounter highlighting — idle-chunked PageHighlighter scanner (B3) ([ee8858b](https://github.com/hieplam/ai-dict/commit/ee8858bdeb5f31c7029f8a63c78a485621bef345))
* re-encounter highlighting — pure highlight-policy matcher (B3) ([15d933a](https://github.com/hieplam/ai-dict/commit/15d933aa97316dd379f11387e3a182f88c7c63bc))
* re-encounter highlighting — saved.learningWords wire read + router case (B3) ([20ec75b](https://github.com/hieplam/ai-dict/commit/20ec75b2b7bc80aa4fce335121b77d694611e1f2))
* re-encounter highlighting — underline saved learning words on pages (B3) ([4ec2777](https://github.com/hieplam/ai-dict/commit/4ec277770f9e42f1095b688669ecb0276e5e68cf))
* streamed answers — Chrome SW-&gt;content-&gt;panel chunk transport wiring (A1) ([cb0a1b1](https://github.com/hieplam/ai-dict/commit/cb0a1b1682cc0a7880a7aa5ead50b880adec9376))
* streamed answers — e2e coverage for the Gemini streaming flow (A1) ([d3c4e06](https://github.com/hieplam/ai-dict/commit/d3c4e068022037cbe3da62065ba2f3e7d4fb92b9))
* streamed answers — existing Gemini e2e mocks handle the streaming endpoint (A1) ([19f901d](https://github.com/hieplam/ai-dict/commit/19f901d5b18aeb924f536e4bcf2071074bac3b53))
* streamed answers — fix aria-live leak, panel over-announce, sender guard, abort test (A1) ([fa4c875](https://github.com/hieplam/ai-dict/commit/fa4c875a7184a609043048629498d4fc45baca61))
* streamed answers — Gemini SSE streaming client + dispatch (A1) ([728625e](https://github.com/hieplam/ai-dict/commit/728625e41042a49bbe3a8a0f88366ff53f47a139))
* streamed answers — InlineBottomSheetRenderer.renderPartial with throttle (A1) ([4150fcc](https://github.com/hieplam/ai-dict/commit/4150fcc92c080508606734677efebf93a0caba70))
* streamed answers — MessageRelayLookupClient receives lookup.chunk pushes (A1) ([5d80988](https://github.com/hieplam/ai-dict/commit/5d80988e0aa6b601ae7ccb755edd495145c18cda))
* streamed answers — onChunk/renderPartial ports + lookup.chunk message shape (A1) ([2ef859f](https://github.com/hieplam/ai-dict/commit/2ef859ff643630a9eda5c0029471ee58f7017ce3))
* streamed answers — router onLookupChunk wiring (A1) ([d9d078d](https://github.com/hieplam/ai-dict/commit/d9d078d9be22d0827a14409c497d94c9d3a9987b))
* streamed answers — streaming CardState + aria-live toggle on lookup-card (A1) ([7c34c6b](https://github.com/hieplam/ai-dict/commit/7c34c6b77aec27c8ac652c0d1ff64804aa96e197))
* streamed answers — workflow wires onChunk to renderer.renderPartial (A1) ([3f47f5d](https://github.com/hieplam/ai-dict/commit/3f47f5da026c4072888218101a9d35c083a65740))


### Bug Fixes

* **docs:** restore 17 unshipped cards' plan/spec pairs from archive ([2528486](https://github.com/hieplam/ai-dict/commit/2528486fbb631cfb838a34021273a00f3be77e3c))
* **docs:** restore unshipped cards' plan/spec pairs — archive is shipped-only ([224b6d6](https://github.com/hieplam/ai-dict/commit/224b6d63138abd4a7095e90ab2a4e293f07a7842))
* hover-recall — drive popup cross-world via attributes, not method calls (B4) ([1b0b1d5](https://github.com/hieplam/ai-dict/commit/1b0b1d5b15c7465b7c318f359a6d20709cfa8117))
* re-encounter highlighting — paint once at startup, real skip-list e2e proof (B3) ([76b89ac](https://github.com/hieplam/ai-dict/commit/76b89ac9832a61ec1b42d5a17ccd8d809a4de886))

## [1.10.0](https://github.com/hieplam/ai-dict/compare/v1.9.0...v1.10.0) (2026-07-25)


### Features

* any-provider onboarding — #start names all three providers to match the welcome screen (C4) ([e2f91e1](https://github.com/hieplam/ai-dict/commit/e2f91e1601a7bc9c32f50d5da13758dc5b00837d))
* any-provider onboarding — e2e coverage for the 3-provider activation flow (C4) ([666e013](https://github.com/hieplam/ai-dict/commit/666e01340a944120560f6b17cc15831a9b8e4690))
* any-provider onboarding — provider-aware persist in mountOnboarding (C4) ([28693f4](https://github.com/hieplam/ai-dict/commit/28693f45ce2223fe7bb8a13ca930af602906e81f))
* any-provider onboarding — segmented provider picker + provider-aware submit/value (C4) ([557d6b5](https://github.com/hieplam/ai-dict/commit/557d6b5ef19396be7cc2ebbaffc88b60f10d4e9b))
* finish-setup badge — add badgeStateFor pure predicate (C7) ([32fbeb9](https://github.com/hieplam/ai-dict/commit/32fbeb91291c7b88f4743213c24f5fcd75f920a2))
* finish-setup badge — add e2e coverage for the badge lifecycle (C7) ([2514813](https://github.com/hieplam/ai-dict/commit/251481316f74678fd5e3a9bc5770b1d51399baaa))
* finish-setup badge — wire chrome.action badge/title in the SW (C7) ([e8c7cea](https://github.com/hieplam/ai-dict/commit/e8c7cea12e6ed7b877b0eaad54194a0a6987cf58))
* gesture demo — add animated demo + reduced-motion fallback to onboarding-view (C8) ([1b9aa4e](https://github.com/hieplam/ai-dict/commit/1b9aa4ef72cd1c5c6a67e52e5072e789dde2f301))
* gesture demo — add e2e coverage for demo presence and reduced motion (C8) ([cc4c092](https://github.com/hieplam/ai-dict/commit/cc4c092e253764b4f85a2ff05154b098de197e89))
* gesture demo on the welcome screen (C8) ([2934ffa](https://github.com/hieplam/ai-dict/commit/2934ffadabf398d511aedf01ae9fc1fd628967fe))
* guided first lookup — add landing page try-it section (C3) ([ce4a3c9](https://github.com/hieplam/ai-dict/commit/ce4a3c9e2848cda6b839ae8e0101f558861a4ee8))
* guided first lookup — add try-it-now CTA to settings-form (C3) ([c9ac696](https://github.com/hieplam/ai-dict/commit/c9ac696059f49c5c0b9cd0467bfa5e255b95c927))
* guided first lookup — post-activation try-it CTA + landing-page #try section (C3) ([fe89127](https://github.com/hieplam/ai-dict/commit/fe89127e2dc33b7ded0c222233672d1e37409936))
* guided first lookup — wire try-it CTA to the landing page + e2e (C3) ([8b48891](https://github.com/hieplam/ai-dict/commit/8b48891ede5001288f4b9065283e3a8e6ae34a4d))
* invalid-key recovery — add e2e coverage for the full recovery loop (C6) ([71fd890](https://github.com/hieplam/ai-dict/commit/71fd8905e444897360dc184410ccaf9fc749a3d9))
* invalid-key recovery — add FIX_KEY_PENDING_STORAGE_KEY constant (C6) ([ff32943](https://github.com/hieplam/ai-dict/commit/ff3294395b30b68150a17930d582a423325ac153))
* invalid-key recovery — add open-options.fixKey wire field + router arm (C6) ([94f67bc](https://github.com/hieplam/ai-dict/commit/94f67bc7197d8fe9a1dcaee81412682420c8c9b8))
* invalid-key recovery — add SettingsForm.enterFixKeyMode/consumeAutoRetest (C6) ([acdff31](https://github.com/hieplam/ai-dict/commit/acdff310c8fb2442ef4b37d6f552cc8f84b269fb))
* invalid-key recovery — forward fixKey from the in-page card's open-settings (C6) ([14481d2](https://github.com/hieplam/ai-dict/commit/14481d2976a71651c96dccf632f53241937a8c1f))
* invalid-key recovery — options.ts fix-key mount check + auto-retest on save (C6) ([da4287b](https://github.com/hieplam/ai-dict/commit/da4287bd842bd8f8b8d4d4ac769d008cbb80eb07))
* invalid-key recovery — set the fix-key flag from the side panel's open-settings (C6) ([87d58d9](https://github.com/hieplam/ai-dict/commit/87d58d94df6d4c090087b09a478dbe94f76db264))
* invalid-key recovery — settingsCta fixKey detail + relabel INVALID_KEY CTA (C6) ([0c22277](https://github.com/hieplam/ai-dict/commit/0c22277ecb874b1044c00d2a606fe9ce879a6ce4))
* invalid-key recovery flow (C6) ([734b596](https://github.com/hieplam/ai-dict/commit/734b5967beb588181dcb16d99a7088a706b3f0f3))
* key paste hygiene — add e2e coverage for paste cleanup + live hint (C5) ([a7e082f](https://github.com/hieplam/ai-dict/commit/a7e082f00ff5623b94d06b880e73369db7320066))
* key paste hygiene — add key-hygiene domain module (C5) ([da165cf](https://github.com/hieplam/ai-dict/commit/da165cf3a92b9fbb1d9afe515e51b8d1e9c89c7d))
* key paste hygiene — hint + normalize the onboarding key field (C5) ([1d515a2](https://github.com/hieplam/ai-dict/commit/1d515a286f7fe80c5b84b9e51806be3d61d16015))
* key paste hygiene — hint + normalize the settings key field (C5) ([aafbc19](https://github.com/hieplam/ai-dict/commit/aafbc193a5c92d812a82bf3e5c4cba52d7af5674))
* key paste hygiene & format hints (C5) ([c7f5750](https://github.com/hieplam/ai-dict/commit/c7f57506bc22718c8d44674c5f1957b22fdbb72d))
* open onboarding on install — add e2e coverage for the onInstalled flow (C1) ([913f322](https://github.com/hieplam/ai-dict/commit/913f32281075e50d19c0d2b66958bcc296e44337))
* open onboarding on install — add shouldOpenOnboardingOnInstall domain predicate (C1) ([2dbf77d](https://github.com/hieplam/ai-dict/commit/2dbf77d74390e595222931cb1528ef7f8f1be32f))
* open onboarding on install — wire the onInstalled listener in sw.ts (C1) ([8f09fef](https://github.com/hieplam/ai-dict/commit/8f09fef854af1ec81a44de2d7cc43ac05d2ebc01))
* open onboarding on install (C1) ([6ff56c6](https://github.com/hieplam/ai-dict/commit/6ff56c6f18e51f99cc9eca58a84f2ced438ea397))
* setup health check — add API-key rows, relocate connection test (C9) ([36ce82e](https://github.com/hieplam/ai-dict/commit/36ce82e2ed936fc1f1d6fbc94563f6b39a9d94b8))
* setup health check — add e2e coverage for the diagnostics section (C9) ([0b5e279](https://github.com/hieplam/ai-dict/commit/0b5e2794c82fbb96e6649af36968037aa35f6507))
* setup health check — add keyboard-shortcut rows (C9) ([35bc92b](https://github.com/hieplam/ai-dict/commit/35bc92be591000e68b58646a150365e6f163a3c1))
* setup health check — add pure row-derivation functions (C9) ([a76703e](https://github.com/hieplam/ai-dict/commit/a76703e0970986b8bc6d3b473eb0276337ce3637))
* setup health check — diagnose key/connection/shortcut gaps in one screen (C9) ([036cee8](https://github.com/hieplam/ai-dict/commit/036cee81a02764ef44fc56e40e2108d2e49b7162))
* setup health check — wire chrome.commands.getAll into the options page (C9) ([435dd0a](https://github.com/hieplam/ai-dict/commit/435dd0aa8e01714b42145165d055978a6747840b))
* verified activation — busy state + save-anyway escape hatch on onboarding-view (C2) ([47c7bda](https://github.com/hieplam/ai-dict/commit/47c7bdab5e39eb09acd87ac27dfd29ac230a81e6))
* verified activation — e2e coverage for the connection-test/rollback/save-anyway flow (C2) ([73f8af6](https://github.com/hieplam/ai-dict/commit/73f8af61289c4764a4dc4a81b91180bf1b2a35c6))
* verified activation — persist/test/rollback orchestration in options.ts (C2) ([356781a](https://github.com/hieplam/ai-dict/commit/356781a198fa5276a3f18671b9a6c43cd8d6c060))
* verified activation — test the key before claiming setup succeeded (C2) ([e1ab215](https://github.com/hieplam/ai-dict/commit/e1ab215921767afb07a22cb7140d556ecb5c2ba8))

## [1.9.0](https://github.com/hieplam/ai-dict/compare/v1.8.0...v1.9.0) (2026-07-16)


### Features

* keyboard-only lookup flow (A4) ([#97](https://github.com/hieplam/ai-dict/issues/97)) ([f616627](https://github.com/hieplam/ai-dict/commit/f61662733149acf0dfaa23db9dcf85aa935abf6f))
* phrase & idiom expansion — define the whole unit, label it (A8) ([#98](https://github.com/hieplam/ai-dict/issues/98)) ([acb87a5](https://github.com/hieplam/ai-dict/commit/acb87a5d318e69e45a4f52e7bf868e479481c829))
* repeat-offender nudge — save prompt on 3rd lookup in 30d (B7) ([#101](https://github.com/hieplam/ai-dict/issues/101)) ([de7db51](https://github.com/hieplam/ai-dict/commit/de7db51ffcf5f7fad4a65a41272cb1534dc7aff3))
* rich context capture — populate saved-word translation (B2) ([#100](https://github.com/hieplam/ai-dict/issues/100)) ([df3129c](https://github.com/hieplam/ai-dict/commit/df3129cccbe6213c208c94de64c982a2276f41d9))
* save word (star) — B1 ([#99](https://github.com/hieplam/ai-dict/issues/99)) ([59bbec6](https://github.com/hieplam/ai-dict/commit/59bbec67556526563a0f0c33b2fc88d5f01c25be))
* **settings:** sticky save bar with unsaved-changes cue (A16) ([#95](https://github.com/hieplam/ai-dict/issues/95)) ([0704b2f](https://github.com/hieplam/ai-dict/commit/0704b2ff4ee8313335107f68e3da09f9d3d11322))
* status lifecycle — add before/after evidence-video spec (B5) ([3f10fef](https://github.com/hieplam/ai-dict/commit/3f10fef5f76347f58024092c8d0556bea94b1703))
* status lifecycle — add e2e coverage for the learning/known toggle (B5) ([8219ce1](https://github.com/hieplam/ai-dict/commit/8219ce149e93d10cddac95cdcfc224d86ede07f6))
* status lifecycle — add InlineBottomSheetRenderer.setStatus (B5) ([38b99d9](https://github.com/hieplam/ai-dict/commit/38b99d9b42a89e9ba0b6344e0c485602cf0a8f6a))
* status lifecycle — add saved.setStatus wire message (B5) ([d41e4fb](https://github.com/hieplam/ai-dict/commit/d41e4fb819abbde7f4e5a27788553f9bd059cbe3))
* status lifecycle — add savedWordSetStatus domain write path (B5) ([ecbcb13](https://github.com/hieplam/ai-dict/commit/ecbcb13503ec990a2d3b227035f8cd970ad6d715))
* status lifecycle — add status toggle to the save row (B5) ([02f502f](https://github.com/hieplam/ai-dict/commit/02f502f7455a2d19f7931fc02e356438ae08a2ad))
* status lifecycle — clear stale status on unsave, guard stale save replies (B5) ([c5b67f1](https://github.com/hieplam/ai-dict/commit/c5b67f12ecdf798b881137a1ba8925c7102f95d3))
* status lifecycle — learning/known toggle (B5) ([8b6afaa](https://github.com/hieplam/ai-dict/commit/8b6afaa5fc59bb062495e6a1d02111bc1e6c4a8c))
* status lifecycle — learning/known toggle (B5) ([f94fa6e](https://github.com/hieplam/ai-dict/commit/f94fa6e075a70fde5aa6eec4c945d8483f4008f1))
* status lifecycle — learning/known toggle (B5) ([6ecff56](https://github.com/hieplam/ai-dict/commit/6ecff569a01e153dd3085e6ea5e095e4b9a45374))
* status lifecycle — learning/known toggle on saved words (B5) ([c667cf8](https://github.com/hieplam/ai-dict/commit/c667cf8a146b6f7db5d78528fe4a4388604c87ea))
* status lifecycle — wire router case for saved.setStatus (B5) ([665a1be](https://github.com/hieplam/ai-dict/commit/665a1bef186609029d5f35fcb8724d71a0627f54))
* status lifecycle — wire the in-page card's status toggle (B5) ([f8348e0](https://github.com/hieplam/ai-dict/commit/f8348e067b4853831e626300ef09d62c17a803af))
* status lifecycle — wire the side panel's status toggle (B5) ([f266a0a](https://github.com/hieplam/ai-dict/commit/f266a0a894705230eb1f99a045f45364c9b57d6b))


### Reverts

* campaign-runner docs — superseded by todd-skills tribe plugin ([286295a](https://github.com/hieplam/ai-dict/commit/286295aa1e675a4ab797e1fa601b470f90f481b8))

## [1.8.0](https://github.com/hieplam/ai-dict/compare/v1.7.1...v1.8.0) (2026-07-04)


### Features

* advanced prompt envelope override + Konami dev viewer (Closes [#62](https://github.com/hieplam/ai-dict/issues/62)) ([#92](https://github.com/hieplam/ai-dict/issues/92)) ([de26ce1](https://github.com/hieplam/ai-dict/commit/de26ce1b6eedab22c8b4f7fb410c0d8b59302b9b))
* **app:** add Anthropic (Claude) as third provider with silent fallback pool ([#89](https://github.com/hieplam/ai-dict/issues/89)) ([c39ec11](https://github.com/hieplam/ai-dict/commit/c39ec1142d35323139f3877b7c5b21bf1026d1fd))
* **landing:** EN | VI language toggle with full Vietnamese translation ([#88](https://github.com/hieplam/ai-dict/issues/88)) ([3c696a6](https://github.com/hieplam/ai-dict/commit/3c696a606dc7409794a702a0797f919bddd79c13))

## [1.7.1](https://github.com/hieplam/ai-dict/compare/v1.7.0...v1.7.1) (2026-07-03)


### Miscellaneous Chores

* release 1.7.1 ([bd44134](https://github.com/hieplam/ai-dict/commit/bd44134f8ba4352837e739eaac7c48b47acb7df4))

## [1.7.0](https://github.com/hieplam/ai-dict/compare/v1.6.0...v1.7.0) (2026-06-19)


### Features

* **lookup:** 2s per-tab cooldown to stop rapid Define-spam 429s ([#77](https://github.com/hieplam/ai-dict/issues/77)) ([ff153d7](https://github.com/hieplam/ai-dict/commit/ff153d7b15022ce3c022aec0045d8647726f022a))
* open the side panel from the lookup card (Chrome) ([#76](https://github.com/hieplam/ai-dict/issues/76)) ([11896a9](https://github.com/hieplam/ai-dict/commit/11896a9c7ee5fa87f6b882481b8a8fa9b0230fc7))
* **telemetry:** carry provider HTTP status + vendor status/message into GA4 ([#72](https://github.com/hieplam/ai-dict/issues/72)) ([c0f1978](https://github.com/hieplam/ai-dict/commit/c0f1978c4061a53adb6c2b725184a6ef79aaaa83))

## [1.6.0](https://github.com/hieplam/ai-dict/compare/v1.5.0...v1.6.0) (2026-06-18)


### Features

* consent-gated, opt-in error reporting → GA4 ([#69](https://github.com/hieplam/ai-dict/issues/69)) ([0bf310f](https://github.com/hieplam/ai-dict/commit/0bf310f9e9b9330e1800533a6b4b0d3997bf6d43))
* **ui:** Paperlight design system — retire festive look, add theme architecture ([#64](https://github.com/hieplam/ai-dict/issues/64)) ([d613fb4](https://github.com/hieplam/ai-dict/commit/d613fb499a1f1268e2d8c372982b8003f8d05dfe))


### Bug Fixes

* **ui:** align Paperlight with hand-off — themed Settings, canonical icons, 22px card gutter ([#67](https://github.com/hieplam/ai-dict/issues/67)) ([09c3a68](https://github.com/hieplam/ai-dict/commit/09c3a6890f6cc02155ece74b89b16a09a0916482))

## [1.5.0](https://github.com/hieplam/ai-dict/compare/v1.4.0...v1.5.0) (2026-06-15)


### Features

* Chrome Web Store publishing — brand icon + automated release pipeline ([f53de20](https://github.com/hieplam/ai-dict/commit/f53de209d6302307b5439aa968019b00cc3bb010))
* **prompt:** default template injects {word}+{context}; add English target language ([#56](https://github.com/hieplam/ai-dict/issues/56)) ([4ebaaf3](https://github.com/hieplam/ai-dict/commit/4ebaaf3ebdc75b6a42c2c9a78894e48d850c13f4))
* **prompt:** split Card format from system envelope; wire {title} with PII redaction ([#63](https://github.com/hieplam/ai-dict/issues/63)) ([5680203](https://github.com/hieplam/ai-dict/commit/568020332bafe9ce7c3cebf79686758a72a3c650))

## [1.4.0](https://github.com/hieplam/ai-dict/compare/v1.3.0...v1.4.0) (2026-06-11)


### Features

* choose your AI provider — Gemini (default) or ChatGPT (OpenAI) ([#44](https://github.com/hieplam/ai-dict/issues/44)) ([f1233cc](https://github.com/hieplam/ai-dict/commit/f1233cc3eab60a340dbf41f9facbf997100d3e72))
* **prompt:** switch default template to a sense-aware structured format ([#53](https://github.com/hieplam/ai-dict/issues/53)) ([940ad9b](https://github.com/hieplam/ai-dict/commit/940ad9bb31604ecb834bb0070b996753813bd53e)), closes [#50](https://github.com/hieplam/ai-dict/issues/50)
* **side-panel:** per-entry delete in Recent removes the word from history and cache ([#46](https://github.com/hieplam/ai-dict/issues/46)) ([a64d9c0](https://github.com/hieplam/ai-dict/commit/a64d9c08fa41cb9b69f9969ec4aafb7515e44c05))
* **tooling:** hard dependency-direction gate before every build and lint ([#49](https://github.com/hieplam/ai-dict/issues/49)) ([83464f4](https://github.com/hieplam/ai-dict/commit/83464f453fc15e6272eade345042805112bd5e05))
* **ui:** always-available Settings action; harden setup card against host-page CSS resets ([#39](https://github.com/hieplam/ai-dict/issues/39)) ([a69d97f](https://github.com/hieplam/ai-dict/commit/a69d97f52fec5c4da409d9f62909e585843da3a0))
* **ui:** make the result card's Settings action discoverable ([#43](https://github.com/hieplam/ai-dict/issues/43)) ([ebfc730](https://github.com/hieplam/ai-dict/commit/ebfc7303506510b807de27d1dff9d750f2906f22))


### Bug Fixes

* **bottom-sheet:** cap panel at 88dvh so long content stays on-screen on mobile ([#55](https://github.com/hieplam/ai-dict/issues/55)) ([87ff590](https://github.com/hieplam/ai-dict/commit/87ff590866680f8bbc754387b31b95614dcc932e)), closes [#52](https://github.com/hieplam/ai-dict/issues/52)
* **ci:** push trigger targeted 'main' but the default branch is 'master' ([#36](https://github.com/hieplam/ai-dict/issues/36)) ([75587e0](https://github.com/hieplam/ai-dict/commit/75587e08a63be2fe7329e9cdafc100121164089f))
* **settings:** apply theme on select change for live preview ([#54](https://github.com/hieplam/ai-dict/issues/54)) ([0b42574](https://github.com/hieplam/ai-dict/commit/0b4257479a2854825205da15db9d1d0a0f9dbdbf)), closes [#51](https://github.com/hieplam/ai-dict/issues/51)

## [1.3.0](https://github.com/hieplam/ai-dict/compare/v1.2.0...v1.3.0) (2026-06-10)


### Features

* **ci:** SonarQube Cloud scan + coverage + one-time issue backlog importer ([#34](https://github.com/hieplam/ai-dict/issues/34)) ([408f5b1](https://github.com/hieplam/ai-dict/commit/408f5b13b36e7e2a8ee61ca034e23ebee6032cd0))
* **onboarding:** guide keyless first-run users from Define to setup ([#31](https://github.com/hieplam/ai-dict/issues/31)) ([6601a77](https://github.com/hieplam/ai-dict/commit/6601a7790db3f258aeb4cb84899130b664dcef77))
* **settings:** user-selectable light/dark/system theme, light by default ([#35](https://github.com/hieplam/ai-dict/issues/35)) ([a361430](https://github.com/hieplam/ai-dict/commit/a36143035c13a5fc241cd0cd3bb67379f48fd06a))

## [1.2.0](https://github.com/hieplam/ai-dict/compare/v1.1.0...v1.2.0) (2026-06-09)


### Features

* **app:** add restore-default button for the prompt template ([#26](https://github.com/hieplam/ai-dict/issues/26)) ([c9b5e36](https://github.com/hieplam/ai-dict/commit/c9b5e36f4ce86b0e80dde15a371bb0dc12c2c70d))
* **app:** brighten the theme to winter-morning light ([#21](https://github.com/hieplam/ai-dict/issues/21)) ([1791963](https://github.com/hieplam/ai-dict/commit/179196366362629757e4f142ea8eaa67faac7ac1))
* **app:** redesign the options page onto the winter-morning theme ([#25](https://github.com/hieplam/ai-dict/issues/25)) ([452803f](https://github.com/hieplam/ai-dict/commit/452803f2d742fa679d7e2655519d0312d6d2e93a))
* **install:** publish dist-chrome.zip on release + one-line Chrome installer ([#27](https://github.com/hieplam/ai-dict/issues/27)) ([e8d0449](https://github.com/hieplam/ai-dict/commit/e8d0449bd8dd6b613ab9e46392285ed9f9baba5b))


### Bug Fixes

* **app:** scroll long lookups instead of clipping the sheet / growing the panel ([#23](https://github.com/hieplam/ai-dict/issues/23)) ([1531a6b](https://github.com/hieplam/ai-dict/commit/1531a6b781c5fc96d7ffc7ef4437c41934bb0cc0))
* **app:** surface a status line for every options action and wire export-history ([#24](https://github.com/hieplam/ai-dict/issues/24)) ([609d791](https://github.com/hieplam/ai-dict/commit/609d79115632239e4916bdcaf39b05ac88d52ee0))

## [1.1.0](https://github.com/hieplam/ai-dict/compare/v1.0.0...v1.1.0) (2026-06-07)


### Features

* **app:** redesign the side panel as a persistent reading surface ([#18](https://github.com/hieplam/ai-dict/issues/18)) ([60493a0](https://github.com/hieplam/ai-dict/commit/60493a0937245d69ba2c429b4f95e2f841b9e000))

## 1.0.0 (2026-06-06)


### Features

* **adapters-shared:** GeminiLookupClient (fetch, timeout, error map) ([c12c4b1](https://github.com/hieplam/ai-dict/commit/c12c4b1697464123e7e36cc66bdb4638bc37996f))
* **adapters-shared:** InlineBottomSheetRenderer (compose shared-ui + sanitize) ([e5fdc16](https://github.com/hieplam/ai-dict/commit/e5fdc1630314dd8066c9c02b5ffcada0c5e4d85e))
* **adapters-shared:** package setup + markdown sanitize (marked + DOMPurify allowlist) ([8928228](https://github.com/hieplam/ai-dict/commit/89282286ac82c90add032825122c91732afdfe92))
* **app:** cozy-Christmas visual identity for the in-page lookup UI ([9aa3430](https://github.com/hieplam/ai-dict/commit/9aa343006c99c1ee919c3e40ceb9cc59fc41705f))
* **app:** loading spinner after clicking the Define bubble ([#8](https://github.com/hieplam/ai-dict/issues/8)) ([0066098](https://github.com/hieplam/ai-dict/commit/00660985a64d5950fbdd8c8771d944e6d7ddf949))
* **app:** lock API-key field when GEMINI_API_KEY is baked into the build ([#7](https://github.com/hieplam/ai-dict/issues/7)) ([5002593](https://github.com/hieplam/ai-dict/commit/50025932055c0c39d3f92727b2fcc649ebd783b7))
* **ci-release:** add CI/release workflows, renovate config, and release checklist ([6be583d](https://github.com/hieplam/ai-dict/commit/6be583def42de295c81ec2baf25d8f9d7b635018))
* **ci-release:** add wire:check and release:bump scripts ([8f94319](https://github.com/hieplam/ai-dict/commit/8f94319ebfeb114d348293436c9744d47c63936f))
* **core:** cache policy (FNV-1a + LRU) ([8696492](https://github.com/hieplam/ai-dict/commit/8696492689c8e9921dd26713ac6ac33898351a82))
* **core:** default prompt template ([72fdc1b](https://github.com/hieplam/ai-dict/commit/72fdc1bccc8b77c340529fd30472196fd15c2905))
* **core:** Gemini-&gt;LookupError mapper + response fixtures ([0b06d32](https://github.com/hieplam/ai-dict/commit/0b06d322e552e850ac86c948825220967ed65f8b))
* **core:** history policy (FIFO + paging) ([167adc5](https://github.com/hieplam/ai-dict/commit/167adc56da45d2f1f65f157c40bd33678792e2f6))
* **core:** lookup workflow orchestrator + coverage gate ([a611fcb](https://github.com/hieplam/ai-dict/commit/a611fcb7408bde3478dd6fff7cbb762f0b6b5d0f))
* **core:** package setup, domain types, port interfaces ([2fa0714](https://github.com/hieplam/ai-dict/commit/2fa0714de6e3ea4c1eadbcdb9e812003d817ae9d))
* **core:** prompt template substitution ([20d41be](https://github.com/hieplam/ai-dict/commit/20d41be4f404203e58b0d069104df907adb56060))
* **core:** zod wire schemas + JSON-schema snapshot ([65d42e9](https://github.com/hieplam/ai-dict/commit/65d42e9d7e3809e9e6e242ec896f902348977ace))
* **extension-chrome:** allow GEMINI_API_KEY from build env ([#5](https://github.com/hieplam/ai-dict/issues/5)) ([c83e92c](https://github.com/hieplam/ai-dict/commit/c83e92c2047e8aed3a5ed091248742b9b7194c8a))
* **extension-chrome:** composition roots (content, options, side-panel) + typecheck fixes ([020edbf](https://github.com/hieplam/ai-dict/commit/020edbf8d7b149510537e751d86ffb80f2c9519d))
* **extension-chrome:** content relay adapters (lookup + settings) ([00c4e57](https://github.com/hieplam/ai-dict/commit/00c4e5703180012fade933db715b961e2e4423a4))
* **extension-chrome:** DOM adapters (selection, trigger, side-panel mirror) ([ccce07e](https://github.com/hieplam/ai-dict/commit/ccce07e87b7ce30f0abc0a2ea8730504fd461ce3))
* **extension-chrome:** inbound classifier (S3 guard) + SW listener wiring ([d4e8e2d](https://github.com/hieplam/ai-dict/commit/d4e8e2dd9da5fef59e4fedade752b42f7c3b8be1))
* **extension-chrome:** package setup + MV3 manifest (strict CSP, minimal perms) ([6d3b6bf](https://github.com/hieplam/ai-dict/commit/6d3b6bfdca5810bd9507483c846b770834d96c4c))
* **extension-chrome:** storage adapters (kv + settings, S1 strip) ([af5538c](https://github.com/hieplam/ai-dict/commit/af5538cf42c36f0afcf7b5629e21148eff01a482))
* **extension-chrome:** SW router + write queue (cancellation suppression, toggles) ([307349a](https://github.com/hieplam/ai-dict/commit/307349a541fe8fdc773f70d2e0eaf27543c7c476))
* **extension-safari:** composition roots (content, options) + typecheck fixes ([0d600f3](https://github.com/hieplam/ai-dict/commit/0d600f3b6c897e09fd30beda28b9a7291f6c4261))
* **extension-safari:** content relay adapters (lookup + settings) ([d223984](https://github.com/hieplam/ai-dict/commit/d22398479708d8765cf77a3efde51b965c6e2b39))
* **extension-safari:** DOM adapters (selection, trigger) ([5307632](https://github.com/hieplam/ai-dict/commit/53076325aed57db2a947f5fedc1a2d95e4f00e4d))
* **extension-safari:** inbound classifier (S3 guard) + SW listener wiring ([e2a3db1](https://github.com/hieplam/ai-dict/commit/e2a3db1523665b13e150e3b37e0a08b6395ddc28))
* **extension-safari:** package setup + MV3 manifest (browser_specific_settings, no sidePanel) ([0f492f1](https://github.com/hieplam/ai-dict/commit/0f492f1472246eb597d7e02989de87a5780e554b))
* **extension-safari:** storage adapters (kv + settings, S1 strip) ([721d95a](https://github.com/hieplam/ai-dict/commit/721d95a06c0f3f316f328a84d9a17e01644384e3))
* **extension-safari:** SW router + write queue (cancellation suppression, toggles) ([f6c896d](https://github.com/hieplam/ai-dict/commit/f6c896d535476f3b334cbfe75fe85416f603514a))
* **extension-safari:** Xcode iOS wrapper + sync script + manual iOS checklist ([b8160ac](https://github.com/hieplam/ai-dict/commit/b8160acb10a0dac79a680149bdc8b766692b9439))
* **scaffold:** pnpm workspace, strict tsconfig, hex eslint zones, vitest projects ([3351bc4](https://github.com/hieplam/ai-dict/commit/3351bc440fead23fccdd4a8695e85a177a86f150))
* **shared-ui:** &lt;bottom-sheet&gt; (dialog + focus trap + ESC + reduced-motion) ([7674432](https://github.com/hieplam/ai-dict/commit/7674432d4db624b63aac13fe3c162480d4e80878))
* **shared-ui:** &lt;lookup-card&gt; (loading/result/error states + close/expand events) ([d100d57](https://github.com/hieplam/ai-dict/commit/d100d5742f3b6fa2d6bec66fd7e509bbf8900aff))
* **shared-ui:** &lt;lookup-trigger&gt; (button + lookup-click event + a11y) ([32d3acb](https://github.com/hieplam/ai-dict/commit/32d3acb45ed06cbac3f5e6e427564f82a1e073d8))
* **shared-ui:** &lt;settings-form&gt; (save/clear-cache/clear-history/test-connection/export-history) ([6d65072](https://github.com/hieplam/ai-dict/commit/6d650724b46a9b3e7f67a5ddc5ca7d56ef6acc5c))
* **shared-ui:** package setup + adoptedStyleSheets + axe helper ([37b7e05](https://github.com/hieplam/ai-dict/commit/37b7e0510a8caa5a43f4d0c18d15f6b0eddc106b))


### Bug Fixes

* **adapters-shared:** disable raw HTML in marked (preprocess hook strips HTML before lexing) ([2e47034](https://github.com/hieplam/ai-dict/commit/2e470341370918ea3e7bb727804544b5f14b9a9d))
* **adapters-shared:** harden in-flight abort test with latch + guard global stub cleanup ([bc6d28e](https://github.com/hieplam/ai-dict/commit/bc6d28e482baa0f91bf34911709f8e0f0ff57b67))
* **adapters-shared:** resolve ESLint errors in test file ([4760046](https://github.com/hieplam/ai-dict/commit/476004664a124ed0d7326d3b0400131f289d2c1a))
* **adapters-shared:** strengthen timeout test, reorder catch guards, SafeHtml trust boundary, security tests, DOM cleanup ([d08a432](https://github.com/hieplam/ai-dict/commit/d08a4321c7ce849f79381bba3b9fb4987d973e6d))
* **app:** keep loading-spinner label hidden under strict CSP (side panel + bottom sheet) ([#12](https://github.com/hieplam/ai-dict/issues/12)) ([d229cbf](https://github.com/hieplam/ai-dict/commit/d229cbf0764d47a9131655ecd77172e1831dabe6))
* **app:** pin lookup-trigger :host z-index so click works inside positive-z stacking contexts ([#6](https://github.com/hieplam/ai-dict/issues/6)) ([260816e](https://github.com/hieplam/ai-dict/commit/260816ee41cf6b76e0881d0f766b4165648e478f))
* **app:** remove dead Expand button from lookup-card ([#11](https://github.com/hieplam/ai-dict/issues/11)) ([313cf9d](https://github.com/hieplam/ai-dict/commit/313cf9db87b34aab6a30d3b8a9e89ef554273cc9))
* **app:** show selected word + visible loading caption so the lookup card never appears empty ([#15](https://github.com/hieplam/ai-dict/issues/15)) ([d1e0572](https://github.com/hieplam/ai-dict/commit/d1e05729af94304c4775a3e5f959b2ce1783de09))
* bubble not close ([73090b2](https://github.com/hieplam/ai-dict/commit/73090b22a58fb6c083bdf9c332ff92b5157e908e))
* **ci-release:** address bundle-07 code-quality findings ([854193a](https://github.com/hieplam/ai-dict/commit/854193aeac475d2d89226aebf1f6764c9670d2e7))
* **ci-release:** align size-limit entries and playwright exec commands with spec §8.7 / plan ([6e3d15c](https://github.com/hieplam/ai-dict/commit/6e3d15c00da7a6293848dc54fe83331ea5006bdb))
* **ci-release:** remediate bundle-07 review findings ([b55468b](https://github.com/hieplam/ai-dict/commit/b55468b3a91afdc30509c7e9d366f0d9fb6985ef))
* **ci-release:** restore test-contract job, add actions:read, guard missing ExportOptions.plist, document e2e-chrome gate ([0d13608](https://github.com/hieplam/ai-dict/commit/0d136083c46225981264ff4f29220adf4f3b556f))
* **ci:** unblock secret-scan permissions + secure-context-safe request id ([46972dd](https://github.com/hieplam/ai-dict/commit/46972ddead2c0ab1e063877d6a2bff1a212cad7d))
* **core:** address all 7 confirmed code-quality findings in Bundle 02 ([02c0d59](https://github.com/hieplam/ai-dict/commit/02c0d596925f6612a6a89066e838ca9107e42552))
* **core:** export Settings publicly, close test gaps, enforce strictObject on LookupError ([674ae87](https://github.com/hieplam/ai-dict/commit/674ae87cf18c6776f102f8f5f7807c096c426f19))
* **extension-chrome:** address confirmed security and correctness findings (bundle-05 review) ([cd980a7](https://github.com/hieplam/ai-dict/commit/cd980a7763a04c43b27742b2b350d75587f13c0d))
* **extension-chrome:** fix SW startup crash + customElements in isolated world ([929f9cb](https://github.com/hieplam/ai-dict/commit/929f9cb9ad39477f2625aed8adeba0da84182c2c))
* **extension-chrome:** fix two lint errors in router.test.ts blocking CI gate ([b36c0b3](https://github.com/hieplam/ai-dict/commit/b36c0b3c7cfe791ee71292a67fa1ec166e556f74))
* **extension-chrome:** harden wire-schema shim with field-stripping + pin undefined-sender test ([c58339b](https://github.com/hieplam/ai-dict/commit/c58339bc621f3cb8e65d21ce04387420c7b6a8b3))
* **extension-chrome:** preserve lookup error message across the SW→content wire boundary ([dc8edb6](https://github.com/hieplam/ai-dict/commit/dc8edb6e6cd5b830ff0d099c588d40428b27b735))
* **extension-chrome:** resolve all SPEC-COMPLIANCE issues (D9 size gate, tsconfig, owns_files) ([c814f92](https://github.com/hieplam/ai-dict/commit/c814f92b7b4cd5e3167047edcefb4d558b84497a))
* **extension-chrome:** resolve spec-compliance issues from independent review ([509f55e](https://github.com/hieplam/ai-dict/commit/509f55e00e04f6075e3ff2d1fa52fea07a607dfe))
* **extension-chrome:** spec-compliance fixes (headless config, test.fixme, plan bookkeeping) ([f70fa88](https://github.com/hieplam/ai-dict/commit/f70fa88614bc5c938414e76284f45b1628f2d17d))
* **extension-chrome:** typecheck + lint cleanups (B, C, D) ([e3e4ccd](https://github.com/hieplam/ai-dict/commit/e3e4ccddfa5dfedd58ea1e4c0648c96ef5e7a6d1))
* **extension-safari:** bundle size, Xcode project structure, and test layout corrections ([d45fb39](https://github.com/hieplam/ai-dict/commit/d45fb3927b40d001b660052a3475cec1d87761e9))
* **extension-safari:** fix 3 code-quality findings in bundle-06 ([8fbc58b](https://github.com/hieplam/ai-dict/commit/8fbc58be5af6245712fc3e06840c2fdf9a0bca13))
* **extension-safari:** preserve lookup req fields in lite-wire-schema shim and tighten coverage gate ([6950c5a](https://github.com/hieplam/ai-dict/commit/6950c5a0eb29e0b917e4f3b1b3ee9b27d5321bd9))
* **extension-safari:** remove speculative extras, rewrite onMessage to sendResponse+return true ([019359f](https://github.com/hieplam/ai-dict/commit/019359f9f49a9a77dc694dc6f6bd631b83ab07e0))
* **extension-safari:** strip known PublicSettings fields only when caching SW settings reply (FIX 3 / S1 defense-in-depth) ([50b0d8e](https://github.com/hieplam/ai-dict/commit/50b0d8e11cb5f1a71a331ee9c0081aee648c0496))
* **extension-safari:** sync router error-message fix (keep shared file byte-identical) ([761ea40](https://github.com/hieplam/ai-dict/commit/761ea403dd63b2b36b1f8f2a773c8ec5c1114fe5))
* **lint:** declare Node globals for scripts/ and fix sparse-array in release-bump ([31812c4](https://github.com/hieplam/ai-dict/commit/31812c4f5dcf484dacbff614c5ef618004678a11))
* **manifests:** remove redundant host_permissions Gemini entry from safari and chrome manifests (FIX 6 / S5) ([cf07ace](https://github.com/hieplam/ai-dict/commit/cf07ace806428de72e6a3b02e80d33caa43f428e))
* result not populate ([fbdbbe3](https://github.com/hieplam/ai-dict/commit/fbdbbe3de39581b55ef7eb6fe714c6c7cd729ba9))
* **scaffold:** align @types/node to Node 20 engine constraint ([c2264b1](https://github.com/hieplam/ai-dict/commit/c2264b1ff44f87cce42280e5c9b86f400218df8d))
* **shared-ui:** address bundle-03 code-quality findings (composed tests, SafeHtml brand, payload→state) ([e8237da](https://github.com/hieplam/ai-dict/commit/e8237da05dc258bd918643174fc38cdcdb5fa28e))
* **shared-ui:** address five confirmed code-quality findings in Bundle 03 ([10a5809](https://github.com/hieplam/ai-dict/commit/10a5809b574e42af003413918c0d4501b7b34796))
* **shared-ui:** strengthen tests and fix a11y for lookup-trigger ([27b1c4f](https://github.com/hieplam/ai-dict/commit/27b1c4ff39096543091d171979fd093bcfa3e640))
