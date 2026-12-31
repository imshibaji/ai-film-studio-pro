import { FolderMergeReport, isTauriRuntime, safeRenameOrMergeDir } from "./tauri";
import { joinPath } from "./referenceStorage";

export interface MigrationRule {
  fromRel: string;
  toRel: string;
  reasonEn: string;
  reasonBn: string;
}

/**
 * Legacy folder normalization rules.
 * Every move is non-destructive: existing destination files are NEVER overwritten or deleted.
 */
export const LEGACY_FOLDER_MIGRATIONS: MigrationRule[] = [
  {
    fromRel: "04_books",
    toRel: "06_storybook_flipbook",
    reasonEn: "Merge legacy duplicate 04_books/ into 06_storybook_flipbook/ without overwriting files",
    reasonBn: "পুরোনো ডুপ্লিকেট 04_books/ ফোল্ডারটি কোনো ফাইল ওভাররাইট না করে 06_storybook_flipbook/-এ মার্জ করুন",
  },
];

export interface ProjectMigrationSummary {
  reports: Array<MigrationRule & FolderMergeReport>;
  totalMoved: number;
  totalConflicts: number;
}

/**
 * Safely renames or merges a single relative folder inside a project root.
 * Prevents path traversal outside the project folder.
 */
export async function renameProjectFolderSafely(
  projectPath: string,
  fromRel: string,
  toRel: string
): Promise<FolderMergeReport> {
  if (!isTauriRuntime()) {
    throw new Error("Folder rename/rearrange requires the desktop Tauri app.");
  }
  const cleanFrom = fromRel.replace(/^[/\\]+|[/\\]+$/g, "").trim();
  const cleanTo = toRel.replace(/^[/\\]+|[/\\]+$/g, "").trim();
  if (!cleanFrom || !cleanTo) {
    throw new Error("Both current and target folder names are required.");
  }
  if (cleanFrom.includes("..") || cleanTo.includes("..")) {
    throw new Error("Invalid folder path: '..' is not allowed.");
  }
  return safeRenameOrMergeDir(
    joinPath(projectPath, cleanFrom),
    joinPath(projectPath, cleanTo)
  );
}

/**
 * Runs all safe legacy folder migrations for a project.
 * Zero files are ever deleted or overwritten; conflicting files stay untouched at their original path.
 */
export async function migrateLegacyProjectFolders(
  projectPath: string
): Promise<ProjectMigrationSummary> {
  const reports: Array<MigrationRule & FolderMergeReport> = [];
  let totalMoved = 0;
  let totalConflicts = 0;

  for (const rule of LEGACY_FOLDER_MIGRATIONS) {
    const rep = await renameProjectFolderSafely(projectPath, rule.fromRel, rule.toRel);
    reports.push({ ...rule, ...rep });
    totalMoved += rep.moved_files;
    totalConflicts += rep.skipped_conflicts;
  }

  return { reports, totalMoved, totalConflicts };
}
