import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { DIVISIONS, GLOBAL_OFFICES, PRODUCTS } from '../data/catalog';
import { getStoredInquiries, submitInquiry } from '../services/inquiryService';
import type { DivisionId, InquiryPayload, InquiryRecord } from '../types/nexora';

interface ContactPageProps {
  initialDivision?: DivisionId;
  initialProductId?: string;
}

const INQUIRY_TYPES: InquiryPayload['inquiryType'][] = [
  'Enterprise Briefing',
  'Product Evaluation',
  'Strategic Partnership',
  'Press & Research',
];

export function ContactPage({ initialDivision, initialProductId }: ContactPageProps) {
  const preselectedProduct = PRODUCTS.find((item) => item.id === initialProductId);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [division, setDivision] = useState<DivisionId | 'general'>(
    preselectedProduct?.division ?? initialDivision ?? 'general'
  );
  const [productId, setProductId] = useState(preselectedProduct?.id ?? '');
  const [inquiryType, setInquiryType] = useState<InquiryPayload['inquiryType']>(
    preselectedProduct ? 'Product Evaluation' : 'Enterprise Briefing'
  );
  const [message, setMessage] = useState(
    preselectedProduct
      ? `We would like to schedule a technical evaluation of ${preselectedProduct.name} for our team.`
      : ''
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [latestConfirmation, setLatestConfirmation] = useState<InquiryRecord | null>(null);
  const [history, setHistory] = useState<InquiryRecord[]>(() => getStoredInquiries());

  useEffect(() => {
    const matched = PRODUCTS.find((item) => item.id === initialProductId);
    if (matched) {
      setDivision(matched.division);
      setProductId(matched.id);
      setInquiryType('Product Evaluation');
      setMessage((prev) =>
        prev.trim()
          ? prev
          : `We would like to schedule a technical evaluation of ${matched.name} for our team.`
      );
    } else if (initialDivision) {
      setDivision(initialDivision);
    }
  }, [initialDivision, initialProductId]);

  const filteredProducts =
    division === 'general' ? PRODUCTS : PRODUCTS.filter((item) => item.division === division);

  const validate = () => {
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (company.trim().length < 2) next.company = 'Please enter your organization or studio.';
    if (message.trim().length < 15) {
      next.message = 'Please share a brief note (at least 15 characters) about your objective.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const selectedProduct = PRODUCTS.find((item) => item.id === productId);
      const result = await submitInquiry({
        fullName: fullName.trim(),
        email: email.trim(),
        company: company.trim(),
        role: role.trim(),
        division,
        productId: selectedProduct?.id,
        productName: selectedProduct?.name,
        inquiryType,
        message: message.trim(),
      });

      setLatestConfirmation(result.data);
      setHistory(getStoredInquiries());
      setFullName('');
      setEmail('');
      setCompany('');
      setRole('');
      setMessage('');
      setErrors({});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-view-in max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20">
      <div className="max-w-[680px] pb-10 border-b border-[rgba(212,216,224,0.1)]">
        <p className="text-[13px] text-[#9196A1] mb-3">Contact</p>
        <h1 className="font-display text-[clamp(2.1rem,3.6vw,3.15rem)] font-semibold leading-[1.08] tracking-tight text-[#F4F5F7]">
          Start a conversation with our team.
        </h1>
        <p className="mt-4 text-[15px] leading-[1.68] text-[#9196A1]">
          Connect with regional engineers, product architects, and executive advisors across Zurich,
          London, San Francisco, Tokyo, and Singapore.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Form Column */}
        <div className="lg:col-span-7">
          {latestConfirmation && (
            <div className="mb-8 p-6 rounded-lg bg-[#15171C] border border-[rgba(212,216,224,0.24)]">
              <div className="flex items-start gap-3">
                <Check className="w-5 h-5 text-[#F4F5F7] mt-0.5 shrink-0" />
                <div>
                  <h2 className="font-display text-[19px] font-semibold text-[#F4F5F7]">
                    Inquiry received
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-[1.6] text-[#B8BDC7]">
                    Thank you, {latestConfirmation.fullName}. Your request has been logged under
                    reference{' '}
                    <span className="font-mono text-[#F4F5F7] tabular-nums">
                      {latestConfirmation.referenceCode}
                    </span>
                    . A regional specialist responds within one business day.
                  </p>
                </div>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-6 md:p-8 rounded-lg bg-[#111216] border border-[rgba(212,216,224,0.12)] space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-name" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Full name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: '' }));
                  }}
                  placeholder="Alex Mercer"
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0]"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-[12px] text-[#D4D8E0]">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Work email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  placeholder="name@company.com"
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0]"
                />
                {errors.email && (
                  <p className="mt-1.5 text-[12px] text-[#D4D8E0]">{errors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-company" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Organization
                </label>
                <input
                  id="contact-company"
                  type="text"
                  value={company}
                  onChange={(event) => {
                    setCompany(event.target.value);
                    if (errors.company) setErrors((prev) => ({ ...prev, company: '' }));
                  }}
                  placeholder="Company or institution"
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0]"
                />
                {errors.company && (
                  <p className="mt-1.5 text-[12px] text-[#D4D8E0]">{errors.company}</p>
                )}
              </div>

              <div>
                <label htmlFor="contact-role" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Role (optional)
                </label>
                <input
                  id="contact-role"
                  type="text"
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  placeholder="VP of Engineering, Director..."
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-division" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Division
                </label>
                <select
                  id="contact-division"
                  value={division}
                  onChange={(event) => {
                    const nextDiv = event.target.value as DivisionId | 'general';
                    setDivision(nextDiv);
                    setProductId('');
                  }}
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] focus:border-[#D4D8E0] cursor-pointer"
                >
                  <option value="general" className="bg-[#0C0D10]">
                    General Inquiry
                  </option>
                  {DIVISIONS.map((item) => (
                    <option key={item.id} value={item.id} className="bg-[#0C0D10]">
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="contact-product" className="block text-[13px] text-[#D4D8E0] mb-2">
                  Platform (optional)
                </label>
                <select
                  id="contact-product"
                  value={productId}
                  onChange={(event) => setProductId(event.target.value)}
                  className="w-full h-11 px-3.5 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] focus:border-[#D4D8E0] cursor-pointer"
                >
                  <option value="" className="bg-[#0C0D10]">
                    Select a platform
                  </option>
                  {filteredProducts.map((item) => (
                    <option key={item.id} value={item.id} className="bg-[#0C0D10]">
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-[13px] text-[#D4D8E0] mb-2">Inquiry type</span>
              <div className="flex flex-wrap gap-2">
                {INQUIRY_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setInquiryType(type)}
                    className={`px-3.5 py-2 rounded-md text-[13px] border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      inquiryType === type
                        ? 'bg-[#F4F5F7] text-[#08080A] border-[#F4F5F7] font-medium'
                        : 'bg-[#0C0D10] text-[#9196A1] border-[rgba(212,216,224,0.14)] hover:text-[#F4F5F7]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-[13px] text-[#D4D8E0] mb-2">
                Project scope & objectives
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
                }}
                placeholder="Share your deployment timeline, regional requirements, or technical questions..."
                className="w-full px-3.5 py-3 rounded-md bg-[#0C0D10] border border-[rgba(212,216,224,0.16)] text-[14px] text-[#F4F5F7] placeholder:text-[#6D727C] focus:border-[#D4D8E0] resize-y"
              />
              {errors.message && (
                <p className="mt-1.5 text-[12px] text-[#D4D8E0]">{errors.message}</p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <p className="text-[12px] text-[#6D727C]">
                Inquiries are stored locally until a backend endpoint is connected.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#F4F5F7] text-[#08080A] text-[14px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Submitting...' : 'Submit Inquiry'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {history.length > 0 && (
            <div className="mt-10">
              <h2 className="font-display text-[17px] font-semibold text-[#F4F5F7] mb-4">
                Your Recent Inquiries
              </h2>
              <div className="divide-y divide-[rgba(212,216,224,0.1)] border-y border-[rgba(212,216,224,0.1)]">
                {history.slice(0, 4).map((item) => (
                  <div key={item.id} className="py-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-[#F4F5F7]">
                        {item.productName ? `${item.productName} · ` : ''}
                        {item.inquiryType}
                      </div>
                      <div className="text-[12px] text-[#9196A1] mt-0.5 truncate">
                        {item.company} — {item.email}
                      </div>
                    </div>
                    <div className="text-[12px] font-mono text-[#B8BDC7] tabular-nums shrink-0">
                      {item.referenceCode} · {item.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Regional Offices Column */}
        <div className="lg:col-span-5 space-y-5">
          <h2 className="font-display text-[20px] font-semibold text-[#F4F5F7]">
            Global Offices
          </h2>
          <div className="divide-y divide-[rgba(212,216,224,0.1)] border-y border-[rgba(212,216,224,0.1)]">
            {GLOBAL_OFFICES.map((office) => (
              <div key={office.id} className="py-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-[17px] font-semibold text-[#F4F5F7]">
                    {office.city}, {office.country}
                  </h3>
                  <span className="text-[12px] text-[#6D727C]">{office.region}</span>
                </div>
                <p className="mt-1 text-[13px] text-[#B8BDC7]">{office.role}</p>
                <p className="mt-1.5 text-[13px] text-[#9196A1]">{office.address}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                  <a
                    href={`mailto:${office.email}`}
                    className="text-[#D4D8E0] hover:text-[#F4F5F7] transition-colors"
                  >
                    {office.email}
                  </a>
                  <span className="text-[#6D727C] font-mono text-[12px] tabular-nums">
                    {office.phone}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
