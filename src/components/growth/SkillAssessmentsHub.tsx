import React, { useState, useEffect } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Zap,
  TrendingUp,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ecosystemApi,
  SkillGraphItem,
  SkillAssessmentItem,
} from '../../services/ecosystemApi';

export const SkillAssessmentsHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'assessments' | 'graph' | 'history'>('assessments');

  const [graphNodes, setGraphNodes] = useState<SkillGraphItem[]>([]);
  const [assessments, setAssessments] = useState<SkillAssessmentItem[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTest, setActiveTest] = useState<SkillAssessmentItem | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [testResult, setTestResult] = useState<{
    scorePercent: number;
    passed: boolean;
    badgeAwarded?: any;
  } | null>(null);
  const [submittingTest, setSubmittingTest] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [gRes, aRes, sRes] = await Promise.all([
        ecosystemApi.getSkillGraph(),
        ecosystemApi.listSkillAssessments(),
        ecosystemApi.getMySubmissions(),
      ]);

      if (gRes.success) setGraphNodes(gRes.graph || []);
      if (aRes.success) setAssessments(aRes.assessments || []);
      if (sRes.success) setSubmissions(sRes.submissions || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const startAssessment = (assessment: SkillAssessmentItem) => {
    setActiveTest(assessment);
    setCurrentQuestionIndex(0);
    setSelectedAnswers({});
    setTestResult(null);
  };

  const handleSelectAnswer = (questionId: string, optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleFinishTest = async () => {
    if (!activeTest) return;
    setSubmittingTest(true);
    try {
      const res = await ecosystemApi.submitSkillAssessment(activeTest.id, selectedAnswers);
      if (res.success) {
        setTestResult({
          scorePercent: res.scorePercent,
          passed: res.passed,
          badgeAwarded: res.badgeAwarded,
        });
        loadData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingTest(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner — Official DDS Expo AI Violet & White Theme */}
      <div className="dds-gradient-dark rounded-2xl p-6 lg:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/15 text-brand-mist rounded-full text-xs font-semibold uppercase tracking-wider mb-4 border border-white/25">
            <Award className="w-3.5 h-3.5" />
            Verified Skill Assessments &amp; Skill Graph
          </div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-white mb-2">
            Skill Certifications &amp; Market Radar
          </h1>
          <p className="text-brand-border text-sm lg:text-base leading-relaxed">
            Validate your technical proficiency through standardized tests to earn permanent verified badges, boost proposal rank in client matching, and explore rate benchmarks.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-brand-border overflow-x-auto pb-2">
        <button
          onClick={() => {
            setActiveTab('assessments');
            setActiveTest(null);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'assessments'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-brand-muted hover:text-brand-deep hover:bg-brand-lavender'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Skill Tests &amp; Badges ({assessments.length})
        </button>

        <button
          onClick={() => {
            setActiveTab('graph');
            setActiveTest(null);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'graph'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-brand-muted hover:text-brand-deep hover:bg-brand-lavender'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Marketplace Skill Graph ({graphNodes.length})
        </button>

        <button
          onClick={() => {
            setActiveTab('history');
            setActiveTest(null);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-brand-muted hover:text-brand-deep hover:bg-brand-lavender'
          }`}
        >
          <Award className="w-4 h-4" />
          My Verified Certificates ({submissions.filter((s) => s.passed).length})
        </button>
      </div>

      {/* ACTIVE TEST RUNNER */}
      {activeTest && (
        <div className="bg-white rounded-2xl border border-brand-border p-6 lg:p-8 shadow-xs">
          {!testResult ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-brand-lavender">
                <div>
                  <span className="px-2.5 py-0.5 text-xs bg-brand-lavender text-brand-primary border border-brand-border font-bold rounded-full">
                    {activeTest.skillName} • {activeTest.level}
                  </span>
                  <h2 className="text-lg font-bold text-brand-ink mt-1">{activeTest.title}</h2>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-brand-deep bg-brand-surface border border-brand-border px-3 py-1.5 rounded-xl">
                  <Clock className="w-4 h-4 text-brand-primary" />
                  Question {currentQuestionIndex + 1} of {activeTest.questions.length}
                </div>
              </div>

              {activeTest.questions[currentQuestionIndex] && (
                <div className="space-y-4">
                  <h3 className="text-base font-semibold text-brand-ink">
                    {activeTest.questions[currentQuestionIndex].question}
                  </h3>

                  <div className="space-y-2.5">
                    {activeTest.questions[currentQuestionIndex].options.map((opt, idx) => {
                      const qId = activeTest.questions[currentQuestionIndex].id;
                      const isSelected = selectedAnswers[qId] === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectAnswer(qId, idx)}
                          className={`w-full p-4 rounded-xl border text-left text-sm transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? 'border-brand-primary bg-brand-lavender text-brand-deep font-semibold ring-2 ring-brand-border'
                              : 'border-brand-border hover:border-brand-secondary text-brand-ink hover:bg-brand-surface'
                          }`}
                        >
                          <span>{opt}</span>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-brand-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-6 border-t border-brand-lavender">
                <button
                  type="button"
                  disabled={currentQuestionIndex === 0}
                  onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                  className="px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-ink disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>

                {currentQuestionIndex < activeTest.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                    className="px-5 py-2.5 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  >
                    Next Question
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingTest}
                    onClick={handleFinishTest}
                    className="px-6 py-2.5 dds-gradient-primary hover:opacity-95 text-white rounded-xl text-sm font-bold shadow-xs cursor-pointer"
                  >
                    {submittingTest ? 'Grading Assessment...' : 'Submit & Grade Test'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="py-8 text-center max-w-md mx-auto space-y-4">
              {testResult.passed ? (
                <>
                  <div className="w-20 h-20 bg-brand-lavender text-brand-primary rounded-full flex items-center justify-center mx-auto border border-brand-border">
                    <Sparkles className="w-10 h-10" />
                  </div>
                  <h3 className="text-xl font-bold text-brand-ink">Assessment Passed!</h3>
                  <p className="text-sm text-brand-muted">
                    You scored <strong className="text-brand-primary">{testResult.scorePercent}%</strong> (Threshold: {activeTest.passScorePercent}%).
                  </p>
                  <div className="p-4 bg-brand-surface border border-brand-border rounded-2xl">
                    <p className="text-xs font-bold text-brand-primary uppercase tracking-wider mb-1">Badge Awarded</p>
                    <p className="text-sm font-bold text-brand-ink">{activeTest.badgeName}</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-20 h-20 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto border border-red-200">
                    <RotateCcw className="w-10 h-10" />
                  </div>
                  <h3 className="text-xl font-bold text-brand-ink">Passing Score Not Met</h3>
                  <p className="text-sm text-brand-muted">
                    You scored <strong className="text-red-600">{testResult.scorePercent}%</strong>. The required passing score is {activeTest.passScorePercent}%.
                  </p>
                </>
              )}

              <button
                onClick={() => setActiveTest(null)}
                className="w-full py-2.5 bg-brand-deep text-white rounded-xl text-sm font-bold hover:bg-brand-night transition-all mt-4 cursor-pointer"
              >
                Back to Assessments Directory
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: ASSESSMENTS DIRECTORY */}
      {activeTab === 'assessments' && !activeTest && (
        <div className="space-y-6">
          {loading ? (
            <div className="p-8 text-center text-xs text-brand-muted">Loading skill assessments...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {assessments.map((test) => {
                const alreadyPassed = submissions.some(
                  (s) => s.assessmentId === test.id && s.passed
                );
                return (
                  <div
                    key={test.id}
                    className="bg-white rounded-2xl border border-brand-border p-6 flex flex-col justify-between hover:border-brand-secondary hover:shadow-sm transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="px-2.5 py-0.5 text-xs bg-brand-lavender text-brand-primary border border-brand-border font-bold rounded-full">
                          {test.skillName}
                        </span>
                        <span className="text-xs text-brand-subtle font-semibold">{test.durationMinutes} mins</span>
                      </div>

                      <h3 className="text-base font-bold text-brand-ink mb-1">{test.title}</h3>
                      <p className="text-xs text-brand-muted line-clamp-3 mb-4">{test.description}</p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs text-brand-muted pt-3 border-t border-brand-lavender mb-4">
                        <span>{test.questionsCount} Questions</span>
                        <span>Pass: {test.passScorePercent}%</span>
                      </div>

                      {alreadyPassed ? (
                        <div className="w-full py-2.5 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 border border-emerald-200">
                          <CheckCircle2 className="w-4 h-4" />
                          Badge Earned
                        </div>
                      ) : (
                        <button
                          onClick={() => startAssessment(test)}
                          className="w-full py-2.5 bg-brand-primary hover:bg-brand-hover text-white rounded-xl text-sm font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Zap className="w-4 h-4" />
                          Take Assessment
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SKILL GRAPH & MARKET RATE RADAR */}
      {activeTab === 'graph' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-brand-border p-6 shadow-xs">
            <h2 className="text-lg font-bold text-brand-ink mb-1">Technical Domain &amp; Rate Benchmarks</h2>
            <p className="text-sm text-brand-muted mb-6">
              Reference skill taxonomy and benchmark hourly rates across DDS Expo AI engineering domains.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {graphNodes.map((node) => (
                <div key={node.id} className="p-4 bg-brand-surface rounded-2xl border border-brand-border space-y-3">
                  <div className="flex items-start justify-between">
                    <h3 className="font-bold text-brand-ink text-sm">{node.name}</h3>
                    <span className="px-2 py-0.5 bg-brand-lavender text-brand-deep border border-brand-border text-xs font-bold rounded tabular-nums">
                      ₹{Number(node.averageHourlyRate || 0).toLocaleString('en-IN')}/hr
                    </span>
                  </div>

                  <p className="text-xs text-brand-muted">{node.category}</p>

                  <div>
                    <div className="flex items-center justify-between text-xs text-brand-muted mb-1 font-medium">
                      <span>Demand Index</span>
                      <span className="font-bold text-brand-primary tabular-nums">{node.demandScore}/100</span>
                    </div>
                    <div className="w-full bg-brand-border rounded-full h-1.5">
                      <div
                        className="bg-brand-primary h-1.5 rounded-full"
                        style={{ width: `${node.demandScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-brand-border">
                    <p className="text-[11px] text-brand-subtle font-semibold uppercase tracking-wider mb-1">Related</p>
                    <div className="flex flex-wrap gap-1">
                      {(node.relatedSkills || []).slice(0, 3).map((r) => (
                        <span key={r} className="px-1.5 py-0.5 bg-white text-brand-deep rounded text-[10px] border border-brand-border">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CERTIFICATES HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          {submissions.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-brand-border">
              <Award className="w-12 h-12 text-brand-light mx-auto mb-3" />
              <h3 className="text-base font-semibold text-brand-ink">No assessment submissions yet</h3>
              <p className="text-sm text-brand-muted max-w-sm mx-auto mb-4">
                Complete assessments to earn verified skill badges that appear on your developer profile and proposal bids.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-brand-border overflow-hidden shadow-xs">
              <div className="divide-y divide-brand-lavender">
                {submissions.map((sub) => (
                  <div key={sub.id} className="p-5 flex items-center justify-between gap-4 hover:bg-brand-surface">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          sub.passed ? 'bg-brand-lavender text-brand-primary' : 'bg-red-50 text-red-600'
                        }`}
                      >
                        {sub.passed ? <CheckCircle2 className="w-5 h-5" /> : <RotateCcw className="w-5 h-5" />}
                      </div>
                      <div>
                        <h4 className="font-bold text-brand-ink text-sm">{sub.skillName} Assessment</h4>
                        <p className="text-xs text-brand-muted">
                          Completed on {new Date(sub.completedAt).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span
                        className={`px-3 py-1 text-xs font-bold rounded-full ${
                          sub.passed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {sub.passed ? `Passed (${sub.scorePercent}%)` : `Not Passed (${sub.scorePercent}%)`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
