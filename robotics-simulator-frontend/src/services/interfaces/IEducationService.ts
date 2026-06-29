/**
 * Education Service Interface
 * Handles tutorials, challenges, progress tracking, and learning management
 */

export interface IEducationService {
  // Tutorial Management
  getTutorials(filters?: TutorialFilters): Promise<Tutorial[]>;
  getTutorial(tutorialId: string): Promise<Tutorial>;
  startTutorial(tutorialId: string, userId?: string): Promise<TutorialSession>;
  completeTutorialStep(sessionId: string, stepId: string, data?: any): Promise<StepResult>;
  pauseTutorial(sessionId: string): Promise<void>;
  resumeTutorial(sessionId: string): Promise<TutorialSession>;

  // Challenge Management
  getChallenges(filters?: ChallengeFilters): Promise<Challenge[]>;
  getChallenge(challengeId: string): Promise<Challenge>;
  startChallenge(challengeId: string, userId?: string): Promise<ChallengeSession>;
  submitChallengeSolution(sessionId: string, solution: ChallengeSolution): Promise<ChallengeResult>;
  getLeaderboard(challengeId: string): Promise<LeaderboardEntry[]>;

  // Progress Tracking
  getUserProgress(userId: string): Promise<LearningProgress>;
  updateProgress(userId: string, progressData: ProgressUpdate): Promise<LearningProgress>;
  getAchievements(userId: string): Promise<Achievement[]>;
  unlockAchievement(userId: string, achievementId: string): Promise<boolean>;

  // Learning Path Management
  getLearningPaths(): Promise<LearningPath[]>;
  assignLearningPath(userId: string, pathId: string): Promise<PathProgress>;
  getPathProgress(userId: string, pathId: string): Promise<PathProgress>;

  // Assessment & Evaluation
  createAssessment(assessment: AssessmentDefinition): Promise<string>;
  takeAssessment(assessmentId: string, userId: string): Promise<AssessmentSession>;
  submitAssessment(sessionId: string, answers: AssessmentAnswers): Promise<AssessmentResult>;
  getAssessmentResults(userId: string, assessmentId?: string): Promise<AssessmentResult[]>;

  // Content Management
  createCustomTutorial(tutorial: TutorialDefinition): Promise<string>;
  updateTutorial(tutorialId: string, updates: Partial<TutorialDefinition>): Promise<boolean>;
  deleteTutorial(tutorialId: string): Promise<boolean>;

  // Classroom Management (for teachers)
  createClassroom(classroom: ClassroomDefinition): Promise<string>;
  addStudentToClassroom(classroomId: string, studentId: string): Promise<boolean>;
  assignHomework(classroomId: string, homework: HomeworkAssignment): Promise<string>;
  getClassroomProgress(classroomId: string): Promise<ClassroomProgress>;
}

// Tutorial system types
export interface Tutorial {
  id: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  category: TutorialCategory;
  estimatedTime: number;
  prerequisites: string[];
  objectives: LearningObjective[];
  steps: TutorialStep[];
  resources: Resource[];
  tags: string[];
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    author: string;
    version: string;
    language: string;
  };
}

export interface TutorialStep {
  id: string;
  title: string;
  description: string;
  type: StepType;
  content: StepContent;
  validation: ValidationCriteria[];
  hints: Hint[];
  resources: Resource[];
  estimatedTime: number;
  order: number;
}

export interface TutorialSession {
  id: string;
  tutorialId: string;
  userId: string;
  status: SessionStatus;
  currentStep: string;
  completedSteps: string[];
  startedAt: Date;
  lastActivity: Date;
  timeSpent: number;
  score: number;
  data: Record<string, any>;
}

export interface TutorialFilters {
  difficulty?: DifficultyLevel;
  category?: TutorialCategory;
  tags?: string[];
  duration?: { min?: number; max?: number };
  prerequisites?: boolean;
}

export enum DifficultyLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  EXPERT = 'expert'
}

export enum TutorialCategory {
  BASICS = 'basics',
  PROGRAMMING = 'programming',
  SENSORS = 'sensors',
  MOVEMENT = 'movement',
  PROBLEM_SOLVING = 'problem_solving',
  PROJECTS = 'projects'
}

export enum StepType {
  INSTRUCTION = 'instruction',
  CODING = 'coding',
  BUILDING = 'building',
  SIMULATION = 'simulation',
  QUIZ = 'quiz',
  REFLECTION = 'reflection'
}

export interface StepContent {
  text?: string;
  html?: string;
  markdown?: string;
  video?: MediaContent;
  images?: MediaContent[];
  interactive?: InteractiveContent;
  code?: CodeContent;
  quiz?: QuizContent;
}

export interface MediaContent {
  url: string;
  type: 'video' | 'image' | 'audio' | 'document';
  title: string;
  description?: string;
  duration?: number;
}

export interface InteractiveContent {
  type: 'simulation' | 'game' | 'tool' | '3d_model';
  config: Record<string, any>;
  data: any;
}

export interface CodeContent {
  language: string;
  code: string;
  editable: boolean;
  template?: string;
  solution?: string;
}

export interface QuizContent {
  questions: QuizQuestion[];
  passingScore: number;
  randomizeQuestions: boolean;
  timeLimit?: number;
}

export interface QuizQuestion {
  id: string;
  type: 'multiple_choice' | 'true_false' | 'fill_blank' | 'code' | 'drag_drop';
  question: string;
  options?: string[];
  correctAnswer: any;
  explanation: string;
  points: number;
}

// Challenge system types
export interface Challenge {
  id: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  category: ChallengeCategory;
  objectives: ChallengeObjective[];
  environment: EnvironmentSetup;
  rules: ChallengeRule[];
  scoring: ScoringSystem;
  timeLimit?: number;
  maxAttempts?: number;
  hints: Hint[];
  examples: Example[];
  metadata: {
    createdAt: Date;
    author: string;
    participants: number;
    successRate: number;
  };
}

export interface ChallengeSession {
  id: string;
  challengeId: string;
  userId: string;
  status: SessionStatus;
  attempts: ChallengeAttempt[];
  bestScore: number;
  startedAt: Date;
  completedAt?: Date;
  timeSpent: number;
}

export interface ChallengeAttempt {
  id: string;
  attemptNumber: number;
  startedAt: Date;
  completedAt?: Date;
  solution: ChallengeSolution;
  result: ChallengeResult;
  score: number;
  feedback: Feedback[];
}

export interface ChallengeSolution {
  type: 'code' | 'robot_design' | 'strategy';
  data: any;
  metadata: Record<string, any>;
}

export interface ChallengeResult {
  success: boolean;
  score: number;
  objectives: ObjectiveResult[];
  metrics: PerformanceMetrics;
  feedback: Feedback[];
  improvements: Improvement[];
}

export interface ChallengeFilters {
  difficulty?: DifficultyLevel;
  category?: ChallengeCategory;
  status?: 'not_started' | 'in_progress' | 'completed';
  timeLimit?: { min?: number; max?: number };
}

export enum ChallengeCategory {
  NAVIGATION = 'navigation',
  MANIPULATION = 'manipulation',
  SENSING = 'sensing',
  OPTIMIZATION = 'optimization',
  TEAMWORK = 'teamwork',
  CREATIVE = 'creative'
}

export interface ChallengeObjective {
  id: string;
  description: string;
  type: 'reach_target' | 'collect_items' | 'avoid_obstacles' | 'time_limit' | 'custom';
  criteria: ObjectiveCriteria;
  weight: number;
  required: boolean;
}

export interface ObjectiveCriteria {
  target?: any;
  tolerance?: number;
  timeLimit?: number;
  minimumScore?: number;
  customCheck?: string;
}

export interface EnvironmentSetup {
  type: 'maze' | 'obstacle_course' | 'pickup_delivery' | 'custom';
  dimensions: { width: number; height: number; depth: number };
  elements: EnvironmentElement[];
  startPositions: Position[];
  lighting: LightingSetup;
  physics: PhysicsSettings;
}

export interface EnvironmentElement {
  id: string;
  type: 'wall' | 'obstacle' | 'target' | 'pickup' | 'hazard';
  position: Position;
  dimensions: Dimensions;
  properties: Record<string, any>;
}

export interface ChallengeRule {
  id: string;
  description: string;
  type: 'movement' | 'sensor' | 'time' | 'scoring';
  enforcement: 'warning' | 'penalty' | 'disqualification';
  parameters: Record<string, any>;
}

export interface ScoringSystem {
  type: 'points' | 'time' | 'efficiency' | 'custom';
  maxScore: number;
  components: ScoringComponent[];
  penalties: Penalty[];
  bonuses: Bonus[];
}

export interface ScoringComponent {
  name: string;
  weight: number;
  metric: string;
  calculation: string;
}

// Progress tracking types
export interface LearningProgress {
  userId: string;
  level: number;
  experience: number;
  skillPoints: SkillPoints;
  completedTutorials: CompletedActivity[];
  completedChallenges: CompletedActivity[];
  achievements: Achievement[];
  streaks: LearningStreak[];
  statistics: LearningStatistics;
  lastActivity: Date;
}

export interface SkillPoints {
  programming: number;
  robotics: number;
  problemSolving: number;
  creativity: number;
  collaboration: number;
}

export interface CompletedActivity {
  id: string;
  activityId: string;
  activityType: 'tutorial' | 'challenge';
  completedAt: Date;
  score: number;
  timeSpent: number;
  attempts: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  icon: string;
  requirements: AchievementRequirement[];
  reward: Reward;
  unlockedAt?: Date;
  progress?: number;
}

export enum AchievementCategory {
  PROGRAMMING = 'programming',
  ROBOTICS = 'robotics',
  LEARNING = 'learning',
  SOCIAL = 'social',
  CREATIVITY = 'creativity',
  PERSISTENCE = 'persistence'
}

export interface AchievementRequirement {
  type: 'complete_tutorials' | 'complete_challenges' | 'score' | 'time' | 'streak';
  value: number;
  criteria?: string;
}

export interface Reward {
  type: 'badge' | 'title' | 'skin' | 'feature' | 'points';
  data: any;
}

export interface LearningStreak {
  type: 'daily' | 'weekly' | 'activity';
  current: number;
  longest: number;
  lastUpdate: Date;
}

export interface LearningStatistics {
  totalTimeSpent: number;
  activitiesCompleted: number;
  averageScore: number;
  favoriteCategory: string;
  strengthAreas: string[];
  improvementAreas: string[];
}

// Learning path types
export interface LearningPath {
  id: string;
  name: string;
  description: string;
  difficulty: DifficultyLevel;
  estimatedTime: number;
  activities: PathActivity[];
  prerequisites: string[];
  outcomes: LearningOutcome[];
  metadata: {
    createdAt: Date;
    author: string;
    enrollments: number;
    rating: number;
  };
}

export interface PathActivity {
  id: string;
  type: 'tutorial' | 'challenge' | 'assessment' | 'project';
  activityId: string;
  order: number;
  required: boolean;
  unlockCriteria?: UnlockCriteria;
}

export interface PathProgress {
  pathId: string;
  userId: string;
  status: 'not_started' | 'in_progress' | 'completed';
  currentActivity: string;
  completedActivities: string[];
  startedAt: Date;
  completedAt?: Date;
  progress: number; // 0-100
}

export interface LearningOutcome {
  id: string;
  description: string;
  category: 'knowledge' | 'skill' | 'attitude';
  measurable: boolean;
  assessmentMethod: string;
}

export interface UnlockCriteria {
  requiredActivities: string[];
  minimumScore?: number;
  timeDelay?: number;
}

// Assessment types
export interface AssessmentDefinition {
  id: string;
  name: string;
  description: string;
  type: AssessmentType;
  questions: AssessmentQuestion[];
  timeLimit?: number;
  passingScore: number;
  maxAttempts?: number;
  feedback: FeedbackSettings;
}

export enum AssessmentType {
  QUIZ = 'quiz',
  PRACTICAL = 'practical',
  PROJECT = 'project',
  PEER_REVIEW = 'peer_review'
}

export interface AssessmentQuestion extends QuizQuestion {
  category: string;
  difficulty: DifficultyLevel;
  learningObjective: string;
}

export interface AssessmentSession {
  id: string;
  assessmentId: string;
  userId: string;
  startedAt: Date;
  timeRemaining?: number;
  currentQuestion: number;
  answers: Record<string, any>;
  status: 'active' | 'submitted' | 'expired';
}

export interface AssessmentAnswers {
  [questionId: string]: any;
}

export interface AssessmentResult {
  sessionId: string;
  userId: string;
  assessmentId: string;
  score: number;
  passed: boolean;
  completedAt: Date;
  timeSpent: number;
  feedback: DetailedFeedback;
  certificate?: Certificate;
}

// Classroom management types
export interface ClassroomDefinition {
  name: string;
  description: string;
  teacherId: string;
  settings: ClassroomSettings;
  curriculum: CurriculumPlan;
}

export interface ClassroomSettings {
  privacy: 'public' | 'private' | 'invite_only';
  allowSelfEnrollment: boolean;
  maxStudents?: number;
  gradingScale: GradingScale;
  notifications: NotificationSettings;
}

export interface HomeworkAssignment {
  title: string;
  description: string;
  activities: string[]; // Tutorial or challenge IDs
  dueDate: Date;
  gradingCriteria: GradingCriteria[];
}

export interface ClassroomProgress {
  classroomId: string;
  students: StudentProgress[];
  assignments: AssignmentProgress[];
  analytics: ClassroomAnalytics;
}

export interface StudentProgress {
  userId: string;
  name: string;
  progress: LearningProgress;
  assignments: AssignmentSubmission[];
  lastActivity: Date;
}

// Supporting types
export enum SessionStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
  EXPIRED = 'expired'
}

export interface LearningObjective {
  id: string;
  description: string;
  level: 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';
  measurable: boolean;
}

export interface Resource {
  type: 'link' | 'document' | 'video' | 'image' | 'code';
  title: string;
  url: string;
  description?: string;
}

export interface ValidationCriteria {
  type: 'code_output' | 'robot_position' | 'sensor_reading' | 'user_input';
  criteria: string;
  tolerance?: number;
  timeLimit?: number;
}

export interface Hint {
  id: string;
  level: 'gentle' | 'moderate' | 'strong';
  text: string;
  unlockAfter?: number; // seconds
  cost?: number; // points deducted
}

export interface StepResult {
  stepId: string;
  success: boolean;
  score: number;
  feedback: Feedback[];
  nextStep?: string;
  hints?: Hint[];
}

export interface Feedback {
  type: 'success' | 'error' | 'warning' | 'info' | 'hint';
  message: string;
  details?: string;
  actionable?: boolean;
  suggestion?: string;
}

export interface DetailedFeedback {
  overall: string;
  sections: FeedbackSection[];
  strengths: string[];
  improvements: string[];
  recommendations: string[];
}

export interface FeedbackSection {
  category: string;
  score: number;
  feedback: string;
  items: FeedbackItem[];
}

export interface FeedbackItem {
  question: string;
  correct: boolean;
  explanation: string;
  userAnswer: any;
  correctAnswer: any;
}

export interface Example {
  title: string;
  description: string;
  solution: any;
  explanation: string;
}

export interface PerformanceMetrics {
  efficiency: number;
  accuracy: number;
  speed: number;
  creativity: number;
}

export interface ObjectiveResult {
  objectiveId: string;
  achieved: boolean;
  score: number;
  details: string;
}

export interface Improvement {
  area: string;
  suggestion: string;
  priority: 'low' | 'medium' | 'high';
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  score: number;
  timeSpent: number;
  completedAt: Date;
}

export interface ProgressUpdate {
  activityType: 'tutorial' | 'challenge';
  activityId: string;
  status: 'started' | 'completed' | 'failed';
  score?: number;
  timeSpent?: number;
  data?: Record<string, any>;
}

// Additional supporting interfaces
export interface Position {
  x: number;
  y: number;
  z: number;
}

export interface Dimensions {
  width: number;
  height: number;
  depth: number;
}

export interface LightingSetup {
  ambient: number;
  directional: DirectionalLight[];
  point: PointLight[];
}

export interface DirectionalLight {
  direction: { x: number; y: number; z: number };
  intensity: number;
  color: string;
}

export interface PointLight {
  position: Position;
  intensity: number;
  color: string;
  range: number;
}

export interface PhysicsSettings {
  gravity: number;
  friction: number;
  restitution: number;
  airDensity: number;
}

export interface Penalty {
  name: string;
  points: number;
  trigger: string;
}

export interface Bonus {
  name: string;
  points: number;
  condition: string;
}

export interface CurriculumPlan {
  units: CurriculumUnit[];
  assessments: string[];
  finalProject?: string;
}

export interface CurriculumUnit {
  name: string;
  objectives: string[];
  activities: string[];
  duration: number;
}

export interface GradingScale {
  A: { min: number; max: number };
  B: { min: number; max: number };
  C: { min: number; max: number };
  D: { min: number; max: number };
  F: { min: number; max: number };
}

export interface NotificationSettings {
  assignmentReminders: boolean;
  progressUpdates: boolean;
  achievements: boolean;
  deadlines: boolean;
}

export interface GradingCriteria {
  name: string;
  description: string;
  weight: number;
  rubric: RubricLevel[];
}

export interface RubricLevel {
  level: string;
  description: string;
  points: number;
}

export interface AssignmentProgress {
  assignmentId: string;
  submissions: AssignmentSubmission[];
  averageScore: number;
  completionRate: number;
}

export interface AssignmentSubmission {
  studentId: string;
  submittedAt: Date;
  score?: number;
  feedback?: string;
  status: 'submitted' | 'graded' | 'late' | 'missing';
}

export interface ClassroomAnalytics {
  engagement: EngagementMetrics;
  performance: PerformanceOverview;
  progression: ProgressionAnalysis;
}

export interface EngagementMetrics {
  averageTimeSpent: number;
  activeStudents: number;
  completionRates: Record<string, number>;
}

export interface PerformanceOverview {
  averageScore: number;
  scoreDistribution: number[];
  topPerformers: string[];
  strugglingStudents: string[];
}

export interface ProgressionAnalysis {
  onTrack: number;
  behind: number;
  ahead: number;
  stuckPoints: string[];
}

export interface FeedbackSettings {
  immediate: boolean;
  detailed: boolean;
  showCorrectAnswers: boolean;
  showExplanations: boolean;
}

export interface Certificate {
  id: string;
  type: 'completion' | 'achievement' | 'mastery';
  title: string;
  issuedAt: Date;
  validUntil?: Date;
  verificationCode: string;
}

export interface TutorialDefinition {
  id: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  category: string;
  steps: TutorialStep[];
  resources: Resource[];
  objectives: LearningObjective[];
  estimatedTime: number;
  prerequisites: string[];
}