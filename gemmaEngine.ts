import React, { useState, useRef } from "react";
import { Upload, FileText, Check, AlertCircle, Compass, Loader2, Trash2, FolderPlus, X, Paperclip } from "lucide-react";
import { SourceMaterial, Subject } from "../types";

interface UploadSectionProps {
  subjects: Subject[];
  onSubjectsGenerated: (
    materialName: string,
    subjects: { name: string; description: string; topics: string[] }[],
    sourceType: "pdf" | "text",
    filePayload?: { base64: string; mimeType: string } | null,
    textNotes?: string | null,
    groupName?: string
  ) => void;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
}

interface FileItem {
  id: string;
  file: File;
  payload: {
    base64: string;
    mimeType: string;
    filename: string;
  };
}

export default function UploadSection({
  subjects,
  onSubjectsGenerated,
  isLoading,
  setIsLoading,
}: UploadSectionProps) {
  const [activeTab, setActiveTab] = useState<"text" | "pdf">("text");
  const [pasteText, setPasteText] = useState("");
  const [fileItems, setFileItems] = useState<FileItem[]>([]);
  const [groupName, setGroupName] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Extract unique active groups to let the user quick-click
  const existingGroups = Array.from(
    new Set(
      subjects
        .map((s) => s.group)
        .filter((g): g is string => typeof g === "string" && g.trim() !== "")
    )
  );

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFiles: File[] = e.dataTransfer.files ? (Array.from(e.dataTransfer.files) as File[]) : [];
    if (droppedFiles.length > 0) {
      processFiles(droppedFiles);
    }
  };

  const processFiles = (selectedFiles: File[]) => {
    const validPdfs = selectedFiles.filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );

    if (validPdfs.length === 0) {
      setError("Please select valid PDF study files. Other notes can be pasted as text.");
      return;
    }

    setError(null);

    validPdfs.forEach((selectedFile) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64Index = result.indexOf(";base64,");
        if (base64Index !== -1) {
          const base64Str = result.substring(base64Index + 8);
          setFileItems((prev) => {
            // Check if file is already added to avoid duplicates in the same batch
            if (prev.some((item) => item.file.name === selectedFile.name)) {
              return prev;
            }
            return [
              ...prev,
              {
                id: `pdf_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                file: selectedFile,
                payload: {
                  base64: base64Str,
                  mimeType: selectedFile.type || "application/pdf",
                  filename: selectedFile.name,
                },
              },
            ];
          });
        }
      };
      reader.readAsDataURL(selectedFile);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles: File[] = e.target.files ? (Array.from(e.target.files) as File[]) : [];
    if (selectedFiles.length > 0) {
      processFiles(selectedFiles);
    }
    // reset file input value to allow selecting same file again if removed
    if (e.target) {
      e.target.value = "";
    }
  };

  const removeFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFileItems((prev) => prev.filter((item) => item.id !== id));
  };

  const clearAllFiles = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFileItems([]);
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetGroup = groupName.trim() || undefined;

    if (activeTab === "text") {
      if (!pasteText.trim()) {
        setError("Please paste custom notes, definitions, or article texts to analyze.");
        return;
      }

      setIsLoading(true);
      setLoadingStep("Reading text notes...");

      try {
        setLoadingStep("AI is partitioning and cataloging text summaries...");
        const response = await fetch("/api/generate-subjects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: pasteText }),
        });

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || "Failed to analyze study notes.");
        }

        const data = await response.json();
        if (!data.subjects || !Array.isArray(data.subjects) || data.subjects.length === 0) {
          throw new Error("AI could not extract subjects from notes. Try adding longer details.");
        }

        onSubjectsGenerated(
          data.materialName || "Imported Syllabus Text",
          data.subjects,
          "text",
          null,
          pasteText,
          targetGroup
        );

        // Reset text
        setPasteText("");
        setGroupName("");
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Something went wrong during text ingestion.");
      } finally {
        setIsLoading(false);
        setLoadingStep("");
      }
    } else {
      // PDF multiple files mode
      if (fileItems.length === 0) {
        setError("Please upload or drag at least one PDF study document.");
        return;
      }

      setIsLoading(true);

      try {
        // Execute sequentially to respect rate limits & show clear progress on multi-uploads
        for (let i = 0; i < fileItems.length; i++) {
          const item = fileItems[i];
          setLoadingStep(`Analyzing PDF ${i + 1} of ${fileItems.length}: "${item.file.name}"...`);

          const response = await fetch("/api/generate-subjects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ file: item.payload }),
          });

          if (!response.ok) {
            const errJson = await response.json().catch(() => ({}));
            throw new Error(`Failed analyzing "${item.file.name}": ${errJson.error || "Unexpected server limit"}`);
          }

          const data = await response.json();
          if (!data.subjects || !Array.isArray(data.subjects) || data.subjects.length === 0) {
            throw new Error(`No structures or units could be formulated from "${item.file.name}".`);
          }

          // Trigger generation callback for this PDF's extracted units
          onSubjectsGenerated(
            data.materialName || item.file.name.replace(/\.pdf$/i, ""),
            data.subjects,
            "pdf",
            item.payload,
            null,
            targetGroup
          );
        }

        // Reset queued documents on full success
        setFileItems([]);
        setGroupName("");
      } catch (err: any) {
        console.error(err);
        setError(err.message || "An issue arose while reading multiple PDFs. Verify your endpoint credentials.");
      } finally {
        setIsLoading(false);
        setLoadingStep("");
      }
    }
  };

  return (
    <div id="upload_section" className="w-full max-w-2xl mx-auto space-y-8 px-4 py-4">
      <div className="text-center space-y-3">
        <h2 className="text-3xl font-serif font-medium text-white tracking-tight">
          Syllabus & Material Ingestion
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
          Upload class PDFs or paste study notes. Gemini AI of KB Study's will split topics into structured, manageable subjects grouped exactly how you want.
        </p>
      </div>

      <div className="bg-[#141418] rounded-2xl border border-white/10 shadow-lg overflow-hidden">
        {/* Tab Selection */}
        <div className="flex border-b border-white/5 bg-[#0F0F12] p-1">
          <button
            id="tab_text"
            type="button"
            className={`flex-1 py-3 text-sm font-medium rounded-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "text"
                ? "bg-[#1A1A20] text-white border border-white/10 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
            onClick={() => {
              setActiveTab("text");
              setError(null);
            }}
          >
            <FileText className="w-4 h-4" />
            Paste Notes & Text
          </button>
          <button
            id="tab_pdf"
            type="button"
            className={`flex-1 py-3 text-sm font-medium rounded-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "pdf"
                ? "bg-[#1A1A20] text-white border border-white/10 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
            onClick={() => {
              setActiveTab("pdf");
              setError(null);
            }}
          >
            <Upload className="w-4 h-4" />
            Upload PDF Documents
          </button>
        </div>

        {/* Action Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex gap-2 p-4 bg-rose-950/20 border border-rose-500/30 rounded-xl text-rose-300 text-xs leading-relaxed animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Grouping Configuration Section */}
          <div className="bg-[#0F0F12] border border-white/5 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-indigo-400">
              <FolderPlus className="w-4 h-4" />
              <label htmlFor="group_input" className="text-xs font-bold uppercase tracking-wider text-slate-350">
                Study Group / Category Assignment
              </label>
            </div>
            
            <p className="text-[11px] text-slate-400 leading-normal">
              Organize these materials into a common subject foldering block (e.g., "Biology 101", "Math Finals", "Draft Space").
            </p>

            <input
              type="text"
              id="group_input"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-white/10 bg-[#1A1A20] focus:border-indigo-505 focus:outline-hidden text-sm text-slate-150 placeholder-slate-500"
              placeholder="Type or click an existing group below..."
              disabled={isLoading}
            />

            {existingGroups.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] text-slate-500 block">Existing Groups: (click to autofill)</span>
                <div className="flex flex-wrap gap-1.5">
                  {existingGroups.map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setGroupName(group)}
                      className={`px-2.5 py-1 text-[10px] font-semibold border rounded-md transition-all cursor-pointer ${
                        groupName === group
                          ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                          : "bg-[#1A1A20] border-white/5 text-slate-400 hover:border-white/15 hover:text-slate-200"
                      }`}
                    >
                      {group}
                    </button>
                  ))}
                  {groupName && (
                    <button
                      type="button"
                      onClick={() => setGroupName("")}
                      className="px-2 py-1 text-[10px] font-bold border border-rose-500/20 bg-rose-500/10 text-rose-450 hover:bg-rose-500/20 rounded-md cursor-pointer flex items-center gap-1"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {activeTab === "text" ? (
            <div className="space-y-2">
              <label htmlFor="pasted_notes" className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Study Material Content
              </label>
              <textarea
                id="pasted_notes"
                className="w-full h-56 p-4 rounded-xl border border-white/10 bg-[#1A1A20] focus:border-indigo-500 focus:outline-hidden text-sm leading-relaxed text-slate-150 placeholder-slate-500 resize-none font-sans"
                placeholder="Paste chapter excerpts, definitions, list items, or technical writeups to partition into manageable syllabus divisions..."
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                disabled={isLoading}
              />
              <div className="flex justify-between items-center text-[11px] text-slate-500">
                <span>Minimum recommended: 100 words</span>
                <span>{pasteText.length} characters</span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Upload Documents (PDF)
              </label>

              {/* Multi-Dropzone Area */}
              <div
                id="drop_zone"
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={triggerFileSelect}
                className={`w-full border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-200 min-h-[160px] ${
                  dragActive
                    ? "border-indigo-400 bg-indigo-500/10"
                    : fileItems.length > 0
                    ? "border-indigo-500/40 bg-indigo-550/5"
                    : "border-white/10 bg-white/5 hover:border-white/20"
                }`}
              >
                <input
                  type="file"
                  id="pdf_file_input"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".pdf,application/pdf"
                  multiple
                  className="hidden"
                  disabled={isLoading}
                />

                <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-slate-400">
                  <Upload className="w-6 h-6 animate-bounce" />
                </div>
                
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium text-slate-300">
                    Drag & Drop multiple study PDFs here
                  </p>
                  <p className="text-[11px] text-slate-500">
                    or click to select files (accepts multiple PDFs at once)
                  </p>
                </div>
              </div>

              {/* Upload Queue Display */}
              {fileItems.length > 0 && (
                <div className="border border-white/10 rounded-xl bg-[#0F0F12] overflow-hidden">
                  <div className="px-4 py-2 bg-[#1A1A20] border-b border-white/5 flex justify-between items-center text-xs">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                      Ingested PDFs Queue ({fileItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={clearAllFiles}
                      className="text-rose-400 hover:text-rose-350 font-medium cursor-pointer"
                    >
                      Remove All
                    </button>
                  </div>
                  <div className="divide-y divide-white/5 max-h-[220px] overflow-y-auto">
                    {fileItems.map((item) => (
                      <div key={item.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="text-slate-200 font-medium truncate max-w-[280px] sm:max-w-md">
                            {item.file.name}
                          </span>
                          <span className="text-slate-500 font-mono text-[10px] shrink-0">
                            ({(item.file.size / (1024 * 1024)).toFixed(2)} MB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => removeFile(item.id, e)}
                          className="p-1 text-slate-500 hover:text-rose-455 rounded-md hover:bg-white/5 cursor-pointer transition-colors"
                          title="Remove file"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            id="btn_analyze_material"
            type="submit"
            disabled={isLoading || (activeTab === "pdf" && fileItems.length === 0) || (activeTab === "text" && !pasteText.trim())}
            className={`w-full py-4 rounded-xl font-medium tracking-tight text-sm flex items-center justify-center gap-2 transition-all duration-200 ${
              isLoading || (activeTab === "pdf" && fileItems.length === 0) || (activeTab === "text" && !pasteText.trim())
                ? "bg-[#1A1A20] text-slate-600 border border-white/5 cursor-not-allowed"
                : "bg-indigo-650 text-white hover:bg-indigo-600 active:scale-[0.98] shadow-md cursor-pointer"
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                <span>{loadingStep || "Analyzing core resources..."}</span>
              </div>
            ) : (
              <>
                <Compass className="w-4 h-4 text-white" />
                <span>
                  {activeTab === "pdf"
                    ? `Analyze & Extract from ${fileItems.length} PDF${fileItems.length > 1 ? "s" : ""}`
                    : "Analyze & Extract Subjects"}
                </span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
