/**
 * AI Assistant Service Interface
 * Provides intelligent help, debugging assistance, and educational support
 */

export interface IAIAssistantService {
  // Code Analysis & Debugging
  analyzeCode(code: string, language: string, context?: CodeContext): Promise<CodeAnalysis>;
  debugCode(code: string, error: string, context?: DebugContext): Promise<DebugSuggestion[]>;
  explainCode(code: string, language: string): Promise<CodeExplanation>;
  suggestFix(code: string, issue: CodeIssue): Promise<FixSuggestion[]>;

  // Educational Assistance
  askQuestion(question: string, context?: LearningContext): Promise<AIResponse>;
  getHint(tutorialId: string, stepId: string, userProgress?: any): Promise<HintResponse>;
  explainConcept(concept: string, level?: DifficultyLevel): Promise<ConceptExplanation>;
  suggestLearningPath(userProfile: UserProfile): Promise<LearningPathSuggestion[]>;

  // Robot Design Assistance
  analyzeRobotDesign(robotDesign: any): Promise<DesignAnalysis>;
  suggestRobotImprovements(robotDesign: any, goals?: string[]): Promise<ImprovementSuggestion[]>;
  optimizeRobotForTask(robotDesign: any, task: TaskDescription): Promise<OptimizationSuggestion[]>;

  // Interactive Conversation
  startConversation(topic?: string, context?: ConversationContext): Promise<string>;
  continueConversation(conversationId: string, message: string): Promise<AIResponse>;
  endConversation(conversationId: string): Promise<ConversationSummary>;

  // Personalization
  updateUserProfile(userId: string, interactions: Interaction[]): Promise<void>;
  getPersonalizedHelp(userId: string, query: string): Promise<PersonalizedResponse>;
  adaptToLearningStyle(userId: string, learningStyle: LearningStyle): Promise<void>;

  // Content Generation
  generateExercise(topic: string, difficulty: DifficultyLevel): Promise<GeneratedExercise>;
  createCustomTutorial(requirements: TutorialRequirements): Promise<CustomTutorial>;
  generateQuizQuestions(topic: string, count: number): Promise<QuizQuestion[]>;
}

// Code analysis types
export interface CodeContext {
  robotType?: string;
  availableSensors?: string[];
  currentEnvironment?: string;
  learningObjective?: string;
  previousErrors?: string[];
}

export interface CodeAnalysis {
  overall: OverallAssessment;
  issues: CodeIssue[];
  improvements: ImprovementSuggestion[];
  compliments: string[];
  learningOpportunities: LearningOpportunity[];
  codeQuality: CodeQualityMetrics;
}

export interface OverallAssessment {
  score: number; // 0-100
  level: 'beginner' | 'intermediate' | 'advanced';
  strengths: string[];
  areasForImprovement: string[];
  summary: string;
}

export interface CodeIssue {
  id: string;
  type: IssueType;
  severity: 'info' | 'warning' | 'error' | 'critical';
  line?: number;
  column?: number;
  message: string;
  explanation: string;
  suggestedFix: string;
  learnMore?: string;
  examples?: CodeExample[];
}

export enum IssueType {
  SYNTAX = 'syntax',
  LOGIC = 'logic',
  PERFORMANCE = 'performance',
  BEST_PRACTICE = 'best_practice',
  ROBOT_API = 'robot_api',
  SAFETY = 'safety',
  READABILITY = 'readability'
}

export interface CodeExample {
  title: string;
  before: string;
  after: string;
  explanation: string;
}

export interface CodeQualityMetrics {
  readability: number;
  maintainability: number;
  efficiency: number;
  reliability: number;
  testability: number;
}

// Debugging types
export interface DebugContext {
  robotState?: any;
  sensorReadings?: Record<string, any>;
  expectedBehavior?: string;
  actualBehavior?: string;
  environment?: string;
}

export interface DebugSuggestion {
  id: string;
  confidence: number; // 0-1
  category: DebugCategory;
  problem: string;
  cause: string;
  solution: string;
  steps: DebugStep[];
  prevention: string;
  relatedIssues?: string[];
}

export enum DebugCategory {
  SYNTAX_ERROR = 'syntax_error',
  LOGIC_ERROR = 'logic_error',
  RUNTIME_ERROR = 'runtime_error',
  ROBOT_HARDWARE = 'robot_hardware',
  SENSOR_ISSUE = 'sensor_issue',
  ENVIRONMENT = 'environment',
  API_USAGE = 'api_usage'
}

export interface DebugStep {
  step: number;
  action: string;
  expected: string;
  tips?: string;
}

export interface CodeExplanation {
  overview: string;
  breakdown: CodeBreakdown[];
  concepts: ConceptReference[];
  flowDescription: string;
  tips: string[];
}

export interface CodeBreakdown {
  lineRange: { start: number; end: number };
  code: string;
  explanation: string;
  purpose: string;
  concepts: string[];
}

export interface ConceptReference {
  concept: string;
  explanation: string;
  examples: string[];
  learnMore: string;
}

export interface FixSuggestion {
  id: string;
  confidence: number;
  type: 'quick_fix' | 'refactor' | 'redesign';
  description: string;
  before: string;
  after: string;
  explanation: string;
  impact: ImpactAssessment;
}

export interface ImpactAssessment {
  difficulty: 'easy' | 'moderate' | 'difficult';
  timeRequired: string;
  sideEffects: string[];
  benefits: string[];
}

// Educational assistance types
export interface LearningContext {
  currentTutorial?: string;
  currentStep?: string;
  userLevel?: DifficultyLevel;
  strugglingConcepts?: string[];
  learningGoals?: string[];
  timeSpent?: number;
}

export interface AIResponse {
  id: string;
  message: string;
  type: 'explanation' | 'hint' | 'encouragement' | 'correction' | 'guidance';
  confidence: number;
  followUpQuestions?: string[];
  resources?: Resource[];
  relatedTopics?: string[];
  personalizedFor?: string;
}

export interface HintResponse {
  hint: string;
  level: 'gentle' | 'moderate' | 'direct';
  type: 'conceptual' | 'procedural' | 'strategic';
  unlockConditions?: string[];
  nextHints?: string[];
}

export interface ConceptExplanation {
  concept: string;
  definition: string;
  explanation: string;
  analogies: Analogy[];
  examples: ConceptExample[];
  applications: string[];
  commonMistakes: CommonMistake[];
  prerequisites?: string[];
  nextConcepts?: string[];
}

export interface Analogy {
  description: string;
  realWorldExample: string;
  explanation: string;
}

export interface ConceptExample {
  title: string;
  description: string;
  code?: string;
  visual?: string;
  interactive?: boolean;
}

export interface CommonMistake {
  mistake: string;
  why: string;
  howToAvoid: string;
  correctApproach: string;
}

export interface LearningPathSuggestion {
  pathName: string;
  description: string;
  estimatedTime: string;
  difficulty: DifficultyLevel;
  activities: SuggestedActivity[];
  prerequisites: string[];
  outcomes: string[];
  reasoning: string;
}

export interface SuggestedActivity {
  type: 'tutorial' | 'challenge' | 'project' | 'reading';
  title: string;
  description: string;
  estimatedTime: string;
  priority: 'high' | 'medium' | 'low';
  reason: string;
}

// Robot design assistance types
export interface DesignAnalysis {
  overall: DesignAssessment;
  strengths: DesignStrength[];
  weaknesses: DesignWeakness[];
  suggestions: DesignSuggestion[];
  performance: PerformancePrediction;
  suitability: TaskSuitability[];
}

export interface DesignAssessment {
  score: number;
  category: 'experimental' | 'functional' | 'optimized' | 'professional';
  summary: string;
  complexity: 'simple' | 'moderate' | 'complex';
}

export interface DesignStrength {
  area: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
}

export interface DesignWeakness {
  area: string;
  issue: string;
  impact: 'low' | 'medium' | 'high' | 'critical';
  suggestion: string;
}

export interface DesignSuggestion {
  type: 'add_component' | 'remove_component' | 'modify_component' | 'reorganize';
  description: string;
  reasoning: string;
  expectedImprovement: string;
  difficulty: 'easy' | 'moderate' | 'difficult';
  cost?: 'low' | 'medium' | 'high';
}

export interface PerformancePrediction {
  speed: PerformanceMetric;
  maneuverability: PerformanceMetric;
  stability: PerformanceMetric;
  efficiency: PerformanceMetric;
  reliability: PerformanceMetric;
}

export interface PerformanceMetric {
  score: number;
  rating: 'poor' | 'fair' | 'good' | 'excellent';
  factors: string[];
}

export interface TaskSuitability {
  taskType: string;
  suitability: number; // 0-100
  explanation: string;
  requiredModifications?: string[];
}

export interface TaskDescription {
  name: string;
  description: string;
  environment: string;
  objectives: string[];
  constraints: string[];
  successCriteria: string[];
}

export interface OptimizationSuggestion {
  area: string;
  currentState: string;
  suggestedChange: string;
  expectedBenefit: string;
  tradeoffs?: string[];
  implementation: string;
}

// Conversation types
export interface ConversationContext {
  topic?: string;
  userLevel?: DifficultyLevel;
  sessionType?: 'help' | 'learning' | 'debugging' | 'exploration';
  currentActivity?: string;
  emotionalState?: EmotionalState;
}

export interface ConversationSummary {
  id: string;
  duration: number;
  messageCount: number;
  topics: string[];
  outcomes: string[];
  learningProgress?: string;
  nextSteps?: string[];
  satisfaction?: number;
}

export enum EmotionalState {
  FRUSTRATED = 'frustrated',
  CONFUSED = 'confused',
  ENGAGED = 'engaged',
  EXCITED = 'excited',
  CONFIDENT = 'confident',
  OVERWHELMED = 'overwhelmed'
}

// Personalization types
export interface UserProfile {
  userId: string;
  learningStyle: LearningStyle;
  preferences: UserPreferences;
  skillLevel: SkillLevel;
  interests: string[];
  strugglingAreas: string[];
  strengths: string[];
  interactionHistory: InteractionSummary[];
}

export interface LearningStyle {
  primary: 'visual' | 'auditory' | 'kinesthetic' | 'reading';
  secondary?: 'visual' | 'auditory' | 'kinesthetic' | 'reading';
  pace: 'slow' | 'medium' | 'fast';
  detail: 'high' | 'medium' | 'low';
  support: 'independent' | 'guided' | 'collaborative';
}

export interface UserPreferences {
  communicationStyle: 'formal' | 'casual' | 'encouraging' | 'direct';
  explanationDepth: 'brief' | 'moderate' | 'detailed';
  feedbackFrequency: 'minimal' | 'regular' | 'frequent';
  challengeLevel: 'comfortable' | 'moderate' | 'challenging';
}

export interface SkillLevel {
  programming: number; // 0-100
  robotics: number;
  problemSolving: number;
  overall: number;
}

export interface Interaction {
  timestamp: Date;
  type: InteractionType;
  context: string;
  query: string;
  response: string;
  satisfaction?: number;
  helpful?: boolean;
  followUp?: string;
}

export enum InteractionType {
  CODE_HELP = 'code_help',
  CONCEPT_EXPLANATION = 'concept_explanation',
  DEBUGGING = 'debugging',
  DESIGN_HELP = 'design_help',
  GENERAL_QUESTION = 'general_question',
  MOTIVATION = 'motivation'
}

export interface InteractionSummary {
  week: string;
  totalInteractions: number;
  topicDistribution: Record<string, number>;
  averageSatisfaction: number;
  commonQuestions: string[];
}

export interface PersonalizedResponse {
  response: AIResponse;
  adaptations: Adaptation[];
  confidenceAdjustment: number;
  styleAdjustment: string;
}

export interface Adaptation {
  type: 'language' | 'depth' | 'examples' | 'pacing';
  from: string;
  to: string;
  reason: string;
}

// Content generation types
export interface GeneratedExercise {
  id: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  type: 'coding' | 'design' | 'problem_solving';
  content: ExerciseContent;
  solution: ExerciseSolution;
  rubric: GradingRubric[];
  estimatedTime: number;
}

export interface ExerciseContent {
  instructions: string;
  startingCode?: string;
  resources?: Resource[];
  environment?: EnvironmentDescription;
  constraints?: string[];
  hints?: string[];
}

export interface ExerciseSolution {
  code?: string;
  explanation: string;
  alternativeSolutions?: AlternativeSolution[];
  commonMistakes?: CommonMistake[];
}

export interface AlternativeSolution {
  code: string;
  approach: string;
  tradeoffs: string;
}

export interface GradingRubric {
  criterion: string;
  description: string;
  levels: RubricLevel[];
}

export interface RubricLevel {
  name: string;
  description: string;
  points: number;
}

export interface TutorialRequirements {
  topic: string;
  difficulty: DifficultyLevel;
  duration: number;
  objectives: string[];
  prerequisites?: string[];
  targetAudience: string;
  interactiveElements?: boolean;
}

export interface CustomTutorial {
  id: string;
  title: string;
  description: string;
  steps: TutorialStep[];
  assessments: AssessmentItem[];
  resources: Resource[];
  metadata: TutorialMetadata;
}

export interface TutorialStep {
  stepNumber: number;
  title: string;
  content: string;
  type: 'explanation' | 'practice' | 'reflection' | 'assessment';
  interactiveElements?: InteractiveElement[];
  duration: number;
}

export interface AssessmentItem {
  type: 'quiz' | 'coding' | 'design';
  questions: QuizQuestion[];
  passingScore: number;
}

export interface InteractiveElement {
  type: 'code_editor' | 'simulation' | 'drag_drop' | 'quiz';
  config: Record<string, any>;
}

export interface TutorialMetadata {
  generatedAt: Date;
  aiModel: string;
  customizations: string[];
  qualityScore: number;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'true_false' | 'fill_blank' | 'code';
  options?: string[];
  correctAnswer: any;
  explanation: string;
  difficulty: DifficultyLevel;
  points: number;
}

// Supporting types
export enum DifficultyLevel {
  BEGINNER = 'beginner',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced'
}

export interface Resource {
  type: 'link' | 'document' | 'video' | 'interactive';
  title: string;
  url: string;
  description: string;
}

export interface LearningOpportunity {
  concept: string;
  description: string;
  suggestedActivities: string[];
  resources: Resource[];
}

export interface ImprovementSuggestion {
  category: string;
  suggestion: string;
  priority: 'low' | 'medium' | 'high';
  effort: 'minimal' | 'moderate' | 'significant';
  impact: string;
  example?: string;
}

export interface EnvironmentDescription {
  type: string;
  layout: string;
  obstacles: string[];
  objectives: string[];
}