import React from "react";
import { ProjectWorkspaceView } from "./ProjectWorkspaceView";
import { AudienceFlowView } from "./AudienceFlowView";
import { StoryStudioView } from "./StoryStudioView";
import { ImageGenStudio } from "./ImageGenStudio";
import { AudioStudioView } from "./AudioStudioView";
import { VideoStudioView } from "./VideoStudioView";
import { BookPublishers } from "./BookPublishers";
import { VideoEditorView } from "./VideoEditorView";
import { ApiHubView } from "./ApiHubView";
import { CostTrackerView } from "./CostTrackerView";
import { SettingsView } from "./SettingsView";
import { PromptGuideView } from "./PromptGuideView";
import { ActiveModelBanner } from "./ActiveModelBanner";
import { SectionClearResetButton } from "./common/SectionClearResetButton";
import { ReferenceAnalyzerView } from "./references/ReferenceAnalyzerView";
import { ReferenceAttachBar } from "./references/ReferenceAttachBar";
import { StudioTab } from "../types/studio";

export interface AppWorkspaceRouterProps {
  activeTab: StudioTab;
  mainScrollRef: React.RefObject<HTMLElement | null>;
  handleMainScroll: () => void;
  [key: string]: any;
}

export const AppWorkspaceRouter: React.FC<AppWorkspaceRouterProps> = (props) => {
  const {
    activeTab,
    mainScrollRef,
    handleMainScroll,
    activeProjectName,
    activeProjectPath,
    adAssets,
    addDebugLog,
    audience,
    autoSaveDelayMs,
    autoSaveEnabled,
    cartoonScenes,
    comicPanels,
    currency,
    getProjectManifestJson,
    handleChangeHistoryRetentionLimit,
    handleGenerateStoryIdeaFromAudience,
    handleLogSpend,
    handleProjectActivated,
    handleReloadLatestScenes,
    handleRemapSceneShots,
    handleRestoreVersionSnapshot,
    handleSaveVersionSnapshot,
    historyRetentionLimit,
    language,
    orderedScenes,
    providers,
    recentProjects,
    setActiveTab,
  setUpdateModalOpen,
  scenes,
  setTerminalOpen,
  terminalOpen,
    setAdAssets,
    setAudience,
    setAutoSaveDelayMs,
    setAutoSaveEnabled,
    setCartoonScenes,
    setComicPanels,
    setCurrency,
    setLanguage,
    setProviders,
    setScenes,
    setShotDivisions,
    setSpendLedger,
    setTheme,
    setTimelineClips,
    shotDivisions,
    spendLedger,
    theme,
    timelineClips,
    triggerManualSaveAll,
  } = props;

  const [resetNonce, setResetNonce] = React.useState(0);
  const projectKey = activeProjectPath || activeProjectName || "default";
  const sectionKey = `${projectKey}::${resetNonce}`;

  return (
        <main ref={mainScrollRef} onScroll={handleMainScroll} className={activeTab === "projects" ? `flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden p-0 ${terminalOpen ? "pb-72" : ""}` : `h-full min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 pb-20 sm:px-6 sm:py-6 lg:px-8 lg:pb-6 ${terminalOpen ? "pb-80 lg:pb-80" : ""}`}>
          {activeTab === "references" && (
            <ReferenceAnalyzerView
              key={projectKey}
              language={language}
              activeProjectPath={activeProjectPath}
              activeProjectName={activeProjectName}
              providers={providers}
              audience={audience}
              onChangeAudience={setAudience}
              onNavigateStudio={setActiveTab}
              addDebugLog={addDebugLog}
            />
          )}
          {activeTab === "projects" && (
            <ProjectWorkspaceView
              language={language}
              activeProjectName={activeProjectName}
              activeProjectPath={activeProjectPath}
              recentProjects={recentProjects}
              getManifestJson={getProjectManifestJson}
              onProjectActivated={handleProjectActivated}
              onLog={addDebugLog}
              onOpenTerminalDrawer={() => setTerminalOpen(true)}
            />
          )}

          {activeTab === "audience" && (
            <AudienceFlowView
              key={projectKey}
              providers={providers}
              profile={audience}
              shotDivisions={shotDivisions}
              onChangeShotDivisions={setShotDivisions}
              onRemapSceneShots={handleRemapSceneShots}
              onChange={setAudience}
              onNavigate={setActiveTab}
              onGenerateStoryIdea={handleGenerateStoryIdeaFromAudience}
              activeProjectPath={activeProjectPath}
              language={language}
            />
          )}

          {activeTab === "story" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Story"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
            />
            <StoryStudioView
              key={projectKey}
              scenes={orderedScenes}
              shotDivisions={shotDivisions}
              onChangeShotDivisions={setShotDivisions}
              onChangeScenes={setScenes}
              audience={audience}
              providers={providers}
              language={language}
              currency={currency}
              onLogSpend={handleLogSpend}
              onUpdateProviderModel={(providerId, model) =>
                setProviders((prev: any) =>
                  prev.map((p: any) => (p.id === providerId ? { ...p, model } : p))
                )
              }
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "ad" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Images"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <SectionClearResetButton
              language={language}
              sectionLabel="Image Generation"
              sectionLabelBn="ইমেজ জেনারেশন"
              folderName="03_images"
              activeProjectPath={activeProjectPath}
              onAfterReset={() => { setAdAssets([]); setResetNonce((n) => n + 1); }}
            />
            <ImageGenStudio
              key={sectionKey}
              assets={adAssets}
              onChangeAssets={setAdAssets}
              audience={audience}
              language={language}
              currency={currency}
              scenes={orderedScenes}
              providers={providers}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}


          {activeTab === "audio" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Audio"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <SectionClearResetButton
              language={language}
              sectionLabel="Audio Studio"
              sectionLabelBn="অডিও স্টুডিও"
              folderName="04_audio"
              activeProjectPath={activeProjectPath}
              localStorageKeys={["afas_aud_shot_filter_v1", "afas_aud_scene_id_v1"]}
              onAfterReset={() => { setResetNonce((n) => n + 1); }}
            />
            <AudioStudioView
              key={sectionKey}
              scenes={orderedScenes}
              audience={audience}
              providers={providers}
              language={language}
              currency={currency}
              defaultStoryLanguage={audience.storyLanguage || (language === "bn" ? "bn" : "en")}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
              />
            </>
          )}

          {activeTab === "video" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Video"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <SectionClearResetButton
              language={language}
              sectionLabel="Video Studio"
              sectionLabelBn="ভিডিও স্টুডিও"
              folderName="05_video_clips"
              activeProjectPath={activeProjectPath}
              localStorageKeys={["afas_vid_shot_num_v1", "afas_vid_scene_id_v1"]}
              onAfterReset={() => { setResetNonce((n) => n + 1); }}
            />
            <VideoStudioView
              key={sectionKey}
              scenes={orderedScenes}
              audience={audience}
              keyframeAssets={adAssets}
              providers={providers}
              language={language}
              currency={currency}
              onLogSpend={handleLogSpend}
              activeProjectPath={activeProjectPath}
              />
            </>
          )}

          {activeTab === "cartoon" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Cartoon"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <SectionClearResetButton
              language={language}
              sectionLabel="Book Publishers"
              sectionLabelBn="বুক পাবলিশার্স"
              folderName="06_storybook_flipbook"
              activeProjectPath={activeProjectPath}
              localStorageKeys={["afas_book_translations_v1", "afas_prompt_translations_v1", "afas_comic_translations_v1", "afas_bp_book_list_scroll_v1", "afas_bp_comic_list_scroll_v1"]}
              onAfterReset={() => { setCartoonScenes([]); setComicPanels([]); setResetNonce((n) => n + 1); }}
            />
            <BookPublishers
              key={sectionKey}
              cartoonScenes={cartoonScenes}
              onChangeCartoonScenes={setCartoonScenes}
              comicPanels={comicPanels}
              onChangeComicPanels={setComicPanels}
              language={language}
              scenes={orderedScenes}
              shotDivisions={shotDivisions}
              audience={audience}
              keyframeAssets={adAssets}
              providers={providers}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "editor" && (
            <>
            <ActiveModelBanner
              providers={providers}
              tab="Editor"
              language={language}
              currency={currency}
              onOpenApiHub={() => setActiveTab("api")}
              scenesCount={scenes.length}
              onReloadScenes={handleReloadLatestScenes}
            />
            <VideoEditorView
              key={projectKey}
              clips={timelineClips}
              onChangeClips={setTimelineClips}
              adAssets={adAssets}
              projectName={audience.productName || audience.brandName}
              language={language}
              scenes={orderedScenes}
              activeProjectPath={activeProjectPath}
            />
            </>
          )}

          {activeTab === "api" && (
            <ApiHubView
              providers={providers}
              onChangeProviders={setProviders}
              language={language}
              currency={currency}
            />
          )}

          {activeTab === "cost" && (
            <CostTrackerView
              providers={providers}
              ledger={spendLedger}
              onChangeLedger={setSpendLedger}
              language={language}
              currency={currency}
            />
          )}

          {activeTab === "prompts" && (
            <PromptGuideView language={language} />
          )}

          {activeTab === "settings" && (
            <SettingsView
              language={language}
              currency={currency}
              theme={theme}
              appVersion="1.2.123"
              activeProjectName={activeProjectName}
              activeProjectPath={activeProjectPath}
              autoSaveEnabled={autoSaveEnabled}
              autoSaveDelayMs={autoSaveDelayMs}
              historyRetentionLimit={historyRetentionLimit}
              onChangeHistoryRetentionLimit={handleChangeHistoryRetentionLimit}
              onSaveVersionSnapshot={(lbl) => handleSaveVersionSnapshot(lbl, "manual")}
              onRestoreVersionSnapshot={handleRestoreVersionSnapshot}
              onChangeLanguage={setLanguage}
              onChangeCurrency={setCurrency}
              onChangeTheme={setTheme}
              onChangeAutoSaveEnabled={setAutoSaveEnabled}
              onChangeAutoSaveDelayMs={setAutoSaveDelayMs}
              onManualSaveAll={triggerManualSaveAll}
              onOpenProjectTab={() => setActiveTab("projects")}
              onCheckUpdates={() => setUpdateModalOpen(true)}
            />
          )}
          {(activeTab === "ad" || activeTab === "video" || activeTab === "audio" || activeTab === "story") && (
            <ReferenceAttachBar
              language={language}
              activeProjectPath={activeProjectPath}
              groups={
                activeTab === "audio"
                  ? ["audio", "text"]
                  : activeTab === "ad"
                  ? ["image", "text", "video"]
                  : activeTab === "video"
                  ? ["video", "image", "audio", "text"]
                  : ["text", "image", "video", "audio"]
              }
              onCopyPromptBlock={(block) => {
                navigator.clipboard?.writeText(block).catch(() => {});
                addDebugLog?.("info", "[ReferenceAnalyzer] Copied active reference conditioning block to clipboard.");
              }}
              onOpenAnalyzer={setActiveTab}
            />
          )}
        </main>
  );
};
