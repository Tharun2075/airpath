# Airpath build log

- 2026-12-07 02:30 UTC: project created in Lens Studio 5.25.1 (Spectacles target); repo started.
- 2026-12-07 03:40 UTC: installed Interaction Kit 4.0.1, UI Kit 4.0.1, LEAF 4.0.1; preview set to Spectacles (SPECS 27).
- 2026-12-07 03:45 UTC: plan-lens design brief written (devpost/design-brief.md), answers from IDEA-v2 Candidate 1.
- 2026-12-07 ~03:55 UTC: FlowModel.ts (3 rules), Palette.ts from BRAND.lock, vitest 4/4 pass
- 2026-12-07 ~04:10 UTC: CLAD plan step -> devpost/clad/plan.md (9 scripts, 6 LEAF scenarios, 3 SFX). One-shot specs-experience-builder overflowed its context, so the build runs as separate CLAD steps.
- 2026-12-07 ~04:20 UTC: README.md for judges (story, how to open, 3 rules, honest limits, tests) and MIT LICENSE.
- 2026-12-07 ~04:25 UTC: CLAD sfx step: MarkerPlace, FlowWhoosh, OffViewChime WAVs (peak -6 dBFS, no clipping), generator kept in devpost/clad/.
- 2026-12-07 ~04:40 UTC: CLAD scripts step: 9 Airpath*.ts scripts; offline tsc 0 errors; editor recompile timed out 3x.
- 2026-12-07 ~05:00 UTC: BLOCKED scene bootstrap: since 04:31 (editor log time) the Lens Studio editor refuses every scene change ("Invalid transition from Immutable to Mutable", raised after the TypeScript compile). Probe at ~05:00 still refused. No scene objects created, LEAF and shots not run. Needs one manual Lens Studio restart, then the bootstrap-scripts step, LEAF, and shots.
- 2026-12-07T04:19Z: re-probe before the scene bootstrap (create+delete one object via ExecuteEditorCode) still fails: "Invalid transition from Immutable to Mutable". Bootstrap not started; needs one manual Lens Studio restart.
- 2026-12-07 04:31Z B1b restart: TS compiler not configured after CLI open (refreshProjectCompilation and a probe .ts import both failed); killed Lens Studio pid 85719 once and reopened Airpath.esproj.
- 2026-12-07 04:35Z B1b: package-add probe (MotionProbe.lspkg import) did not wake the TS compiler; RecompileTypeScriptTool still says 'not configured'; probe removed. BLOCKED: script inputs empty, scene built but unwired; Steps 2-5 not run.
- 2026-12-07 04:38Z B1c: cause proven: LEAF Plugin permission dialog (GuiPermission.cpp:104, 05:31:18) sat unanswered and blocked configureCompilerForProject; clicked Trust and Load -> 'TypeScript compiler configured for: .../airpath' at 05:38:40; RecompileTypeScriptTool succeeded.
- 2026-12-07 04:42Z B1c step 1: wired 19 script inputs plus spotObjects (N_Window, W_Window, E_Door, S_Door; modeSwitch unwired) and saved the project with model.project.save().
- 2026-12-07 05:01Z B1c step 2 (partial): no script errors in the preview log; rough-guide label visible; camera got DeviceTracking (World) and the InteractionKit prefab was added by the kit setup script (scene had no hand objects). Pinch on N_Window not verified: timed out with IK target "none", then the preview hung (refresh "No lens reset", capture timed out).
- 2026-12-07 05:01Z B1c restart 2: kill (SIGTERM) on Lens Studio pid 66425 did not end it after 60 s+; every MCP call (even listPreviews) now times out. Both allowed restarts used; no kill -9.
- 2026-12-07 05:01Z B1c step 3: LEAF L1-L6 not run (preview hung). Step 4: stills not captured (preview hung).
- 2026-12-07 05:01Z B1c step 5: removed unused Assets/unlit.graphShader (+meta, no references) and .virtual-scene.json (backups in ../jobs/b1c-backup/); README test line updated. Scene saved with AirpathMain startPreset=1 (window+door) from the preview check.
