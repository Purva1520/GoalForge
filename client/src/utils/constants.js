import {
  BookOpen,
  Briefcase,
  Dumbbell,
  GraduationCap,
  Hammer,
  Layers,
  Sparkles,
  Timer,
} from 'lucide-react';

export const CATEGORIES = [
  { value: 'learning', label: 'Learning', icon: Sparkles },
  { value: 'career', label: 'Career', icon: Briefcase },
  { value: 'project', label: 'Project', icon: Hammer },
  { value: 'exam', label: 'Exam', icon: GraduationCap },
  { value: 'reading', label: 'Reading', icon: BookOpen },
  { value: 'health', label: 'Health & fitness', icon: Dumbbell },
  { value: 'productivity', label: 'Productivity', icon: Timer },
  { value: 'other', label: 'Other', icon: Layers },
];

export const categoryMeta = (value) =>
  CATEGORIES.find((c) => c.value === value) ?? CATEGORIES.at(-1);

export const EXPERIENCE = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
];

export const PRIORITY = {
  high: { label: 'High', className: 'text-danger', dot: 'bg-danger' },
  medium: { label: 'Medium', className: 'text-warning', dot: 'bg-warning' },
  low: { label: 'Low', className: 'text-subtle', dot: 'bg-subtle' },
};

export const STATUS = {
  pending: { label: 'Pending' },
  in_progress: { label: 'In progress' },
  completed: { label: 'Completed' },
};

/** Quick-start templates only prefill the form; the roadmap is still personalised. */
export const TEMPLATES = [
  {
    id: 'skill',
    label: 'Learn a new skill',
    icon: Sparkles,
    values: {
      title: 'Learn Java data structures and algorithms in 60 days',
      description:
        'Go from basics to solving medium-level problems confidently: arrays, linked lists, trees, graphs and dynamic programming.',
      category: 'learning',
      days: 60,
      dailyAvailableMinutes: 120,
      experienceLevel: 'beginner',
      constraints: 'Weekdays only after work; prefer practice over long videos.',
    },
  },
  {
    id: 'interview',
    label: 'Interview preparation',
    icon: Briefcase,
    values: {
      title: 'Prepare for software engineering interviews in 30 days',
      description:
        'Coding rounds, system design basics and behavioural questions for mid-level roles.',
      category: 'career',
      days: 30,
      dailyAvailableMinutes: 90,
      experienceLevel: 'intermediate',
      constraints: '',
    },
  },
  {
    id: 'project',
    label: 'Build a project',
    icon: Hammer,
    values: {
      title: 'Build a personal portfolio website in 14 days',
      description:
        'A fast, responsive site with projects, an about page and a contact form, deployed publicly.',
      category: 'project',
      days: 14,
      dailyAvailableMinutes: 60,
      experienceLevel: 'intermediate',
      constraints: '',
    },
  },
  {
    id: 'exam',
    label: 'Exam preparation',
    icon: GraduationCap,
    values: {
      title: 'Prepare for my statistics final exam',
      description: 'Cover the full syllabus and practise past papers under timed conditions.',
      category: 'exam',
      days: 21,
      dailyAvailableMinutes: 120,
      experienceLevel: 'beginner',
      constraints: '',
    },
  },
  {
    id: 'reading',
    label: 'Reading challenge',
    icon: BookOpen,
    values: {
      title: 'Read five books in two months',
      description: 'A mix of non-fiction and fiction, with short notes after each book.',
      category: 'reading',
      days: 60,
      dailyAvailableMinutes: 40,
      experienceLevel: 'beginner',
      constraints: '',
    },
  },
  {
    id: 'productivity',
    label: 'Personal productivity',
    icon: Timer,
    values: {
      title: 'Build a focused morning routine in 21 days',
      description: 'Wake up consistently, plan the day and protect a deep-work block.',
      category: 'productivity',
      days: 21,
      dailyAvailableMinutes: 30,
      experienceLevel: 'beginner',
      constraints: '',
    },
  },
];
