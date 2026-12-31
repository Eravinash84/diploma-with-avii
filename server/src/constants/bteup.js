const BTEUP_BRANCHES = [
  { code: 'COMMON', name: '1st Year Common (All Branches)' },
  { code: 'CSE', name: 'Computer Science & Engineering (CSE)' },
  { code: 'IT', name: 'Information Technology (IT)' },
  { code: 'ME', name: 'Mechanical Engineering (ME)' },
  { code: 'CE', name: 'Civil Engineering (CE)' },
  { code: 'EE', name: 'Electrical Engineering (EE)' },
  { code: 'ECE', name: 'Electronics Engineering (ECE)' },
  { code: 'CH', name: 'Chemical Engineering (CH)' },
];

const BTEUP_SEMESTERS = [1, 2, 3, 4, 5, 6];

const MATERIAL_CATEGORIES = [
  { code: 'pyq', label: 'PYQ Paper (Unsolved)' },
  { code: 'solved_pyq', label: 'Solved PYQ Paper' },
  { code: 'notes', label: 'Handwritten / Study Notes' },
  { code: 'imp_questions', label: 'IMP / Guess Questions' },
  { code: 'practical', label: 'Lab Manual / Practical File' },
  { code: 'syllabus', label: 'BTEUP Syllabus' },
  { code: 'combo', label: 'Semester Exam Combo Pack' },
];

module.exports = {
  BTEUP_BRANCHES,
  BTEUP_SEMESTERS,
  MATERIAL_CATEGORIES,
};
