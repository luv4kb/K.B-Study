import React, { useState } from "react";
import {
  BookOpen,
  Calendar,
  Layers,
  Flame,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  PlusCircle,
  Download,
  Share2,
  Sliders,
  Play,
  ClipboardList,
  Sparkles,
  RefreshCw,
  TrendingUp,
  Award,
  Folder,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Edit2,
  Check,
  X
} from "lucide-react";
import { Subject, MCQuestion, SpacedRepetitionItem, UserStats } from "../types";
import { isDue } from "../utils/srs";

interface DashboardProps {
  subjects: Subject[];
  questions: MCQuestion[];
  srsItems: Record<string, SpacedRepetitionItem>;
  stats: UserStats;
  onDeleteSubject: (subjectId: string) => void;
  onGenerateQuiz: (subjectIdOrGroup: string, difficulty: "Easy" | "Medium" | "Hard", count: number, isGroup?: boolean) => void;
  onStartStudy: (subjectIdOrGroup: string, type: "due" | "all", isGroup?: boolean) => void;
  onNavigateToUpload: () => void;
  onUpdateSubjectGroup: (subjectId: string, groupName: string | undefined) => void;
}

export default function Dashboard({
  subjects,
  questions,
  srsItems,
  stats,
  onDeleteSubject,
  onGenerateQuiz,
  onStartStudy,
  onNavigateToUpload,
  onUpdateSubjectGroup,
}: DashboardProps) {
  const [selectedDifficulty, setSelectedDifficulty] = useState<Record<string, "Easy" | "Medium" | "Hard">>({});
  const [questionCountReq, setQuestionCountReq] = useState<Record<string, number>>({});
  const [exportNotification, setExportNotification] = useState<string | null>(null);

  // Grouping specific states
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [editingGroupSubjectId, setEditingGroupSubjectId] = useState<string | null>(null);
  const [groupInputChange, setGroupInputChange] = useState("");
  const [groupDifficulty, setGroupDifficulty] = useState<Record<string, "Easy" | "Medium" | "Hard">>({});
  const [groupQuestionCount, setGroupQuestionCount] = useState<Record<string, number>>({});

  // Dynamic calendar for last 7 days bar chart
  const last7DaysKeys = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split("T")[0];
  });

  const chartData = last7DaysKeys.map((key) => {
    const dayData = stats.dailyHistory[key] || { answeredCount: 0, correctCount: 0 };
    const dateObj = new Date(key);
    const dayLabel = dateObj.toLocaleDateString(undefined, { weekday: "short" }).substring(0, 1);
    return {
      key,
      dayLabel,
      answered: dayData.answeredCount,
      correct: dayData.correctCount,
    };
  });

  const maxDailyAnswered = Math.max(...chartData.map((d) => d.answered), 5);

  // Calculate subject level metrics
  const getSubjectMetrics = (subjectId: string) => {
    const subQuests = questions.filter((q) => q.subjectId === subjectId);
    const subQuestIds = subQuests.map((q) => q.id);
    const subSrs = Object.values(srsItems).filter((item) => item.subjectId === subjectId);

    const totalQuestions = subQuests.length;
    const dueCount = subSrs.filter((item) => isDue(item)).length;
    
    // Non-due items but tracked correctly in SRS
    const masteredCount = subSrs.filter((item) => item.repetitions >= 4).length;
    const learningCount = subSrs.filter((item) => item.repetitions > 0 && item.repetitions < 4).length;

    return {
      totalQuestions,
      dueCount,
      masteredCount,
      learningCount,
    };
  };

  const totalDueCount = Object.values(srsItems).filter((item) => isDue(item)).length;

  const handleDifficultyChange = (subId: string, diff: "Easy" | "Medium" | "Hard") => {
    setSelectedDifficulty((prev) => ({ ...prev, [subId]: diff }));
  };

  const handleCountChange = (subId: string, count: number) => {
    setQuestionCountReq((prev) => ({ ...prev, [subId]: count }));
  };

  // Export Study Stats to CSV
  const handleExportCSV = () => {
    try {
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent += "Date,Questions Answered,Correct Answers,Accuracy (%)\n";

      Object.values(stats.dailyHistory)
        .sort((a, b) => b.date.localeCompare(a.date))
        .forEach((day) => {
          const accuracy = day.answeredCount > 0 ? ((day.correctCount / day.answeredCount) * 100).toFixed(1) : "0";
          csvContent += `${day.date},${day.answeredCount},${day.correctCount},${accuracy}%\n`;
        });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `repeta_ai_study_stats_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExportNotification("Study CSV statistcs downloaded successfully!");
      setTimeout(() => setExportNotification(null), 3500);
    } catch (e) {
      console.error(e);
      setExportNotification("Failed to prepare CSV download.");
      setTimeout(() => setExportNotification(null), 3000);
    }
  };

  // Export progress and data as study digest markdown
  const handleExportSummary = () => {
    try {
      let markdown = `# REPETA AI STUDY DIGEST\n`;
      markdown += `Generated on: ${new Date().toLocaleDateString()}\n\n`;
      markdown += `## OVERALL PERFORMANCE\n`;
      markdown += `- Total Attempted: ${stats.totalAnswered}\n`;
      markdown += `- Total Correct: ${stats.totalCorrect}\n`;
      markdown += `- All-time Accuracy: ${
        stats.totalAnswered > 0 ? ((stats.totalCorrect / stats.totalAnswered) * 100).toFixed(1) : "0"
      }%\n`;
      markdown += `- Current Daily Streak: ${stats.currentStreak} Days\n\n`;
      
      markdown += `## SUBJECT COVERAGE\n`;
      subjects.forEach((sub, idx) => {
        const metrics = getSubjectMetrics(sub.id);
        markdown += `### ${idx + 1}. ${sub.name}\n`;
        markdown += `- Description: ${sub.description}\n`;
        markdown += `- Total Active Questions: ${metrics.totalQuestions}\n`;
        markdown += `- Due for SRS Review: ${metrics.dueCount}\n`;
        markdown += `- Learning State: ${metrics.learningCount}\n`;
        markdown += `- Memorized/Mastered: ${metrics.masteredCount}\n\n`;
      });

      navigator.clipboard.writeText(markdown);
      setExportNotification("Study progress summary copied to clipboard in Markdown format!");
      setTimeout(() => setExportNotification(null), 3500);
    } catch (e) {
      console.error(e);
      setExportNotification("Copy failed. Export via CSV instead.");
      setTimeout(() => setExportNotification(null), 3000);
    }
  };

  const uniqueGroups = Array.from(
    new Set(
      subjects
        .map((s) => s.group)
        .filter((g): g is string => typeof g === "string" && g.trim() !== "")
    )
  ).sort();

  const ungroupedSubjects = subjects.filter((s) => !s.group || s.group.trim() === "");

  const toggleGroupCollapse = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const renderSubjectGrid = (groupSubjects: Subject[], hideControls?: boolean) => (
    <div className="grid grid-cols-1 gap-6 animate-fade-in text-left">
      {groupSubjects.map((sub) => {
        const metrics = getSubjectMetrics(sub.id);
        const activeDiff = selectedDifficulty[sub.id] || "Medium";
        const activeCount = questionCountReq[sub.id] || 5;

        return (
          <div
            key={sub.id}
            id={`subject_item_${sub.id}`}
            className="bg-[#141418] rounded-2xl border border-white/10 shadow-lg p-6 space-y-5 hover:border-white/25 hover:shadow-xl transition-all duration-200"
          >
            {/* Top Details */}
            <div className="flex justify-between items-start gap-3">
              <div className="space-y-1.5 flex-1 p-0">
                <h4 className="text-base font-serif font-semibold text-white tracking-tight">
                  {sub.name}
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed md:max-w-2xl">{sub.description}</p>
              </div>
              <button
                id={`btn_delete_subject_${sub.id}`}
                type="button"
                onClick={() => onDeleteSubject(sub.id)}
                className="text-slate-500 hover:text-rose-455 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-colors shrink-0"
                title="Delete Subject"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Folder Group Badge & Inline Editor */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0F0F12]/40 p-2.5 rounded-xl border border-white/5">
              <div className="flex flex-wrap items-center gap-2">
                {editingGroupSubjectId === sub.id ? (
                  <div className="flex border border-indigo-505/30 rounded-lg p-1.5 bg-[#1A1A22] items-center gap-2 w-full max-w-md animate-fade-in text-xs">
                    <span className="text-slate-405 font-bold uppercase tracking-wider text-[9px] shrink-0">Group:</span>
                    <input
                      type="text"
                      value={groupInputChange}
                      onChange={(e) => setGroupInputChange(e.target.value)}
                      placeholder="e.g., Biology, Midterm..."
                      className="px-2 py-1 bg-[#141418] border border-white/10 rounded-md focus:outline-hidden text-slate-150 flex-1 text-xs"
                      autoFocus
                    />
                    <div className="flex gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSubjectGroup(sub.id, groupInputChange.trim() || undefined);
                          setEditingGroupSubjectId(null);
                        }}
                        className="p-1 px-2.5 bg-indigo-650 hover:bg-indigo-605 text-white rounded-md cursor-pointer text-[11px] font-semibold"
                        title="Save Group"
                      >
                        Save
                      </button>
                      {sub.group && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateSubjectGroup(sub.id, undefined);
                            setEditingGroupSubjectId(null);
                          }}
                          className="p-1 px-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-455 rounded-md cursor-pointer text-[10px]"
                          title="Remove from group"
                        >
                          Ungroup
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingGroupSubjectId(null)}
                        className="p-1 text-slate-400 hover:bg-white/5 rounded-md cursor-pointer flex items-center"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroupSubjectId(sub.id);
                        setGroupInputChange(sub.group || "");
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-tight border flex items-center gap-1.5 transition-all cursor-pointer ${
                        sub.group
                          ? "bg-indigo-600/10 border-indigo-505/30 text-indigo-300 hover:bg-indigo-600/15"
                          : "bg-white/5 border-white/5 text-slate-450 hover:border-white/15 hover:text-slate-300"
                      }`}
                      title="Change or set this subject's study group"
                    >
                      <Folder className="w-3 h-3 text-indigo-400 shrink-0" />
                      <span>{sub.group || "Assign group..."}</span>
                      <Edit2 className="w-2.5 h-2.5 text-indigo-405 opacity-60 ml-0.5" />
                    </button>

                    <span className="text-[10px] text-slate-500 font-mono truncate max-w-[150px]">
                      Source: {sub.sourceId}
                    </span>
                  </div>
                )}
              </div>

              {/* Show compact stats summary if controls are hidden */}
              {hideControls && (
                <div className="flex gap-3 text-[10.5px] font-mono text-slate-400">
                  <span>Count: <span className="text-indigo-400 font-bold">{metrics.totalQuestions}</span></span>
                  <span className="text-slate-700">•</span>
                  <span>Due: <span className={metrics.dueCount > 0 ? "text-rose-400 font-bold" : "text-slate-450 font-bold"}>{metrics.dueCount}</span></span>
                  <span className="text-slate-700">•</span>
                  <span>Mastered: <span className="text-emerald-400 font-bold">{metrics.masteredCount}</span></span>
                </div>
              )}
            </div>

            {/* Topics Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {sub.topics.map((t, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 bg-white/5 border border-white/5 text-[10px] text-slate-400 rounded-md font-mono"
                >
                  {t}
                </span>
              ))}
            </div>

            {/* If not hidden, show full metrics and controls */}
            {!hideControls ? (
              <>
                {/* SRS Metrics Grid */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#0F0F12] border border-white/5 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-slate-550 uppercase tracking-wider">Bank Questions</p>
                    <span className="text-sm font-bold text-slate-200 font-mono mt-0.5 block">{metrics.totalQuestions}</span>
                  </div>
                  <div className="bg-rose-500/5 border border-rose-500/10 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-rose-455 uppercase tracking-wider">Due Review</p>
                    <span className="text-sm font-bold text-rose-400 font-mono mt-0.5 block">{metrics.dueCount}</span>
                  </div>
                  <div className="bg-[#0F0F12] border border-white/5 rounded-xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-slate-550 uppercase tracking-wider">Estimated Mastered</p>
                    <span className="text-sm font-bold text-emerald-450 font-mono mt-0.5 block">{metrics.masteredCount}</span>
                  </div>
                </div>

                {/* Operational Study Panel */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4 border-t border-white/5 bg-[#0F0F12] p-4 rounded-xl">
                  {/* Level Slider selectors */}
                  <div className="flex flex-wrap gap-4 items-center">
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-450 uppercase tracking-wider flex items-center gap-1">
                        <Sliders className="w-3 h-3 text-slate-400" /> Quiz Difficulty
                      </span>
                      <div className="flex bg-[#1A1A20] p-0.5 rounded-lg border border-white/10">
                        {(["Easy", "Medium", "Hard"] as const).map((lvl) => (
                          <button
                            id={`diff_${sub.id}_${lvl}`}
                            key={lvl}
                            type="button"
                            onClick={() => handleDifficultyChange(sub.id, lvl)}
                            className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-all duration-150 cursor-pointer ${
                              activeDiff === lvl
                                ? "bg-indigo-650 text-white shadow-xs"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold text-slate-450 uppercase tracking-wider block">
                        Generate Count
                      </span>
                      <select
                        id={`select_count_${sub.id}`}
                        value={activeCount}
                        onChange={(e) => handleCountChange(sub.id, Number(e.target.value))}
                        className="px-2.5 py-1.5 text-xs border border-white/10 rounded-lg text-slate-200 focus:outline-hidden bg-[#1A1A20] cursor-pointer"
                      >
                        <option value={3}>3 Questions</option>
                        <option value={5}>5 Questions</option>
                        <option value={8}>8 Questions</option>
                        <option value={12}>12 Questions</option>
                      </select>
                    </div>
                  </div>

                  {/* Submit Actions */}
                  <div className="flex gap-2">
                    <button
                      id={`btn_study_${sub.id}`}
                      type="button"
                      disabled={metrics.totalQuestions === 0}
                      onClick={() => onStartStudy(sub.id, metrics.dueCount > 0 ? "due" : "all")}
                      className={`px-4 py-2.5 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all duration-150 ${
                        metrics.totalQuestions === 0
                          ? "bg-white/5 text-slate-600 border border-white/5 cursor-not-allowed"
                          : metrics.dueCount > 0
                          ? "bg-rose-600 text-white hover:bg-rose-505 active:scale-[0.98] shadow-md cursor-pointer"
                          : "bg-[#1A1A20] hover:bg-white/5 text-white border border-white/10 active:scale-[0.98] cursor-pointer"
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {metrics.dueCount > 0 ? `Study Due (${metrics.dueCount})` : "Study Questions"}
                      </span>
                    </button>

                    <button
                      id={`btn_generate_quiz_${sub.id}`}
                      type="button"
                      onClick={() => onGenerateQuiz(sub.id, activeDiff, activeCount)}
                      className="px-4 py-2.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 border border-indigo-500/20 cursor-pointer active:scale-[0.98] transition-all duration-150"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>AI Generate Practice</span>
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        );
      })}
    </div>
  );

  return (
    <div id="dashboard_view" className="w-full max-w-4xl mx-auto space-y-8 px-4 py-4 animate-fade-in">
      {exportNotification && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-[#1A1A20] text-slate-100 border border-white/10 text-xs rounded-full shadow-lg flex items-center gap-2 animate-bounce">
          <Share2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>{exportNotification}</span>
        </div>
      )}

      {/* Profile statistics cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Streak Counter */}
        <div id="stat_streak" className="bg-[#141418] rounded-2xl border border-white/10 p-5 flex items-center gap-4 shadow-lg">
          <div className="p-3 bg-amber-500/10 rounded-xl text-amber-500">
            <Flame className="w-6 h-6 fill-amber-500/20 stroke-amber-400" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Study Streak
            </p>
            <h4 className="text-xl font-sans font-bold text-white">
              {stats.currentStreak} {stats.currentStreak === 1 ? "Day" : "Days"}
            </h4>
          </div>
        </div>

        {/* Due Now SRS Counter */}
        <div id="stat_due_srs" className="bg-[#141418] rounded-2xl border border-white/10 p-5 flex items-center gap-4 shadow-lg">
          <div className={`p-3 rounded-xl ${totalDueCount > 0 ? "bg-rose-500/10 text-rose-400" : "bg-emerald-500/10 text-emerald-400"}`}>
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Due For Review
            </p>
            <h4 className="text-xl font-sans font-bold text-white">
              {totalDueCount} {totalDueCount === 1 ? "Question" : "Questions"}
            </h4>
          </div>
        </div>

        {/* Total Quizzed */}
        <div id="stat_total_answered" className="bg-[#141418] rounded-2xl border border-white/10 p-5 flex items-center gap-4 shadow-lg">
          <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Attempted
            </p>
            <h4 className="text-xl font-sans font-bold text-white">
              {stats.totalAnswered}
            </h4>
          </div>
        </div>

        {/* Accuracy Level */}
        <div id="stat_accuracy" className="bg-[#141418] rounded-2xl border border-white/10 p-5 flex items-center gap-4 shadow-lg">
          <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-400">
            <Award className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Avg. Accuracy
            </p>
            <h4 className="text-xl font-sans font-bold text-white">
              {stats.totalAnswered > 0
                ? `${((stats.totalCorrect / stats.totalAnswered) * 100).toFixed(0)}%`
                : "0%"}
            </h4>
          </div>
        </div>
      </div>

      {/* Chart and Export Block */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* SVG Custom Responsive Bar Chart (Last 7 Days) */}
        <div className="md:col-span-2 bg-[#141418] rounded-2xl border border-white/10 p-5 shadow-lg space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-slate-300" />
              <h3 className="text-sm font-semibold text-slate-200">Study Volume Profile (7 Days)</h3>
            </div>
            <span className="text-[10px] font-mono text-slate-500 uppercase">Interactive stats</span>
          </div>

          <div className="h-44 w-full flex items-end justify-between px-2 pt-4">
            {chartData.map((d, index) => {
              const totalHeight = d.answered > 0 ? (d.answered / maxDailyAnswered) * 105 : 0;
              const correctHeight = d.answered > 0 ? (d.correct / maxDailyAnswered) * 105 : 0;
              return (
                <div key={d.key} className="flex flex-col items-center flex-1 space-y-2 group relative">
                  {/* Tooltip on hover */}
                  <div className="absolute top-[-2.5rem] bg-[#1A1A20] text-slate-200 border border-white/10 text-[10px] px-2 py-1 rounded-md opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity duration-200 shadow-md z-10 whitespace-nowrap">
                    {d.answered} answered • {d.correct} correct
                  </div>
                  
                  {/* Bar tracks */}
                  <div className="w-6 bg-white/5 border border-white/5 rounded-lg h-32 flex flex-col justify-end overflow-hidden relative">
                    {/* Answered Bar */}
                    <div
                      style={{ height: `${totalHeight}px` }}
                      className="w-full bg-[#1A1A20] rounded-b-lg absolute bottom-0 left-0 transition-all duration-500"
                    />
                    {/* Correct answers inner highlight */}
                    <div
                      style={{ height: `${correctHeight}px` }}
                      className="w-full bg-indigo-500 rounded-b-lg absolute bottom-0 left-0 transition-all duration-500 z-5 shadow-[0_0_8px_rgba(99,102,241,0.6)]"
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-400 font-mono">
                    {d.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-4 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#1A1A20] border border-white/5 rounded-xs" />
              <span>Questions Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-indigo-500 rounded-xs shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
              <span>Correct Recall</span>
            </div>
          </div>
        </div>

        {/* Export and Action panel */}
        <div className="bg-[#141418] rounded-2xl p-6 text-slate-100 flex flex-col justify-between shadow-lg border border-white/10 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-450">
              <Sparkles className="w-4 h-4 fill-indigo-500/20 text-indigo-400" />
              <span className="text-xs font-mono uppercase tracking-wider">AI Study Suite</span>
            </div>
            <h4 className="text-xl font-serif text-white font-medium">Export Statistics</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Export study metrics as offline tables or copy fully styled Markdown summaries to track offline.
            </p>
          </div>

          <div className="space-y-2">
            <button
              id="btn_export_csv"
              type="button"
              onClick={handleExportCSV}
              className="w-full py-3 bg-white/5 hover:bg-white/10 text-slate-350 rounded-xl text-xs font-medium cursor-pointer transition-all duration-200 flex items-center justify-center gap-2 border border-white/10"
            >
              <Download className="w-3.5 h-3.5 text-slate-450" />
              Download statistics (CSV)
            </button>
            <button
              id="btn_export_markdown"
              type="button"
              onClick={handleExportSummary}
              className="w-full py-3 bg-indigo-650 hover:bg-indigo-500 text-white rounded-xl text-xs font-medium cursor-pointer transition-all duration-200 flex items-center justify-center gap-2"
            >
              <Share2 className="w-3.5 h-3.5" />
              Copy Study Digest (Markdown)
            </button>
          </div>
        </div>
      </div>      {/* Syllabus Subjects section */}
      <div className="space-y-6">
        <div className="flex justify-between items-center pb-2 border-b border-white/5">
          <div>
            <h3 className="text-xl font-serif font-medium text-white">
              Syllabus Study Folders
            </h3>
            <p className="text-xs text-slate-450 mt-0.5">Collapse folders or assign subjects to group your core knowledge blocks.</p>
          </div>
          <button
            id="btn_add_material"
            type="button"
            onClick={onNavigateToUpload}
            className="text-xs font-medium text-indigo-400 hover:text-indigo-350 flex items-center gap-1.5 hover:underline cursor-pointer bg-white/5 px-3 py-2 rounded-xl border border-white/5 select-none"
          >
            <PlusCircle className="w-4 h-4" />
            Ingest More Study Files
          </button>
        </div>

        {subjects.length === 0 ? (
          <div className="bg-[#141418] border border-white/10 border-dashed rounded-2xl p-10 text-center space-y-4">
            <div className="p-4 bg-[#1A1A20] border border-white/10 inline-block rounded-full text-slate-450 shadow-md">
              <BookOpen className="w-8 h-8 text-slate-400" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-slate-200">No active study materials yet</h4>
              <p className="text-xs text-slate-405 max-w-sm mx-auto leading-relaxed">
                Upload your syllabus PDF, pasted class notes, or text files to divide into subjects and generate practice quizzes!
              </p>
            </div>
            <button
              id="btn_empty_add_files"
              type="button"
              onClick={onNavigateToUpload}
              className="px-5 py-2.5 bg-indigo-600 text-white font-medium text-xs rounded-xl hover:bg-indigo-500 transition-all duration-200 cursor-pointer shadow-md"
            >
              Ingest your first Study File
            </button>
          </div>
        ) : (
          <div className="space-y-6 animate-fade-in">
            {/* Custom Group Folders */}
            {uniqueGroups.map((group) => {
              const groupSubjects = subjects.filter((s) => s.group === group);
              const isCollapsed = collapsedGroups[group];
              const totalQuestionsInGroup = groupSubjects.reduce((total, s) => {
                const subQuests = questions.filter((q) => q.subjectId === s.id);
                return total + subQuests.length;
              }, 0);
              const totalDueInGroup = groupSubjects.reduce((total, s) => {
                const subSrs = Object.values(srsItems).filter((item) => item.subjectId === s.id);
                return total + subSrs.filter((item) => isDue(item)).length;
              }, 0);

              return (
                <div key={group} className="border border-white/10 bg-[#101014] rounded-2xl overflow-hidden shadow-md">
                  {/* Folder Accordion Header */}
                  <div
                    onClick={() => toggleGroupCollapse(group)}
                    className="p-4 px-5 bg-[#141418] hover:bg-white/5 transition-all flex items-center justify-between gap-4 cursor-pointer select-none border-b border-white/5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="text-slate-400 shrink-0">
                        {isCollapsed ? (
                          <Folder className="w-5 h-5 text-indigo-400 animate-pulse" />
                        ) : (
                          <FolderOpen className="w-5 h-5 text-indigo-300" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-serif font-bold text-white truncate">
                          {group}
                        </h4>
                        <p className="text-[10px] text-slate-455 mt-0.5 font-mono">
                          {groupSubjects.length} Subject{groupSubjects.length > 1 ? "s" : ""} • {totalQuestionsInGroup} Questions{totalDueInGroup > 0 ? ` • ${totalDueInGroup} due review` : ""}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {totalDueInGroup > 0 && (
                        <span className="px-2 py-0.5 bg-rose-500/10 border border-rose-500/20 text-rose-450 text-[10px] font-bold rounded-md uppercase tracking-wider shrink-0 animate-pulse">
                          {totalDueInGroup} Due
                        </span>
                      )}
                      <div className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400">
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Accordion Body contents */}
                  {!isCollapsed && (
                    <div className="p-5 bg-[#0A0A0D]/50 space-y-6">
                      
                      {/* Unified Folder Quiz Panel */}
                      <div className="bg-[#141418] border border-white/10 rounded-2xl p-6 space-y-5 shadow-inner">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="space-y-1.5 text-left">
                            <span className="px-2.5 py-0.5 bg-indigo-505/10 border border-indigo-500/20 text-indigo-400 text-[10px] font-mono font-bold uppercase tracking-widest rounded-md">
                              Unified Study Folder Quiz Arena
                            </span>
                            <h4 className="text-lg font-serif font-bold text-white tracking-tight flex items-center gap-2">
                              <span>Practice everything in "{group}"</span>
                            </h4>
                            <p className="text-xs text-slate-400 leading-relaxed md:max-w-xl">
                              Generate cohesive AI-modeled multi-subject questions and study them as a collective deck. Spaced repetition coordinates automatically.
                            </p>
                          </div>
                          
                          {/* Folder-level SRS aggregates */}
                          <div className="flex gap-2">
                            <div className="bg-[#0F0F12] border border-white/5 rounded-xl px-3.5 py-2.5 text-center min-w-[80px]">
                              <span className="text-[9px] font-semibold text-slate-500 uppercase block tracking-wider">Total</span>
                              <span className="text-xs font-bold text-slate-200 font-mono mt-0.5 block">{totalQuestionsInGroup}</span>
                            </div>
                            <div className="bg-rose-500/5 border border-rose-500/15 rounded-xl px-3.5 py-2.5 text-center min-w-[80px]">
                              <span className="text-[9px] font-semibold text-rose-400 uppercase block tracking-wider">Due</span>
                              <span className="text-xs font-bold text-rose-450 font-mono mt-0.5 block">{totalDueInGroup}</span>
                            </div>
                          </div>
                        </div>

                        {/* Combined quiz controllers */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-4 border-t border-white/5 bg-[#0F0F12] p-4 rounded-xl">
                          <div className="flex flex-wrap gap-4 items-center">
                            
                            {/* Combined Difficulty selector */}
                            <div className="space-y-1 text-left">
                              <span className="text-[10px] font-semibold text-slate-450 uppercase tracking-wider flex items-center gap-1">
                                <Sliders className="w-3 h-3 text-indigo-400" /> Folder difficulty
                              </span>
                              <div className="flex bg-[#1A1A20] p-0.5 rounded-lg border border-white/10">
                                {(["Easy", "Medium", "Hard"] as const).map((lvl) => {
                                  const activeGroupDiff = groupDifficulty[group] || "Medium";
                                  return (
                                    <button
                                      id={`group_diff_${group}_${lvl}`}
                                      key={lvl}
                                      type="button"
                                      onClick={() => setGroupDifficulty((prev) => ({ ...prev, [group]: lvl }))}
                                      className={`px-3 py-1 text-[11px] font-semibold rounded-md transition-all duration-150 cursor-pointer ${
                                        activeGroupDiff === lvl
                                          ? "bg-indigo-650 text-white shadow-xs"
                                          : "text-slate-400 hover:text-slate-200"
                                      }`}
                                    >
                                      {lvl}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Combined Size selector */}
                            <div className="space-y-1 text-left">
                              <span className="text-[10px] font-semibold text-slate-450 uppercase tracking-wider block">
                                Combined Quiz Size
                              </span>
                              <select
                                id={`group_select_count_${group}`}
                                value={groupQuestionCount[group] || 10}
                                onChange={(e) => setGroupQuestionCount((prev) => ({ ...prev, [group]: Number(e.target.value) }))}
                                className="px-2.5 py-1.5 text-xs border border-white/10 rounded-lg text-slate-200 focus:outline-hidden bg-[#1A1A20] cursor-pointer"
                              >
                                <option value={5}>5 Questions</option>
                                <option value={10}>10 Questions</option>
                                <option value={15}>15 Questions</option>
                                <option value={20}>20 Questions</option>
                                <option value={30}>30 Questions</option>
                              </select>
                            </div>
                          </div>

                          {/* Unified operations buttons */}
                          <div className="flex gap-2 w-full md:w-auto shrink-0 justify-end">
                            <button
                              id={`group_btn_study_${group}`}
                              type="button"
                              disabled={totalQuestionsInGroup === 0}
                              onClick={() => onStartStudy(group, totalDueInGroup > 0 ? "due" : "all", true)}
                              className={`px-4 py-2.5 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all duration-150 flex-1 md:flex-initial cursor-pointer ${
                                totalQuestionsInGroup === 0
                                  ? "bg-white/5 text-slate-600 border border-white/5 cursor-not-allowed"
                                  : totalDueInGroup > 0
                                  ? "bg-rose-650 text-white hover:bg-rose-505 active:scale-[0.98] shadow-md"
                                  : "bg-[#1A1A20] hover:bg-white/5 text-white border border-white/10 active:scale-[0.98]"
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current text-indigo-400" />
                              <span>
                                {totalDueInGroup > 0 ? `Study Combined Due (${totalDueInGroup})` : "Study Combined Quiz"}
                              </span>
                            </button>

                            <button
                              id={`group_btn_generate_quiz_${group}`}
                              type="button"
                              onClick={() => {
                                const activeGroupDiff = groupDifficulty[group] || "Medium";
                                const activeGroupCount = groupQuestionCount[group] || 10;
                                onGenerateQuiz(group, activeGroupDiff, activeGroupCount, true);
                              }}
                              className="px-4 py-2.5 bg-indigo-650 hover:bg-indigo-600 text-white rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 border border-indigo-500/20 cursor-pointer active:scale-[0.98] transition-all duration-150"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse fill-current" />
                              <span>AI Generate Combined Quiz</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Header for individual subjects in folder */}
                      <div className="space-y-3.5 text-left">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">
                            Knowledge Nodes inside this study Folder
                          </span>
                          <span className="h-px bg-white/5 flex-1"></span>
                        </div>
                        {renderSubjectGrid(groupSubjects, true)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Ungrouped/General Folder block (Only visible if ungrouped subjects exist) */}
            {ungroupedSubjects.length > 0 && (
              <div className="border border-white/10 bg-[#101014] rounded-2xl overflow-hidden shadow-sm">
                {/* Accordion Header */}
                <div
                  onClick={() => setCollapsedGroups((prev) => ({ ...prev, _ungrouped: !prev._ungrouped }))}
                  className="p-4 px-5 bg-[#141418] hover:bg-white/5 transition-all flex items-center justify-between gap-4 cursor-pointer select-none border-b border-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="text-slate-450 shrink-0">
                      {collapsedGroups._ungrouped ? (
                        <Folder className="w-5 h-5 text-slate-450 animate-pulse" />
                      ) : (
                        <FolderOpen className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-serif font-bold text-slate-300 truncate">
                        General / Ungrouped Materials
                      </h4>
                      <p className="text-[10px] text-slate-455 mt-0.5 font-mono">
                        {ungroupedSubjects.length} Subject{ungroupedSubjects.length > 1 ? "s" : ""} uncategorized
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="p-1.5 hover:bg-white/5 rounded-lg text-slate-400">
                      {collapsedGroups._ungrouped ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Accordion Body */}
                {!collapsedGroups._ungrouped && (
                  <div className="p-5 bg-[#0A0A0D]/50 space-y-5">
                    {renderSubjectGrid(ungroupedSubjects)}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
