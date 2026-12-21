export type GlassStyle = 'Clear' | 'Balanced' | 'Frosted' | 'Solid';
export type ThemeMode = 'dark' | 'light';
export type Destination = 'Home' | 'Explore' | 'Inbox' | 'Profile' | 'Mind Match' | 'Saved';
export type Visibility = 'Public' | 'Campus Only' | 'Connections' | 'Private';
export type DomainTopic =
  | 'AI/ML'
  | 'Web Dev'
  | 'Cybersecurity'
  | 'Hackathons'
  | 'Esports'
  | 'Sports'
  | 'Research'
  | 'Design';

export type AvailabilityStatus = 'Available' | 'Preferably Available' | 'Busy';
export type MatchTarget = 'People' | 'Teams' | 'Hubs';
export type BadgeTier = 'bronze' | 'silver' | 'gold' | 'diamond';
export type ApplicationStatus = 'New Applications' | 'Shortlisted' | 'Accepted' | 'Declined';

export interface DailyRhythmBlock {
  id: string;
  role: string;
  title: string;
  description: string;
  startHour: number; // 0-23
  endHour: number; // 1-24
  accent: 'brand' | 'mint' | 'warning' | 'rose';
  tags: string[];
  visibility: Visibility;
}

export interface ProofBadge {
  id: string;
  code: string;
  name: string;
  description: string;
  tier: BadgeTier;
  emblem: 'rocket' | 'shield' | 'trophy' | 'code' | 'users' | 'flame';
  unlockedAt: string; // ISO date UTC
  proofRef: string; // e.g., #XY-482910 or PR URL
  proofLabel: string;
  progress: number; // 0-100 toward next tier
  nextTierLabel: string;
  rarityPercentile: number; // e.g., top 4%
  pinned: boolean;
}

export interface Person {
  id: string;
  name: string;
  username: string;
  role: string;
  campus: string;
  education: string;
  domain: DomainTopic;
  bio: string;
  photo: string;
  verified: boolean;
  skills: string[];
  interests: string[];
  mode: 'Remote' | 'Hybrid' | 'Campus';
  timezone: string;
  hoursPerWeek: number;
  availabilityWindow: string;
  activeHours: [number, number]; // local 24h window for overlap ring
  overlapScore: number; // precomputed or dynamically computed overlap 0-100
  evidence: string;
  proofLinks: { github?: string; portfolio?: string };
  genderIdentity: 'Woman' | 'Man' | 'Non-binary' | 'Prefer not to say';
  rhythm?: DailyRhythmBlock[];
  level: number;
  impactScore: number;
  responseRate: number; // 0-1
  shippedCount: number;
}

export interface ProjectRoleSlot {
  name: string;
  capacity: number;
  filled: number;
}

export interface Post {
  id: string;
  projectPid: string; // e.g., #XY-482910
  author: Person;
  category: 'Looking for Teammate' | 'Project Showcase' | 'Update' | 'Event';
  topic: DomainTopic;
  title: string;
  description: string;
  tags: string[];
  status: 'Recruiting' | 'Open' | 'In Progress' | 'Team Filled';
  mode: 'Remote' | 'Hybrid' | 'Campus';
  commitment: string;
  dueDays?: number;
  coverImage?: string;
  coverTitle?: string;
  coverSubtitle?: string;
  hasDemoClip?: boolean;
  demoClipDuration?: string;
  isSgiLabelled?: boolean;
  roles: ProjectRoleSlot[];
  objectives?: string[];
  links?: { label: string; url: string }[];
  likes: number;
  commentCount: number;
  timeAgo: string;
  createdAt: number;
}

export interface Requirement {
  id: string;
  type: 'Skill' | 'Domain' | 'Mode' | 'Education' | 'Availability';
  value: string;
  must: boolean;
}

export interface MatchBreakdown {
  skills: number; // /40
  domain: number; // /15
  proof: number; // /15
  interests: number; // /15
  availability: number; // /10
  mode: number; // /5
}

export interface RankedCandidate {
  person: Person;
  score: number; // 0-100
  breakdown: MatchBreakdown;
  matchedSkills: string[];
  missingPreferred: string[];
  overlapHours: number;
  reasons: string[];
  excludedBy?: string;
}

export interface CampusHub {
  id: string;
  name: string;
  tagline: string;
  domain: DomainTopic;
  anchor: boolean;
  members: number;
  activeRequests: number;
  eventsThisMonth: number;
  campusScope: 'Local' | 'Global';
  highlight: string;
}

export interface CampusEvent {
  id: string;
  title: string;
  kind: 'Hackathon' | 'Competition' | 'Meetup' | 'Tournament';
  dateLabel: string;
  mode: 'Campus' | 'Hybrid' | 'Remote';
  prizeOrNote: string;
  domain: DomainTopic;
  teamsForming: number;
  campusScope: 'Local' | 'Global';
  relatedProjectPid?: string;
}

export interface Message {
  id: string;
  text: string;
  attachment?: string;
  mine: boolean;
  stamp: number;
}

export interface Thread {
  person: Person;
  status: 'connected' | 'incoming' | 'pending' | 'blocked' | 'requestable';
  resumeStatus?: 'connected' | 'incoming' | 'pending' | 'requestable';
  unread: boolean;
  projectPid?: string;
  projectTitle?: string;
  messages: Message[];
}

export interface CollabInvite {
  id: string;
  person: Person;
  projectPid: string;
  projectTitle: string;
  role: string;
  message: string;
  status: 'Pending' | 'Accepted' | 'Declined';
  direction: 'incoming' | 'outgoing';
  stamp: number;
}

export interface ProjectApplication {
  id: string;
  projectId: string;
  projectPid: string;
  projectTitle: string;
  applicant: Person;
  role: string;
  message: string;
  status: ApplicationStatus;
  direction: 'incoming' | 'outgoing';
  stamp: number;
}

export interface Notice {
  id: string;
  title: string;
  text: string;
  category: 'Connections' | 'Applications' | 'Projects' | 'Wellbeing';
  unread: boolean;
  stamp: number;
  target: 'inbox' | 'project' | 'applications' | 'profile';
  refId?: string;
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  count: number;
  label: string;
}

export interface FunnelMetrics {
  viewed: number;
  outreach: number;
  responses: number;
  confirmedCollabs: number;
  shippedProjects: number;
}

export interface CohortMember {
  id: string;
  name: string;
  photo: string;
  role: string;
  hub: string;
  weeklyImpact: number;
  shipped: number;
  verified: boolean;
  isViewer?: boolean;
}

export interface UserPreferences {
  theme: ThemeMode;
  glassStyle: GlassStyle;
  compactDock: boolean;
  reducedTransparency: boolean;
  dailyLimitHours: number; // 2-8
  aiConsentGranted: boolean;
  campusScope: 'Local' | 'Global';
}

export interface WellbeingState {
  buildingMinutes: number;
  scrollingMinutes: number;
  totalHours: number;
  limitHours: number;
  level: 'healthy' | 'gentle' | 'break' | 'limit';
  headline: string;
  detail: string;
}

export interface ProfileState {
  name: string;
  username: string;
  role: string;
  campus: string;
  location: string;
  locationVisibility: Visibility;
  bio: string;
  education: string;
  experience: string;
  skills: string[];
  interests: string[];
  intentions: string[];
  github: string;
  portfolio: string;
  rhythm: DailyRhythmBlock[];
  availabilityWindow: [number, number];
  acceptingRequests: boolean;
  timezone: string;
}

export type CommentSort = 'Top' | 'Newest' | 'In-Network';

export type CommentReportReason =
  | 'Spam / Generic AI Slop'
  | 'Harassment'
  | 'Impersonation'
  | 'Misinformation'
  | 'Other';

export interface CommentNode {
  id: string;
  postId: string;
  parentId: string | null; // null = Depth 0 root comment; string = reply parent ID
  author: Person;
  text: string;
  createdAt: number; // Unix ms timestamp
  editedAt?: number;
  likes: number;
  likedByMe?: boolean;
  pinned?: boolean;
  hidden?: boolean;
  deleted?: boolean; // true for soft-deleted parents preserving reply threads
  reactions?: Record<string, number>;
  myReactions?: string[];
  replyToHandle?: string; // preserved when Depth 2+ flattens visually to Depth 1
  replyToId?: string;
  pending?: boolean; // true while React 19 useOptimistic insert is in flight
}

export interface NormalizedCommentsState {
  byId: Record<string, CommentNode>;
  idsByPost: Record<string, string[]>;
}

