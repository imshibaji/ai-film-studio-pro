import React from "react";
import { formatBytes, renderFileIcon } from "./workspaceHelpers";

export const WorkspaceWelcomePane: React.FC<any> = ({
  openFileNode,
  selectedFolder,
}) => {
  return (
    <>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedFolder.children.map((child: any) => (
                    <button
                      key={child.path}
                      type="button"
                      onClick={() => openFileNode(child)}
                      className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition hover:border-teal-500/60"
                      style={{ backgroundColor: "#252526", borderColor: "#333333" }}
                    >
                      {renderFileIcon(child)}
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate font-mono text-[12px]"
                          style={{ color: "#e5e7eb" }}
                        >
                          {child.name}
                        </p>
                        <p className="text-[10.5px]" style={{ color: "#9ca3af" }}>
                          {child.is_dir
                            ? `${child.children.length} item(s)`
                            : formatBytes(child.size_bytes)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
    </>
  );
};
