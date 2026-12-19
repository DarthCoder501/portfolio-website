import { defineAwards, defineRoles } from './schema'

/** Source order is preserved: ACM precedes GDG (shared May 2026 start), followed by Guardian Life and upcoming 2027 internships across all seven BOUNTY_LADDER rungs (30M through 3B). */
export function roles() {
  return defineRoles([
  { id: 'sju-swe', employer: 'St. John’s', role: 'Software Engineering Intern', dates: 'Dec 2024–May 2026', epithet: 'The Scholar’s Shipwright', bounty: '30M',
    highlights: ['Full-stack LMS with a RAG teaching assistant for 400+ users, answering in under 12 seconds.', 'Idempotent DynamoDB transactions and 80% Vitest coverage.'] },
  { id: 'sju-ml', employer: 'St. John’s', role: 'Machine Learning Researcher', dates: 'Jun–Aug 2025', epithet: 'The Doctor of Data', bounty: '100M',
    highlights: ['BioClinicalBERT for pulmonary embolism detection. AUC-ROC rose from 0.91 to 0.98 and F1 from 68% to 94%.', 'One-month readmission recall rose from 28% to 44%.'] },
  { id: 'acm', employer: 'ACM', role: 'Treasurer', dates: 'May 2026', epithet: 'The Quartermaster', bounty: '300M',
    highlights: ['Sponsorships grew the annual budget 60% and funded 20+ events.', '10+ workshops and a 15% increase in repeat attendance.'] },
  { id: 'gdg', employer: 'GDG', role: 'President', dates: 'May 2026', epithet: 'The Chapter Captain', bounty: '400M',
    highlights: ['Secured official GDG North America chapter status and ran weekly Gemini API, Google Cloud and Vertex AI workshops.'] },
  { id: 'guardian', employer: 'Guardian Life', role: 'AI/ML Engineering Intern', dates: 'May–Aug 2026', epithet: 'The Risk Classifier', bounty: '500M',
    highlights: ['Improved F1 by 10% on a production XGBOrdinal model across 4,000+ annual underwriting cases.', 'Architected a technology governance platform with a four-person intern team. It streamlined five manual review workflows and saved about 150 engineering hours a year.'] },
  { id: 'ms-transverse', employer: 'MS Transverse', role: 'Incoming Data Engineering Intern', dates: 'Jan. 2027 – May. 2027 · New York, NY', epithet: 'The Pipeline Navigator', bounty: '1.5B',
    highlights: ['Incoming Data Engineering Intern in New York, NY for Spring 2027.', 'Joining the data engineering team to build reliable analytics pipelines and data infrastructure.'] },
  { id: 'capital-one', employer: 'Capital One', role: 'Incoming Software Engineering Intern', dates: 'Jun. 2027 – Aug. 2027 · Richmond, VA', epithet: 'The Grand Architect', bounty: '3B',
    highlights: ['Incoming Software Engineering Intern in Richmond, VA for Summer 2027.', 'Joining the software engineering organization to design and ship production systems at scale.'] },
])
}
export const ROLES = roles()

export function awards() {
  return defineAwards([
  { id: 'fbla-nationals', title: 'FBLA Nationals', distinction: '3rd of 30+ teams in the Technology and CS Case Competition', date: 'June 2026' },
  { id: 'fbla-state', title: 'FBLA State', distinction: '2nd', date: 'March 2026' },
  { id: 'databricks', title: 'Queens College Databricks Hackathon', distinction: 'First place for “The 311 Blind Spot”' },
  { id: 'githire', title: 'GitHire', distinction: '3rd in the Headstarter AI track and Fan Favorite at St. John’s Hacks', date: 'February 2026' },
])
}
export const AWARDS = awards()

export function crews() {
  return Object.freeze(['ColorStack', 'SHPE', 'ALPFA', 'HSF', 'MLT', 'FBLA'])
}
export const CREWS = crews()
