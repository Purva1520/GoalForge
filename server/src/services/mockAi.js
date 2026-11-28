/**
 * Deterministic "mock AI" used when no Gemini key is configured (or AI_MODE=mock).
 * Every response from here is labelled source: "mock" all the way to the UI, so it is
 * never presented as live AI. Output is shaped exactly like the live model's output and
 * goes through the same validation and scheduling.
 */
import { daysInclusive } from '../utils/dates.js';

const T = (title, description, completionCriteria, weight = 1, priority = 'medium') => ({
  title,
  description,
  completionCriteria,
  weight,
  priority,
});

const TEMPLATES = {
  learning: [
    {
      title: 'Map the fundamentals',
      description: 'Build a mental model of {topic} and set up your learning environment.',
      tasks: [
        T(
          'Survey the {topic} landscape',
          'Skim an overview resource and list the core concepts you will need.',
          'A written list of 8–12 core concepts',
          1,
          'high',
        ),
        T(
          'Set up your practice environment',
          'Install tools, create a notes doc and a practice folder.',
          'You can run or record a first exercise',
          0.6,
          'high',
        ),
        T(
          'Learn the first core concept',
          'Study the most foundational concept and write a summary in your own words.',
          'A one-page summary plus two worked examples',
          1.2,
          'high',
        ),
        T(
          'Learn the second core concept',
          'Study the next concept and connect it to the first.',
          'Explain both concepts aloud without notes',
          1.2,
        ),
        T(
          'Fundamentals checkpoint quiz',
          'Test yourself on everything so far and note weak spots.',
          'Score 70%+ on a self-made quiz',
          0.8,
        ),
      ],
    },
    {
      title: 'Deliberate practice',
      description: 'Turn knowledge into skill with focused, progressively harder practice.',
      tasks: [
        T(
          'Guided exercises: set 1',
          'Work through beginner-level exercises on the core concepts.',
          'Complete 5 exercises, review each mistake',
          1.2,
          'high',
        ),
        T(
          'Guided exercises: set 2',
          'Repeat with intermediate exercises.',
          'Complete 5 harder exercises',
          1.2,
          'high',
        ),
        T(
          'Study an intermediate topic',
          'Pick the next concept on your list and study it with examples.',
          'Notes plus one example you created',
          1,
        ),
        T(
          'Review and spaced repetition',
          'Revisit earlier notes and redo two exercises you got wrong.',
          'Both exercises solved without help',
          0.7,
        ),
        T(
          'Practice under time pressure',
          'Solve a mixed set with a timer.',
          'Finish the set within the time limit',
          1,
        ),
      ],
    },
    {
      title: 'Apply it to something real',
      description: 'Use {topic} in a small, concrete project to lock in understanding.',
      tasks: [
        T(
          'Scope a mini project',
          'Choose a small project that uses most of what you learned.',
          'A one-paragraph scope and checklist',
          0.6,
          'high',
        ),
        T(
          'Build the core of the project',
          'Implement or produce the main part of the project.',
          'The main feature works end-to-end',
          1.6,
          'high',
        ),
        T(
          'Fill gaps you discovered',
          'Study the concepts the project exposed as weak.',
          'Notes on each gap with one example',
          1,
        ),
        T(
          'Polish and document',
          'Clean up, write a short README or reflection.',
          'Shareable project with a short write-up',
          0.8,
          'low',
        ),
      ],
    },
    {
      title: 'Consolidate and review',
      description: 'Close remaining gaps and measure how far you have come.',
      tasks: [
        T(
          'Full self-assessment',
          'Attempt a comprehensive set covering all topics.',
          'Score recorded and weak areas listed',
          1,
          'high',
        ),
        T(
          'Targeted revision',
          'Revise the two weakest areas from the assessment.',
          'Re-solve the missed questions correctly',
          1,
        ),
        T(
          'Teach it back',
          'Explain the subject to someone (or write a post) to confirm mastery.',
          'A 10-minute explanation or a short article',
          0.8,
          'low',
        ),
        T(
          'Plan your next step',
          'Decide what to learn next and capture lessons learned.',
          'A written next-steps note',
          0.4,
          'low',
        ),
      ],
    },
  ],
  career: [
    {
      title: 'Baseline and plan',
      description: 'Understand the bar for {topic} and where you stand today.',
      tasks: [
        T(
          'Research the target role',
          'Collect 5 job descriptions and extract common requirements.',
          'A requirements list ranked by frequency',
          1,
          'high',
        ),
        T(
          'Self-assessment against requirements',
          'Rate yourself on each requirement honestly.',
          'A gap list with your top 5 gaps',
          0.7,
          'high',
        ),
        T(
          'Refresh your resume',
          'Rewrite bullet points around measurable impact.',
          'Resume reviewed against the requirements list',
          1.2,
        ),
      ],
    },
    {
      title: 'Close the core gaps',
      description: 'Focused practice on the skills interviewers test most.',
      tasks: [
        T(
          'Core skill drill: round 1',
          'Practice the highest-priority gap from your list.',
          'Complete a focused practice set',
          1.4,
          'high',
        ),
        T(
          'Core skill drill: round 2',
          'Practice the second-highest gap.',
          'Complete a focused practice set',
          1.4,
          'high',
        ),
        T(
          'Prepare behavioural stories',
          'Write 6 STAR stories covering leadership, conflict and failure.',
          'Six stories, each under 2 minutes spoken',
          1.2,
        ),
        T(
          'Review fundamentals',
          'Revise core theory commonly asked in screens.',
          'Answer 15 rapid-fire questions',
          1,
        ),
      ],
    },
    {
      title: 'Simulate the real thing',
      description: 'Rehearse under realistic conditions and iterate on feedback.',
      tasks: [
        T(
          'Timed mock session #1',
          'Run a full mock interview with a timer.',
          'Session recorded with notes on mistakes',
          1.2,
          'high',
        ),
        T(
          'Fix mock #1 weaknesses',
          'Practice the specific areas you struggled with.',
          'Each weak area practised twice',
          1,
        ),
        T(
          'Timed mock session #2',
          'Repeat with new questions.',
          'Noticeable improvement over mock #1',
          1.2,
          'high',
        ),
        T(
          'Company-specific research',
          'Research target companies, products and values.',
          'One-page brief per target company',
          0.8,
          'low',
        ),
      ],
    },
    {
      title: 'Final readiness',
      description: 'Sharpen, rest and walk in prepared.',
      tasks: [
        T(
          'Final review sheet',
          'Condense notes into a one-page review sheet.',
          'A single page you can review in 10 minutes',
          0.7,
          'high',
        ),
        T(
          'Prepare questions to ask',
          'Write thoughtful questions for each interviewer type.',
          'At least 5 questions ready',
          0.4,
          'low',
        ),
        T(
          'Light warm-up practice',
          'A short, confidence-building practice session.',
          'Solve 2 familiar problems smoothly',
          0.6,
        ),
      ],
    },
  ],
  project: [
    {
      title: 'Define and design',
      description: 'Decide exactly what {topic} includes before building.',
      tasks: [
        T(
          'Write the project brief',
          'Describe the goal, audience and must-have features.',
          'A brief with a prioritised feature list',
          0.8,
          'high',
        ),
        T(
          'Sketch the structure',
          'Wireframe or outline the main pieces.',
          'Sketches or an outline for every core piece',
          1,
          'high',
        ),
        T(
          'Set up the workspace',
          'Create the repo/folders/tools you need.',
          'Empty project runs or opens cleanly',
          0.6,
        ),
      ],
    },
    {
      title: 'Build the core',
      description: 'Ship the smallest version that delivers the main value.',
      tasks: [
        T(
          'Build core piece #1',
          'Implement the most important feature first.',
          'Feature works end-to-end',
          1.6,
          'high',
        ),
        T(
          'Build core piece #2',
          'Implement the next most important feature.',
          'Feature works end-to-end',
          1.6,
          'high',
        ),
        T(
          'Integrate and smoke-test',
          'Connect the pieces and test the main flow.',
          'Main flow works without errors',
          1,
        ),
      ],
    },
    {
      title: 'Complete and refine',
      description: 'Fill in secondary features and improve quality.',
      tasks: [
        T(
          'Add secondary features',
          'Implement the should-have items from the brief.',
          'Secondary features checked off',
          1.4,
        ),
        T(
          'Quality pass',
          'Fix bugs, improve wording, layout and edge cases.',
          'No known blocking issues',
          1,
          'high',
        ),
        T(
          'Get feedback',
          'Show it to one or two people and note feedback.',
          'At least 3 pieces of feedback captured',
          0.6,
          'low',
        ),
      ],
    },
    {
      title: 'Launch',
      description: 'Publish {topic} and wrap up.',
      tasks: [
        T(
          'Prepare for launch',
          'Write the README / description and final checks.',
          'Launch checklist complete',
          0.8,
          'high',
        ),
        T(
          'Publish',
          'Deploy, publish or hand over the project.',
          'Project is live or delivered',
          0.6,
          'high',
        ),
        T(
          'Retrospective',
          'Note what went well and what to improve next time.',
          'Short written retro',
          0.3,
          'low',
        ),
      ],
    },
  ],
  exam: [
    {
      title: 'Diagnose and plan',
      description: 'Know the syllabus for {topic} and your starting point.',
      tasks: [
        T(
          'Collect the syllabus and past papers',
          'Gather official syllabus and 3+ past papers.',
          'Syllabus checklist and papers saved',
          0.6,
          'high',
        ),
        T(
          'Diagnostic past paper',
          'Attempt one past paper under exam conditions.',
          'Score and weak topics recorded',
          1.4,
          'high',
        ),
        T(
          'Build a topic tracker',
          'List every syllabus topic with a confidence rating.',
          'Tracker covering the full syllabus',
          0.5,
        ),
      ],
    },
    {
      title: 'Cover the syllabus',
      description: 'Systematically learn each topic, weakest first.',
      tasks: [
        T(
          'Study weak topic block A',
          'Learn and summarise the weakest topics.',
          'Summary notes + 10 practice questions',
          1.4,
          'high',
        ),
        T(
          'Study weak topic block B',
          'Continue with the next weakest topics.',
          'Summary notes + 10 practice questions',
          1.4,
          'high',
        ),
        T(
          'Study remaining topics',
          'Cover topics you are already comfortable with.',
          'All tracker topics rated 3/5 or higher',
          1.2,
        ),
        T(
          'Make flashcards',
          'Turn key facts and formulas into flashcards.',
          'A deck covering every topic',
          0.8,
        ),
      ],
    },
    {
      title: 'Practice papers',
      description: 'Build speed and exam technique.',
      tasks: [
        T(
          'Timed past paper #1',
          'Full paper under real timing.',
          'Marked paper with error log',
          1.4,
          'high',
        ),
        T(
          'Error log review',
          'Re-learn every mistake from the paper.',
          'Each mistake corrected and understood',
          1,
        ),
        T(
          'Timed past paper #2',
          'Another full paper under real timing.',
          'Score improves on paper #1',
          1.4,
          'high',
        ),
      ],
    },
    {
      title: 'Final revision',
      description: 'Consolidate and arrive calm.',
      tasks: [
        T(
          'Rapid revision of all topics',
          'Skim summaries and flashcards.',
          'Entire deck reviewed',
          1,
          'high',
        ),
        T(
          'Exam-day logistics',
          'Prepare materials, route and timing plan.',
          'Checklist ready the night before',
          0.3,
          'low',
        ),
      ],
    },
  ],
  reading: [
    {
      title: 'Choose and schedule',
      description: 'Pick the books and set a sustainable reading rhythm.',
      tasks: [
        T(
          'Finalise your reading list',
          'Choose the books and order them from easiest to hardest.',
          'An ordered list with page counts',
          0.5,
          'high',
        ),
        T(
          'Set up a reading log',
          'Create a simple log for pages, quotes and takeaways.',
          'Log ready with the first entry',
          0.3,
        ),
      ],
    },
    {
      title: 'Book 1',
      description: 'Read and reflect on the first book.',
      tasks: [
        T(
          'Read book 1 — first half',
          'Read the first half and log key ideas.',
          'Halfway point reached with 3 notes',
          2,
          'high',
        ),
        T('Read book 1 — second half', 'Finish the book.', 'Book finished', 2, 'high'),
        T(
          'Book 1 takeaways',
          'Write 5 takeaways and one action you will apply.',
          'Takeaways written',
          0.4,
          'low',
        ),
      ],
    },
    {
      title: 'Keep the momentum',
      description: 'Read through the middle of the list.',
      tasks: [
        T(
          'Read the next book — first half',
          'Read the first half and log key ideas.',
          'Halfway point reached with 3 notes',
          2,
          'high',
        ),
        T('Read the next book — second half', 'Finish the book.', 'Book finished', 2, 'high'),
        T(
          'Mid-challenge check-in',
          'Compare pace to plan and adjust the list if needed.',
          'Pace reviewed and list updated',
          0.3,
        ),
      ],
    },
    {
      title: 'Finish strong',
      description: 'Complete the remaining books and reflect on the challenge.',
      tasks: [
        T(
          'Read the remaining books',
          'Work through the rest of the list.',
          'All remaining books finished',
          3,
          'high',
        ),
        T(
          'Challenge reflection',
          'Write a short reflection on themes across the books.',
          'Reflection written',
          0.5,
          'low',
        ),
      ],
    },
  ],
  productivity: [
    {
      title: 'Audit and design the system',
      description: 'Understand how your time goes today and design a better routine for {topic}.',
      tasks: [
        T(
          'Track your time for a day',
          'Log what you do in 30-minute blocks.',
          'A full day logged',
          0.6,
          'high',
        ),
        T(
          'Identify the biggest leaks',
          'Find the top 3 distractions or low-value activities.',
          'Top 3 leaks listed with causes',
          0.5,
          'high',
        ),
        T(
          'Design your routine',
          'Plan a daily routine and the tools that support it.',
          'A written routine you can follow tomorrow',
          0.8,
        ),
      ],
    },
    {
      title: 'Build the habit',
      description: 'Run the routine and make it stick.',
      tasks: [
        T(
          'Run the routine — week 1',
          'Follow the routine and track adherence.',
          'Adherence tracked for 5+ days',
          1.5,
          'high',
        ),
        T(
          'Weekly review #1',
          'Review what worked and adjust.',
          'Two concrete adjustments made',
          0.5,
        ),
        T(
          'Run the routine — week 2',
          'Follow the adjusted routine.',
          'Adherence above week 1',
          1.5,
          'high',
        ),
      ],
    },
    {
      title: 'Make it sustainable',
      description: 'Lock in the gains and plan for slips.',
      tasks: [
        T(
          'Create a fallback plan',
          'Define a minimum version of the routine for bad days.',
          'A written “minimum day” plan',
          0.4,
        ),
        T(
          'Final review',
          'Compare against your day-one audit.',
          'Before/after comparison written',
          0.5,
          'low',
        ),
      ],
    },
  ],
};
TEMPLATES.health = TEMPLATES.productivity;
TEMPLATES.other = TEMPLATES.learning;

function topicFrom(title) {
  return (
    title
      .replace(/\b(in|within)\s+\d+\s*(days?|weeks?|months?)\b/gi, '')
      .replace(/^(learn|master|become|prepare for|build|read|complete|finish|get)\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim() || title
  );
}

const roundTo5 = (n) => Math.max(10, Math.round(n / 5) * 5);

export function mockRoadmap(input, { startDate }) {
  const days = Math.max(1, daysInclusive(startDate, input.targetDate));
  const budget = days * input.dailyAvailableMinutes * 0.85;
  const template = TEMPLATES[input.category] ?? TEMPLATES.learning;
  const topic = topicFrom(input.title);

  // Beginners get slightly longer estimates; advanced users slightly shorter.
  const levelFactor =
    { beginner: 1.15, intermediate: 1, advanced: 0.85 }[input.experienceLevel] ?? 1;
  const totalWeight = template.reduce((s, m) => s + m.tasks.reduce((a, t) => a + t.weight, 0), 0);
  // Spread the budget across the template; keep single tasks close to one day's time.
  const cap = Math.max(30, input.dailyAvailableMinutes);
  const perWeight = Math.min(cap, Math.max(20, (budget / totalWeight) * levelFactor));
  const fill = (s) => s.replaceAll('{topic}', topic);

  const milestones = template.map((m) => ({
    title: fill(m.title),
    description: fill(m.description),
    tasks: m.tasks.map((t) => ({
      title: fill(t.title),
      description: fill(t.description),
      completionCriteria: fill(t.completionCriteria),
      estimatedMinutes: Math.min(240, cap, roundTo5(perWeight * t.weight)),
      priority: t.priority,
    })),
  }));

  // Long timelines: add focused work blocks (up to 8 tasks per milestone) so the plan
  // uses a realistic share of the available time instead of finishing far too early.
  let planned = milestones.reduce(
    (s, m) => s + m.tasks.reduce((a, t) => a + t.estimatedMinutes, 0),
    0,
  );
  const block = Math.min(240, roundTo5(perWeight));
  let added = true;
  while (planned + block <= budget && added) {
    added = false;
    for (const m of milestones.slice(0, -1)) {
      if (m.tasks.length >= 8 || planned + block > budget) continue;
      const n = m.tasks.filter((t) => t.title.startsWith('Focused work block')).length + 1;
      m.tasks.splice(m.tasks.length - 1, 0, {
        title: `Focused work block ${n}: ${m.title.toLowerCase()}`,
        description: `Continue the core work of “${m.title}”. Pick the next unfinished item from your notes and push it forward.`,
        completionCriteria: 'Session logged with what you finished and what is next',
        estimatedMinutes: block,
        priority: 'medium',
      });
      planned += block;
      added = true;
    }
  }

  const cleanConstraints = input.constraints?.trim().replace(/[.\s]+$/, '');
  return {
    summary: `A ${template.length}-milestone plan for “${input.title}”, finishing by ${input.targetDate} with about ${input.dailyAvailableMinutes} minutes a day, pitched at a ${input.experienceLevel} level.`,
    strategy: `Start with fundamentals, then shift most of your time to deliberate practice and real application. Each milestone ends with a checkpoint so you can see whether you are on pace.${
      cleanConstraints ? ` Constraints considered: ${cleanConstraints.slice(0, 200)}.` : ''
    }`,
    milestones,
  };
}

export function mockBreakdown(task) {
  const total = task.estimatedMinutes || 60;
  const parts = total >= 90 ? 4 : total >= 45 ? 3 : 2;
  const labels = [
    `Prepare: gather what you need for “${task.title}”`,
    `Do the first focused pass on “${task.title}”`,
    'Work through the remaining part',
    task.completionCriteria
      ? `Check against: ${task.completionCriteria}`
      : 'Review the result and note open questions',
  ];
  const chosen =
    parts === 2 ? [labels[1], labels[3]] : parts === 3 ? [labels[0], labels[1], labels[3]] : labels;
  const weights =
    parts === 2 ? [0.75, 0.25] : parts === 3 ? [0.15, 0.65, 0.2] : [0.1, 0.4, 0.35, 0.15];
  return {
    steps: chosen.map((title, i) => ({
      title,
      estimatedMinutes: Math.max(5, Math.round((total * weights[i]) / 5) * 5),
    })),
  };
}

export function mockAdaptSuggestions({ unfinishedTasks, dailyMinutes, fits }) {
  const suggestions = [];
  const big = unfinishedTasks.filter(
    (t) => t.estimatedMinutes > dailyMinutes && t.status !== 'completed',
  );
  for (const t of big.slice(0, 2)) {
    const half = Math.max(5, Math.round(t.estimatedMinutes / 2 / 5) * 5);
    suggestions.push({
      type: 'split',
      taskId: String(t._id),
      rationale: `Longer than your ${dailyMinutes}-minute day; splitting makes it schedulable in one sitting each.`,
      parts: [
        { title: `${t.title} (part 1)`, estimatedMinutes: half },
        { title: `${t.title} (part 2)`, estimatedMinutes: Math.max(5, t.estimatedMinutes - half) },
      ],
    });
  }
  if (!fits) {
    const low = unfinishedTasks.filter((t) => t.priority === 'low' && !big.includes(t));
    for (const t of low.slice(-2)) {
      suggestions.push({
        type: 'deprioritize',
        taskId: String(t._id),
        rationale:
          'Low priority — moved to the end of its milestone so critical work happens first.',
      });
    }
    const med = unfinishedTasks
      .filter((t) => t.priority === 'medium' && t.estimatedMinutes >= 45 && !big.includes(t))
      .slice(0, 2);
    for (const t of med) {
      suggestions.push({
        type: 'simplify',
        taskId: String(t._id),
        rationale: 'Trim scope to the essential outcome to recover time.',
        newEstimatedMinutes: Math.max(15, Math.round((t.estimatedMinutes * 0.7) / 5) * 5),
      });
    }
  }
  return {
    note: suggestions.length
      ? 'Sample suggestions generated by mock mode using simple rules (task length vs. daily time, priority).'
      : 'Mock mode found nothing to simplify — the deterministic schedule is enough.',
    suggestions,
  };
}
