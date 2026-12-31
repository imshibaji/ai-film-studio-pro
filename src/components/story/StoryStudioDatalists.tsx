import React from "react";
import { CHARACTER_MOTION_PRESETS, EMOTION_TONE_PRESETS } from "./storyStudioPresets";
import { EXTERIOR_LOCATION_PRESETS } from "../../utils/promptGuidelines";

export const StoryStudioDatalists: React.FC<any> = ({
  bibleCharacterNames,
  bibleEnvironmentNames,
}) => {
  return (
    <>
          {/* Reusable Datalists for Guided Manual Editing */}
          <datalist id="ss-speaker-list">
            {bibleCharacterNames.map((n: any) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <datalist id="ss-env-list">
            {Array.from(new Set([...bibleEnvironmentNames, ...EXTERIOR_LOCATION_PRESETS])).map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <datalist id="ss-emotion-list">
            {EMOTION_TONE_PRESETS.map((tName) => (
              <option key={tName} value={tName} />
            ))}
          </datalist>
          <datalist id="ss-motion-list">
            {CHARACTER_MOTION_PRESETS.map((mp) => (
              <option key={mp.value} value={mp.value}>
                {mp.bn}
              </option>
            ))}
          </datalist>

    </>
  );
};
