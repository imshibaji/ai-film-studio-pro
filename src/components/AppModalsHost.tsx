import React from "react";
import { FfmpegStatusModal } from "./FfmpegStatusModal";
import { UpdateModal } from "./UpdateModal";
import { Language } from "../types/studio";
import { FfmpegStatus } from "../utils/tauri";
import { UpdateCheckResult } from "../utils/updater";

export interface AppModalsHostProps {
  language: Language;
  ffmpegModalOpen: boolean;
  setFfmpegModalOpen: (v: boolean) => void;
  ffmpegStatus: FfmpegStatus | null;
  ffmpegChecking: boolean;
  setFfmpegStatus: (s: FfmpegStatus | null) => void;
  refreshFfmpegStatus: () => void;
  updateModalOpen: boolean;
  setUpdateModalOpen: (v: boolean) => void;
  updateResult: UpdateCheckResult | null;
  setUpdateResult: (r: UpdateCheckResult | null) => void;
}

export const AppModalsHost: React.FC<AppModalsHostProps> = ({
  language,
  ffmpegModalOpen,
  setFfmpegModalOpen,
  ffmpegStatus,
  ffmpegChecking,
  setFfmpegStatus,
  refreshFfmpegStatus,
  updateModalOpen,
  setUpdateModalOpen,
  updateResult,
  setUpdateResult,
}) => {
  return (
    <>
      <FfmpegStatusModal
        open={ffmpegModalOpen}
        onClose={() => setFfmpegModalOpen(false)}
        language={language}
        status={ffmpegStatus}
        checking={ffmpegChecking}
        onRefresh={() => {
          void refreshFfmpegStatus();
        }}
        onStatusChange={(next) => setFfmpegStatus(next)}
      />
      <UpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        language={language}
        result={updateResult}
        onResult={setUpdateResult}
      />
    </>
  );
};
