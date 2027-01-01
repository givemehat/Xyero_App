import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Printer,
  Scale,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { ReportPriority } from '../../types';
import { ActionButton } from '../LiquidUI';

export type LegalDoc = 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy';

export interface GrievanceSubmission {
  ticketId: string;
  name: string;
  email: string;
  category: string;
  targetRef: string;
  summary: string;
  priority: ReportPriority;
}

interface LegalScreenProps {
  doc: LegalDoc;
  onNavigate: (path: string) => void;
  backLabel?: string;
  onBack?: () => void;
  onSubmitGrievance?: (submission: GrievanceSubmission) => void;
}

interface LegalSection {
  id: string;
  title: string;
  content: React.ReactNode;
}

interface LegalDocDef {
  id: LegalDoc;
  label: string;
  version: string;
  effectiveDate: string;
  lastUpdated: string;
  jurisdiction: string;
  subtitle: string;
  sections: LegalSection[];
}

const DOC_META: Array<{ id: LegalDoc; label: string; short: string }> = [
  { id: 'privacy', label: 'Privacy Policy', short: 'Data rights & DPDP' },
  { id: 'terms', label: 'Terms of Service', short: 'Eligibility & usage' },
  { id: 'guidelines', label: 'Community Guidelines', short: 'Conduct standards' },
  { id: 'grievance', label: 'Grievance & Redressal', short: 'IT Rules 2026 SLAs' },
  { id: 'ai-policy', label: 'AI & SGI Policy', short: 'Synthetic media & ranking' },
];

export default function LegalScreen({
  doc,
  onNavigate,
  backLabel = 'Back to app',
  onBack,
  onSubmitGrievance,
}: LegalScreenProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  // Interactive Grievance intake state
  const [gName, setGName] = useState('');
  const [gEmail, setGEmail] = useState('');
  const [gCategory, setGCategory] = useState<'Impersonation / Urgent harm' | 'Missing SGI / AI Label' | 'IP / Copyright takedown' | 'Privacy / Data deletion' | 'General conduct report'>('General conduct report');
  const [gRef, setGRef] = useState('');
  const [gSummary, setGSummary] = useState('');
  const [gTicket, setGTicket] = useState<string | null>(null);
  const [gError, setGError] = useState<string | null>(null);

  const docs: Record<LegalDoc, LegalDocDef> = useMemo(
    () => ({
      privacy: {
        id: 'privacy',
        label: 'Privacy Policy',
        version: 'v2.0',
        effectiveDate: '1 January 2027',
        lastUpdated: '1 January 2027',
        jurisdiction: 'India (DPDP Act 2023 & Rules 2025)',
        subtitle:
          'This Privacy Policy explains how XYERO collects, uses, stores, protects, and deletes personal data when you access our web application, APIs, project pages, and collaboration services.',
        sections: [
          {
            id: 'overview',
            title: '1. Data Fiduciary Identity & Scope',
            content: (
              <>
                <p>
                  XYERO (“we”, “us”, “our”) acts as the Data Fiduciary under the Digital Personal
                  Data Protection Act, 2023 and DPDP Rules, 2025 for personal data processed
                  through <span className="font-mono text-ink">xyero.space</span> and associated
                  collaboration services.
                </p>
                <p>
                  This policy applies to registered builders, applicants, visitors viewing public{' '}
                  <span className="font-mono text-ink">#XY-XXXXXX</span> project pages, and
                  individuals submitting grievance or safety notices.
                </p>
              </>
            ),
          },
          {
            id: 'data-collected',
            title: '2. Categories of Personal Data We Collect',
            content: (
              <>
                <p>We follow strict data minimization and collect only what is necessary to operate the platform:</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong className="text-ink">Account &amp; Identity Data:</strong> email address,
                    display name, unique username, optional campus affiliation, and OAuth provider
                    identifier (when signing in with Google).
                  </li>
                  <li>
                    <strong className="text-ink">Builder Profile &amp; Daily Rhythm:</strong> headline,
                    bio, skills, interests, portfolio/GitHub URLs, uploaded avatar, and manual
                    24-hour availability blocks you choose to publish.
                  </li>
                  <li>
                    <strong className="text-ink">User Content &amp; Communications:</strong> projects,
                    uploaded media, embedded video links, comments, hub memberships, collaboration
                    applications, and direct messages.
                  </li>
                  <li>
                    <strong className="text-ink">Safety &amp; Security Telemetry:</strong> session
                    timestamps, rate-limit counters, abuse-prevention logs, consent timestamps, and
                    moderation audit entries.
                  </li>
                </ul>
              </>
            ),
          },
          {
            id: 'consent-matrix',
            title: '3. Purposes & Itemized Consent Matrix',
            content: (
              <>
                <p>
                  All optional consents begin <strong>unchecked by default</strong> during sign-up
                  and onboarding. You can review or withdraw optional consent anytime in{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('/settings/profile')}
                    className="font-medium text-brand hover:underline"
                  >
                    Profile &amp; Privacy Settings
                  </button>
                  .
                </p>
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[480px] text-left text-xs">
                    <thead className="border-b border-line bg-canvas text-ink">
                      <tr>
                        <th className="px-3.5 py-2.5 font-semibold">Processing Purpose</th>
                        <th className="px-3.5 py-2.5 font-semibold">Lawful Basis</th>
                        <th className="px-3.5 py-2.5 font-semibold">Default</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      <tr>
                        <td className="px-3.5 py-2.5 text-ink">Authentication, sessions &amp; OTP delivery</td>
                        <td className="px-3.5 py-2.5">Core service necessity</td>
                        <td className="px-3.5 py-2.5 text-mint">Required</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 text-ink">Fraud, spam &amp; statutory safety compliance</td>
                        <td className="px-3.5 py-2.5">Legal obligation (IT Rules 2026)</td>
                        <td className="px-3.5 py-2.5 text-mint">Required</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 text-ink">Mind Match ranking via skills &amp; Daily Rhythm</td>
                        <td className="px-3.5 py-2.5">Explicit opt-in consent</td>
                        <td className="px-3.5 py-2.5 text-muted">Off</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 text-ink">Personal wellbeing &amp; focus analytics</td>
                        <td className="px-3.5 py-2.5">Explicit opt-in consent</td>
                        <td className="px-3.5 py-2.5 text-muted">Off</td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 text-ink">Email digest &amp; product updates</td>
                        <td className="px-3.5 py-2.5">Explicit opt-in consent</td>
                        <td className="px-3.5 py-2.5 text-muted">Off</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            ),
          },
          {
            id: 'no-sale',
            title: '4. What We Do Not Do With Your Data',
            content: (
              <ul className="list-disc space-y-1.5 pl-5">
                <li>We do <strong className="text-ink">not sell</strong> personal data to advertisers, data brokers, or recruiters.</li>
                <li>We do <strong className="text-ink">not build</strong> cross-site behavioral ad profiles or serve third-party targeted ads.</li>
                <li>We do <strong className="text-ink">not sell or donate</strong> your private direct messages or unpublished drafts to train external foundation models.</li>
              </ul>
            ),
          },
          {
            id: 'subprocessors',
            title: '5. Sharing & Infrastructure Sub-Processors',
            content: (
              <p>
                We share data strictly with vetted infrastructure processors bound by written
                confidentiality and data-processing agreements: cloud database and authentication
                hosting, transactional email delivery (for single-use OTP codes and safety notices),
                edge network/CDN delivery, and object storage for uploaded avatars and project media.
                We may also disclose limited records where legally compelled by a valid court order
                or competent government authority in accordance with applicable law.
              </p>
            ),
          },
          {
            id: 'retention',
            title: '6. Data Retention & Automated Deletion Schedule',
            content: (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="border-b border-line bg-canvas text-ink">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Data Category</th>
                      <th className="px-3.5 py-2.5 font-semibold">Retention Period</th>
                      <th className="px-3.5 py-2.5 font-semibold">Deletion Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Profile, Rhythm &amp; Projects</td>
                      <td className="px-3.5 py-2.5">Until account deletion</td>
                      <td className="px-3.5 py-2.5">Permanent erasure within 30 days</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Direct Messages &amp; Applications</td>
                      <td className="px-3.5 py-2.5">Active account + 30 days</td>
                      <td className="px-3.5 py-2.5">Automated purge job</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">OTP Verification Codes</td>
                      <td className="px-3.5 py-2.5">10 minutes</td>
                      <td className="px-3.5 py-2.5">Automatic expiry &amp; overwrite</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Moderation &amp; Compliance Logs</td>
                      <td className="px-3.5 py-2.5">180 days (statutory minimum)</td>
                      <td className="px-3.5 py-2.5">Encrypted archive then purge</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            id: 'rights',
            title: '7. Your Rights as a Data Principal',
            content: (
              <>
                <p>Under the DPDP Act 2023 and applicable global privacy laws, you have the right to:</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li><strong className="text-ink">Access &amp; Portability:</strong> request a summary and export of your personal data and processing activities.</li>
                  <li><strong className="text-ink">Correction &amp; Updating:</strong> edit inaccurate profile details, links, or visibility settings directly.</li>
                  <li><strong className="text-ink">Erasure:</strong> delete your account and associated personal data (subject to statutory log retention).</li>
                  <li><strong className="text-ink">Withdraw Consent:</strong> revoke optional consent at any time without affecting prior lawful processing.</li>
                  <li><strong className="text-ink">Grievance Redressal &amp; Nomination:</strong> escalate privacy complaints to our Grievance Officer or nominate an authorized representative.</li>
                </ul>
              </>
            ),
          },
          {
            id: 'security',
            title: '8. Security Controls & Breach Notification',
            content: (
              <p>
                We apply encryption in transit (TLS 1.3), row-level access isolation, sanitized user
                input rendering, rate-limited authentication endpoints, and privacy-preserving video
                embeds (<span className="font-mono text-ink">youtube-nocookie.com</span>). If a
                personal data breach occurs that is likely to cause harm, we will notify affected
                users and the Data Protection Board in accordance with statutory timelines.
              </p>
            ),
          },
          {
            id: 'children',
            title: '9. Age Requirement (18+ Only)',
            content: (
              <p>
                XYERO is strictly intended for individuals aged <strong>18 years and older</strong>.
                We do not knowingly collect personal data from minors. If we learn an account belongs
                to a minor, we will terminate the account and erase associated data promptly.
              </p>
            ),
          },
          {
            id: 'contact',
            title: '10. Contact & Policy Updates',
            content: (
              <p>
                Material updates to this Privacy Policy will be announced with at least 14 days
                advance notice inside the application before taking effect. Privacy inquiries may be
                directed to{' '}
                <span className="font-mono text-brand">privacy@xyero.space</span> or escalated via
                our{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/legal/grievance')}
                  className="font-medium text-brand hover:underline"
                >
                  Grievance &amp; Redressal Center
                </button>
                .
              </p>
            ),
          },
        ],
      },
      terms: {
        id: 'terms',
        label: 'Terms of Service',
        version: 'v2.0',
        effectiveDate: '1 January 2027',
        lastUpdated: '1 January 2027',
        jurisdiction: 'Laws of India',
        subtitle:
          'These Terms of Service govern your access to and use of XYERO, including accounts, canonical project pages, hubs, direct messaging, and collaboration tools.',
        sections: [
          {
            id: 'acceptance',
            title: '1. Acceptance & Eligibility',
            content: (
              <p>
                By creating an account or accessing XYERO, you agree to be bound by these Terms, our{' '}
                <button type="button" onClick={() => onNavigate('/legal/privacy')} className="text-brand hover:underline">
                  Privacy Policy
                </button>
                , and our{' '}
                <button type="button" onClick={() => onNavigate('/legal/guidelines')} className="text-brand hover:underline">
                  Community Guidelines
                </button>
                . You represent that you are at least 18 years old and legally able to enter into a
                binding agreement.
              </p>
            ),
          },
          {
            id: 'account-security',
            title: '2. Account Registration & Security',
            content: (
              <p>
                You agree to provide accurate identity information, maintain a single authentic
                builder account, and safeguard access to your OAuth account and email verification
                codes. You are responsible for activity occurring under your account and must notify{' '}
                <span className="font-mono text-brand">security@xyero.space</span> immediately if you
                suspect unauthorized access.
              </p>
            ),
          },
          {
            id: 'user-content',
            title: '3. Ownership & Content License',
            content: (
              <>
                <p>
                  <strong className="text-ink">You retain full ownership</strong> of all projects,
                  code links, uploaded imagery, write-ups, and profile content you publish on XYERO.
                </p>
                <p>
                  By publishing content publicly, you grant XYERO a worldwide, non-exclusive,
                  royalty-free license to host, resize/compress for display, index for Mind Match
                  (when enabled), and display your content on feeds, hubs, and canonical{' '}
                  <span className="font-mono text-ink">/p/:pid</span> project pages. This license
                  terminates when you delete the content or your account, except for statutory backups
                  and audit logs.
                </p>
              </>
            ),
          },
          {
            id: 'acceptable-use',
            title: '4. Acceptable Use & Prohibited Conduct',
            content: (
              <ul className="list-disc space-y-1.5 pl-5">
                <li>No impersonation of real individuals, campuses, organizations, or verified projects.</li>
                <li>No automated scraping, credential stuffing, mass unsolicited messaging, or spam bots.</li>
                <li>No unlawful, defamatory, sexually explicit, hateful, or harassing material.</li>
                <li>No deceptive unlabelled synthetic media (SGI) or fabricated project metrics/proof.</li>
                <li>No uploading malware, phishing links, or unauthorized copyrighted assets.</li>
              </ul>
            ),
          },
          {
            id: 'third-party',
            title: '5. Embedded Media & External Links',
            content: (
              <p>
                Projects may embed third-party YouTube videos (via privacy-enhanced player) or link
                to external repositories, demos, and documentation. XYERO does not endorse or control
                external websites; their own terms and privacy policies govern your interaction with
                them.
              </p>
            ),
          },
          {
            id: 'ip-takedown',
            title: '6. Intellectual Property & Takedown Requests',
            content: (
              <p>
                If you believe content on XYERO infringes your copyright, trademark, or proprietary
                rights, submit a notice including the exact project PID (
                <span className="font-mono text-ink">#XY-XXXXXX</span>), proof of ownership, and
                contact details to <span className="font-mono text-brand">legal@xyero.space</span> or
                via our Grievance Center.
              </p>
            ),
          },
          {
            id: 'enforcement',
            title: '7. Moderation, Suspension & Termination',
            content: (
              <p>
                We reserve the right to hide, label, remove content, or warn, suspend, or permanently
                terminate accounts that violate these Terms or pose safety, legal, or platform
                integrity risks. Enforcement actions are logged with a recorded rationale. You may
                appeal any action within 15 days through the Grievance Redressal channel.
              </p>
            ),
          },
          {
            id: 'disclaimers',
            title: '8. Disclaimers & Limitation of Liability',
            content: (
              <p>
                XYERO is provided on an “as is” and “as available” basis without warranties of
                uninterrupted uptime or specific collaboration outcomes. To the maximum extent
                permitted by law, XYERO shall not be liable for indirect, incidental, special, or
                consequential damages arising from user-to-user collaborations, external links, or
                service interruptions.
              </p>
            ),
          },
          {
            id: 'governing-law',
            title: '9. Governing Law & Dispute Resolution',
            content: (
              <p>
                These Terms are governed by the laws of India. Disputes not resolved informally
                through our Grievance Officer within 30 days shall be subject to the exclusive
                jurisdiction of competent courts in Bengaluru, Karnataka, India.
              </p>
            ),
          },
        ],
      },
      guidelines: {
        id: 'guidelines',
        label: 'Community Guidelines',
        version: 'v2.0',
        effectiveDate: '1 January 2027',
        lastUpdated: '1 January 2027',
        jurisdiction: 'Global Builder Community',
        subtitle:
          'XYERO is a proof-first collaboration network. These guidelines keep discussions constructive, outreach respectful, and project discovery free of noise and deception.',
        sections: [
          {
            id: 'principles',
            title: '1. Core Standards',
            content: (
              <ul className="list-disc space-y-1.5 pl-5">
                <li><strong className="text-ink">Proof over hype:</strong> attach live repos, demos, architecture screenshots, or reproducible benchmarks rather than exaggerated claims.</li>
                <li><strong className="text-ink">Consent-first outreach:</strong> keep collaboration requests concise, relevant to open roles, and stop messaging once declined.</li>
                <li><strong className="text-ink">Honest attribution:</strong> credit teammates, open-source licenses, and upstream datasets accurately.</li>
                <li><strong className="text-ink">Constructive critique:</strong> critique code, architecture, and product ideas — never attack individuals.</li>
              </ul>
            ),
          },
          {
            id: 'sgi-disclosure',
            title: '2. Transparency & AI Disclosure',
            content: (
              <p>
                AI tools are welcome for prototyping and productivity, provided authors clearly
                disclose synthetically generated visuals, voiceovers, or fabricated demo data using
                the SGI label. Presenting synthetic artifacts as authentic human measurements violates
                these guidelines.
              </p>
            ),
          },
          {
            id: 'zero-tolerance',
            title: '3. Zero-Tolerance Violations',
            content: (
              <p>
                Impersonation, doxxing, targeted harassment, financial scams, non-consensual imagery,
                and automated spam trigger immediate content removal and permanent account
                termination without prior warning.
              </p>
            ),
          },
          {
            id: 'enforcement-ladder',
            title: '4. Progressive Enforcement Ladder',
            content: (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[460px] text-left text-xs">
                  <thead className="border-b border-line bg-canvas text-ink">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Tier</th>
                      <th className="px-3.5 py-2.5 font-semibold">Action</th>
                      <th className="px-3.5 py-2.5 font-semibold">Typical Trigger</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr><td className="px-3.5 py-2.5 font-mono text-ink">1</td><td className="px-3.5 py-2.5 text-ink">Warning &amp; guidance</td><td className="px-3.5 py-2.5">First-time minor guideline miss or missing attribution</td></tr>
                    <tr><td className="px-3.5 py-2.5 font-mono text-ink">2</td><td className="px-3.5 py-2.5 text-warning">Hide / Label enforcement</td><td className="px-3.5 py-2.5">Unlabelled SGI cover media or unverified claims</td></tr>
                    <tr><td className="px-3.5 py-2.5 font-mono text-ink">3</td><td className="px-3.5 py-2.5 text-danger">Temporary suspension</td><td className="px-3.5 py-2.5">Repeated unsolicited spam or harassment after warning</td></tr>
                    <tr><td className="px-3.5 py-2.5 font-mono text-ink">4</td><td className="px-3.5 py-2.5 text-danger">Permanent ban</td><td className="px-3.5 py-2.5">Impersonation, scams, legal orders, or severe harm</td></tr>
                  </tbody>
                </table>
              </div>
            ),
          },
        ],
      },
      grievance: {
        id: 'grievance',
        label: 'Grievance & Redressal',
        version: 'v2.0',
        effectiveDate: '1 January 2027',
        lastUpdated: '1 January 2027',
        jurisdiction: 'Information Technology (Intermediary Guidelines) Rules 2021 / 2026',
        subtitle:
          'Official escalation portal, designated officer contact details, statutory response SLAs, and direct grievance intake for users, creators, and legal authorities.',
        sections: [
          {
            id: 'officers',
            title: '1. Designated Officer Contacts',
            content: (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-canvas p-4 text-xs">
                  <p className="font-semibold text-ink">Grievance Officer (Primary)</p>
                  <p className="mt-1 font-mono text-brand">grievance@xyero.space</p>
                  <p className="mt-1.5 text-muted">
                    User safety complaints, moderation appeals, privacy requests &amp; DPDP inquiries.
                    Acknowledgement within 24 hours.
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-canvas p-4 text-xs">
                  <p className="font-semibold text-ink">Nodal Contact / Legal Orders</p>
                  <p className="mt-1 font-mono text-brand">nodal@xyero.space</p>
                  <p className="mt-1.5 text-muted">
                    Authorized law-enforcement notices, court orders, and statutory takedowns.
                    Monitored for 3-hour priority SLA.
                  </p>
                </div>
              </div>
            ),
          },
          {
            id: 'sla-matrix',
            title: '2. Statutory Resolution SLA Matrix',
            content: (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead className="border-b border-line bg-canvas text-ink">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Complaint Category</th>
                      <th className="px-3.5 py-2.5 font-semibold">Acknowledgement</th>
                      <th className="px-3.5 py-2.5 font-semibold">Target Action SLA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Impersonation / Non-consensual imagery</td>
                      <td className="px-3.5 py-2.5 font-mono">Immediate / 24h</td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-danger">2 hours</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Court / Competent Authority legal order</td>
                      <td className="px-3.5 py-2.5 font-mono">Immediate / 24h</td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-warning">3 hours</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Missing SGI / Synthetic Media disclosure</td>
                      <td className="px-3.5 py-2.5 font-mono">24 hours</td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-brand">36 hours</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Standard community / IP conduct report</td>
                      <td className="px-3.5 py-2.5 font-mono">24 hours</td>
                      <td className="px-3.5 py-2.5 font-mono text-ink">7 days</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 text-ink">Formal grievance closure / appeal</td>
                      <td className="px-3.5 py-2.5 font-mono">24 hours</td>
                      <td className="px-3.5 py-2.5 font-mono text-ink">15 days</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            id: 'intake-form',
            title: '3. Submit a Formal Grievance Online',
            content: (
              <div className="rounded-xl border border-line bg-canvas p-4 sm:p-5">
                {gTicket ? (
                  <div className="space-y-2 py-2 text-xs">
                    <div className="flex items-center gap-2 font-display text-sm font-bold text-mint">
                      <CheckCircle2 className="size-4" /> Grievance recorded
                    </div>
                    <p className="text-text-secondary">
                      Ticket reference: <strong className="font-mono text-ink">{gTicket}</strong>. Our
                      Trust &amp; Safety queue has logged this submission for SLA tracking.
                    </p>
                    <button
                      type="button"
                      onClick={() => setGTicket(null)}
                      className="pt-1 font-semibold text-brand hover:underline"
                    >
                      Submit another grievance
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleGrievanceSubmit} className="space-y-3 text-xs">
                    {gError && (
                      <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-danger">
                        {gError}
                      </p>
                    )}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-medium text-ink">Full name</span>
                        <input
                          type="text"
                          value={gName}
                          onChange={(e) => setGName(e.target.value)}
                          placeholder="Your name"
                          className="h-9 w-full rounded-lg border border-line bg-panel px-3 text-ink focus:border-brand focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="font-medium text-ink">Reply email</span>
                        <input
                          type="email"
                          value={gEmail}
                          onChange={(e) => setGEmail(e.target.value)}
                          placeholder="you@domain.com"
                          className="h-9 w-full rounded-lg border border-line bg-panel px-3 text-ink focus:border-brand focus:outline-none"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="font-medium text-ink">Category</span>
                        <select
                          value={gCategory}
                          onChange={(e) => setGCategory(e.target.value as typeof gCategory)}
                          className="h-9 w-full rounded-lg border border-line bg-panel px-2.5 text-ink focus:border-brand focus:outline-none"
                        >
                          <option value="Impersonation / Urgent harm">Impersonation / Urgent harm (2h SLA)</option>
                          <option value="Missing SGI / AI Label">Missing SGI / AI Label (36h SLA)</option>
                          <option value="IP / Copyright takedown">IP / Copyright takedown</option>
                          <option value="Privacy / Data deletion">Privacy / Data deletion</option>
                          <option value="General conduct report">General conduct report (7d SLA)</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="font-medium text-ink">Project PID or Case ID (optional)</span>
                        <input
                          type="text"
                          value={gRef}
                          onChange={(e) => setGRef(e.target.value)}
                          placeholder="#XY-482910 or mod-101"
                          className="h-9 w-full rounded-lg border border-line bg-panel px-3 font-mono text-ink focus:border-brand focus:outline-none"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="font-medium text-ink">Detailed description &amp; evidence links</span>
                      <textarea
                        rows={3}
                        value={gSummary}
                        onChange={(e) => setGSummary(e.target.value)}
                        placeholder="Describe the issue, date observed, and requested resolution…"
                        className="w-full rounded-lg border border-line bg-panel p-2.5 text-ink focus:border-brand focus:outline-none"
                      />
                    </label>
                    <ActionButton type="submit" variant="primary" size="sm">
                      <Send className="size-3.5" />
                      <span>Submit grievance</span>
                    </ActionButton>
                  </form>
                )}
              </div>
            ),
          },
          {
            id: 'appeals',
            title: '4. Appeals & External Escalation',
            content: (
              <p>
                If you disagree with a decision issued by our Grievance Officer, you may file an
                appeal within 30 days through the statutory Grievance Appellate Committee (GAC)
                portal constituted under Rule 3A of the IT (Intermediary Guidelines) Rules.
                Reference your <span className="font-mono text-ink">GRV-XXXXXX</span> ticket ID in
                all correspondence.
              </p>
            ),
          },
        ],
      },
      'ai-policy': {
        id: 'ai-policy',
        label: 'AI & SGI Policy',
        version: 'v2.0',
        effectiveDate: '1 January 2027',
        lastUpdated: '1 January 2027',
        jurisdiction: 'Global · IT Rules 2026 SGI Disclosure Framework',
        subtitle:
          'How XYERO governs synthetically generated information (SGI), explains Mind Match ranking transparency, protects builder IP from unauthorized model training, and maintains human oversight.',
        sections: [
          {
            id: 'definitions',
            title: '1. Scope & Definitions',
            content: (
              <ul className="list-disc space-y-1.5 pl-5">
                <li><strong className="text-ink">AI-Assisted Work:</strong> spelling checks, code autocomplete, or refactoring where human authorship and verified runtime proof remain primary.</li>
                <li><strong className="text-ink">Synthetically Generated Information (SGI):</strong> photorealistic imagery, audio, video, or simulated demo artifacts created or materially altered by generative AI models.</li>
              </ul>
            ),
          },
          {
            id: 'labelling',
            title: '2. Mandatory SGI Labelling & Provenance',
            content: (
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-4 text-xs">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mint" />
                  <p className="text-text-secondary">
                    Whenever you publish project cover media, product demos, or audio containing
                    SGI, you must clearly disclose it inside the post description or SGI label.
                    Missing SGI disclosures are reviewed within a <strong>36-hour SLA</strong>.
                  </p>
                </div>
                <p>
                  We do not allow removal or spoofing of C2PA provenance metadata or watermarks from
                  uploaded media.
                </p>
              </div>
            ),
          },
          {
            id: 'prohibited-ai',
            title: '3. Prohibited Synthetic Content',
            content: (
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Deepfake impersonation of real students, founders, faculty, or public figures.</li>
                <li>Non-consensual synthetic intimate imagery (subject to immediate 2-hour takedown SLA).</li>
                <li>Fabricated benchmarks, fake GitHub commit screenshots, or deceptive synthetic proof badges.</li>
              </ul>
            ),
          },
          {
            id: 'ranking-transparency',
            title: '4. Mind Match Algorithmic Transparency',
            content: (
              <p>
                Mind Match scores are deterministic, user-configurable, and fully explainable across
                explicit dimensions: skills overlap, domain alignment, verified proof, shared
                interests, Daily Rhythm schedule overlap, and collaboration mode. We do not deploy
                hidden engagement traps, shadow-banning penalties, or opaque sentiment ranking.
              </p>
            ),
          },
          {
            id: 'training-commitment',
            title: '5. AI Training & Data Ownership Commitment',
            content: (
              <p>
                Your private direct messages, unpublished drafts, and personal contact information
                are <strong>never sold or used to train third-party generative AI models</strong>.
                Any future optional AI-assisted matching feature requires explicit opt-in consent
                that starts disabled by default.
              </p>
            ),
          },
          {
            id: 'oversight',
            title: '6. Human Oversight & Appeals',
            content: (
              <p>
                Automated filters may triage obvious spam links or rate-limit abuse, but permanent
                account bans, SGI enforcement disputes, and formal grievances are reviewed by human
                moderators with recorded rationale and full appeal rights via{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/legal/grievance')}
                  className="font-medium text-brand hover:underline"
                >
                  Grievance &amp; Redressal
                </button>
                .
              </p>
            ),
          },
        ],
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onNavigate, gName, gEmail, gCategory, gRef, gSummary, gTicket, gError]
  );

  const activeDoc = docs[doc];

  function handleGrievanceSubmit(e: FormEvent) {
    e.preventDefault();
    setGError(null);
    if (!gName.trim() || !gEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gEmail.trim())) {
      setGError('Enter your name and a valid reply email address.');
      return;
    }
    if (gSummary.trim().length < 15) {
      setGError('Please provide at least 15 characters describing your grievance.');
      return;
    }
    const ticketId = `GRV-${Date.now().toString().slice(-6)}`;
    const priority: ReportPriority =
      gCategory === 'Impersonation / Urgent harm'
        ? 'nudity_impersonation'
        : gCategory === 'Missing SGI / AI Label'
        ? 'sgi_takedown'
        : gCategory === 'IP / Copyright takedown'
        ? 'legal_order'
        : 'standard';

    onSubmitGrievance?.({
      ticketId,
      name: gName.trim(),
      email: gEmail.trim(),
      category: gCategory,
      targetRef: gRef.trim(),
      summary: gSummary.trim(),
      priority,
    });
    setGTicket(ticketId);
    setGSummary('');
    setGRef('');
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] space-y-6 pb-16">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (onBack ? onBack() : onNavigate('/'))}
          className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          {backLabel}
        </button>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            {copiedLink ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5" />}
            {copiedLink ? 'Link copied' : 'Copy link'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 text-xs font-medium text-muted transition-colors hover:text-ink"
          >
            <Printer className="size-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Institutional Header */}
      <header className="space-y-3 border-b border-line pb-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-brand">
            <Scale className="size-3.5" /> XYERO Legal &amp; Trust Center
          </span>
          <span aria-hidden="true">·</span>
          <span>{activeDoc.version}</span>
          <span aria-hidden="true">·</span>
          <span>Effective {activeDoc.effectiveDate}</span>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {activeDoc.label}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-text-secondary">
          {activeDoc.subtitle}
        </p>
        <p className="text-xs text-muted">
          Last updated: {activeDoc.lastUpdated} · Governing framework: {activeDoc.jurisdiction}
        </p>
      </header>

      {/* 3-Column Official Reading Layout: Policy Nav | Reading Column | On-this-page TOC */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[224px_minmax(0,1fr)] xl:grid-cols-[224px_minmax(0,1fr)_210px]">
        {/* Left Policy Directory */}
        <nav aria-label="Legal documents" className="flex flex-row gap-1 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:flex-col lg:self-start print:hidden">
          {DOC_META.map((item) => {
            const active = doc === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(`/legal/${item.id}`)}
                className={`shrink-0 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'bg-action/12 text-brand'
                    : 'text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                <span className={`block text-xs ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
                <span className="mt-0.5 hidden text-[11px] opacity-75 lg:block">
                  {item.short}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Primary Legal Document Body */}
        <article className="space-y-8 rounded-2xl border border-line bg-panel p-6 sm:p-8 text-sm leading-relaxed text-text-secondary">
          {activeDoc.sections.map((section) => (
            <section
              key={section.id}
              id={`legal-${section.id}`}
              className="scroll-mt-24 space-y-3 border-b border-line/70 pb-7 last:border-b-0 last:pb-0"
            >
              <h2 className="font-display text-base font-bold tracking-tight text-ink sm:text-[17px]">
                {section.title}
              </h2>
              <div className="space-y-3">{section.content}</div>
            </section>
          ))}

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="size-3.5 text-brand" />
              Legal inquiries: <span className="font-mono text-ink">legal@xyero.space</span>
            </span>
            <span>XYERO · All rights reserved</span>
          </footer>
        </article>

        {/* Right Sticky Table of Contents */}
        <aside aria-label="On this page" className="hidden xl:block print:hidden">
          <div className="sticky top-24 space-y-2.5 border-l border-line pl-4">
            <p className="text-[11px] font-semibold text-ink">On this page</p>
            <ul className="space-y-1.5 text-xs text-muted">
              {activeDoc.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#legal-${section.id}`}
                    className="block leading-snug transition-colors hover:text-brand"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
