import { useEffect, useMemo, useState } from "react";
import { AdAsset, AudienceProfile } from "../../types/studio";
import { ImageGenConfig } from "../../utils/promptGuidelines";
import { IDENTITY_LOCK_NEGATIVE_GUARD, ApiRunState } from "./imageGenHelpers";

interface UseCharacterLookLockOptions {
  audience: AudienceProfile;
  selectedCharacter: string;
  setSelectedCharacter: (name: string) => void;
  characters: string[];
  bn: boolean;
  refStrength: number;
  setRefStrength: (v: number) => void;
  setRefImageDataUrl: (url: string) => void;
  setRefImageLabel: (label: string) => void;
  setGenMode: (mode: "txt2img" | "img2img") => void;
  setImgConfig: React.Dispatch<React.SetStateAction<ImageGenConfig>>;
  setApiState: (st: ApiRunState) => void;
  setApiMessage: (msg: string) => void;
}

const STORAGE_KEY = "afas_img_char_base_face_v1";

export function useCharacterLookLock({
  audience,
  selectedCharacter,
  setSelectedCharacter,
  characters,
  bn,
  refStrength,
  setRefStrength,
  setRefImageDataUrl,
  setRefImageLabel,
  setGenMode,
  setImgConfig,
  setApiState,
  setApiMessage,
}: UseCharacterLookLockOptions) {
  const [selectedLookId, setSelectedLookId] = useState<string>("base");
  const [baseFaceMap, setBaseFaceMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const saveBaseFaceMap = (next: Record<string, string>) => {
    setBaseFaceMap(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors for large base64 data URLs; state remains active in memory
    }
  };

  const activeCharKey = selectedCharacter.trim().toLowerCase();
  const activeCharCard = useMemo(
    () =>
      (audience.characterCards || []).find(
        (c) => (c.name || "").trim().toLowerCase() === activeCharKey
      ),
    [audience.characterCards, activeCharKey]
  );
  const activeCharLook = useMemo(
    () => (activeCharCard?.looks || []).find((l) => l.id === selectedLookId) || null,
    [activeCharCard, selectedLookId]
  );
  const lockedBaseFaceUrl = activeCharKey ? baseFaceMap[activeCharKey] || "" : "";

  useEffect(() => {
    setSelectedLookId("base");
  }, [activeCharKey]);

  const applyBaseFaceRef = (name: string, dataUrl: string) => {
    setRefImageDataUrl(dataUrl);
    setRefImageLabel(`${name} (Base Face Lock)`);
    setGenMode("img2img");
    if (refStrength > 0.5) setRefStrength(0.45);
  };

  const handleUploadBaseFace = (file: File | null) => {
    if (!file || !activeCharKey) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        saveBaseFaceMap({ ...baseFaceMap, [activeCharKey]: reader.result });
        applyBaseFaceRef(selectedCharacter, reader.result);
        setApiState("connected");
        setApiMessage(
          bn
            ? `${selectedCharacter}-এর Base Face লক করা হয়েছে!`
            : `Base Face locked for ${selectedCharacter}!`
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClearBaseFace = () => {
    if (!activeCharKey) return;
    const next = { ...baseFaceMap };
    delete next[activeCharKey];
    saveBaseFaceMap(next);
  };

  const handleReapplyBaseFaceToRef = () => {
    if (!lockedBaseFaceUrl) return;
    applyBaseFaceRef(selectedCharacter, lockedBaseFaceUrl);
  };

  const handleSelectLook = (lookId: string) => {
    setSelectedLookId(lookId);
    const chosenLook =
      lookId === "base"
        ? null
        : (activeCharCard?.looks || []).find((l) => l.id === lookId) || null;
    if (chosenLook) {
      if (lockedBaseFaceUrl) {
        applyBaseFaceRef(selectedCharacter, lockedBaseFaceUrl);
      }
      setImgConfig((prev) => {
        const cur = prev.negativePrompt.trim();
        if (cur.toLowerCase().includes("different person")) return prev;
        return {
          ...prev,
          negativePrompt: cur
            ? `${cur}, ${IDENTITY_LOCK_NEGATIVE_GUARD}`
            : IDENTITY_LOCK_NEGATIVE_GUARD,
        };
      });
    }
  };

  const handleLockBaseFaceFromAsset = (asset: AdAsset) => {
    if (!asset.imageUrl) return;
    const matchedName = asset.headline
      .replace(/^Character:\s*/i, "")
      .split("—")[0]
      .replace(/\(Base\)/i, "")
      .trim();
    const targetName = matchedName || selectedCharacter;
    const targetKey = targetName.toLowerCase();
    if (!targetKey) return;
    saveBaseFaceMap({ ...baseFaceMap, [targetKey]: asset.imageUrl });
    if (selectedCharacter.trim().toLowerCase() !== targetKey) {
      const exact = characters.find((c) => c.toLowerCase() === targetKey);
      if (exact) setSelectedCharacter(exact);
    }
    applyBaseFaceRef(targetName, asset.imageUrl);
    setApiState("connected");
    setApiMessage(
      bn
        ? `"${targetName}"-এর Base Face লক হয়েছে — এবার যেকোনো লুক জেনারেট করুন।`
        : `Locked Base Face for "${targetName}" — ready to generate looks!`
    );
  };

  return {
    selectedLookId,
    activeCharCard,
    activeCharLook,
    lockedBaseFaceUrl,
    handleUploadBaseFace,
    handleClearBaseFace,
    handleReapplyBaseFaceToRef,
    handleSelectLook,
    handleLockBaseFaceFromAsset,
  };
}
