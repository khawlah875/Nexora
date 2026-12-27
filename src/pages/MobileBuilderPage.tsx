import { useState } from 'react';
import {
  ArrowRight,
  Lock,
  Loader2,
  Save,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import { createProjectWithFiles } from '../lib/firestoreService';
import { generateStudioArtifact, type ArtifactApiResult } from '../lib/platformApi';
import type { AppRoute } from '../types/platform';

interface MobileBuilderPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function MobileBuilderPage({ onNavigate }: MobileBuilderPageProps) {
  const { user, profile, isVerified } = useAuth();
  const isPro = profile?.plan === 'pro';

  const [prompt, setPrompt] = useState('');
  const [appName, setAppName] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [artifact, setArtifact] = useState<ArtifactApiResult | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeFileIdx, setActiveFileIdx] = useState(0);

  if (!isPro) {
    return (
      <div className="max-w-[820px] mx-auto px-5 sm:px-8 py-14 animate-nexora-in">
        <div className="rounded-2xl border border-[#CBD5E1] bg-[#F6F8FC] p-8 md:p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] flex items-center justify-center mx-auto mb-5">
            <Lock className="w-6 h-6" />
          </div>
          <p className="text-[12.5px] font-semibold uppercase tracking-wider text-[#2563EB]">
            Pro Feature
          </p>
          <h2 className="mt-2 font-display text-[28px] font-bold text-[#0B1220]">
            Mobile App Builder
          </h2>
          <p className="mt-3 text-[15px] leading-[1.68] text-[#475569] max-w-[540px] mx-auto">
            Create cross-platform React Native and Expo mobile applications from a prompt, preview
            interactive phone frames, edit generated screens, and export clean source-code ZIP
            archives ready for iOS and Android builds.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left max-w-[640px] mx-auto">
            {[
              { title: 'Expo + TypeScript', desc: 'Clean multi-screen mobile scaffold.' },
              { title: 'Phone Preview', desc: 'Inspect UI flows live before export.' },
              { title: 'Full Source ZIP', desc: 'Download and compile anywhere.' },
            ].map((item) => (
              <div key={item.title} className="p-4 rounded-xl bg-white border border-[#E2E8F2]">
                <div className="text-[13.5px] font-semibold text-[#0B1220]">{item.title}</div>
                <div className="mt-1 text-[12px] text-[#64748B]">{item.desc}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer"
            >
              <span>View Pro Plans</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="px-5 py-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EEF2F8] text-[#0B1220] text-[14px] font-medium cursor-pointer"
            >
              Try Web Studio (Free)
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const res = await generateStudioArtifact({
        prompt: prompt.trim(),
        type: 'app',
        title: appName.trim() || undefined,
      });
      setArtifact(res);
      setActiveFileIdx(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate mobile app.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!artifact || !user || !isVerified) return;
    setSaving(true);
    setError('');
    try {
      await createProjectWithFiles({
        title: artifact.title || appName || 'Mobile App',
        type: 'app',
        summary: artifact.summary,
        previewHtml: artifact.previewHtml,
        files: artifact.files,
      });
      setNotice('Mobile app project saved to your dashboard.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 animate-nexora-in">
      <div className="lg:col-span-4 space-y-4 bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl p-5 h-fit">
        <div className="flex items-center gap-2 text-[#2563EB] text-[13px] font-semibold">
          <Smartphone className="w-4 h-4" />
          <span>React Native + Expo</span>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#334155] mb-1">App name</label>
          <input
            type="text"
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            placeholder="e.g., PulseFit Tracker"
            className="w-full h-10 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[14px]"
          />
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#334155] mb-1">
            Describe your mobile app
          </label>
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Build a habit tracking mobile app with daily check-ins, streak counters, reminders, and clean white and electric blue styling..."
            className="w-full p-3 rounded-lg bg-white border border-[#CBD5E1] text-[13.5px]"
          />
        </div>

        {error && <p className="text-[12.5px] text-red-600">{error}</p>}
        {notice && <p className="text-[12.5px] text-[#2563EB]">{notice}</p>}

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={generating || !prompt.trim()}
          className="w-full h-11 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>{generating ? 'Generating App...' : 'Generate Mobile App'}</span>
        </button>

        {artifact && (
          <div className="pt-3 border-t border-[#E2E8F2] flex gap-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex-1 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[13px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
            <ExportButtonGroup
              compact
              projectTitle={artifact.title}
              projectType="app"
              summary={artifact.summary}
              previewHtml={artifact.previewHtml}
              files={artifact.files}
            />
          </div>
        )}
      </div>

      <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-5 flex items-center justify-center">
          <div className="w-[300px] h-[600px] rounded-[36px] border-[10px] border-[#0B1220] bg-white shadow-xl overflow-hidden flex flex-col">
            {artifact ? (
              <iframe
                title="Mobile app preview"
                srcDoc={artifact.previewHtml}
                sandbox="allow-scripts"
                className="w-full h-full border-0"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#F6F8FC]">
                <Smartphone className="w-8 h-8 text-[#2563EB] mb-3" />
                <p className="text-[13px] text-[#64748B]">
                  Your interactive mobile preview will render inside this device frame.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-7 bg-[#0F172A] rounded-xl overflow-hidden flex flex-col min-h-[420px]">
          <div className="px-3 py-2 bg-[#1E293B] border-b border-[#334155] flex gap-1.5 overflow-x-auto">
            {(artifact?.files ?? []).map((file, idx) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setActiveFileIdx(idx)}
                className={`px-2.5 py-1 rounded font-mono text-[11.5px] whitespace-nowrap cursor-pointer ${
                  activeFileIdx === idx ? 'bg-[#2563EB] text-white' : 'text-[#CBD5E1]'
                }`}
              >
                {file.path}
              </button>
            ))}
          </div>
          <pre className="flex-1 p-4 text-[#E2E8F0] font-mono text-[12px] leading-relaxed overflow-auto">
            <code>
              {artifact?.files[activeFileIdx]?.content ??
                '// Generate a mobile app project to inspect React Native + Expo source files.'}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}
