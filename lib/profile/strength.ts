/**
 * What makes a profile easy to find and worth opening, in one place so the profile page and the
 * dashboard count the same ten things and say the same words.
 */
export type StrengthInput = {
  headline: string | null;
  bio: string | null;
  skills: string[];
  job_title: string | null;
  company: string | null;
  location: string | null;
  industry: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
};

export type StrengthItem = {
  /** The field's name, as the profile list shows it. */
  label: string;
  /** What the person has entered, or null. */
  value: string | null;
  /** The action, as a button or link would say it. */
  add: string;
  /** Why it is worth adding. */
  tip: string;
};

export function profileStrength(p: StrengthInput): StrengthItem[] {
  return [
    { label: "Headline", value: p.headline, add: "Add a headline", tip: "One line under your name, the first thing people read." },
    { label: "About", value: p.bio, add: "Write a few lines about you", tip: "What you do and what you can help with." },
    { label: "Skills", value: p.skills.join(", ") || null, add: "Add your skills", tip: "Search matches skills, so this is how people find you." },
    { label: "Job title", value: p.job_title, add: "Add your job title", tip: "Shown on your card in the directory." },
    { label: "Company", value: p.company, add: "Add your company", tip: "Shown on your card in the directory." },
    { label: "City", value: p.location, add: "Add your city", tip: "Helps people find someone near them." },
    { label: "Industry", value: p.industry, add: "Add your industry", tip: "Tells people which field you work in." },
    { label: "LinkedIn", value: p.linkedin_url, add: "Add your LinkedIn address", tip: "A link to your work history." },
    { label: "GitHub", value: p.github_url, add: "Add your GitHub address", tip: "Lets a job poster see your code." },
    { label: "Portfolio", value: p.portfolio_url, add: "Add a portfolio or personal site", tip: "Lets a job poster see your work." },
  ];
}
