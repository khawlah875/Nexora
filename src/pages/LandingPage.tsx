import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  FileText,
  Layers,
  Paperclip,
  Presentation,
  Search,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AgentId, AppRoute, AttachmentPayload } from '../types/platform';
import { NexoraLogo } from '../components/NexoraLogo';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onLaunchPrompt: (prompt: string, attachment?: AttachmentPayload, agentId?: AgentId) => void;
}

const SUGGESTED_PROMPTS = [
  'Build a clean SaaS landing page for a fintech analytics startup in white and blue',
  'Architect a React Native habit tracker app with offline storage and streaks',
  'Create an 8-slide investor presentation outline for an AI healthcare platform',
  'Compare Postgres, Firestore, and SQLite for a multi-tenant web application',
];

const FEATURED_TOOLS: Array<{
  route: AppRoute;
  title: string;
  description: string;
  category: string;
  icon: typeof Bot;
}> = [
  {
    route: 'chat',
    title: 'Master AI Assistant',
    description:
      'One entry point that automatically routes your request to Web, App, Design, Writing, or Research specialists.',
    category: 'Multi-Agent',
    icon: Bot,
  },
  {
    route: 'studio',
    title: 'AI Creation Studio',
    description:
      'Generate responsive websites, presentations, documents, design systems, and live HTML previews from a prompt.',
    category: 'Generate',
    icon: Sparkles,
  },
  {
    route: 'coder',
    title: 'Coding Workspace',
    description:
      'Multi-file editor, file explorer, AI debugging assistant, live sandboxed preview, and one-click ZIP export.',
    category: 'Develop',
    icon: Code2,
  },
  {
    route: 'builder',
    title: 'Visual Builder',
    description:
      'Combine prompt generation with intuitive drag-and-drop section reordering, editing, and instant website publishing.',
    category: 'Design',
    icon: Layers,
  },
  {
    route: 'mobile',
    title: 'Mobile App Builder',
    description:
      'Create React Native and Expo mobile projects with interactive phone preview and full source-code export.',
    category: 'Pro Feature',
    icon: Smartphone,
  },
  {
    route: 'studio',
    title: 'Docs & Presentations',
    description:
      'Draft executive specs, product briefs, articles, and styled presentation decks saved straight to your workspace.',
    category: 'Create',
    icon: Presentation,
  },
];

const AGENTS = [
  { name: 'Web Development Agent', detail: 'Responsive sites, React & TypeScript interfaces', icon: Code2 },
  { name: 'App Development Agent', detail: 'React Native, Expo & mobile architecture', icon: Smartphone },
  { name: 'Design Agent', detail: 'UI systems, tokens, wireframes & slide decks', icon: Layers },
  { name: 'Writing Agent', detail: 'Documents, product specs & crisp copy', icon: FileText },
  { name: 'Research Agent', detail: 'Structured comparisons & deep synthesis', icon: Search },
];

export function LandingPage({ onNavigate, onLaunchPrompt }: LandingPageProps) {
  const { user } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<AttachmentPayload | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentId>('master');
  const [billingYearly, setBillingYearly] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      return;
    }

    const reader = new FileReader();
    if (file.type.startsWith('image/')) {
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64Data = result.includes(',') ? result.split(',')[1] : result;
        setAttachment({
          name: file.name,
          mimeType: file.type,
          base64Data,
        });
      };
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => {
        setAttachment({
          name: file.name,
          mimeType: file.type || 'text/plain',
          textContent: String(reader.result || '').slice(0, 35000),
        });
      };
      reader.readAsText(file);
    }
    event.target.value = '';
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = prompt.trim();
    if (!cleaned) return;
    onLaunchPrompt(cleaned, attachment ?? undefined, selectedAgent);
  };

  return (
    <div className="min-h-screen bg-white text-[#0B1220]">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-40 h-[68px] bg-white/92 backdrop-blur-md border-b border-[#E2E8F2]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-8 h-full flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="cursor-pointer whitespace-nowrap shrink-0"
          >
            <NexoraLogo size={28} />
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#475569]">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('coder')}
              className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coding
            </button>
            <a
              href="#pricing"
              className="hover:text-[#2563EB] transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(user ? 'dashboard' : 'auth')}
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open Dashboard' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Central AI Prompt Box */}
      <section className="relative overflow-hidden border-b border-[#E2E8F2]">
        <div className="absolute inset-0 nexora-grid-bg pointer-events-none" />
        <div
          className="absolute inset-x-0 top-0 h-[420px] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 65% 55% at 50% 0%, rgba(37,99,235,0.11) 0%, rgba(255,255,255,0) 75%)',
          }}
        />

        <div className="relative max-w-[1040px] mx-auto px-5 md:px-8 pt-16 pb-20 md:pt-24 md:pb-24 text-center">
          <p className="text-[13px] font-medium text-[#2563EB] mb-4">
            NEXORA Multi-Agent Creation Platform
          </p>

          <h1 className="font-display text-[clamp(2.6rem,5.4vw,4.5rem)] font-bold leading-[1.06] tracking-[-0.035em] text-[#0B1220] mx-auto max-w-[820px]">
            One Platform. <span className="electric-gradient-text">Endless Possibilities.</span>
          </h1>

          <p className="mt-5 text-[17px] leading-[1.65] text-[#475569] max-w-[600px] mx-auto">
            Create websites, web apps, mobile apps, designs, documents, presentations, and
            production code from one intelligent workspace powered by specialized AI agents.
          </p>

          {/* Large Interactive AI Prompt Box with File Attachment */}
          <form
            onSubmit={handleSubmit}
            className="mt-10 max-w-[780px] mx-auto bg-white border border-[#CBD5E1] focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-[#2563EB]/10 rounded-2xl shadow-[0_14px_40px_-18px_rgba(37,99,235,0.25)] transition-all text-left p-4 md:p-5"
          >
            <textarea
              rows={3}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Describe what you want to build, write, design, or research..."
              aria-label="Enter a prompt for NEXORA"
              className="w-full resize-none bg-transparent text-[15.5px] leading-[1.6] text-[#0B1220] placeholder:text-[#94A3B8] focus:outline-none"
            />

            {attachment && (
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[12px] text-[#1D4ED8]">
                <Paperclip className="w-3.5 h-3.5" />
                <span className="max-w-[240px] truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attached file"
                  className="hover:text-[#0B1220] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-[#EEF2F8] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.txt,.md,.json,.js,.ts,.tsx,.css,.html,.csv,.py"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F2] text-[13px] text-[#334155] hover:bg-[#F6F8FC] hover:text-[#0B1220] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                  <span>Attach File</span>
                </button>

                <select
                  value={selectedAgent}
                  onChange={(event) => setSelectedAgent(event.target.value as AgentId)}
                  aria-label="Choose AI agent"
                  className="h-9 px-3 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] text-[13px] font-medium text-[#0B1220] cursor-pointer"
                >
                  <option value="master">Master AI (Auto-Route)</option>
                  <option value="web">Web Development Agent</option>
                  <option value="app">App Development Agent</option>
                  <option value="design">Design Agent</option>
                  <option value="writing">Writing Agent</option>
                  <option value="research">Research Agent</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={!prompt.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Build with NEXORA</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Suggested Prompts */}
          <div className="mt-6 max-w-[820px] mx-auto flex flex-wrap items-center justify-center gap-2">
            {SUGGESTED_PROMPTS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setPrompt(suggestion)}
                className="px-3.5 py-2 rounded-lg bg-[#F6F8FC] hover:bg-[#EFF6FF] border border-[#E2E8F2] hover:border-[#BFDBFE] text-[12.5px] text-[#334155] hover:text-[#1D4ED8] transition-colors cursor-pointer text-left"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Featured AI Tools */}
      <section className="max-w-[1240px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="max-w-[600px] mb-12">
          <p className="text-[13px] font-medium text-[#2563EB] mb-2">Creation Suite</p>
          <h2 className="font-display text-[clamp(1.85rem,3vw,2.6rem)] font-bold tracking-tight text-[#0B1220]">
            Every tool you need to go from idea to published product.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURED_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                type="button"
                onClick={() => onNavigate(tool.route)}
                className="nexora-card rounded-xl p-7 text-left flex flex-col cursor-pointer group"
              >
                <div className="w-11 h-11 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mb-5">
                  <Icon className="w-5 h-5" strokeWidth={1.9} />
                </div>
                <div className="text-[12px] font-medium text-[#2563EB] mb-1.5">
                  {tool.category}
                </div>
                <h3 className="font-display text-[20px] font-semibold text-[#0B1220] group-hover:text-[#1D4ED8] transition-colors">
                  {tool.title}
                </h3>
                <p className="mt-2.5 text-[14px] leading-[1.65] text-[#475569] flex-1">
                  {tool.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2563EB]">
                  <span>Open workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Specialized Multi-Agent Architecture */}
      <section className="bg-[#F6F8FC] border-y border-[#E2E8F2]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-8 py-20 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-[13px] font-medium text-[#2563EB] mb-2">
                Multi-Agent Orchestration
              </p>
              <h2 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] font-bold tracking-tight text-[#0B1220]">
                One Master AI coordinating five focused specialists.
              </h2>
              <p className="mt-4 text-[15px] leading-[1.68] text-[#475569]">
                Describe your goal naturally. The Master AI Assistant classifies intent and
                delegates directly to the right agent using multi-model routing with automatic
                fallback handling.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="mt-7 inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0B1220] hover:bg-[#1E293B] text-white text-[14px] font-medium transition-colors cursor-pointer"
              >
                <span>Launch Master AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E2E8F2] border-y border-[#E2E8F2] bg-white rounded-xl px-6">
              {AGENTS.map((agent) => {
                const Icon = agent.icon;
                return (
                  <div key={agent.name} className="py-5 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                        {agent.name}
                      </h3>
                      <p className="text-[13.5px] text-[#475569]">{agent.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Free & Pro Pricing Section */}
      <section id="pricing" className="max-w-[1040px] mx-auto px-5 md:px-8 py-20 md:py-24">
        <div className="text-center max-w-[600px] mx-auto mb-10">
          <p className="text-[13px] font-medium text-[#2563EB] mb-2">Plans & Pricing</p>
          <h2 className="font-display text-[clamp(1.85rem,3vw,2.6rem)] font-bold tracking-tight text-[#0B1220]">
            Simple plans built for creators and scaling teams.
          </h2>

          <div className="mt-6 inline-flex items-center p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
            <button
              type="button"
              onClick={() => setBillingYearly(false)}
              className={`px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                !billingYearly ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingYearly(true)}
              className={`px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                billingYearly ? 'bg-white text-[#0B1220] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              Yearly (Save 17%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Free Tier */}
          <div className="rounded-2xl border border-[#E2E8F2] bg-white p-8 flex flex-col">
            <h3 className="font-display text-[22px] font-bold text-[#0B1220]">Free</h3>
            <p className="mt-1 text-[14px] text-[#475569]">For exploring ideas and building prototypes.</p>
            <div className="mt-6 flex items-baseline gap-1.5">
              <span className="font-display text-[40px] font-bold text-[#0B1220] tabular-nums">$0</span>
              <span className="text-[14px] text-[#64748B]">/ month</span>
            </div>

            <ul className="mt-7 space-y-3 text-[14px] text-[#334155] flex-1">
              {[
                'Unlimited AI chat with fair-use safeguards',
                'Limited website and web app creation (up to 3 projects)',
                'Limited design and document generation',
                'Access to core specialized AI agents',
                'Direct website publishing and ZIP export',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onNavigate(user ? 'dashboard' : 'auth')}
              className="mt-8 w-full py-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Start Free
            </button>
          </div>

          {/* Pro Tier */}
          <div className="rounded-2xl border-2 border-[#2563EB] bg-[#F6F8FC] p-8 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[22px] font-bold text-[#0B1220]">Pro</h3>
              <span className="text-[12px] font-semibold text-[#2563EB]">Recommended</span>
            </div>
            <p className="mt-1 text-[14px] text-[#475569]">For founders, developers, and studios shipping faster.</p>
            <div className="mt-6 flex items-baseline gap-1.5">
              <span className="font-display text-[40px] font-bold text-[#0B1220] tabular-nums">
                {billingYearly ? '$190' : '$19'}
              </span>
              <span className="text-[14px] text-[#64748B]">
                / {billingYearly ? 'year' : 'month'}
              </span>
            </div>

            <ul className="mt-7 space-y-3 text-[14px] text-[#334155] flex-1">
              {[
                'Full Mobile App Builder (React Native + Expo export)',
                'Higher website, app, design, and deck creation limits',
                'Priority access to multi-model routing & fallback',
                'Expanded cloud project and file storage capacity',
                'Prepared for Cards, JazzCash, Easypaisa & International',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#2563EB] mt-0.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => onNavigate('billing')}
              className="mt-8 w-full py-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Upgrade to Pro
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#F6F8FC] border-t border-[#E2E8F2]">
        <div className="max-w-[1240px] mx-auto px-5 md:px-8 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <NexoraLogo size={24} />
            <p className="mt-2 text-[13px] text-[#64748B]">
              One Platform. Endless Possibilities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-[13px] text-[#475569]">
            <button type="button" onClick={() => onNavigate('chat')} className="hover:text-[#2563EB] cursor-pointer">
              AI Assistant
            </button>
            <button type="button" onClick={() => onNavigate('studio')} className="hover:text-[#2563EB] cursor-pointer">
              Creation Studio
            </button>
            <button type="button" onClick={() => onNavigate('coder')} className="hover:text-[#2563EB] cursor-pointer">
              Coding Workspace
            </button>
            <button type="button" onClick={() => onNavigate('billing')} className="hover:text-[#2563EB] cursor-pointer">
              Plans & Payments
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
